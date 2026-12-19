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
  Checkbox,
  Space,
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

const { Text, Title } = Typography;

interface FormData {
  audioGroupId?: string;
  language?: string;
  WavFiles?: string[];
  overrides?: Record<string, string[]>;
  systemPrompts?: Prompt[];
  callVariables?: { field: string; value?: string }[];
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

interface MaxTriesSectionProps {
  formData: FormData;
  handleFormChange: (field: string, value: any) => void;
  fieldPrefix?: string;
  globalSettings?: GlobalSettings;
  flow_id?: string;
  wavFiles?: any[];
  overrideLang?: any;
  setOverrideLang?: any;
  overrideFile?: any;
  setOverrideFile?: any;
  addOverride?: () => void;
  removeOverride?: (lang: any, value: any) => void;
  isTurboDark?: boolean;
  workspace_id?: number;
}

const MaxTriesSection: React.FC<MaxTriesSectionProps> = ({
  formData,
  handleFormChange,
  fieldPrefix = "maxTries",
  globalSettings,
  workspace_id,
}) => {
  const audioGroup = globalSettings?.audioGroup || { id: null, label: null };

  const getFieldName = useCallback(
    (field: string) =>
      fieldPrefix
        ? `${fieldPrefix}${field.charAt(0).toUpperCase() + field.slice(1)}`
        : field,
    [fieldPrefix],
  );

  const getFieldValue = useCallback(
    (field: string) => formData?.[getFieldName(field)],
    [formData, getFieldName],
  );
  const ttsFieldName = getFieldName("TtsByLanguage");
  const sensors = useSensors(useSensor(PointerSensor));

  // const getLanguageCode = (languageIdOrCode: string | number) => {
  //   if (!languageIdOrCode || !languagesData?.languages?.languages) return null;
  //   if (
  //     typeof languageIdOrCode === 'string' &&
  //     languageIdOrCode.includes('-')
  //   ) {
  //     return languageIdOrCode;
  //   }
  //   const language = (languagesData.languages.languages as any[]).find(
  //     (lang: any) => String(lang.id) === String(languageIdOrCode)
  //   );

  //   return language?.language_code || null;
  // };

  const [libraryFiles, setLibraryFiles] = useState<any[]>([]);
  const [searchKey, setSearchKey] = useState(0);
  const [savedCount, setSavedCount] = useState(0);

  const { data: languagesData } = useQuery(GET_LANGUAGES, {
    variables: { limit: 300 },
    fetchPolicy: "network-only",
    onError: (error) => {
      console.error("Failed to load languages:", error);
    },
  });

  const mainLanguageValue = getFieldValue("language");
  const languageIdForMain = useMemo(() => {
    const langs = languagesData?.languages?.languages || [];
    const targetLang =
      mainLanguageValue ||
      globalSettings?.languages?.[0]?.name ||
      globalSettings?.languages?.[0]?.code;
    return getLanguageIdFromCode(targetLang, langs);
  }, [languagesData, mainLanguageValue, globalSettings?.languages]);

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

  const [overrideLang, setOverrideLang] = useState<string | null>(null);
  const [overrideLibraryFiles, setOverrideLibraryFiles] = useState<any[]>([]);

  const overridesValue = getFieldValue("overrides");

  useEffect(() => {
    const keys = Object.keys(overridesValue || {});
    if (keys.length > 0 && !overrideLang) {
      setOverrideLang(keys[0]);
    }
  }, [overridesValue, overrideLang]);

  const languageIdForOverride = useMemo(() => {
    const langs = languagesData?.languages?.languages || [];
    return getLanguageIdFromCode(overrideLang as string, langs);
  }, [languagesData, overrideLang]);

  const getLanguageName = (id: string | null) =>
    getLanguageNameFromId(id, languagesData);

  const { data: overrideAudioFilesData, refetch: refetchOverride } = useQuery(
    GET_ALL_AUDIO_FILES,
    {
      variables: {
        group_id: audioGroup.id || formData.audioGroupId,
        language_id: languageIdForOverride,
        workspace_id: workspace_id,
      },
      fetchPolicy: "network-only",
      skip: !languageIdForOverride,
    },
  );

  const getFileNameFromPath = (file: any) => {
    const parts = (file.file_path || "").split("/");
    return parts.length > 0 ? parts[parts.length - 1] : file.file_name;
  };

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

  const audioLabelMap = useMemo(() => {
    const map: Record<string, string> = {};

    const mainList =
      allAudioFilesData?.audioFiles?.audioFiles ||
      allAudioFilesData?.audioFiles?.list ||
      [];
    mainList.forEach((f: any) => {
      const fileName = getFileNameFromPath(f);
      map[fileName] = f.file_name;
    });

    const overrideList =
      overrideAudioFilesData?.audioFiles?.audioFiles ||
      overrideAudioFilesData?.audioFiles?.list ||
      [];
    overrideList.forEach((f: any) => {
      const fileName = getFileNameFromPath(f);
      map[fileName] = f.file_name;
    });

    return map;
  }, [allAudioFilesData, overrideAudioFilesData]);

  const getAudioPathForLabel = (
    label: string,
    langIdOrCode: string | number | null,
  ) => {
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

    let baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:3002";
    if (baseUrl.endsWith("/")) {
      baseUrl = baseUrl.slice(0, -1);
    }
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    return `${baseUrl}${cleanPath}`;
  };

  const { data: systemAudioTypeData } = useQuery(GET_SYSTEM_AUDIO_TYPES, {
    fetchPolicy: "network-only",
  });

  /* Removed saved session variables fetching via useQuery */

  const savedSessionVariables = useMemo(() => {
    const props = globalSettings?.callVariables || [];
    return props.map((p: any) => ({
      label: p.field,
      value: p.field,
    }));
  }, [globalSettings]);

  const systemAudioTypeOptions: any = useMemo(() => {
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
  }, [allAudioFilesData, getFieldValue, libraryFiles, audioGroup.id, formData?.audioGroupId]);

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
    getFieldValue,
    overrideLibraryFiles,
    audioGroup.id,
    formData?.audioGroupId,
  ]);

  const addToOverrideLibrary = (file: any) => {
    if (file && !overrideLibraryFiles.includes(file)) {
      setOverrideLibraryFiles([...overrideLibraryFiles, file]);
    }
  };
  const ttsData = formData?.[ttsFieldName];
  const ttsLanguages = useMemo(() => {
    if (ttsData) {
      return Object.keys(ttsData);
    }
    return ["en-US"];
  }, [ttsData]);

  const [currentLang, setCurrentLang] = useState(
    formData?.language && ttsLanguages.includes(formData.language)
      ? formData.language
      : ttsLanguages[0] || "en-US",
  );

  const [languageOptions, setLanguageOptions] = useState<any[]>([]);

  const [isValidate, toggleValidate] = useSystemPrompt(false);
  const [isValidateOverride, toggleValidateOverride] = useSystemPrompt(false);
  const [activeTab, setActiveTab] = useState<string | null>(() => {
    const overrideKeys = Object.keys(getFieldValue("overrides") || {});
    return overrideKeys.length > 0 ? overrideKeys[0] : null;
  });
  const [languageDropdownValue, setLanguageDropdownValue] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (ttsLanguages.length > 0 && !ttsLanguages.includes(currentLang)) {
      setCurrentLang(ttsLanguages[0]);
    }
  }, [ttsLanguages, currentLang]);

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

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const currentFiles: any[] = getFieldValue("WavFiles") || [];
    const oldIndex = currentFiles.findIndex((f: any) => f === active.id);
    const newIndex = currentFiles.findIndex((f: any) => f === over.id);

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

    const oldIndex = langFiles.indexOf(active.id);
    const newIndex = langFiles.indexOf(over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const [movedItem] = langFiles.splice(oldIndex, 1);
      langFiles.splice(newIndex, 0, movedItem);

      handleFormChange(getFieldName("overrides"), {
        ...currentOverrides,
        [lang]: langFiles,
      });
    }
  };

  const handleDeleteWavFile = useCallback(
    (fileToDelete: string) => {
      const currentFiles: any[] = getFieldValue("WavFiles") || [];
      const updatedFiles = currentFiles.filter((f: any) => f !== fileToDelete);
      handleFormChange(getFieldName("WavFiles"), updatedFiles);
    },
    [getFieldValue, getFieldName, handleFormChange],
  );

  const addToLibrary = useCallback(
    (file: string) => {
      if (file && !libraryFiles.includes(file)) {
        setLibraryFiles((prev) => [...prev, file]);
      }
    },
    [libraryFiles],
  );

  const addNewLanguageTab = useCallback(
    (langCode: string) => {
      if (!langCode) return;

      const currentMaxTriesTtsByLanguage: Record<string, any> =
        formData?.[ttsFieldName] || {};
      if (Object.keys(currentMaxTriesTtsByLanguage).includes(langCode)) {
        setCurrentLang(langCode);
        setLanguageDropdownValue(null);
        return;
      }

      const newMaxTriesTtsByLanguage = {
        ...currentMaxTriesTtsByLanguage,
        [langCode]: {
          text: "",
          speakingRate: 1,
          pitch: 0,
          volumeGainDb: 0,
          useSSML: false,
        },
      };

      handleFormChange(ttsFieldName, newMaxTriesTtsByLanguage);
      setCurrentLang(langCode);
      setLanguageDropdownValue(null);
    },
    [formData, ttsFieldName, handleFormChange],
  );

  interface SortableItemProps {
    file: any;
    onDelete: (file: any) => void;
    displayText?: string;
    getAudioPathForLabel: (
      label: string,
      langId: string | number | null,
    ) => string | undefined;
    lang: string | number;
    isSystemPrompt?: boolean;
  }

  const SortableItem = ({
    file,
    onDelete,
    displayText,
    getAudioPathForLabel,
    lang,
    isSystemPrompt = false,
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
    isSystemPrompt = false,
    getAudioPathForLabel,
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
            onClick={() => onDelete(file, lang)}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </Space>
      </div>
    );
  };
  const removeOverride = (lang: string, file: string) => {
    const currentOverrides: Record<string, string[]> =
      getFieldValue("overrides") || {};
    const updatedFiles = (currentOverrides[lang] || []).filter(
      (f: string) => f !== file,
    );

    const newOverrides = { ...currentOverrides };
    if (updatedFiles.length > 0) {
      newOverrides[lang] = updatedFiles;
    } else {
      delete newOverrides[lang];
      if (activeTab === lang) {
        const remainingTabs = Object.keys(newOverrides);
        setActiveTab(remainingTabs.length > 0 ? remainingTabs[0] : null);
      }
    }

    handleFormChange(getFieldName("overrides"), newOverrides);
  };

  return (
    <>
      {/* Language Selector */}
      {formData.maxTriesType === "wav" && (
        <div className="prompt-section-container prompt-section-container-top">
          <CustomSelect
            label="Language"
            value={getLanguageName(getFieldValue("language")) || undefined}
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
                group_id: audioGroup.id || formData.audioGroupId,
                language_id: langId,
                workspace_id,
              });
            }}
            className="prompt-full-width-select mt-6"
            labelClassName="font-normal"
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
          />
        </div>
      )}

      {/* WAV Mode */}
      {formData.maxTriesType === "wav" && (
        <div className="prompt-section-container">
          {/* Search Library */}
          <div className="prompt-margin-bottom">
            <div className="prompt-flex-space-between">
              <Text>Search Library</Text>

              <Checkbox
                checked={isValidate}
                onChange={(e: any) => {
                  const newValue = e.target.checked;
                  const result = toggleValidate(newValue, "system");
                  if (result.action === "add" && result.prompt) {
                    handleFormChange("systemPrompts", [
                      ...(formData?.systemPrompts || []),
                      result.prompt,
                    ]);
                    setLibraryFiles([...libraryFiles, result.prompt.id]);
                  } else {
                    handleFormChange(
                      "systemPrompts",
                      (formData?.systemPrompts || []).filter((p: any) =>
                        p.id.startsWith(result.prefix),
                      ),
                    );
                    setLibraryFiles(
                      libraryFiles.filter(
                        (id: string) =>
                          !id.startsWith(result?.prefix as string),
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
              onChange={(val: string) => {
                if (val) addToLibrary(val);
                setSearchKey((prev) => prev + 1);
              }}
              options={filteredWavFiles}
            />
          </div>

          {/* Library Files */}
          {libraryFiles?.length > 0 && (
            <div className="prompt-margin-bottom">
              <Text strong className="prompt-section-title">
                Library Files
              </Text>
              {libraryFiles?.map((fileId: string) => {
                const sysPrompt = (formData.systemPrompts || []).find(
                  (p: any) => p.id === fileId,
                );
                const isSystemPrompt = !!sysPrompt;
                return (
                  <div key={fileId} className="prompt-library-item">
                    {isSystemPrompt ? (
                      <>
                        <Row
                          align="middle"
                          gutter={8}
                          className="prompt-library-row"
                        >
                          <Col flex="auto" className="prompt-library-col">
                            <div className="flex w-full gap-2">
                              <div className="w-[70%]">
                                <CustomSelect
                                  placeholder="Select Session Property"
                                  value={sysPrompt?.text || undefined}
                                  onChange={(value: string) => {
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
                                  value={sysPrompt?.type || undefined}
                                  onChange={(val: string) => {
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
                                    systemAudioTypeOptions?.map((opt: any) => ({
                                      label: opt.label,
                                      value: opt.label,
                                    })) || []
                                  }
                                />
                              </div>
                            </div>
                          </Col>
                        </Row>

                        {sysPrompt?.type && (
                          <Row gutter={8} align="middle">
                            <Col flex="auto">
                              <CustomSelect
                                placeholder="Select subtype"
                                className="prompt-full-width-select"
                                value={sysPrompt.subType}
                                onChange={(val: string) => {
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
                                      (opt: any) =>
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
                                      toggleValidate(false, "system");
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
                                    toggleValidate(false, "system");
                                  }}
                                />
                              </Space>
                            </Col>
                          </Row>
                        )}
                      </>
                    ) : (
                      <Row align="middle" gutter={8} justify="space-between">
                        <Col flex="auto">
                          <Text>
                            {(audioLabelMap[fileId] || fileId || "").replace(
                              /^\d+-/,
                              "",
                            )}
                          </Text>
                        </Col>
                        <Col>
                          <Space>
                            {!isSystemPrompt && (
                              <audio
                                controls
                                src={
                                  getAudioPathForLabel(
                                    fileId,
                                    String(languageIdForMain),
                                  ) || undefined
                                }
                                className="prompt-audio-player"
                              />
                            )}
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
                    {(getFieldValue("WavFiles") || []).map((file: any) => {
                      const sysPrompt = (formData.systemPrompts || []).find(
                        (p) => p.id === file,
                      );
                      const displayText = sysPrompt
                        ? `${sysPrompt.text}${
                            sysPrompt.type ? ` (${sysPrompt.type})` : ""
                          }`
                        : (audioLabelMap[file] || file || "").replace(
                            /^\d+-/,
                            "",
                          );
                      return (
                        <SortableItem
                          key={file}
                          file={file}
                          displayText={displayText}
                          onDelete={handleDeleteWavFile}
                          lang={String(languageIdForMain)}
                          getAudioPathForLabel={getAudioPathForLabel}
                          isSystemPrompt={!!sysPrompt}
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
                  value={getLanguageName(overrideLang) || undefined}
                  placeholder="-- Select Language --"
                  onChange={(val: any) => {
                    const langId = getLanguageIdFromCode(
                      val,
                      languagesData?.languages?.languages,
                    );
                    if (langId) {
                      setOverrideLang(langId);
                      refetchOverride({
                        group_id: audioGroup.id || formData.audioGroupId,
                        language_id: langId,
                      });
                    }
                  }}
                  className="prompt-full-width-select mt-6 mb-5"
                  labelClassName="font-normal"
                  options={languageOptions
                    .filter(
                      (lang) =>
                        lang.value !==
                          getLanguageName(getFieldValue("language")) &&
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
                        {`(${getLanguageName(overrideLang) || "Unknown"})`}
                      </Text>

                      <Checkbox
                        checked={isValidateOverride}
                        onChange={(e) => {
                          const newValue = e.target.checked;
                          const result: any = toggleValidateOverride(
                            newValue,
                            "system-override",
                          );
                          if (result.action === "add") {
                            handleFormChange("systemPrompts", [
                              ...(formData.systemPrompts || []),
                              result.prompt,
                            ]);
                            setOverrideLibraryFiles([
                              ...overrideLibraryFiles,
                              result.prompt.id,
                            ]);
                          } else {
                            handleFormChange(
                              "systemPrompts",
                              (formData.systemPrompts || []).filter(
                                (p) => !p.id.startsWith(result.prefix),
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
                      onChange={(val: string) => {
                        if (val) addToOverrideLibrary(val);
                        setSearchKey((prev) => prev + 1);
                      }}
                      options={overrideFilteredWavFiles}
                    />
                  </div>

                  {/* Library Files for Overrides */}
                  {overrideLibraryFiles?.length > 0 && (
                    <div className="prompt-margin-bottom">
                      <Text className="prompt-section-title">
                        Library Files
                      </Text>

                      {overrideLibraryFiles?.map((fileId) => {
                        const sysPrompt =
                          (formData.systemPrompts || []).find(
                            (p) => p.id === fileId,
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
                                  className="prompt-library-row"
                                >
                                  <Col
                                    flex="auto"
                                    className="prompt-library-col"
                                  >
                                    <div className="flex w-full gap-2">
                                      <div className="w-[70%]">
                                        <CustomSelect
                                          placeholder="Select Session Property"
                                          value={sysPrompt.text || undefined}
                                          onChange={(value: string) => {
                                            const updated = (
                                              formData.systemPrompts || []
                                            ).map((p) =>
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
                                          onChange={(val: string) => {
                                            const updated = (
                                              formData.systemPrompts || []
                                            ).map((p) =>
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
                                              (opt: any) => ({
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
                                        value={(sysPrompt as any).subType}
                                        onChange={(val: string) => {
                                          const updated = (
                                            formData.systemPrompts || []
                                          ).map((p) =>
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
                                              (opt: any) =>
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
                                                toggleValidateOverride(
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
                                              ).filter((p) => p.id !== fileId),
                                            );
                                            setOverrideLibraryFiles(
                                              overrideLibraryFiles.filter(
                                                (f) => f !== fileId,
                                              ),
                                            );
                                            toggleValidateOverride(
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
                              <Row
                                align="middle"
                                gutter={8}
                                justify="space-between"
                              >
                                <Col flex="auto">
                                  <Text>
                                    {formatFileName(
                                      audioLabelMap[fileId] || fileId,
                                    )}
                                  </Text>
                                </Col>
                                <Col>
                                  <Space>
                                    {!isSystemPrompt && (
                                      <audio
                                        key={
                                          getAudioPathForLabel(
                                            fileId,
                                            languageIdForOverride,
                                          ) || "no-audio"
                                        }
                                        controls
                                        src={getAudioPathForLabel(
                                          fileId,
                                          languageIdForOverride,
                                        )}
                                        className="prompt-audio-player"
                                      />
                                    )}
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
                    {Object.entries(getFieldValue("overrides") || {}).map(
                      ([lang, files]) => {
                        const languageName = getLanguageName(lang) || "Unknown";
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
                                  {(files as any[])?.map((file: any) => {
                                    const sysPrompt =
                                      (formData.systemPrompts || []).find(
                                        (p) => p.id === file,
                                      ) ||
                                      (file.startsWith("system-override-")
                                        ? {
                                            id: file,
                                            text: "",
                                            type: undefined,
                                          }
                                        : undefined);
                                    const displayText = sysPrompt
                                      ? `${sysPrompt.text}${
                                          sysPrompt.type
                                            ? ` (${sysPrompt.type})`
                                            : ""
                                        }`
                                      : formatFileName(
                                          audioLabelMap[file] || file,
                                        );
                                    return (
                                      <OverrideSortableItem
                                        key={file}
                                        file={file}
                                        displayText={displayText}
                                        lang={languageIdForOverride}
                                        onDelete={() =>
                                          removeOverride(lang, file)
                                        }
                                        getAudioPathForLabel={
                                          getAudioPathForLabel
                                        }
                                        isSystemPrompt={!!sysPrompt}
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
            <Text className="prompt-section-title">Language</Text>
            <div className="prompt-flex-gap">
              <CustomSelect
                placeholder="Select language to enter text"
                className="prompt-flex-1"
                value={languageDropdownValue || undefined}
                onChange={addNewLanguageTab}
                options={languageOptions
                  .filter((lang) => !ttsLanguages.includes(lang.value))
                  .map((lang) => ({
                    label: lang.label,
                    value: lang.value,
                  }))}
              />
            </div>
          </div>

          {/* TTS Tabs */}
          {formData[ttsFieldName] &&
          Object.keys(formData[ttsFieldName]).length > 0 ? (
            <>
              <Tabs
                activeKey={currentLang}
                onChange={(lang) => {
                  setCurrentLang(lang);
                  handleFormChange(getFieldName("language"), lang);
                }}
              >
                {(Object.keys(formData[ttsFieldName] || {}) as string[]).map(
                  (lang: string) => {
                    const tts = (formData[ttsFieldName][lang] || {}) as any;
                    const updateTTSField = (field: string, value: any) => {
                      const updated = {
                        ...formData[ttsFieldName],
                        [lang]: { ...tts, [field]: value },
                      };
                      handleFormChange(ttsFieldName, updated);
                      sessionStorage.setItem(
                        ttsFieldName,
                        JSON.stringify(updated),
                      );
                    };
                    const getLanguageLabel = (
                      languageIdOrCode: string | number,
                    ) => {
                      if (
                        !languageIdOrCode ||
                        !languagesData?.languages?.languages
                      )
                        return "Unknown";
                      if (
                        typeof languageIdOrCode === "string" &&
                        languageIdOrCode.includes("-")
                      ) {
                        const language = (
                          languagesData.languages.languages as any[]
                        ).find(
                          (lang: any) =>
                            lang.language_code === languageIdOrCode,
                        );
                        return language?.name || languageIdOrCode;
                      }
                      const language = (
                        languagesData.languages.languages as any[]
                      ).find(
                        (lang: any) =>
                          String(lang.id) === String(languageIdOrCode),
                      );

                      return language?.name || languageIdOrCode;
                    };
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
                          <div className="prompt-tts-slider-container">
                            <Text strong>
                              Speaking Rate: {tts.speakingRate ?? 1}x
                            </Text>
                            <Slider
                              min={0.5}
                              max={2}
                              step={0.1}
                              value={(tts as any).speakingRate ?? 1}
                              onChange={(v) =>
                                updateTTSField("speakingRate", v)
                              }
                            />
                          </div>
                          <div className="prompt-tts-slider-container">
                            <Text strong>Pitch: {tts.pitch ?? 0} st</Text>
                            <Slider
                              min={-10}
                              max={10}
                              step={1}
                              value={(tts as any).pitch ?? 0}
                              onChange={(v) => updateTTSField("pitch", v)}
                            />
                          </div>
                          <div className="prompt-tts-slider-container">
                            <Text strong>
                              Volume Gain: {tts.volumeGainDb ?? 0} dB
                            </Text>
                            <Slider
                              min={-10}
                              max={10}
                              step={1}
                              value={(tts as any).volumeGainDb ?? 0}
                              onChange={(v) =>
                                updateTTSField("volumeGainDb", v)
                              }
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
                  },
                )}
              </Tabs>

              <div className="prompt-save-button-container">
                <Button
                  type="primary"
                  onClick={() => {
                    const ttsValues = Object.values(
                      formData[ttsFieldName] || {},
                    );
                    const count = ttsValues.filter(
                      (tts: any) => tts.text && tts.text.trim() !== "",
                    ).length;
                    setSavedCount(count);
                  }}
                  disabled={
                    Object.keys(formData[ttsFieldName] || {}).length === 0
                  }
                >
                  {(() => {
                    const total = Object.keys(
                      formData[ttsFieldName] || {},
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

export default MaxTriesSection;
