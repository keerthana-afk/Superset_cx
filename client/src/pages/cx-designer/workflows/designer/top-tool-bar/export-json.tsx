import type { Node, Edge } from "reactflow";
import { decryptConfig } from "../../../../../utils/common-function";
import dayjs from "dayjs";
interface Tab {
  id: string;
  name: string;
  nodes: Node[];
}

const extractTextFromChildren = (children: any): string => {
  if (typeof children === "string") return children;
  if (Array.isArray(children)) {
    return children.map(extractTextFromChildren).filter(Boolean).join(" ");
  }
  if (children && children.props && children.props.children) {
    return extractTextFromChildren(children.props.children);
  }
  return "";
};

const stripHtmlForExport = (html: string) => {
  if (!html) return html;
  let text = String(html)
    .replace(/<\/(p|div)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ");
  text = text.replace(/<[^>]*>?/gm, "");
  try {
    const doc = new DOMParser().parseFromString(text, "text/html");
    return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  } catch {
    return text.replace(/\s+/g, " ").trim();
  }
};

const getLabelAsString = (data: any): string => {
  const label = data.nodeName || data.label;
  if (label && typeof label === "object") {
    if (label.props && label.props.children) {
      return extractTextFromChildren(label.props.children);
    }
    if (
      label.type === "div" &&
      label.props &&
      Array.isArray(label.props.children)
    ) {
      return (
        label.props.children
          .map((child: any) => {
            if (
              child &&
              child.type === "strong" &&
              child.props &&
              child.props.children
            ) {
              return child.props.children;
            }
            return "";
          })
          .filter(Boolean)
          .join(" ") || "Announcement"
      );
    }
    return "Unknown Node";
  }
  return label || "Unnamed Node";
};

const clean = (obj: any): any => {
  if (Array.isArray(obj)) {
    const cleanedArr = obj
      .map(clean)
      .filter((v: any) => v !== undefined && v !== null && v !== "");

    return cleanedArr.length ? cleanedArr : undefined;
  }

  if (typeof obj === "object" && obj !== null) {
    if (obj._isSession) {
      const out: Record<string, any> = {};
      Object.entries(obj).forEach(([k, v]) => {
        if (k !== "_isSession") out[k] = v;
      });
      return out;
    }

    const out: Record<string, any> = {};
    Object.entries(obj).forEach(([k, v]) => {
      if (k === "nodeConfig") {
        out[k] = v;
        return;
      }

      const cleaned = clean(v);

      if (
        cleaned !== undefined &&
        cleaned !== null &&
        !(Array.isArray(cleaned) && cleaned.length === 0) &&
        !(typeof cleaned === "object" && Object.keys(cleaned).length === 0) &&
        (cleaned !== "" || k === "link")
      ) {
        out[k] = cleaned;
      }
    });

    return Object.keys(out).length > 0 ? out : undefined;
  }

  return obj;
};

const safeParse = (val: string | any): any => {
  if (!val || typeof val !== "string") return null;
  try {
    return JSON.parse(val);
  } catch {
    return null;
  }
};

const stripUIMetadata = (field: any): any => {
  if (!field || typeof field !== "object") return field;

  const rest = { ...field };
  const uiKeys = [
    "position",
    "size",
    "styles",
    "x",
    "y",
    "dragHandle",
    "layout",
    "isTurboDark",
    "executionStatus",
    "width",
    "height",
  ];

  uiKeys.forEach((key) => delete rest[key]);

  if (rest.questions && Array.isArray(rest.questions)) {
    rest.questions = rest.questions.map(stripUIMetadata);
  }
  if (rest.fields && Array.isArray(rest.fields)) {
    rest.fields = rest.fields.map(stripUIMetadata);
  }

  return rest;
};

const processFormPages = (pages: any[]): any[] => {
  return (pages || []).map((page) => ({
    ...page,
    fields: (page.fields || []).map(stripUIMetadata),
    questions: (page.questions || []).map(stripUIMetadata),
  }));
};

const transformOperations = (operations: any[] = []): any[] => {
  return (operations || []).map((op: any) => {
    const base: any = {
      type: op.type,
      target: op.target || "",
    };
    if (op.type === "assign") {
      base.source = op.source || "";
    } else if (op.type === "concatenate") {
      base.source = op.source || "";
      base.source2 = op.source2 || "";
    } else if (op.type === "increment" || op.type === "decrement") {
      base.step = op.step !== undefined ? Number(op.step) : 1;
    } else if (op.type === "substring") {
      base.source = op.source || "";
      base.start = op.start !== undefined ? Number(op.start) : 0;
      base.length = op.length !== undefined ? Number(op.length) : 0;
    }
    return base;
  });
};

export const getExportJsonV2 = (
  nodes: Node[],
  edges: Edge[],
  languagesData: any,
  tabs: Tab[] = [],
  audioFilesMap?: Map<string, string>,
  eventProperties?: any[],
  identityProviders?: any[],
) => {
  console.log("🚀 Export Logic Loaded - Version PascalCase");
  try {
    let languages: any[] = [];
    if (languagesData?.languages?.languages) {
      languages = languagesData.languages.languages;
    } else if (languagesData?.languages) {
      languages = languagesData.languages;
    } else if (Array.isArray(languagesData)) {
      languages = languagesData;
    }

    const getLanguageCodeFromId = (languageId: string | number): string => {
      if (!languageId) return "";

      const idStr = String(languageId).trim();

      const lang = languages.find(
        (l: any) =>
          String(l.id) === idStr ||
          l.language_code === idStr ||
          l.code === idStr ||
          (l.name && l.name.toLowerCase() === idStr.toLowerCase()),
      );

      return lang?.language_code || lang?.code || idStr;
    };

    const getLanguageCodeFromName = (languageName: string): string => {
      if (!languageName) return "";

      const lang = languages.find(
        (l: any) => l.name.toLowerCase() === languageName.toLowerCase(),
      );

      return lang?.code || lang?.language_code || languageName;
    };

    const nodeMap = new Map<string, Node>(nodes.map((n) => [n.id, n]));
    const edgeMap = new Map<string, Edge[]>();
    edges.forEach((e) => {
      const handle = e.sourceHandle ?? "__default__";
      const key = `${e.source}-${handle}`;

      if (!edgeMap.has(key)) {
        edgeMap.set(key, []);
      }
      edgeMap.get(key)!.push(e);
    });

    const nodeToPageMap = new Map<string, number>();
    tabs.forEach((tab, index) => {
      tab.nodes?.forEach((n) => {
        nodeToPageMap.set(n.id, index + 1);
      });
    });

    const resolveLogicalNode = (nodeId: string): string | null => {
      let current = nodeMap.get(nodeId);
      const visited = new Set<string>(); // Prevent infinite loops

      while (current) {
        if (!current) break;
        if (visited.has(current.id)) break;
        visited.add(current.id);

        const type = (current.type || current.data?.type || "").toLowerCase();

        if (type.includes("symbolic")) {
          const targetId = current.data?.selectedNodeId;
          const targetName = current.data?.selectedNodeName;

          let nextNode = nodeMap.get(targetId);
          if (!nextNode && targetName) {
            nextNode = Array.from(nodeMap.values()).find(
              (n) =>
                (n.data?.nodeName === targetName ||
                  n.data?.label === targetName) &&
                n.id !== current!.id,
            );
          }

          if (nextNode) {
            current = nextNode;
            continue;
          }
        }

        if (type === "pageconnector") {
          const targetEntryId = current.data?.targetPageEntryId;
          if (targetEntryId) {
            const targetEntryNode = nodeMap.get(targetEntryId);
            if (targetEntryNode) {
              current = targetEntryNode;
              continue;
            }
          }
        }

        if (type === "pageentry") {
          const edgesFromEntry = edgeMap.get(`${current.id}-__default__`);
          if (edgesFromEntry && edgesFromEntry.length > 0) {
            const nextNodeId = edgesFromEntry[0].target;
            current = nodeMap.get(nextNodeId);
            continue;
          }
          current = nodeMap.get(current.data?.nextNodeIds?.[0]);
          continue;
        }

        break;
      }

      return current?.id || null;
    };

    const findNextNodeObject = (
      sourceId: string,
      handleId: string | null = null,
    ): any => {
      const sourceNode = nodeMap.get(sourceId);
      if (!sourceNode) return null;
      const handle = handleId ?? "__default__";
      const edgesForHandle = edgeMap.get(`${sourceId}-${handle}`);
      if (!edgesForHandle || edgesForHandle.length === 0) return null;

      const edge = edgesForHandle[0];
      const resolvedId = resolveLogicalNode(edge.target);

      if (!resolvedId) return null;

      const targetNode = nodeMap.get(resolvedId);

      if (!targetNode) return null;

      const pageNumber = nodeToPageMap.get(resolvedId) || 1;

      return {
        routeType: "Internal",
        link: "",
        targetPage: `Page${pageNumber}`,
        targetNode:
          targetNode.data?.nodeName || targetNode.data?.label || "Unnamed",
      };
    };

    const createNINMMTConfig = (
      node: Node,
      data: any,
      fieldPrefix = "",
    ): any => {
      const getField = (baseField: string) => {
        if (!fieldPrefix) return baseField;
        return `${fieldPrefix}${
          baseField.charAt(0).toUpperCase() + baseField.slice(1)
        }`;
      };

      const typeField = getField("Type");
      const languageField = getField("Language");
      const wavFilesField = getField("WavFiles");
      const ttsByLanguageField = getField("TtsByLanguage");
      const overridesField = getField("overrides");
      const loopField =
        fieldPrefix === "noInput"
          ? "loopNoInput"
          : fieldPrefix === "noMatch"
            ? "loopNoMatch"
            : "loopMaxTries";

      const handleName =
        fieldPrefix === "noInput"
          ? "no_input"
          : fieldPrefix === "noMatch"
            ? "no_match"
            : "max_tries";

      const pageNumber = nodeToPageMap.get(node.id) || 1;

      const selfRoute = {
        routeType: "Internal",
        link: "",
        targetPage: `Page${pageNumber}`,
        targetNode: data.nodeName || data.label || "Unnamed",
      };

      const nextNode = data[loopField]
        ? selfRoute
        : findNextNodeObject(node.id, handleName);

      const config: Record<string, any> = {};

      const hasType = data[typeField];
      const hasWavFiles = data[wavFilesField] && data[wavFilesField].length > 0;
      const hasTtsContent =
        data[ttsByLanguageField] &&
        Object.keys(data[ttsByLanguageField]).length > 0;
      const hasOverrides =
        data[overridesField] && Object.keys(data[overridesField]).length > 0;
      const hasLanguage = data[languageField];

      const hasConfiguration =
        hasType ||
        hasWavFiles ||
        hasTtsContent ||
        hasOverrides ||
        hasLanguage ||
        nextNode;

      if (hasConfiguration) {
        if (nextNode) {
          config[`${fieldPrefix}NextNode`] = nextNode;
        }

        if (data[languageField]) {
          config[`${fieldPrefix}Language`] = getLanguageCodeFromId(
            data[languageField],
          );
        }

        let specificApplyToAllLanguages = false;
        if (fieldPrefix === "noInput") {
          specificApplyToAllLanguages =
            data.noInputApplyToAllLanguages ?? false;
        } else if (fieldPrefix === "noMatch") {
          specificApplyToAllLanguages =
            data.noMatchApplyToAllLanguages ?? false;
        } else if (fieldPrefix === "maxTries") {
          specificApplyToAllLanguages =
            data.maxTriesApplyToAllLanguages ?? false;
        }

        config[`${fieldPrefix}ApplyToAllLanguages`] =
          specificApplyToAllLanguages;

        if (data[typeField] === "wav") {
          const wavFiles = processPromptsWithSystem(
            data[wavFilesField] || [],
            data[languageField],
          );
          if (wavFiles.length > 0) {
            config[`${fieldPrefix}WavFiles`] = wavFiles;
          }

          if (
            data[overridesField] &&
            Object.keys(data[overridesField]).length > 0 &&
            !specificApplyToAllLanguages
          ) {
            config[`${fieldPrefix}Overrides`] = mapOverrideKeys(
              data[overridesField],
            );
          }
        } else if (data[typeField] === "tts") {
          const ttsTexts = data[ttsByLanguageField] || {};
          if (Object.keys(ttsTexts).length > 0) {
            config[`${fieldPrefix}TtsTexts`] = ttsTexts;
          }
        }
      }

      return config;
    };

    const processNodeConfig = (fields: any[] = []): Record<string, any> => {
      const config = (fields || []).reduce((acc: any, item: any) => {
        if (item.field) {
          acc[item.field] = item.value !== undefined ? item.value : "";
        }
        return acc;
      }, {});

      return config;
    };

    const processMenuOptions = (options: any[] = [], node: Node): any[] => {
      return (options || []).map((opt, index) => {
        const handleId = opt.digit
          ? opt.digit.toString().toLowerCase()
          : `option_${index}`;
        return {
          id: opt.id || index,
          digit: opt.digit,
          action: opt.action,
          value: opt.value || opt.alias,
          nextNode: findNextNodeObject(node.id, handleId),
          tags: opt.tags || [],
        };
      });
    };

    const systemPromptMap = new Map<string, any>();
    nodes.forEach((node) => {
      if (Array.isArray(node.data?.systemPrompts)) {
        node.data.systemPrompts.forEach((sp: any) => {
          if (sp.text) systemPromptMap.set(sp.id, sp);
        });
      }
    });

    const processPromptsWithSystem = (
      wavFiles: string[] = [],
      languageId?: string | number,
    ): any[] => {
      return (wavFiles || [])
        .map((fileId) => {
          const systemPrompt = systemPromptMap.get(fileId);

          if (systemPrompt) {
            return {
              prompt: systemPrompt.text,
              systemPrompt: "true",
              format: systemPrompt.type || "",
              type: systemPrompt.subType || "",
            };
          } else {
            let promptPath = fileId;
            if (audioFilesMap && languageId) {
              const key = `${fileId}-${languageId}`;
              const foundPath = audioFilesMap.get(key);
              if (foundPath) {
                const fileName = foundPath.split("/").pop() || foundPath;
                promptPath = fileName;
              }
            }
            promptPath = promptPath.replace(/^\d+-/, "");

            return {
              prompt: promptPath,
              systemPrompt: "false",
            };
          }
        })
        .filter((p) => p.prompt);
    };

    const mapOverrideKeys = (overrides: any): any => {
      if (!overrides || typeof overrides !== "object") return overrides;

      const mapped: Record<string, any> = {};

      Object.entries(overrides).forEach(([key, value]) => {
        const lang = languages.find(
          (l) =>
            String(l.id) === String(key) ||
            l.language_code === key ||
            l.name === key,
        );

        const mappedKey = lang ? lang.language_code || lang.code : key;
        const processedValue = Array.isArray(value)
          ? processPromptsWithSystem(value, lang ? lang.id : key)
          : value;

        mapped[mappedKey] = processedValue;
      });

      return mapped;
    };

    const ordered = (data: any): any => {
      const {
        nodeId,
        nodeName,
        type,
        nodeDescription,
        nodeTags,
        nextNode,
        validNextNode,
        noInputNextNode,
        noMatchNextNode,
        maxTriesNextNode,
        inNextNode,
        outNextNode,
        SuccessNextNode,
        FailureNextNode,
        ExceptionNextNode,

        ...rest
      } = data;

      return clean({
        nodeId,
        nodeName,
        type,
        nodeDescription,
        ...rest,

        validNextNode,
        noInputNextNode,
        noMatchNextNode,
        maxTriesNextNode,
        inNextNode,
        outNextNode,
        SuccessNextNode,
        FailureNextNode,
        ExceptionNextNode,
        nextNode,
        nodeTags,
      });
    };

    const transformNode = (node: Node): any => {
      const data: any = node.data || node;
      const type = (data.nodeType || data.type || "").toLowerCase();
      const nodeName = getLabelAsString(data);
      const nextNode = findNextNodeObject(node.id);
      const nodeId: string = node.id || data.nodeId;

      switch (type) {
        case "start":
          return ordered({
            nodeId,
            nodeName,
            type: "Start",
            nodeDescription: data.nodeDescription,
            nodeTags: data.startNodeTags ?? [],
            nextNode,
          });

        case "announcement": {
          const validPrompts = processPromptsWithSystem(
            data.wavFiles,
            data.language,
          );

          const announcementApplyToAllLanguages =
            data.applyToAllLanguages ?? data.applyToAllLangs ?? false;

          if (data.playType === "wav") {
            return ordered({
              nodeId,
              nodeName,
              type: "Announcement",
              nodeDescription: data.nodeDescription,
              language: getLanguageCodeFromId(data.language || ""),
              playType: "wav",
              wavFiles: validPrompts,
              applyToAllLanguages: announcementApplyToAllLanguages,
              nodeConfig: {
                promptingLoop: data.announceBargin ?? false,
              },

              overrides: !announcementApplyToAllLanguages
                ? (mapOverrideKeys(data.overrides) ?? {})
                : {},
              nodeTags: data.announcementNodeTags ?? [],
              nextNode,
            });
          }

          if (data.playType === "tts") {
            const currentLang =
              getLanguageCodeFromId(data.language || "") ||
              Object.keys(data.ttsByLanguage || {})[0];
            const tts = data.ttsByLanguage?.[currentLang] || {};

            return ordered({
              nodeId,
              nodeName,
              type: "Announcement",
              nodeDescription: data.nodeDescription,
              language: currentLang,
              playType: "tts",
              ttsText: tts.text || "",
              ttsTexts: data.ttsByLanguage || {},
              applyToAllLanguages: announcementApplyToAllLanguages,
              nodeConfig: {
                promptLooping: data.announceBargin ?? false,
              },
              nodeTags: data.announcementNodeTags ?? [],
              nextNode,
            });
          }

          return ordered({
            nodeId,
            nodeName,
            type: "Announcement",
            nodeDescription: data.nodeDescription,
            language: getLanguageCodeFromId(data.language || ""),
            playType: data.playType ?? "",
            wavFiles: validPrompts,
            applyToAllLanguages: announcementApplyToAllLanguages,
            nodeConfig: {
              promptLooping: data.announceBargin ?? false,
            },
            overrides: !announcementApplyToAllLanguages
              ? (mapOverrideKeys(data.overrides) ?? {})
              : {},
            nodeTags: data.announcementNodeTags ?? [],
            nextNode,
          });
        }

        case "menu": {
          const validPrompts = processPromptsWithSystem(
            data.wavFiles,
            data.language,
          );
          const menuApplyToAllLanguages =
            data.applyToAllLanguages ?? data.applyToAllLangs ?? false;
          const noInputConfig = createNINMMTConfig(node, data, "noInput");
          const noMatchConfig = createNINMMTConfig(node, data, "noMatch");
          const maxTriesConfig = createNINMMTConfig(node, data, "maxTries");
          const options = processMenuOptions(data.options, node);
          const rawNodeConfig = (data.menuFields || []).reduce(
            (acc: any, item: any) => {
              if (item.field) {
                acc[item.field] = item.value !== undefined ? item.value : "";
              }
              return acc;
            },
            {},
          );

          if (data.playType === "wav") {
            return ordered({
              nodeId,
              nodeName,
              type: "Menu",
              nodeDescription: data.nodeDescription || "",
              language: getLanguageCodeFromId(data.language || ""),
              playType: "wav",
              wavFiles: validPrompts,
              applyToAllLanguages: menuApplyToAllLanguages,
              overrides: !menuApplyToAllLanguages
                ? (mapOverrideKeys(data.overrides) ?? {})
                : {},
              ...noInputConfig,
              ...noMatchConfig,
              ...maxTriesConfig,
              options: options,
              nodeConfig: rawNodeConfig,
              bargeIn: data.bargin ?? false,
              customFields: data.fields || [],
              nodeTags: data.menuNodeTags ?? [],
            });
          }

          if (data.playType === "tts") {
            return ordered({
              nodeId,
              nodeName,
              type: "Menu",
              nodeDescription: data.nodeDescription || "",
              language: getLanguageCodeFromId(data.language || ""),
              playType: "tts",
              ttsTexts: data.ttsByLanguage || {},
              applyToAllLanguages: menuApplyToAllLanguages,
              overrides: !menuApplyToAllLanguages ? (data.overrides ?? {}) : {},
              ...noInputConfig,
              ...noMatchConfig,
              ...maxTriesConfig,
              options: options,
              nodeConfig: processNodeConfig(data.menuFields),
              bargeIn: data.bargin ?? false,
              customFields: data.fields || [],
              nodeTags: data.menuNodeTags ?? [],
            });
          }

          return ordered({
            nodeId,
            nodeName,
            type: "Menu",
            nodeDescription: data.nodeDescription || "",
            language: getLanguageCodeFromId(data.language || ""),
            playType: data.playType || "",
            wavFiles: validPrompts,
            applyToAllLanguages: menuApplyToAllLanguages,
            overrides: !menuApplyToAllLanguages ? (data.overrides ?? {}) : {},
            ...noInputConfig,
            ...noMatchConfig,
            ...maxTriesConfig,
            options: options,
            nodeConfig: processNodeConfig(data.menuFields),
            bargeIn: data.bargin ?? false,
            customFields: data.fields || [],
            nodeTags: data.menuNodeTags ?? [],
          });
        }
        case "transfer":
          return ordered({
            nodeId,
            nodeName,
            type: "Transfer",
            nodeDescription: data.nodeDescription,
            destination_type: data.transferConfig?.destination_type,
            subtype: data.transferConfig?.subtype,
            transfer_destination:
              data.transferConfig?.transfer_destination ?? "",
            variable_checks: data.transferConfig?.variable_checks ?? "",
            uui: data.transferConfig?.uui ?? "",
            nodeTags: data.transferNodeTags ?? [],
            nextNode,
          });

        case "setvariable": {
          return ordered({
            nodeId,
            nodeName,
            type: "SetVariable",
            nodeDescription: data.nodeDescription || "",

            variables: (data.variables || []).map((v: any) => ({
              target: v.name || "",
              type: v.type.replace(/\s+/g, ""),
              source: v.value || "",
              ...(v.type === "Get Key" && { key: v.key || "" }),
            })),
            nodeTags: data.nodeTags || [],
            nextNode,
          });
        }
        case "api": {
          const SuccessNextNode = findNextNodeObject(node.id, "success");
          const FailureNextNode = findNextNodeObject(node.id, "failure");
          const ExceptionNextNode = findNextNodeObject(node.id, "exception");

          const transformedHeaders = Array.isArray(data.headers)
            ? data.headers.reduce((acc: Record<string, any>, header: any) => {
                if (header.key && header.value !== undefined) {
                  acc[header.key] = header.value;
                }
                return acc;
              }, {})
            : data.headers;

          return ordered({
            nodeId,
            nodeName,
            type: "Api",
            nodeDescription: data.nodeDescription,
            url: data.url,
            method: data.method,
            headers: transformedHeaders,
            bodyType:
              data.bodyType === "urlencoded" ||
              data.bodyType === "x-www-form-urlencoded"
                ? "x-www-form-urlencoded"
                : "json",
            body: (() => {
              if (
                data.bodyType === "urlencoded" ||
                data.bodyType === "x-www-form-urlencoded"
              ) {
                return Array.isArray(data.bodyFields)
                  ? data.bodyFields.reduce(
                      (acc: Record<string, any>, bf: any) => {
                        if (bf.key) {
                          acc[bf.key] = bf.value || "";
                        }
                        return acc;
                      },
                      {},
                    )
                  : {};
              }

              let bodyText = data.body || "";
              bodyText = bodyText.replace(/,\s*}/g, "}");
              bodyText = bodyText.replace(/,\s*]/g, "]");
              const parsed = safeParse(bodyText);

              if (parsed && typeof parsed === "object") {
                return parsed;
              }

              return bodyText;
            })(),
            nodeConfig: processNodeConfig(data.apiFields) ?? {},
            responseMapping: safeParse(data.responseMapping),
            SuccessNextNode: SuccessNextNode,
            FailureNextNode: FailureNextNode,
            ExceptionNextNode: ExceptionNextNode,
            nodeTags: data.apiNodeTags ?? [],
          });
        }

        case "notify": {
          return ordered({
            nodeId,
            nodeName,
            type: "Notify",
            nodeDescription: data.nodeDescription,
            from: data.from,
            to: data.to,

            message:
              data.selectTemplate === "sms_template"
                ? stripHtmlForExport(
                    data.selectedSmsTemplateContent || data.selectedSmsTemplate,
                  )
                : undefined,
            customMessage:
              data.selectTemplate === "custom"
                ? stripHtmlForExport(data.customMessage)
                : undefined,
            nodeTags: data.notifyTags ?? [],
            nextNode,
          });
        }

        case "sendmessage": {
          let attachment: any = undefined;

          if (data.attachmentType === "button") {
            attachment = {
              type: "button",
              buttons: (data.attachments || []).map((btn: any, i: number) => ({
                id: btn.id || i,
                label: btn.label,
                intent: btn.value,
                nextNode: findNextNodeObject(node.id, `button-${btn.id || i}`),
              })),
            };
          } else if (
            data.attachmentType &&
            data.attachmentType !== "none" &&
            data.mediaUrl
          ) {
            attachment = {
              type: data.attachmentType,
              mediaUrl: data.mediaUrl,
            };
          } else if (data.mediaUrl) {
            attachment = {
              type: "image",
              mediaUrl: data.mediaUrl,
            };
          }

          return ordered({
            nodeId,
            nodeName,
            type: "SendMessage",
            message: data.message,
            richMediaPayload: attachment,
            nextNode: findNextNodeObject(node.id, "next") || nextNode,
          });
        }

        case "page":
        case "formbuilder": {
          const cleanedPages = processFormPages(
            data.pages || data.formPages || [],
          );

          const exportType = type === "formbuilder" ? "Scripting" : "Page";

          const cleanedBase = ordered({
            nodeId,
            nodeName,
            type: exportType,
            formData: {
              formName: data.formName || data.label || nodeName,
              formFields: cleanedPages.flatMap(
                (page: any) => page.fields || [],
              ),
              pages: cleanedPages,
            },
            nextNode: findNextNodeObject(node.id, "next") || nextNode,
          });

          return cleanedBase;
        }

        case "prompt":
        case "collect":
        case "promptcollect": {
          const validNextNode = findNextNodeObject(node.id, "valid");
          const noInputConfig = createNINMMTConfig(node, data, "noInput");
          const noMatchConfig = createNINMMTConfig(node, data, "noMatch");
          const maxTriesConfig = createNINMMTConfig(node, data, "maxTries");

          const collectApplyToAllLanguages = data.applyToAllLanguages ?? false;
          const validPrompts = processPromptsWithSystem(
            data.wavFiles,
            data.language,
          );
          const rawNodeConfig = (data.collectDynamicFields || []).reduce(
            (acc: any, item: any) => {
              if (item.field) {
                acc[item.field] = item.value !== undefined ? item.value : "";
              }
              return acc;
            },
            {},
          );

          const builtCollectOptions: any = {
            inputType: data.collectInput,
          };

          if (data.collectInput === "dtmf") {
            builtCollectOptions.minDigits = data.minDigits;
            builtCollectOptions.maxDigits = data.maxDigits;
          } else if (
            data.collectInput === "Date" ||
            data.collectInput === "Time" ||
            data.collectInput === "Date & Time"
          ) {
            builtCollectOptions.inputFormat = data.collectInputFormat;
          }

          if (data.playType === "wav") {
            return ordered({
              nodeId,
              nodeName,
              type: "Collect",
              nodeDescription: data.nodeDescription,
              language: getLanguageCodeFromId(data.language || ""),
              playType: "wav",
              wavFiles: validPrompts,
              applyToAllLanguages: collectApplyToAllLanguages,
              overrides: !collectApplyToAllLanguages
                ? (mapOverrideKeys(data.overrides) ?? {})
                : {},
              ...noInputConfig,
              ...noMatchConfig,
              ...maxTriesConfig,
              nodeConfig: rawNodeConfig,
              bargeIn: data.bargin ?? false,
              collectOptions: builtCollectOptions,
              validNextNode: validNextNode,
              nodeTags: data.collectNodeTags || [],
            });
          }

          if (data.playType === "tts") {
            return ordered({
              nodeId,
              nodeName,
              type: "Collect",
              nodeDescription: data.nodeDescription,
              language: getLanguageCodeFromId(data.language || ""),
              playType: "tts",
              ttsTexts: data.ttsByLanguage || {},
              applyToAllLanguages: collectApplyToAllLanguages,
              overrides: !collectApplyToAllLanguages
                ? (data.overrides ?? {})
                : {},
              ...noInputConfig,
              ...noMatchConfig,
              ...maxTriesConfig,
              nodeConfig: rawNodeConfig,
              bargeIn: data.bargin ?? false,
              collectOptions: builtCollectOptions,
              validNextNode: validNextNode,
              nodeTags: data.collectNodeTags || [],
            });
          }

          return ordered({
            nodeId,
            nodeName,
            type: "Collect",
            nodeDescription: data.nodeDescription,
            language: getLanguageCodeFromId(data.language || ""),
            playType: data.playType || "",
            wavFiles: validPrompts,
            applyToAllLanguages: collectApplyToAllLanguages,
            overrides: !collectApplyToAllLanguages
              ? (data.overrides ?? {})
              : {},
            ...noInputConfig,
            ...noMatchConfig,
            ...maxTriesConfig,
            nodeConfig: rawNodeConfig,
            bargeIn: data.bargin ?? false,
            collectOptions: builtCollectOptions,
            validNextNode: validNextNode,
            nodeTags: data.collectNodeTags || [],
          });
        }
        case "validate": {
          const conditions = data.conditions || { and: [], or: [] };
          const logicGroup = data.logicGroup || "AND";
          const type = logicGroup.toLowerCase() === "or" ? "or" : "and";

          const cleanRows = (arr: any[] = []) =>
            arr.filter(
              (c) => c.field?.trim() && c.condition?.trim() && c.value?.trim(),
            );

          const flatConditions = cleanRows(conditions[type] || []).map(
            (c: any) => {
              let varType = "Session";
              let exportField = c.field;

              if (c.field && c.field.startsWith("Global.")) {
                varType = "Global";
                exportField = c.field.substring(7);
              }

              return {
                field: exportField,
                type: varType,
                operator: c.condition,
                value: c.value,
              };
            },
          );

          return ordered({
            nodeId,
            nodeName,
            type: "Validate",
            nodeDescription: data.nodeDescription || "",
            logicGroup,
            conditions: flatConditions,
            SuccessNextNode: findNextNodeObject(node.id, "success"),
            FailureNextNode: findNextNodeObject(node.id, "failure"),
            nodeTags: (data.validateNodeTags || []).join(","),
          });
        }

        case "eventhandler": {
          const events =
            data.events && data.events.length > 0
              ? data.events
              : (data.eventVariables || []).map((ev: any) => ({
                  eventType: ev.field,
                  eventLabel: ev.field,
                  eventData: ev.eventData ?? [],
                }));

          const eventList = events.map((ev: any) => {
            const handleId = ev.eventType || ev.field;
            let eventCode = handleId;

            if (eventProperties) {
              const prop = eventProperties.find(
                (p: any) =>
                  (p.property || p.label || p.property_label) === handleId ||
                  p.label === handleId ||
                  p.property_label === handleId,
              );
              if (prop) {
                eventCode = prop.property || prop.label || handleId;
              }
            }

            return {
              event: eventCode,
              eventData: ev.eventData ?? [],
              nextNode: findNextNodeObject(node.id, handleId) || {
                routeType: "Internal",
                link: "",
                targetPage: "",
                targetNode: "Disconnect",
              },
            };
          });

          return {
            nodeId,
            nodeName,
            type: "eventhandler",
            nodeDescription: data.nodeDescription || "",
            eventList,
          };
        }

        case "properties": {
          const nodeData = node.data || {};

          const sessionObj =
            nodeData.callVariables?.reduce((acc: any, f: any) => {
              acc[f.field] = f.value;
              return acc;
            }, {}) || {};

          sessionObj._isSession = true;
          const defaultLanguageName = nodeData.defaultLanguage?.name || "";
          const defaultLanguageCode =
            getLanguageCodeFromName(defaultLanguageName);

          return ordered({
            nodeId,
            IVRConfig: {
              Global: {
                ...processNodeConfig(nodeData.dynamicFields || []),
                DefaultLanguage: defaultLanguageCode, // Now using language code instead of name
                Language: (nodeData.languages || []).map((l: any) => l.name),
                LanguageCode: (nodeData.languages || [])
                  .map((l: any) => l.code)
                  .join(","),
              },
              Session: sessionObj,
            },
            nodeTags: nodeData.nodeTags ?? [],
            nextNode: findNextNodeObject(node.id),
          });
        }

        case "timewindow": {
          const inNextNode = findNextNodeObject(node.id, "in");
          const outNextNode = findNextNodeObject(node.id, "out");
          const twConfig = data.timeWindowConfig || {};
          const moduleType = twConfig.moduleType || data.moduleType || null;
          const timeZone = twConfig.timeZone || data.timeZone || null;

          const config: Record<string, any> = {
            timeZone,
            moduleType,
          };

          if (twConfig.comparisonType) {
            config.comparisonType = twConfig.comparisonType;
            if (
              twConfig.comparisonType === "Variable_Comparison" &&
              twConfig.comparisonVariable
            ) {
              config.comparisonVariable = twConfig.comparisonVariable;
            }
          }

          if (moduleType === "Calendar") {
            config.calendar = {
              start: twConfig.calendar?.start ?? null,
              end: twConfig.calendar?.end ?? null,
              startDate: twConfig.calendar?.startDate ?? null,
              endDate: twConfig.calendar?.endDate ?? null,
              allDay: twConfig.calendar?.allDay ?? false,
            };
          } else if (moduleType === "Holiday") {
            const holidayDetails = twConfig.holiday?.holidayDetails || {};
            const holidaysList: any[] = [];

            const extractHolidays = (h: any) => {
              const startIso = h["Start Time"] || h.start_time || "";
              const endIso = h["End Time"] || h.end_time || "";

              let dateStr = "";
              let startTimeStr = "";
              let endTimeStr = "";

              if (startIso) {
                const startDayjs = dayjs(startIso);
                dateStr = startDayjs.format("YYYY-MM-DD");
                startTimeStr = startDayjs.format("HH:mm:ss");
              }
              if (endIso) {
                const endDayjs = dayjs(endIso);
                endTimeStr = endDayjs.format("HH:mm:ss");
              }

              holidaysList.push({
                holiday_name: h["Holiday Label"] || h.label || h.name || "",
                date: dateStr,
                start_time: startTimeStr,
                end_time: endTimeStr,
              });
            };

            Object.entries(holidayDetails).forEach(
              ([, data]: [string, any]) => {
                if (Array.isArray(data)) {
                  data.forEach(extractHolidays);
                } else if (data?.menu) {
                  const traverse = (nodes: any[]) => {
                    nodes.forEach((node) => {
                      if (
                        node.content_details &&
                        Array.isArray(node.content_details)
                      ) {
                        node.content_details.forEach(extractHolidays);
                      }
                      if (node.children || node.menu) {
                        traverse(node.children || node.menu);
                      }
                    });
                  };
                  traverse(data.menu);
                } else if (data?.content_details) {
                  data.content_details.forEach(extractHolidays);
                }
              },
            );

            config.holiday = holidaysList;
          } else if (moduleType === "Work Week") {
            const ww = twConfig.workWeek || {};

            if (ww.allDay) {
              config.workWeek = {
                allDay: true,
                days: (ww.days || []).map((frame: any) => ({
                  start: frame.start ?? null,
                  end: frame.end ?? null,
                })),
              };
            } else {
              const dayWise = ww.days || {};

              config.workWeek = {
                allDay: false,
                days: Object.fromEntries(
                  Object.entries(dayWise).map(([day, frames]) => [
                    day,
                    (frames as any[]).map((f) => ({
                      start: f.start ?? null,
                      end: f.end ?? null,
                    })),
                  ]),
                ),
              };
            }
          }

          return ordered({
            nodeId,
            nodeName,
            type: "TimeWindow",
            nodeDescription: data.nodeDescription || "",
            timeWindowConfig: config,
            inNextNode: inNextNode,
            outNextNode: outNextNode,
            nodeTags: data.timeWindowNodeTags ?? [],
          });
        }

        case "queueto": {
          const events =
            data.events && data.events.length > 0
              ? data.events
              : (data.eventVariables || []).map((ev: any) => ({
                  eventType: ev.field,
                  eventLabel: ev.field,
                  eventData: ev.eventData ?? [],
                }));

          const eventList = events.map((ev: any) => {
            const handleId = ev.eventType || ev.field;
            let eventCode = handleId;

            if (eventProperties) {
              const prop = eventProperties.find(
                (p: any) =>
                  (p.property || p.label || p.property_label) === handleId ||
                  p.label === handleId ||
                  p.property_label === handleId,
              );
              if (prop) {
                eventCode = prop.property || prop.label || handleId;
              }
            }

            return {
              event: eventCode,
              eventData: ev.eventData ?? [],
              nextNode: findNextNodeObject(node.id, handleId) || {
                routeType: "Internal",
                link: "",
                targetPage: "",
                targetNode: "Disconnect",
              },
            };
          });

          return ordered({
            nodeId,
            nodeName,
            type: "QueueTo",
            nodeDescription: data.nodeDescription,
            skillName: data.skillName || data.skill,
            skillId: data.skill_id || "",
            priority: data.priority,
            action: data.action,
            eventList: eventList.length > 0 ? eventList : undefined,
            nodeTags: data.nodeTags ?? [],
            nextNode,
          });
        }

        case "condition": {
          let mode = data.mode;
          if (!mode) {
            if (data.notepadLines && data.notepadLines.length > 0)
              mode = "notepad";
            else if (data.branches && data.branches.length > 0)
              mode = "if_else";
            else if (data.cases && data.cases.length > 0) mode = "switch";
            else mode = "notepad";
          }

          const unaryOperators = [
            "IsEmpty",
            "NotEmpty",
            "IsTrue",
            "IsFalse",
            "IsNull",
            "IsDigits",
            "HasMore",
            "HasNoMore",
            "HasPrevious",
            "HasNoPrevious",
            "isEmpty",
            "isNotEmpty",
            "isCollection",
          ];

          const transformNestedConditions = (
            conds: any[],
            parentLogicOp?: string,
          ): any[] => {
            return (conds || []).map((c: any, idx: number) => {
              const isLast = idx === (conds || []).length - 1;
              const connectingOp = isLast ? parentLogicOp : c.logicOp || "AND";

              if (c.type === "group") {
                if (c.isNestedIf) {
                  return {
                    type: "group",
                    isNestedIf: true,
                    branches: (c.branches || []).map((subBranch: any) => ({
                      id: subBranch.id,
                      type: subBranch.type,
                      label: subBranch.label,
                      conditions: transformNestedConditions(
                        subBranch.conditions,
                      ),
                      operations: transformOperations(subBranch.operations),
                    })),
                  };
                }
                return {
                  type: "group",
                  conditions: transformNestedConditions(
                    c.conditions,
                    connectingOp,
                  ),
                  operations: transformOperations(c.operations),
                };
              }

              const result: any = {
                field: c.field,
                operator: c.condition,
                value: unaryOperators.includes(c.condition) ? "" : c.value,
              };
              if (connectingOp) {
                result.logicOp = connectingOp;
              }
              return result;
            });
          };

          if (mode === "switch") {
            return ordered({
              nodeId,
              nodeName,
              type: "Condition",
              nodeDescription: data.nodeDescription,
              switchVariable: data.switchVariable,
              cases: (data.cases || []).map((cCase: any) => ({
                value: cCase.value,
                label: cCase.label,
                operations: transformOperations(cCase.operations),
                nextNode: findNextNodeObject(node.id, cCase.id),
              })),
              defaultNextNode: findNextNodeObject(node.id, "switch_default"),
              nodeTags: data.nodeTags ?? [],
            });
          }

          if (mode === "for_loop") {
            return ordered({
              nodeId,
              nodeName,
              type: "Condition",
              nodeDescription: data.nodeDescription,
              loopCollection: data.loopCollection,
              loopItemVar: data.loopItemVar,
              loopIndexVar: data.loopIndexVar,
              loopBodyNextNode: findNextNodeObject(node.id, "loop_body"),
              loopCompletedNextNode: findNextNodeObject(
                node.id,
                "loop_completed",
              ),
              nodeTags: data.nodeTags ?? [],
            });
          }

          if (mode === "actions_only") {
            return ordered({
              nodeId,
              nodeName,
              type: "Condition",
              nodeDescription: data.nodeDescription,
              operations: transformOperations(data.operations),
              nodeTags: data.nodeTags ?? [],
              nextNode,
            });
          }

          if (mode === "function") {
            return ordered({
              nodeId,
              nodeName,
              type: "Condition",
              nodeDescription: data.nodeDescription,
              functionLanguage: data.functionLanguage || "javascript",
              functionCode: data.functionCode,
              nodeTags: data.nodeTags ?? [],
              nextNode,
            });
          }

          if (mode === "notepad") {
            const transformNotepadLines = (lines: any[]): any[] => {
              return (lines || []).map((line: any) => {
                const exportedLine: any = {
                  type: line.type === "elif" ? "else if" : line.type,
                  label: line.label,
                };
                if (line.data) {
                  exportedLine.data = { ...line.data };
                  if (exportedLine.data.actions) {
                    exportedLine.data.actions = transformOperations(
                      exportedLine.data.actions,
                    );
                  }
                  if (exportedLine.data.conditions) {
                    exportedLine.data.conditions = transformNestedConditions(
                      exportedLine.data.conditions,
                    );
                  }
                  if (exportedLine.data.createOutputLeg) {
                    exportedLine.nextNode = findNextNodeObject(
                      node.id,
                      line.id,
                    );
                  }
                  delete exportedLine.data.createOutputLeg;
                }
                if (line.children && line.children.length > 0) {
                  exportedLine.children = transformNotepadLines(line.children);
                }
                return exportedLine;
              });
            };

            return ordered({
              nodeId,
              nodeName,
              type: "Condition",
              nodeDescription: data.nodeDescription,
              notepadLines: transformNotepadLines(data.notepadLines),
              nodeTags: data.nodeTags ?? [],
              nextNode,
            });
          }

          // Default mode or if_else mode
          return ordered({
            nodeId,
            nodeName,
            type: "Condition",
            nodeDescription: data.nodeDescription,
            branches: (data.branches || []).map((branch: any) => {
              if (branch.type === "else") {
                return {
                  type: "else",
                  label: branch.label,
                  conditions: transformNestedConditions(branch.conditions),
                  operations: transformOperations(branch.operations),
                  nextNode: findNextNodeObject(node.id, branch.id),
                };
              }
              return {
                type: branch.type === "elif" ? "else if" : branch.type,
                label: branch.label,
                conditions: transformNestedConditions(branch.conditions),
                operations: transformOperations(branch.operations),
                nextNode: findNextNodeObject(node.id, branch.id),
              };
            }),
            nodeTags: data.nodeTags ?? [],
          });
        }

        case "end":
          return ordered({
            nodeId,
            nodeName,
            type: "End",
            nodeDescription: data.nodeDescription,
            nodeTags: data.endNodeTags ?? [],
            nextNode,
          });

        default:
          return ordered({
            nodeId,
            nodeName,
            type: type || "Generic",
            nodeDescription: data.nodeDescription,
            ...data,
            nodeTags: data.endNodeTags ?? [],
            nextNode,
          });
      }
    };

    const buildExportData = (): any => {
      const pagesMap: Record<string, any> = {};

      const getOrderedNodesForTab = (tabNodes: Node[]): Node[] => {
        const tabNodeIds = new Set(tabNodes.map((n) => n.id));
        const relevantNodes = nodes.filter((n) => tabNodeIds.has(n.id));
        const nodeMapLocal = new Map(relevantNodes.map((n) => [n.id, n]));
        const entryPoints = relevantNodes.filter((n: Node) => {
          const type = (n.type || n.data?.type || "").toLowerCase();
          return type === "start" || type === "pageentry";
        });
        if (entryPoints.length === 0 && relevantNodes.length > 0) {
          entryPoints.push(relevantNodes[0]);
        }
        const visited = new Set<string>();
        const orderedList: Node[] = [];
        const queue: Node[] = [...entryPoints];

        queue.forEach((n: Node) => visited.add(n.id));

        while (queue.length > 0) {
          const current = queue.shift();
          if (!current) continue;

          orderedList.push(current);
          const outgoingEdges = edges.filter(
            (e: Edge) => e.source === current.id,
          );

          outgoingEdges.forEach((edge: Edge) => {
            const targetId = edge.target;
            if (tabNodeIds.has(targetId) && !visited.has(targetId)) {
              const targetNode = nodeMapLocal.get(targetId);
              if (targetNode) {
                visited.add(targetId);
                queue.push(targetNode);
              }
            }
          });
        }
        const unvisited = relevantNodes.filter((n: Node) => !visited.has(n.id));
        unvisited.sort((a, b) => (a.position?.y || 0) - (b.position?.y || 0));

        return [...orderedList, ...unvisited];
      };

      tabs.forEach((tab, index) => {
        const pageKey = `Page${index + 1}`;
        const orderedPageNodes = getOrderedNodesForTab(tab.nodes || []);
        const pageNodes = orderedPageNodes
          .filter((n: Node) => {
            const type = (n.data?.type || n.type || "").toLowerCase();
            return (
              type !== "symbolic" &&
              type !== "pageentry" &&
              type !== "pageconnector" &&
              type !== "eventhandler" &&
              type !== "properties" &&
              type !== "sticky"
            );
          })
          .map(transformNode)
          .filter(Boolean);

        if (pageNodes.length > 0) {
          pagesMap[pageKey] = {
            PageLabel:
              tab.name || (tab as any).page_name || `Page ${index + 1}`,
            nodes: pageNodes,
          };
        }
      });

      const eventHandlers = nodes
        .filter(
          (n: Node) =>
            (n.data?.type || n.type || "").toLowerCase() === "eventhandler",
        )
        .map(transformNode)
        .filter(Boolean);

      return {
        IVRFlow: {
          General: {
            FlowName: "IVR Flow",
            FlowVersion: "1.0",
            FlowId: "0",
          },
          Global: {},
          Session: {},
          ...(eventHandlers.length > 0
            ? {
                EventHandler:
                  eventHandlers.length === 1 ? eventHandlers[0] : eventHandlers,
              }
            : {}),
          FlowNodes: {
            Pages: pagesMap,
          },
        },
      };
    };

    return buildExportData();
  } catch (error) {
    console.error("❌ Error exporting JSON:", error);
    return {
      IVRFlow: {
        General: {},
        Global: {},
        Session: {},
        EventHandler: null,
        FlowNodes: { Pages: {} },
      },
    };
  }
};

export const exportJson = (
  nodes: Node[],
  edges: Edge[],
  languagesData: any,
  tabs: Tab[] = [],
  identityProviders: any[] = [],
) => {
  try {
    const val = getExportJsonV2(
      nodes,
      edges,
      languagesData,
      tabs,
      undefined,
      undefined,
      identityProviders,
    );
    if (!val || !val.IVRFlow) return;

    const jsonStr = JSON.stringify(val, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);

    a.href = url;
    a.download = "ivr_flow_clean.json";
    a.click();

    setTimeout(() => URL.revokeObjectURL(url), 0);
    console.log("✅ Export complete!");
  } catch (err) {
    console.error("❌ Error exporting JSON:", err);
  }
};
