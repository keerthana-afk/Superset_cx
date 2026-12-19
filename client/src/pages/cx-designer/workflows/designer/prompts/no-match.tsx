import React, { useState, useEffect, useMemo, useCallback } from "react";
import { formatFileName } from "../../../Utils/mocks";
import {
  Switch,
  Button,
  Typography,
  Slider,
  Tabs,
  Row,
  Col,
  Space,
  Checkbox,
} from "antd";
import CustomSelect from "../../../../../common/select";
import CustomInput from "../../../../../common/input";
import { PlusOutlined } from "@ant-design/icons";
import { RiDeleteBin5Line } from "react-icons/ri";
import {
  DndContext,
  closestCenter,
  useSensor,
  useSensors,
  PointerSensor,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MdOutlineDragIndicator } from "react-icons/md";
import { useQuery } from "@apollo/client";
import {
  GET_ALL_AUDIO_FILES,
  GET_LANGUAGES,
} from "../../../../../core/data/queries/uploads";
import { GET_SYSTEM_AUDIO_TYPES } from "../../../../../core/data/queries/workflow-module";

const { Text, Title } = Typography;

const dedupeSystemAudioTypes = (types: any[] = []): any[] => {
  const map: Record<string, any> = {};

  (types || []).forEach((item) => {
    if (!item) return;
    const labelKey = item.label || item.format;
    if (!labelKey) return;

    if (!map[labelKey]) {
      map[labelKey] = {
        ...item,
        label: labelKey,
        configs: [],
      };
    }

    let itemConfigs = item.configs;
    if (typeof itemConfigs === "string") {
      try {
        itemConfigs = JSON.parse(itemConfigs);
      } catch {
        itemConfigs = [];
      }
    }

    const configs = Array.isArray(itemConfigs) ? itemConfigs : [];
    configs.forEach((cfg: any) => {
      if (!map[labelKey].configs.some((c: any) => c.type === cfg.type)) {
        map[labelKey].configs.push(cfg);
      }
    });
  });

  return Object.values(map);
};

const getLanguageIdFromCode = (
  code: string | number | null | undefined,
  languages: any[],
): string | null => {
  if (
    code === null ||
    code === undefined ||
    code === "" ||
    !languages ||
    !Array.isArray(languages)
  )
    return null;
  const codeStr = String(code).trim();
  if (!isNaN(codeStr as any) && codeStr !== "") {
    const matchedById = languages.find(
      (lang: any) => String(lang.id) === codeStr,
    );
    if (matchedById) return String(matchedById.id);
  }
  const codeLower = codeStr.toLowerCase();
  const language = languages.find(
    (lang: any) =>
      String(lang.id) === codeStr ||
      lang.language_code?.toLowerCase() === codeLower ||
      lang.code?.toLowerCase() === codeLower ||
      lang.name?.toLowerCase() === codeLower,
  );
  return language
    ? String(language.id)
    : !isNaN(codeStr as any)
      ? codeStr
      : null;
};

interface Prompt {
  id: string;
  text?: string;
  type?: string;
  subType?: string;
  isTurboDark?: boolean;
}

interface ToggleResult {
  action: "add" | "remove";
  prompt?: Prompt;
  prefix?: string;
}

const useSystemPrompt = (
  initialValue: boolean = false,
): [boolean, (checked: boolean, prefix?: string) => ToggleResult] => {
  const [isEnabled, setIsEnabled] = useState(initialValue);

  const toggleSystemPrompt = (
    checked: boolean,
    prefix: string = "system",
  ): ToggleResult => {
    setIsEnabled(checked);

    if (checked) {
      const newPrompt: Prompt = {
        text: "",
        type: undefined,
        id: `${prefix}-${Date.now()}`,
      };
      return { action: "add", prompt: newPrompt };
    } else {
      return { action: "remove", prefix };
    }
  };

  return [isEnabled, toggleSystemPrompt];
};

interface FormData {
  audioGroupId?: string;
  language?: string;
  WavFiles?: string[];
  overrides?: Record<string, string[]>;
  systemPrompts?: Prompt[];
  callVariables?: { field: string; value?: string }[];
  maxTriesTtsByLanguage?: Record<string, any>;
  [key: string]: any;
}

interface GlobalSettings {
  audioGroup?: { id: string | null; label: string | null };
  languages?: { code: string; name: string }[];
  callVariables?: { field: string; value?: string }[];
}

const getLanguageNameFromId = (
  languageIdOrCode: string | null,
  languagesData: any,
) => {
  if (!languageIdOrCode || !languagesData?.languages?.languages)
    return languageIdOrCode;
  const allLangs = languagesData.languages.languages;

  // First try to find by ID
  let language = allLangs.find(
    (lang: any) => String(lang.id) === String(languageIdOrCode),
  );

  // If not found, try by language_code (case-insensitive)
  if (!language) {
    language = allLangs.find(
      (lang: any) =>
        lang.language_code?.toLowerCase() ===
        String(languageIdOrCode).toLowerCase(),
    );
  }

  // If still not found, check if it's the code directly
  if (!language) {
    language = allLangs.find(
      (lang: any) =>
        lang.code?.toLowerCase() === String(languageIdOrCode).toLowerCase(),
    );
  }

  return language?.name || languageIdOrCode;
};

interface NoMatchSectionProps {
  formData: FormData;
  handleFormChange: (field: string, value: any) => void;
  fieldPrefix?: string;
  globalSettings?: GlobalSettings;
  wavFiles?: any[];
  flow_id?: string;
  overrideLang?: any;
  setOverrideLang?: any;
  removeOverride?: (lang: any, value: any) => void;
  workspace_id?: number;
}

const NoMatchSection: React.FC<NoMatchSectionProps> = ({
  formData,
  handleFormChange,
  fieldPrefix = "noMatch",
  globalSettings,
  overrideLang: propsOverrideLang,
  setOverrideLang: propsSetOverrideLang,
  removeOverride: propsRemoveOverride,
  workspace_id,
}: any) => {
  const [localOverrideLang, setLocalOverrideLang] = useState<string | null>(
    null,
  );

  const overrideLang =
    propsOverrideLang !== undefined ? propsOverrideLang : localOverrideLang;
  const setOverrideLang = propsSetOverrideLang || setLocalOverrideLang;

  const getFieldName = useCallback(
    (field: string) =>
      fieldPrefix
        ? `${fieldPrefix}${field.charAt(0).toUpperCase() + field.slice(1)}`
        : field,
    [fieldPrefix],
  );

  const removeOverride =
    propsRemoveOverride ||
    ((lang: string, file: string) => {
      const currentOverrides: Record<string, string[]> =
        formData?.overrides || formData?.[getFieldName("overrides")] || {};
      const updatedFiles = (currentOverrides[lang] || []).filter(
        (f: string) => f !== file,
      );

      const newOverrides = { ...currentOverrides };
      if (updatedFiles.length > 0) {
        newOverrides[lang] = updatedFiles;
      } else {
        delete newOverrides[lang];
      }

      handleFormChange(getFieldName("overrides"), newOverrides);
    });
  const audioGroup = globalSettings?.audioGroup || { id: null, label: null };

  const { data: languagesData } = useQuery(GET_LANGUAGES, {
    variables: { limit: 300 },
    fetchPolicy: "network-only",
    onError: (error) => {
      console.error("Failed to load languages:", error);
    },
  });

  const { data: systemAudioTypeData } = useQuery(GET_SYSTEM_AUDIO_TYPES, {
    fetchPolicy: "network-only",
    onError: (error) => {
      console.error("Failed to load system audio types:", error);
    },
  });

  // Moved getFieldName

  const getFieldValue = useCallback(
    (field: string) => formData?.[getFieldName(field)],
    [formData, getFieldName],
  );

  const addToOverrideLibrary = (file: string) => {
    if (file && !overrideLibraryFiles.includes(file)) {
      setOverrideLibraryFiles([...overrideLibraryFiles, file]);
    }
  };

  const getFileNameFromPath = (file: any) => {
    const parts = (file.file_path || "").split("/");
    return parts.length > 0 ? parts[parts.length - 1] : file.file_name;
  };
  const ttsFieldName = getFieldName("TtsByLanguage");
  const ttsData = formData?.[ttsFieldName];
  const ttsLanguages = useMemo(() => {
    if (ttsData) {
      return Object.keys(ttsData);
    }
    return ["en-US"];
  }, [ttsData]);

  const [currentLang, setCurrentLang] = useState(() => {
    const langValue = formData?.language;
    if (langValue && ttsLanguages.includes(langValue)) {
      return langValue;
    }
    return ttsLanguages[0] || "en-US";
  });

  const [libraryFiles, setLibraryFiles] = useState<any[]>([]);
  const [searchKey, setSearchKey] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [languageOptions, setLanguageOptions] = useState<any[]>([]);
  const [overrideLibraryFiles, setOverrideLibraryFiles] = useState<any[]>([]);
  const [isAnnounce, toggleAnnounce] = useSystemPrompt(false);
  const [isAnnounceOverride, toggleAnnounceOverride] = useSystemPrompt(false);
  const [activeTab, setActiveTab] = useState<string | null>(() => {
    const overrideKeys = Object.keys(getFieldValue("overrides") || {});
    return overrideKeys.length > 0 ? overrideKeys[0] : null;
  });
  const [languageDropdownValue, setLanguageDropdownValue] = useState<
    string | null
  >(null);

  const mainLanguageValue = getFieldValue("language");
  const languageIdForMain = useMemo(() => {
    const langs = languagesData?.languages?.languages || [];
    const targetLang =
      mainLanguageValue ||
      globalSettings?.languages?.[0]?.name ||
      globalSettings?.languages?.[0]?.code;
    return getLanguageIdFromCode(targetLang, langs);
  }, [languagesData, mainLanguageValue, globalSettings?.languages]);

  const languageIdForOverride = useMemo(() => {
    const langs = languagesData?.languages?.languages || [];
    return getLanguageIdFromCode(overrideLang, langs);
  }, [languagesData, overrideLang]);

  /* Removed saved session variables fetching via useQuery */

  const savedSessionVariables = useMemo(() => {
    const props = globalSettings?.callVariables || [];
    return props.map((p: any) => ({
      label: p.field,
      value: p.field,
    }));
  }, [globalSettings]);

  const systemAudioTypeOptions = useMemo(() => {
    const raw =
      systemAudioTypeData?.systemAudioTypes ||
      systemAudioTypeData?.getSystemAudioTypes ||
      [];
    const filtered = raw.filter(
      (item: any) =>
        !["collect_date", "collect_time", "collect_date_and_time"].includes(
          (item?.label || item?.format)?.toLowerCase(),
        ),
    );
    return dedupeSystemAudioTypes(filtered);
  }, [systemAudioTypeData]);

  const sensors = useSensors(useSensor(PointerSensor));

  const { data: allAudioFilesData, refetch: refetchMain } = useQuery(
    GET_ALL_AUDIO_FILES,
    {
      variables: {
        group_id: audioGroup.id || formData?.audioGroupId,
        language_id: languageIdForMain,
        workspace_id: workspace_id,
      },
      fetchPolicy: "network-only",
      skip: !languageIdForMain,
    },
  );

  const { data: overrideAudioFilesData, refetch: refetchOverride } = useQuery(
    GET_ALL_AUDIO_FILES,
    {
      variables: {
        group_id: audioGroup.id || formData?.audioGroupId,
        language_id: languageIdForOverride,
        workspace_id: workspace_id,
      },
      fetchPolicy: "network-only",
      skip: !languageIdForOverride,
    },
  );

  const audioPathMap = useMemo(() => {
    const map: Record<string, string> = {};

    const populateMap = (list: any[]) => {
      list.forEach((f: any) => {
        if (!f) return;
        const langId = f.language_id || f.language?.id;
        const fileName = getFileNameFromPath(f);

        if (f.file_name && langId !== undefined)
          map[`${f.file_name}-${String(langId)}`] = f.file_path;
        if (fileName && langId !== undefined)
          map[`${fileName}-${String(langId)}`] = f.file_path;
        if (f.file_name) map[f.file_name] = f.file_path;
        if (fileName) map[fileName] = f.file_path;
      });
    };

    const mainList =
      allAudioFilesData?.audioFiles?.audioFiles ||
      allAudioFilesData?.audioFiles?.list ||
      [];
    populateMap(mainList);

    const overrideList =
      overrideAudioFilesData?.audioFiles?.audioFiles ||
      overrideAudioFilesData?.audioFiles?.list ||
      [];
    populateMap(overrideList);

    return map;
  }, [allAudioFilesData, overrideAudioFilesData]);

  const getAudioPathForLabel = useCallback(
    (label: string, langIdOrCode: string | number | null) => {
      if (!label) return undefined;

      const langs = languagesData?.languages?.languages || [];
      const langId = langIdOrCode
        ? getLanguageIdFromCode(langIdOrCode, langs)
        : null;

      let path: string | undefined;

      if (langId) {
        path = audioPathMap[`${label}-${langId}`];
      }

      if (!path) {
        path = audioPathMap[label];
      }

      if (!path) {
        const foundEntry = Object.entries(audioPathMap).find(([k]) =>
          k.startsWith(`${label}-`),
        );
        if (foundEntry) path = foundEntry[1];
      }

      if (!path) return undefined;
      if (path.startsWith("http")) return path;

      let baseUrl =
        import.meta.env.VITE_API_BASE_URL || "http://localhost:3002";
      if (baseUrl.endsWith("/")) {
        baseUrl = baseUrl.slice(0, -1);
      }
      const cleanPath = path.startsWith("/") ? path : `/${path}`;
      return `${baseUrl}${cleanPath}`;
    },
    [audioPathMap, languagesData],
  );

  const overridesValue = getFieldValue("overrides");

  useEffect(() => {
    const overrideKeys = Object.keys(overridesValue || {});

    if (overrideKeys.length > 0 && !overrideLang) {
      const firstLang = overrideKeys[0];
      setOverrideLang?.(firstLang);

      refetchOverride({
        group_id: audioGroup.id || formData?.audioGroupId,
        language_id: firstLang,
        workspace_id,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overridesValue, overrideLang, audioGroup.id, workspace_id]);

  useEffect(() => {
    if (globalSettings?.languages) {
      const options = (globalSettings.languages || []).map((lang: any) => ({
        value: lang.name,
        label: lang.name,
        code: lang.code,
      }));
      setLanguageOptions(options);
    } else {
      setLanguageOptions([]);
    }
  }, [globalSettings]);

  useEffect(() => {
    if (ttsLanguages.length > 0 && !ttsLanguages.includes(currentLang)) {
      setCurrentLang(ttsLanguages[0]);
    }
  }, [ttsLanguages, currentLang]);

  const filteredWavFiles = useMemo(() => {
    if (!(audioGroup.id || formData?.audioGroupId)) return [];
    const mainList =
      allAudioFilesData?.audioFiles?.audioFiles ||
      allAudioFilesData?.audioFiles?.list;
    if (!mainList) return [];

    const currentWavFiles = getFieldValue("WavFiles") || [];
    const allSelectedFiles = [...libraryFiles, ...currentWavFiles];

    return mainList
      .map((file: any) => {
        return {
          label: file.file_name,
          value: file.file_name,
        };
      })
      .filter((option: any) => !allSelectedFiles.includes(option.value));
  }, [allAudioFilesData, libraryFiles, getFieldValue, audioGroup.id, formData?.audioGroupId]);

  const overrideFilteredWavFiles = useMemo(() => {
    if (!(audioGroup.id || formData?.audioGroupId)) return [];
    const overrideList =
      overrideAudioFilesData?.audioFiles?.audioFiles ||
      overrideAudioFilesData?.audioFiles?.list;
    if (!overrideList || !overrideLang) return [];

    const currentOverrides = getFieldValue("overrides") || {};
    const langOverrides = currentOverrides[overrideLang] || [];
    const allSelectedFiles = [...overrideLibraryFiles, ...langOverrides];

    return overrideList
      .map((file: any) => {
        return {
          label: file.file_name,
          value: file.file_name,
        };
      })
      .filter((option: any) => !allSelectedFiles.includes(option.value));
  }, [
    overrideLang,
    overrideLibraryFiles,
    getFieldValue,
    audioGroup.id,
    formData?.audioGroupId,
  ]);

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const currentFiles: any[] = getFieldValue("WavFiles") || [];
    const oldIndex = (currentFiles || []).findIndex(
      (f: any) => f === active?.id,
    );
    const newIndex = (currentFiles || []).findIndex((f: any) => f === over?.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      handleFormChange(
        getFieldName("WavFiles"),
        arrayMove(currentFiles, oldIndex, newIndex),
      );
    }
  };

  const handleOverrideDragEnd = (event: any, lang: string) => {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const currentOverrides: Record<string, any[]> = {
      ...(getFieldValue("overrides") || {}),
    };
    const langFiles = [...(currentOverrides[lang] || [])];

    const oldIndex = (langFiles || []).indexOf(active?.id);
    const newIndex = (langFiles || []).indexOf(over?.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const [movedItem] = langFiles.splice(oldIndex, 1);
      langFiles.splice(newIndex, 0, movedItem);

      handleFormChange(getFieldName("overrides"), {
        ...currentOverrides,
        [lang]: langFiles,
      });
    }
  };

  const handleDeleteWavFile = (fileToDelete: string) => {
    const currentFiles: any[] = getFieldValue("WavFiles") || [];
    const updatedFiles = currentFiles.filter((f: any) => f !== fileToDelete);
    handleFormChange(getFieldName("WavFiles"), updatedFiles);
  };

  const addToLibrary = (file: string) => {
    if (file && !libraryFiles.includes(file)) {
      setLibraryFiles([...libraryFiles, file]);
    }
  };

  const addNewLanguageTab = (langCode: string) => {
    if (!langCode) return;

    const currentnoMatchTtsByLanguage: Record<string, any> =
      formData?.noMatchTtsByLanguage || {};
    if (Object.keys(currentnoMatchTtsByLanguage || {}).includes(langCode)) {
      setCurrentLang(langCode);
      setLanguageDropdownValue(null);
      return;
    }

    const newnoMatchTtsByLanguage = {
      ...currentnoMatchTtsByLanguage,
      [langCode]: {
        text: "",
        speakingRate: 1,
        pitch: 0,
        volumeGainDb: 0,
        useSSML: false,
      },
    };

    handleFormChange(ttsFieldName, newnoMatchTtsByLanguage);
    setCurrentLang(langCode);
    setLanguageDropdownValue(null);
  };

  interface SortableItemProps {
    file: any;
    onDelete: (file: any) => void;
    isSystemPrompt?: boolean;
    displayText?: string;
    getAudioPathForLabel: (
      label: string,
      langId: string | number,
    ) => string | undefined;
    lang: string | number;
  }

  const SortableItem = ({
    file,
    onDelete,
    isSystemPrompt = false,
    displayText,
    getAudioPathForLabel,
    lang,
  }: SortableItemProps) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: file });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
    };

    const className = isDragging
      ? "prompt-sortable-item prompt-sortable-item-dragging"
      : "prompt-sortable-item";

    return (
      <div ref={setNodeRef} style={style} className={className}>
        <div className="prompt-sortable-content">
          <MdOutlineDragIndicator
            {...listeners}
            {...attributes}
            className="prompt-drag-handle"
          />
          {!isSystemPrompt && (
            <audio
              key={getAudioPathForLabel(file, lang) || "no-audio"}
              controls
              src={getAudioPathForLabel(file, lang)}
              className="prompt-audio-player"
            />
          )}
        </div>
        <Text className="prompt-sortable-text prompt-flex-1">
          {displayText}
        </Text>
        <Button
          type="text"
          icon={<RiDeleteBin5Line className="prompt-delete-icon" />}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(file);
          }}
        />
      </div>
    );
  };

  const OverrideSortableItem = ({
    file,
    lang,
    onDelete,
    displayText,
    getAudioPathForLabel,
    isSystemPrompt = false,
  }: any) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: file });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
    };

    const className = isDragging
      ? "prompt-sortable-item-override prompt-sortable-item-override-dragging"
      : "prompt-sortable-item-override";

    return (
      <div ref={setNodeRef} style={style} className={className}>
        <div className="prompt-sortable-content">
          <MdOutlineDragIndicator
            {...listeners}
            {...attributes}
            className="prompt-drag-handle"
          />
          {!isSystemPrompt && (
            <audio
              key={getAudioPathForLabel(file, lang) || "no-audio"}
              controls
              src={getAudioPathForLabel(file, lang)}
              className="prompt-audio-player"
            />
          )}
        </div>
        <Text className="prompt-sortable-text prompt-flex-1">
          {displayText}
        </Text>
        <Space>
          <Button
            type="text"
            icon={<RiDeleteBin5Line className="prompt-delete-icon" />}
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(file);
            }}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </Space>
      </div>
    );
  };

  return (
    <>
      {/* Language Selector */}
      {formData.noMatchType === "wav" && (
        <div className="prompt-section-container prompt-section-container-top">
          <CustomSelect
            label="Language"
            value={
              getLanguageNameFromId(getFieldValue("language"), languagesData) ||
              undefined
            }
            placeholder="-- Select Language --"
            onChange={(val: any) => {
              const langId = getLanguageIdFromCode(
                val,
                languagesData?.languages?.languages,
              );
              handleFormChange(getFieldName("language"), langId);
              handleFormChange(getFieldName("WavFiles"), []);
              setLibraryFiles([]);
              setCurrentLang(String(langId));
              refetchMain({
                group_id: audioGroup.id || formData?.audioGroupId,
                language_id: langId,
                workspace_id,
              });
            }}
            options={languageOptions
              .filter(
                (lang) =>
                  !Object.keys(getFieldValue("overrides") || {}).includes(
                    lang.value,
                  ),
              )
              .map((lang) => ({
                label: lang.label,
                value: lang.value,
              }))}
            className="prompt-full-width-select mt-6"
            labelClassName="font-normal"
          />
        </div>
      )}

      {/* WAV Mode */}
      {formData.noMatchType === "wav" && (
        <div className="prompt-section-container">
          {/* Search Library */}
          <div className="prompt-margin-bottom">
            <div className="prompt-flex-space-between">
              <Text>
                Search Library{" "}
                {getFieldValue("language") &&
                  `(${
                    getLanguageNameFromId(
                      getFieldValue("language"),
                      languagesData,
                    ) || "Unknown"
                  })`}
              </Text>
              <Checkbox
                checked={isAnnounce}
                onChange={(e) => {
                  const newValue = e.target.checked;
                  const result: any = toggleAnnounce(newValue, "system");
                  if (result.action === "add" && result.prompt) {
                    handleFormChange("systemPrompts", [
                      ...(formData?.systemPrompts || []),
                      result.prompt,
                    ]);
                    setLibraryFiles([...libraryFiles, result.prompt.id]);
                  } else {
                    handleFormChange(
                      "systemPrompts",
                      (formData?.systemPrompts || []).filter(
                        (p: { id: string }) => !p.id.startsWith(result.prefix),
                      ),
                    );
                    setLibraryFiles(
                      libraryFiles.filter(
                        (id: string) => !id.startsWith(result.prefix),
                      ),
                    );
                  }
                }}
              >
                System Prompt
              </Checkbox>
            </div>

            <CustomSelect
              key={searchKey}
              showSearch
              placeholder="Search WAV..."
              className="prompt-full-width-select"
              value={undefined}
              onChange={(val: any) => {
                if (val) addToLibrary(val);
                setSearchKey((prev) => prev + 1);
              }}
              options={filteredWavFiles.map((f: any) => ({
                label: formatFileName(f.label),
                value: f.value,
              }))}
            />
          </div>

          {/* Library Files */}
          {libraryFiles?.length > 0 && (
            <div className="prompt-margin-bottom">
              <Text strong className="prompt-section-title">
                Library Files
              </Text>
              {libraryFiles?.map((fileId: any) => {
                const sysPrompt =
                  (formData?.systemPrompts || []).find(
                    (p: any) => p.id === fileId,
                  ) ||
                  (fileId.startsWith("system-")
                    ? { id: fileId, text: "", type: "" }
                    : undefined);
                const isSystemPrompt = !!sysPrompt;

                return (
                  <div key={fileId} className="prompt-library-item">
                    {isSystemPrompt ? (
                      <>
                        {/* System Prompt Row */}
                        <Row
                          align="middle"
                          gutter={8}
                          className="prompt-row-margin"
                        >
                          <Col flex="auto" className="prompt-flex-gap">
                            <div className="flex w-full gap-2">
                              <div className="w-[70%]">
                                <CustomSelect
                                  placeholder="Select Session Property"
                                  value={sysPrompt.text || undefined}
                                  onChange={(value: any) => {
                                    const updated = (
                                      formData?.systemPrompts || []
                                    ).map((p: any) =>
                                      p.id === fileId
                                        ? { ...p, text: value }
                                        : p,
                                    );
                                    handleFormChange("systemPrompts", updated);
                                  }}
                                  showSearch
                                  options={savedSessionVariables.map(
                                    (prop: any) => ({
                                      value: prop.value,
                                      label: prop.label,
                                    }),
                                  )}
                                />
                              </div>
                              <div className="w-[30%]">
                                <CustomSelect
                                  placeholder="Select format"
                                  value={sysPrompt.type || undefined}
                                  onChange={(val: any) => {
                                    const updated = (
                                      formData?.systemPrompts || []
                                    ).map((p: any) =>
                                      p.id === fileId
                                        ? {
                                            ...p,
                                            type: val,
                                            subType: undefined,
                                          }
                                        : p,
                                    );
                                    handleFormChange("systemPrompts", updated);
                                  }}
                                  options={
                                    systemAudioTypeOptions?.map((opt) => ({
                                      label: opt.label,
                                      value: opt.label,
                                    })) || []
                                  }
                                />
                              </div>
                            </div>
                          </Col>
                        </Row>

                        {sysPrompt.type && (
                          <Row gutter={8} align="middle">
                            <Col flex="auto">
                              <CustomSelect
                                placeholder="Select subtype"
                                className="prompt-full-width-select"
                                value={sysPrompt.subType}
                                onChange={(val: any) => {
                                  const updated = (
                                    formData?.systemPrompts || []
                                  ).map((p: any) =>
                                    p.id === fileId
                                      ? { ...p, subType: val }
                                      : p,
                                  );
                                  handleFormChange("systemPrompts", updated);
                                }}
                                options={
                                  systemAudioTypeOptions
                                    ?.find(
                                      (opt) => opt.label === sysPrompt.type,
                                    )
                                    ?.configs?.map((opt: any) => ({
                                      label: opt.type,
                                      value: opt.type,
                                    })) || []
                                }
                              />
                            </Col>
                            <Col>
                              <Space>
                                <Button
                                  type="primary"
                                  icon={<PlusOutlined />}
                                  size="small"
                                  className="prompt-plus-button"
                                  onClick={() => {
                                    if (
                                      !(
                                        getFieldValue("WavFiles") || []
                                      ).includes(fileId)
                                    ) {
                                      handleFormChange(
                                        getFieldName("WavFiles"),
                                        [
                                          ...(getFieldValue("WavFiles") || []),
                                          fileId,
                                        ],
                                      );
                                      setLibraryFiles(
                                        libraryFiles.filter(
                                          (f) => f !== fileId,
                                        ),
                                      );
                                      toggleAnnounce(false, "system");
                                    }
                                  }}
                                />
                                <Button
                                  type="text"
                                  icon={
                                    <RiDeleteBin5Line className="prompt-delete-icon" />
                                  }
                                  size="small"
                                  onClick={() => {
                                    handleFormChange(
                                      "systemPrompts",
                                      (formData?.systemPrompts || []).filter(
                                        (p: any) => p.id !== fileId,
                                      ),
                                    );
                                    setLibraryFiles(
                                      libraryFiles.filter((f) => f !== fileId),
                                    );
                                    toggleAnnounce(false, "system");
                                  }}
                                />
                              </Space>
                            </Col>
                          </Row>
                        )}
                      </>
                    ) : (
                      // Normal WAV File
                      <Row align="middle" gutter={8} justify="space-between">
                        <Col flex="auto">
                          <Text>{formatFileName(fileId)}</Text>
                        </Col>
                        <Col>
                          <Space>
                            <audio
                              key={
                                getAudioPathForLabel(
                                  fileId as any,
                                  languageIdForMain,
                                ) || "no-audio"
                              }
                              controls
                              src={
                                getAudioPathForLabel(
                                  fileId as any,
                                  languageIdForMain,
                                ) || undefined
                              }
                              className="prompt-audio-player"
                            />
                            <Button
                              type="primary"
                              icon={<PlusOutlined />}
                              size="small"
                              className="prompt-plus-button"
                              onClick={() => {
                                if (
                                  !(getFieldValue("WavFiles") || []).includes(
                                    fileId,
                                  )
                                ) {
                                  handleFormChange(getFieldName("WavFiles"), [
                                    ...(getFieldValue("WavFiles") || []),
                                    fileId,
                                  ]);
                                  setLibraryFiles(
                                    libraryFiles.filter((f) => f !== fileId),
                                  );
                                }
                              }}
                            />
                            <Button
                              type="text"
                              icon={
                                <RiDeleteBin5Line className="prompt-delete-icon" />
                              }
                              size="small"
                              onClick={() => {
                                setLibraryFiles(
                                  libraryFiles.filter((f) => f !== fileId),
                                );
                              }}
                            />
                          </Space>
                        </Col>
                      </Row>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Selected Files */}
          {(getFieldValue("WavFiles") || []).length > 0 && (
            <div className="prompt-margin-bottom">
              <Text strong className="prompt-section-title">
                Selected Files (Playlist) - Drag to reorder
              </Text>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={getFieldValue("WavFiles")}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="prompt-tab-content">
                    {(getFieldValue("WavFiles") || [])?.map((file: any) => {
                      const sysPrompt =
                        (formData?.systemPrompts || []).find(
                          (p: any) => p.id === file,
                        ) ||
                        (file.startsWith("system-")
                          ? { id: file, text: "", type: "" }
                          : undefined);
                      const isSystemPrompt = !!sysPrompt;
                      const displayText = sysPrompt
                        ? `${sysPrompt.text}${
                            sysPrompt.type ? ` (${sysPrompt.type})` : ""
                          }`
                        : formatFileName(file);

                      return (
                        <SortableItem
                          key={file}
                          file={file}
                          onDelete={handleDeleteWavFile}
                          lang={String(languageIdForMain)}
                          getAudioPathForLabel={getAudioPathForLabel}
                          isSystemPrompt={isSystemPrompt}
                          displayText={displayText}
                        />
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          )}

          <div
            className="prompt-flex-align-center"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "15px",
              marginTop: "15px",
            }}
          >
            <Switch
              checked={getFieldValue("applyToAllLanguages") !== false}
              onChange={(checked) =>
                handleFormChange(getFieldName("applyToAllLanguages"), checked)
              }
              className="prompt-switch"
            />
            <Text>Use this playlist for all languages (default)</Text>
          </div>
          <Text type="secondary" className="prompt-text-secondary">
            Turn off to define per-language overrides below
          </Text>

          {/* Overrides */}
          {getFieldValue("applyToAllLanguages") === false && (
            <div>
              <Text strong className="prompt-section-title">
                Overrides
              </Text>

              {/* Language Selection */}
              <div className="prompt-margin-bottom">
                <CustomSelect
                  label="Language"
                  value={
                    getLanguageNameFromId(overrideLang, languagesData) ||
                    undefined
                  }
                  placeholder="-- Select Language --"
                  onChange={(val: any) => {
                    const langId = getLanguageIdFromCode(
                      val,
                      languagesData?.languages?.languages,
                    );
                    setOverrideLang(langId);
                    refetchOverride({
                      group_id: audioGroup.id || formData?.audioGroupId,
                      language_id: langId,
                    });
                  }}
                  className="prompt-full-width-select mt-6 mb-5"
                  labelClassName="font-normal"
                  options={languageOptions
                    .filter(
                      (lang) =>
                        lang.value !==
                          getLanguageNameFromId(
                            getFieldValue("language"),
                            languagesData,
                          ) &&
                        !Object.keys(getFieldValue("overrides") || {}).includes(
                          getLanguageIdFromCode(
                            lang.value,
                            languagesData?.languages?.languages,
                          ) || "",
                        ),
                    )
                    .map((lang) => ({
                      label: lang.label,
                      value: lang.value,
                    }))}
                />
              </div>

              {/* Search Library for Overrides */}
              {overrideLang && (
                <>
                  <div className="prompt-margin-bottom">
                    <div className="prompt-flex-space-between">
                      <Text>
                        Search Library{" "}
                        {`(${
                          getLanguageNameFromId(overrideLang, languagesData) ||
                          "Unknown"
                        })`}
                      </Text>

                      {/* System Prompt Checkbox for Overrides */}
                      <Checkbox
                        checked={isAnnounceOverride}
                        onChange={(e) => {
                          const newValue = e.target.checked;
                          const result: any = toggleAnnounceOverride(
                            newValue,
                            "system-override",
                          );
                          if (result.action === "add" && result.prompt) {
                            handleFormChange("systemPrompts", [
                              ...(formData.systemPrompts || []),
                              result.prompt,
                            ]);
                            setOverrideLibraryFiles((prev) => [
                              ...prev,
                              result.prompt?.id,
                            ]);
                          } else {
                            handleFormChange(
                              "systemPrompts",
                              (formData.systemPrompts || []).filter(
                                (p: any) => !p.id.startsWith(result?.prefix),
                              ),
                            );
                            setOverrideLibraryFiles(
                              overrideLibraryFiles.filter(
                                (id) => !id.startsWith(result.prefix),
                              ),
                            );
                          }
                        }}
                      >
                        System Prompt
                      </Checkbox>
                    </div>

                    <CustomSelect
                      key={`override-search-${searchKey}`}
                      showSearch
                      placeholder="Search WAV..."
                      className="prompt-full-width-select"
                      value={undefined}
                      onChange={(val: any) => {
                        if (val) addToOverrideLibrary(val);
                        setSearchKey((prev) => prev + 1);
                      }}
                      options={overrideFilteredWavFiles}
                    />
                  </div>

                  {/* Library Files for Overrides */}
                  {overrideLibraryFiles?.length > 0 && (
                    <div className="prompt-margin-bottom">
                      <Text strong className="prompt-section-title">
                        Library Files
                      </Text>

                      {overrideLibraryFiles?.map((fileId: any) => {
                        const sysPrompt =
                          (formData.systemPrompts || []).find(
                            (p: any) => p.id === fileId,
                          ) ||
                          (fileId.startsWith("system-override-")
                            ? { id: fileId, text: "", type: undefined }
                            : undefined);
                        const isSystemPrompt = !!sysPrompt;

                        return (
                          <div key={fileId} className="prompt-library-item">
                            {isSystemPrompt ? (
                              <>
                                <Row
                                  align="middle"
                                  gutter={8}
                                  className="prompt-row-margin"
                                >
                                  <Col flex="auto" className="prompt-flex-gap">
                                    <div className="flex w-full gap-2">
                                      <div className="w-[70%]">
                                        <CustomSelect
                                          placeholder="Select Session Property"
                                          value={sysPrompt.text || undefined}
                                          onChange={(value: any) => {
                                            const updated = (
                                              formData.systemPrompts || []
                                            ).map((p: any) =>
                                              p.id === fileId
                                                ? { ...p, text: value }
                                                : p,
                                            );
                                            handleFormChange(
                                              "systemPrompts",
                                              updated,
                                            );
                                          }}
                                          showSearch
                                          options={savedSessionVariables.map(
                                            (prop: any) => ({
                                              value: prop.value,
                                              label: prop.label,
                                            }),
                                          )}
                                        />
                                      </div>
                                      <div className="w-[30%]">
                                        <CustomSelect
                                          placeholder="Select format"
                                          value={sysPrompt.type || undefined}
                                          onChange={(val: any) => {
                                            const updated = (
                                              formData.systemPrompts || []
                                            ).map((p: any) =>
                                              p.id === fileId
                                                ? {
                                                    ...p,
                                                    type: val,
                                                    subType: undefined,
                                                  }
                                                : p,
                                            );
                                            handleFormChange(
                                              "systemPrompts",
                                              updated,
                                            );
                                          }}
                                          options={
                                            systemAudioTypeOptions?.map(
                                              (opt) => ({
                                                label: opt.label,
                                                value: opt.label,
                                              }),
                                            ) || []
                                          }
                                        />
                                      </div>
                                    </div>
                                  </Col>
                                </Row>

                                {sysPrompt.type && (
                                  <Row gutter={8} align="middle">
                                    <Col flex="auto">
                                      <CustomSelect
                                        placeholder="Select subtype"
                                        className="prompt-full-width-select"
                                        value={sysPrompt.subType}
                                        onChange={(val: any) => {
                                          const updated = (
                                            formData.systemPrompts || []
                                          ).map((p: any) =>
                                            p.id === fileId
                                              ? { ...p, subType: val }
                                              : p,
                                          );
                                          handleFormChange(
                                            "systemPrompts",
                                            updated,
                                          );
                                        }}
                                        options={
                                          systemAudioTypeOptions
                                            ?.find(
                                              (opt) =>
                                                opt.label === sysPrompt.type,
                                            )
                                            ?.configs?.map((opt: any) => ({
                                              label: opt.type,
                                              value: opt.type,
                                            })) || []
                                        }
                                      />
                                    </Col>
                                    <Col>
                                      <Space>
                                        <Button
                                          type="primary"
                                          icon={<PlusOutlined />}
                                          size="small"
                                          className="prompt-plus-button"
                                          onClick={() => {
                                            if (overrideLang) {
                                              const currentOverrides =
                                                getFieldValue("overrides") ||
                                                {};
                                              const langOverrides =
                                                currentOverrides[
                                                  overrideLang
                                                ] || [];

                                              if (
                                                !langOverrides.includes(fileId)
                                              ) {
                                                handleFormChange(
                                                  getFieldName("overrides"),
                                                  {
                                                    ...currentOverrides,
                                                    [overrideLang]: [
                                                      ...langOverrides,
                                                      fileId,
                                                    ],
                                                  },
                                                );
                                                setOverrideLibraryFiles(
                                                  overrideLibraryFiles.filter(
                                                    (f) => f !== fileId,
                                                  ),
                                                );
                                                toggleAnnounceOverride(
                                                  false,
                                                  "system-override",
                                                );
                                              }
                                            }
                                          }}
                                        />
                                        <Button
                                          type="text"
                                          icon={
                                            <RiDeleteBin5Line className="prompt-delete-icon" />
                                          }
                                          size="small"
                                          onClick={() => {
                                            handleFormChange(
                                              "systemPrompts",
                                              (
                                                formData.systemPrompts || []
                                              ).filter(
                                                (p: any) => p.id !== fileId,
                                              ),
                                            );
                                            setOverrideLibraryFiles(
                                              overrideLibraryFiles.filter(
                                                (f) => f !== fileId,
                                              ),
                                            );
                                            toggleAnnounceOverride(
                                              false,
                                              "system-override",
                                            );
                                          }}
                                        />
                                      </Space>
                                    </Col>
                                  </Row>
                                )}
                              </>
                            ) : (
                              // Normal WAV for Overrides
                              <Row
                                align="middle"
                                gutter={8}
                                justify="space-between"
                              >
                                <Col flex="auto">
                                  <Text>{formatFileName(fileId)}</Text>
                                </Col>
                                <Col>
                                  <Space>
                                    <audio
                                      key={
                                        getAudioPathForLabel(
                                          fileId as any,
                                          overrideLang,
                                        ) || "no-audio"
                                      }
                                      controls
                                      src={
                                        getAudioPathForLabel(
                                          fileId as any,
                                          overrideLang,
                                        ) || undefined
                                      }
                                      className="prompt-audio-player"
                                    />
                                    <Button
                                      type="primary"
                                      icon={<PlusOutlined />}
                                      size="small"
                                      className="prompt-plus-button"
                                      onClick={() => {
                                        if (overrideLang) {
                                          const currentOverrides =
                                            getFieldValue("overrides") || {};
                                          const langOverrides =
                                            currentOverrides[overrideLang] ||
                                            [];

                                          if (!langOverrides.includes(fileId)) {
                                            handleFormChange(
                                              getFieldName("overrides"),
                                              {
                                                ...currentOverrides,
                                                [overrideLang]: [
                                                  ...langOverrides,
                                                  fileId,
                                                ],
                                              },
                                            );
                                            setOverrideLibraryFiles(
                                              overrideLibraryFiles.filter(
                                                (f) => f !== fileId,
                                              ),
                                            );
                                          }
                                        }
                                      }}
                                    />
                                    <Button
                                      type="text"
                                      icon={
                                        <RiDeleteBin5Line className="prompt-delete-icon" />
                                      }
                                      size="small"
                                      onClick={() => {
                                        setOverrideLibraryFiles(
                                          overrideLibraryFiles.filter(
                                            (f) => f !== fileId,
                                          ),
                                        );
                                      }}
                                    />
                                  </Space>
                                </Col>
                              </Row>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* Selected Files for Overrides */}
              {Object.keys(getFieldValue("overrides") || {}).length > 0 && (
                <div className="prompt-margin-bottom">
                  <Text strong className="prompt-section-title">
                    Selected Override Files - Drag to reorder
                  </Text>

                  <Tabs
                    activeKey={
                      activeTab ||
                      Object.keys(getFieldValue("overrides") || {})[0]
                    }
                    onChange={setActiveTab}
                  >
                    {Object.entries(getFieldValue("overrides") || {})?.map(
                      ([lang, files]) => {
                        const languageName =
                          getLanguageNameFromId(lang, languagesData) ||
                          "Unknown";
                        return (
                          <Tabs.TabPane key={lang} tab={`${languageName}`}>
                            <DndContext
                              sensors={sensors}
                              collisionDetection={closestCenter}
                              onDragEnd={(event) =>
                                handleOverrideDragEnd(event, lang)
                              }
                            >
                              <SortableContext
                                items={files as any}
                                strategy={verticalListSortingStrategy}
                              >
                                <div className="prompt-tab-content">
                                  {(files as string[])?.map((file) => {
                                    const sysPrompt =
                                      (formData.systemPrompts || []).find(
                                        (p: any) => p.id === file,
                                      ) ||
                                      (file.startsWith("system-override-")
                                        ? { id: file, text: "", type: "" }
                                        : undefined);
                                    const isSystemPrompt = !!sysPrompt;

                                    const displayText = sysPrompt
                                      ? `${sysPrompt.text || "Unnamed"}${
                                          sysPrompt.type
                                            ? ` (${sysPrompt.type})`
                                            : ""
                                        }`
                                      : formatFileName(file);
                                    return (
                                      <OverrideSortableItem
                                        key={file}
                                        file={file}
                                        displayText={displayText}
                                        lang={lang}
                                        onDelete={() =>
                                          removeOverride(lang, file)
                                        }
                                        isSystemPrompt={isSystemPrompt}
                                        getAudioPathForLabel={
                                          getAudioPathForLabel as any
                                        }
                                      />
                                    );
                                  })}
                                </div>
                              </SortableContext>
                            </DndContext>
                          </Tabs.TabPane>
                        );
                      },
                    )}
                  </Tabs>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TTS Mode */}
      {getFieldValue("Type") === "tts" && (
        <div className="prompt-section-container">
          <div className="prompt-margin-bottom">
            <Text strong className="prompt-section-title">
              Language
            </Text>
            <div className="prompt-flex-gap">
              <CustomSelect
                placeholder="Select language to enter text"
                className="prompt-flex-1"
                value={languageDropdownValue || undefined}
                onChange={addNewLanguageTab}
                options={languageOptions
                  ?.filter(
                    (lang) => !(ttsLanguages || []).includes(lang?.value),
                  )
                  .map((lang) => ({
                    label: lang.label,
                    value: lang.value,
                  }))}
              />
            </div>
          </div>

          {/* TTS Tabs */}
          {formData.noMatchTtsByLanguage &&
          Object.keys(formData.noMatchTtsByLanguage).length > 0 ? (
            <>
              <Tabs
                activeKey={currentLang}
                onChange={(lang) => {
                  setCurrentLang(lang);
                  handleFormChange(getFieldName("language"), lang);
                }}
              >
                {(
                  Object.keys(formData.noMatchTtsByLanguage || {}) as string[]
                ).map((lang: string) => {
                  const tts = (formData?.noMatchTtsByLanguage?.[lang] ||
                    {}) as any;
                  const updateTTSField = (field: string, value: any) => {
                    const updated = {
                      ...formData.noMatchTtsByLanguage,
                      [lang]: { ...tts, [field]: value },
                    };
                    handleFormChange(ttsFieldName, updated);
                    sessionStorage.setItem(
                      "noMatchTtsByLanguage",
                      JSON.stringify(updated),
                    );
                  };
                  const getLanguageLabel = (code: string) =>
                    (languageOptions as any[]).find(
                      (l: any) => l.value === code,
                    )?.label || code;
                  return (
                    <Tabs.TabPane tab={getLanguageLabel(lang)} key={lang}>
                      <div className="prompt-margin-bottom">
                        <Text strong className="prompt-section-title">
                          Text for {getLanguageLabel(lang)}
                        </Text>
                        <CustomInput
                          type="textarea"
                          rows={4}
                          placeholder={`Type your TTS message for ${getLanguageLabel(
                            lang,
                          )}...`}
                          value={(tts as any).text || ""}
                          onChange={(e: any) =>
                            updateTTSField("text", e.target.value)
                          }
                          className="prompt-margin-bottom"
                        />
                      </div>
                      <div className="prompt-tts-controls">
                        <Title level={5} className="prompt-tts-control-title">
                          Voice Controls - {getLanguageLabel(lang)}
                        </Title>
                        <div className="prompt-margin-bottom">
                          <Text strong>
                            Speaking Rate: {tts.speakingRate ?? 1}x
                          </Text>
                          <Slider
                            min={0.5}
                            max={2}
                            step={0.1}
                            value={(tts as any).speakingRate ?? 1}
                            onChange={(v) => updateTTSField("speakingRate", v)}
                          />
                        </div>
                        <div className="prompt-margin-bottom">
                          <Text strong>Pitch: {tts.pitch ?? 0} st</Text>
                          <Slider
                            min={-10}
                            max={10}
                            step={1}
                            value={(tts as any).pitch ?? 0}
                            onChange={(v) => updateTTSField("pitch", v)}
                          />
                        </div>
                        <div className="prompt-margin-bottom">
                          <Text strong>
                            Volume Gain: {tts.volumeGainDb ?? 0} dB
                          </Text>
                          <Slider
                            min={-10}
                            max={10}
                            step={1}
                            value={(tts as any).volumeGainDb ?? 0}
                            onChange={(v) => updateTTSField("volumeGainDb", v)}
                          />
                        </div>
                        <div className="prompt-tts-switch-container">
                          <Text strong className="prompt-text-14">
                            Use SSML
                          </Text>
                          <Switch
                            checked={!!tts.useSSML}
                            onChange={(v) => updateTTSField("useSSML", v)}
                          />
                        </div>
                      </div>
                    </Tabs.TabPane>
                  );
                })}
              </Tabs>

              <div className="prompt-save-button-container">
                <Button
                  type="primary"
                  onClick={() => {
                    const ttsValues = Object.values(
                      (formData.noMatchTtsByLanguage || {}) as Record<
                        string,
                        any
                      >,
                    );
                    const count = ttsValues.filter(
                      (tts: any) => tts.text && tts.text.trim() !== "",
                    ).length;
                    setSavedCount(count);
                  }}
                  disabled={
                    Object.keys(formData.noMatchTtsByLanguage || {}).length ===
                    0
                  }
                >
                  {(() => {
                    const total = Object.keys(
                      formData.noMatchTtsByLanguage || {},
                    ).length;
                    return total > 0
                      ? `Saved ${savedCount} of ${total}`
                      : "Save All TTS Configurations";
                  })()}
                </Button>
              </div>
            </>
          ) : (
            <div className="prompt-empty-state">
              <Text type="secondary" className="prompt-text-secondary-color">
                No language tabs available. Please add a language using the
                dropdown above.
              </Text>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default NoMatchSection;
