import React, { useState, useEffect, useMemo } from "react";
import { formatFileName } from "../../../Utils/mocks";
import CustomSelect from "../../../../../common/select";
import {
  Select,
  Switch,
  Button,
  Input,
  Typography,
  Slider,
  Tabs,
  Row,
  Col,
  Space,
  Checkbox,
  message,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { RiDeleteBin5Line } from "react-icons/ri";
import { MdOutlineDragIndicator } from "react-icons/md";
import {
  DndContext,
  closestCenter,
  useSensor,
  useSensors,
  PointerSensor,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery } from "@apollo/client";
import { GET_SYSTEM_AUDIO_TYPES } from "../../../../../core/data/queries/workflow-module";
import {
  GET_ALL_AUDIO_FILES,
  GET_LANGUAGES,
} from "../../../../../core/data/queries/uploads";

// Define interfaces for helper functions and components
interface SystemAudioType {
  label: string;
  configs: any[];
  [key: string]: any;
}

interface AudioFile {
  file_name: string;
  language_id: string | number;
  file_path: string;
  [key: string]: any;
}

interface Prompt {
  id: string;
  text: string;
  type?: string;
  subType?: string;
  [key: string]: any;
}

interface SortableItemProps {
  uid: string; // unique drag id: "fileName__index"
  file: string;
  onDelete: (uid: string) => void;
  lang?: string | null;
  displayText: string;
  isSystemPrompt?: boolean;
  getAudioPathForLabel: (
    label: string | null,
    langId: string | null,
  ) => string | null;
}

const useSystemPrompt = (
  initialValue = false,
): [
  boolean,
  (
    checked: boolean,
    prefix?: string,
  ) => { action: "add"; prompt: Prompt } | { action: "remove"; prefix: string },
] => {
  const [isEnabled, setIsEnabled] = useState(initialValue);

  const toggleSystemPrompt = (checked: boolean, prefix = "system") => {
    setIsEnabled(checked);

    if (checked) {
      const newPrompt: Prompt = {
        text: "",
        type: undefined,
        id: `${prefix}-${Date.now()}`,
      };
      return { action: "add" as const, prompt: newPrompt };
    } else {
      return { action: "remove" as const, prefix };
    }
  };

  return [isEnabled, toggleSystemPrompt];
};

const { Option } = Select;
const { TextArea } = Input;
const { Text, Title } = Typography;

const dedupeSystemAudioTypes = (types: SystemAudioType[] = []) => {
  const map: Record<string, SystemAudioType> = {};

  types.forEach((item) => {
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

    if (Array.isArray(itemConfigs)) {
      itemConfigs.forEach((cfg) => {
        if (!map[labelKey].configs.some((c) => c.type === cfg.type)) {
          map[labelKey].configs.push(cfg);
        }
      });
    }
  });

  return Object.values(map);
};

const getFileNameFromPath = (file: any) => {
  if (!file) return "";
  const parts = (file.file_path || "").split("/");
  return parts.length > 0 ? parts[parts.length - 1] : file.file_name || "";
};

const SortableItem: React.FC<SortableItemProps> = ({
  uid,
  file,
  onDelete,
  lang,
  displayText,
  isSystemPrompt = false,
  getAudioPathForLabel,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: uid });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`prompt-sortable-item ${
        isDragging ? "prompt-sortable-item-dragging" : ""
      }`}
    >
      <div className="prompt-sortable-content">
        <MdOutlineDragIndicator
          {...listeners}
          {...attributes}
          className="prompt-drag-handle"
        />
        {!isSystemPrompt && (
          <audio
            key={getAudioPathForLabel(file, lang || null) || "no-audio"}
            controls
            src={getAudioPathForLabel(file, lang || null) || undefined}
            className="prompt-audio-player"
          />
        )}
      </div>
      <Text className="prompt-sortable-text">{displayText}</Text>
      <Button
        type="text"
        icon={<RiDeleteBin5Line className="prompt-delete-icon" />}
        size="small"
        onClick={() => onDelete(uid)}
        onMouseDown={(e) => e.stopPropagation()}
      />
    </div>
  );
};

const OverrideSortableItem: React.FC<SortableItemProps> = ({
  uid,
  file,
  lang,
  onDelete,
  displayText,
  isSystemPrompt = false,
  getAudioPathForLabel,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: uid });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`prompt-sortable-item ${
        isDragging ? "prompt-sortable-item-dragging" : ""
      }`}
    >
      <div className="prompt-sortable-content">
        <MdOutlineDragIndicator
          {...listeners}
          {...attributes}
          className="prompt-drag-handle"
        />
        {!isSystemPrompt && (
          <audio
            key={getAudioPathForLabel(file, lang || null) || "no-audio"}
            controls
            src={getAudioPathForLabel(file, lang || null) || undefined}
            className="prompt-audio-player"
          />
        )}
      </div>
      <Text className="prompt-sortable-text">{displayText}</Text>
      <Space>
        <Button
          type="text"
          icon={<RiDeleteBin5Line className="prompt-delete-icon" />}
          size="small"
          onClick={() => onDelete(uid)}
          onMouseDown={(e) => e.stopPropagation()}
        />
      </Space>
    </div>
  );
};

interface PlayTypeSectionProps {
  formData: any;
  handleFormChange: (field: string, value: any) => void;
  wavFiles?: any[];
  globalSettings: any;
  flow_id?: string;
  overrideLang?: any;
  setOverrideLang?: any;
  overrideFile?: any;
  setOverrideFile?: any;
  addOverride?: () => void;
  removeOverride?: (lang: string, value: any) => void;
  turboDark?: boolean;
  workspace_id?: number;
}

export default function PlayTypeSection({
  formData,
  handleFormChange,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  wavFiles,
  globalSettings,
  overrideLang: propsOverrideLang,
  setOverrideLang: propsSetOverrideLang,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  removeOverride,
  workspace_id,
}: PlayTypeSectionProps) {
  const [localOverrideLang, setLocalOverrideLang] = useState<string | null>(
    null,
  );

  const overrideLang =
    propsOverrideLang !== undefined ? propsOverrideLang : localOverrideLang;
  const setOverrideLang = propsSetOverrideLang || setLocalOverrideLang;

  const audioGroup = globalSettings?.audioGroup || { id: null, label: null };

  // Re-implementing correctly inside component
  const { data: languagesData, error: languagesError } = useQuery(
    GET_LANGUAGES,
    {
      variables: { limit: 300 },
      fetchPolicy: "network-only",
    },
  );

  useEffect(() => {
    if (languagesError) {
      message.error("Failed to load languages.");
    }
  }, [languagesError]);

  // const getLanguageCodeFromIdReal = (languageId: string | number) => {
  //   if (!languageId || !languagesData?.languages?.languages) return null;

  //   const language = languagesData.languages.languages.find(
  //     (lang: any) => String(lang.id) === String(languageId),
  //   );

  //   return language?.language_code || null;
  // };

  const getLanguageNameFromId = (
    languageIdOrCode: string | null | undefined,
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

  const [languageOptions, setLanguageOptions] = useState<any[]>([]);
  const [isAnnounce, toggleAnnounce] = useSystemPrompt(false);
  const [isAnnounceOverride, toggleAnnounceOverride] = useSystemPrompt(false);
  const [libraryFiles, setLibraryFiles] = useState<string[]>([]);
  const [overrideLibraryFiles, setOverrideLibraryFiles] = useState<string[]>(
    [],
  );
  const [searchKey, setSearchKey] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [activeTab, setActiveTab] = useState<string | undefined>(() => {
    const overrides = formData?.overrides || {};
    const overrideKeys = Object.keys(overrides);
    return overrideKeys.length > 0 ? overrideKeys[0] : undefined;
  });

  const [languageDropdownValue, setLanguageDropdownValue] = useState(null);
  const initialTtsByLanguage = useMemo(
    () => formData?.ttsByLanguage || {},
    [formData?.ttsByLanguage],
  );
  const ttsLanguages = useMemo(() => {
    const ttsData = formData?.ttsByLanguage || initialTtsByLanguage || {};
    return Object.keys(ttsData);
  }, [formData?.ttsByLanguage, initialTtsByLanguage]);
  const [currentLang, setCurrentLang] = useState(
    formData?.language && ttsLanguages.includes(formData.language)
      ? formData.language
      : ttsLanguages[0] || "",
  );

  const { data: systemAudioTypeData, error: systemAudioTypeError } = useQuery(
    GET_SYSTEM_AUDIO_TYPES,
    {
      fetchPolicy: "network-only",
    },
  );

  useEffect(() => {
    if (systemAudioTypeError) {
      message.error("Failed to load system audio types.");
    }
  }, [systemAudioTypeError]);

  /* Removed saved session variables fetching via useQuery */

  const savedSessionVariables = useMemo(() => {
    const props = globalSettings?.callVariables || [];
    return props.map((p: any) => ({
      label: p.field,
      value: p.field,
    }));
  }, [globalSettings]);

  const languageIdForMain = useMemo(() => {
    const langs = languagesData?.languages?.languages || [];
    const targetLang =
      formData?.language ||
      globalSettings?.languages?.[0]?.name ||
      globalSettings?.languages?.[0]?.code;
    return getLanguageIdFromCode(targetLang, langs);
  }, [languagesData, formData?.language, globalSettings?.languages]);

  const languageIdForOverride = useMemo(() => {
    const langs = languagesData?.languages?.languages || [];
    return getLanguageIdFromCode(overrideLang, langs);
  }, [languagesData, overrideLang]);

  const audioGroupIdForApi = audioGroup.id || formData?.audioGroupId || null;

  const { data: allAudioFilesData, refetch: refetchMain } = useQuery(
    GET_ALL_AUDIO_FILES,
    {
      variables: {
        group_id: audioGroupIdForApi,
        language_id: languageIdForMain,
        workspace_id,
      },
      fetchPolicy: "network-only",
      skip: !languageIdForMain,
    },
  );

  const { data: overrideAudioFilesData, refetch: refetchOverride } = useQuery(
    GET_ALL_AUDIO_FILES,
    {
      variables: {
        group_id: audioGroupIdForApi,
        language_id: languageIdForOverride,
        workspace_id,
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
        const fileNameFromPath = getFileNameFromPath(f);

        if (f.file_name && langId !== undefined)
          map[`${f.file_name}-${String(langId)}`] = f.file_path;
        if (fileNameFromPath && langId !== undefined)
          map[`${fileNameFromPath}-${String(langId)}`] = f.file_path;
        if (f.file_name) map[f.file_name] = f.file_path;
        if (fileNameFromPath) map[fileNameFromPath] = f.file_path;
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

  const getAudioPathForLabel = (
    label: string | null,
    langIdOrCode: string | null,
  ) => {
    if (!label) return null;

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

    if (!path) return null;
    if (path.startsWith("http")) return path;

    let baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:3002";
    if (baseUrl.endsWith("/")) {
      baseUrl = baseUrl.slice(0, -1);
    }
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    return `${baseUrl}${cleanPath}`;
  };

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

  const filteredWavFiles = useMemo(() => {
    if (!audioGroupIdForApi) return [];
    const mainList =
      allAudioFilesData?.audioFiles?.audioFiles ||
      allAudioFilesData?.audioFiles?.list;
    if (!mainList) return [];
    return mainList
      .filter((file: AudioFile) => file && file.file_name)
      .map((file: AudioFile) => file.file_name);
  }, [allAudioFilesData, audioGroupIdForApi]);

  const overrideFilteredWavFiles = useMemo(() => {
    if (!audioGroupIdForApi) return [];
    const overrideList =
      overrideAudioFilesData?.audioFiles?.audioFiles ||
      overrideAudioFilesData?.audioFiles?.list;
    if (!overrideList || !overrideLang) return [];
    return overrideList
      .filter((file: AudioFile) => file && file.file_name)
      .map((file: AudioFile) => {
        if (!file.file_name) return null;
        return {
          label: file.file_name,
          value: file.file_name,
        };
      })
      .filter((option: any) => option !== null);
  }, [overrideAudioFilesData, overrideLang, audioGroupIdForApi]);

  const sensors = useSensors(useSensor(PointerSensor));

  useEffect(() => {
    if (formData?.applyToAllLanguages === true) {
      setOverrideLang?.(null);
      setOverrideLibraryFiles([]);
      toggleAnnounceOverride(false, "system-override");
      handleFormChange("overrides", {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData?.applyToAllLanguages]);

  useEffect(() => {
    if (formData?.applyToAllLanguages === undefined) {
      handleFormChange("applyToAllLanguages", true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData?.applyToAllLanguages]);

  useEffect(() => {
    const overrides = formData?.overrides || {};
    const overrideKeys = Object.keys(overrides);

    if (overrideKeys.length > 0) {
      if (!activeTab || !overrideKeys.includes(activeTab)) {
        setActiveTab(overrideKeys[0]);
      }
    } else {
      setActiveTab(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData?.overrides]);

  useEffect(() => {
    const overrideKeys = Object.keys(formData?.overrides || {});
    if (overrideKeys.length > 0 && !overrideLang) {
      const firstLang = overrideKeys[0];
      if (setOverrideLang) {
        setOverrideLang(firstLang);
      }
    }
  }, [formData?.overrides, overrideLang, setOverrideLang]);

  useEffect(() => {
    if (overrideLang && audioGroup.id && workspace_id) {
      refetchOverride({
        group_id: audioGroup.id,
        language_id: overrideLang,
        workspace_id,
      });
    }
  }, [overrideLang, audioGroup.id, workspace_id, refetchOverride]);

  useEffect(() => {
    if (ttsLanguages.length > 0 && !ttsLanguages.includes(currentLang)) {
      setCurrentLang(ttsLanguages[0]);
    }
  }, [ttsLanguages, currentLang]);

  useEffect(() => {
    if (globalSettings?.languages && languagesData?.languages?.languages) {
      const allLanguages = languagesData.languages.languages;

      if (!Array.isArray(globalSettings.languages)) {
        setLanguageOptions([]);
        return;
      }

      const options = globalSettings.languages
        .map((lang: any) => {
          const matchedLang = allLanguages.find(
            (l: any) => l.language_code === lang.code || l.name === lang.name,
          );
          return {
            value: matchedLang ? String(matchedLang.id) : null,
            label: lang.name,
            code: lang.code,
          };
        })
        .filter((option: any) => option.value !== null);

      setLanguageOptions(options);
    } else {
      setLanguageOptions([]);
    }
  }, [languagesData, globalSettings]);

  // uid format: "fileName__index" — guarantees uniqueness even for duplicate names
  const uidToIndex = (uid: string) =>
    parseInt(uid.split("__").pop() ?? "-1", 10);

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const currentFiles = formData?.wavFiles || [];
    const oldIndex = uidToIndex(String(active.id));
    const newIndex = uidToIndex(String(over.id));
    if (
      oldIndex !== -1 &&
      newIndex !== -1 &&
      oldIndex < currentFiles.length &&
      newIndex < currentFiles.length
    ) {
      handleFormChange("wavFiles", arrayMove(currentFiles, oldIndex, newIndex));
    }
  };

  const handleOverrideDragEnd = (
    { active, over }: DragEndEvent,
    lang: string,
  ) => {
    if (!over || active.id === over.id) return;
    const currentOverrides = formData?.overrides || {};
    const langFiles = currentOverrides[lang] || [];
    const oldIndex = uidToIndex(String(active.id));
    const newIndex = uidToIndex(String(over.id));
    if (
      oldIndex !== -1 &&
      newIndex !== -1 &&
      oldIndex < langFiles.length &&
      newIndex < langFiles.length
    ) {
      handleFormChange("overrides", {
        ...currentOverrides,
        [lang]: arrayMove(langFiles, oldIndex, newIndex),
      });
    }
  };

  const handleDeleteWavFile = (uid: string) => {
    const index = parseInt(uid.split("__").pop() ?? "-1", 10);
    const currentFiles: string[] = formData?.wavFiles || [];
    if (index < 0 || index >= currentFiles.length) return;
    const updatedFiles = currentFiles.filter((_, i) => i !== index);
    handleFormChange("wavFiles", updatedFiles);
  };

  const addToLibrary = (file: string) => {
    if (file) setLibraryFiles([...libraryFiles, file]);
  };

  const addToOverrideLibrary = (fileId: string) => {
    setOverrideLibraryFiles([...overrideLibraryFiles, fileId]);
  };

  const addNewLanguageTab = (langCode: string) => {
    if (!langCode) return;
    const currentTtsByLanguage = formData?.ttsByLanguage || {};
    if (currentTtsByLanguage[langCode]) {
      setCurrentLang(langCode);
      setLanguageDropdownValue(null);
      return;
    }

    const newTtsByLanguage = {
      ...currentTtsByLanguage,
      [langCode]: {
        text: "",
        speakingRate: 1,
        pitch: 0,
        volumeGainDb: 0,
        useSSML: false,
      },
    };

    handleFormChange("ttsByLanguage", newTtsByLanguage);
    setCurrentLang(langCode);
    setLanguageDropdownValue(null);
  };

  return (
    <>
      {/* WAV Mode */}
      {formData?.playType === "wav" && (
        <div className="prompt-section-container">
          <CustomSelect
            label="Language"
            value={formData?.language}
            allowClear
            placeholder="-- Select Language --"
            onChange={(val: any) => {
              if (val === null || val === undefined) {
                handleFormChange("language", undefined);
                handleFormChange("wavFiles", []);
                setLibraryFiles([]);
              } else {
                handleFormChange("language", val);
                handleFormChange("wavFiles", []);
                setLibraryFiles([]);
                refetchMain({
                  group_id: audioGroup.id || formData?.audioGroupId,
                  language_id: val,
                  workspace_id,
                });
              }
            }}
            options={languageOptions}
            className="prompt-full-width-select mt-6 mb-5"
            labelClassName="font-normal"
          />

          {/* 1. Search Library */}
          <div className="prompt-margin-bottom">
            <div className="prompt-flex-space-between">
              <Text>
                Search Library{" "}
                {formData?.language &&
                  `(${getLanguageNameFromId(formData.language) || "Unknown"})`}
              </Text>
              <Checkbox
                checked={isAnnounce}
                onChange={(e) => {
                  const newValue = e.target.checked;

                  const result = toggleAnnounce(newValue, "system");
                  if (result.action === "add") {
                    handleFormChange("systemPrompts", [
                      ...(formData.systemPrompts || []),
                      result.prompt,
                    ]);
                    setLibraryFiles([...libraryFiles, result.prompt.id]);
                  } else {
                    handleFormChange(
                      "systemPrompts",
                      (Array.isArray(formData.systemPrompts)
                        ? formData.systemPrompts
                        : []
                      ).filter((p: Prompt) => !p.id.startsWith(result.prefix)),
                    );
                    setLibraryFiles(
                      libraryFiles.filter(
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
              key={searchKey}
              showSearch
              placeholder="Search WAV..."
              className="prompt-full-width-select"
              value={undefined}
              onChange={(val: any) => {
                if (val) addToLibrary(val);
                setSearchKey((prev) => prev + 1);
              }}
              options={filteredWavFiles.map((f: string) => ({
                label: formatFileName(f),
                value: f,
              }))}
              disabled={!formData.language}
            />
            {!formData.language && (
              <Text type="secondary" className="prompt-small-text">
                Please select a language to search WAV files
              </Text>
            )}
          </div>

          {/* 2. Library Files */}
          {libraryFiles?.length > 0 && (
            <div className="prompt-margin-bottom">
              <Text strong className="prompt-section-title">
                Library Files
              </Text>

              {libraryFiles.map((fileId) => {
                const sysPrompt = (
                  Array.isArray(formData.systemPrompts)
                    ? formData.systemPrompts
                    : []
                ).find((p: Prompt) => p && p.id === fileId);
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
                                      formData.systemPrompts || []
                                    ).map((p: Prompt) =>
                                      p.id === fileId
                                        ? { ...p, text: value }
                                        : p,
                                    );
                                    handleFormChange("systemPrompts", updated);
                                  }}
                                  showSearch
                                  options={[
                                    ...savedSessionVariables.map(
                                      (prop: any) => ({
                                        value: prop.value,
                                        label: prop.label,
                                      }),
                                    ),
                                  ]}
                                />
                              </div>
                              <div className="w-[30%]">
                                <CustomSelect
                                  placeholder="Select format"
                                  value={sysPrompt.type || undefined}
                                  onChange={(val: any) => {
                                    const updated = (
                                      formData.systemPrompts || []
                                    ).map((p: Prompt) =>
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
                                    formData.systemPrompts || []
                                  ).map((p: Prompt) =>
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
                                    handleFormChange("wavFiles", [
                                      ...(formData.wavFiles || []),
                                      fileId,
                                    ]);
                                    setLibraryFiles(
                                      libraryFiles.filter((f) => f !== fileId),
                                    );
                                    toggleAnnounce(false, "system");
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
                                      (formData.systemPrompts || []).filter(
                                        (p: Prompt) => p.id !== fileId,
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
                      // Normal WAV
                      <Row align="middle" gutter={8} justify="space-between">
                        <Col flex="auto">
                          <Text>{formatFileName(fileId)}</Text>
                        </Col>
                        <Col>
                          <Space>
                            <audio
                              key={
                                getAudioPathForLabel(
                                  fileId,
                                  languageIdForMain,
                                ) || "no-audio"
                              }
                              controls
                              src={
                                getAudioPathForLabel(
                                  fileId,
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
                                handleFormChange("wavFiles", [
                                  ...(Array.isArray(formData.wavFiles)
                                    ? formData.wavFiles
                                    : []),
                                  fileId,
                                ]);
                                setLibraryFiles(
                                  libraryFiles.filter((f) => f !== fileId),
                                );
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

          {/* 3. Selected Files (Playlist) */}
          {(Array.isArray(formData.wavFiles) ? formData.wavFiles : []).length >
            0 && (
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
                  items={(Array.isArray(formData.wavFiles)
                    ? formData.wavFiles
                    : []
                  ).map((file: string, i: number) => `${file}__${i}`)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="prompt-tab-content">
                    {(Array.isArray(formData.wavFiles)
                      ? formData.wavFiles
                      : []
                    ).map((file: string, i: number) => {
                      const uid = `${file}__${i}`;
                      const sysPrompt = (
                        Array.isArray(formData.systemPrompts)
                          ? formData.systemPrompts
                          : []
                      ).find((p: Prompt) => p && p.id === file);
                      const isSystemPrompt = !!sysPrompt;
                      const displayText = sysPrompt
                        ? `${sysPrompt.text}${
                            sysPrompt.type ? ` (${sysPrompt.type})` : ""
                          }`
                        : formatFileName(file);
                      return (
                        <SortableItem
                          key={uid}
                          uid={uid}
                          file={file}
                          displayText={displayText}
                          lang={languageIdForMain}
                          onDelete={handleDeleteWavFile}
                          getAudioPathForLabel={getAudioPathForLabel}
                          isSystemPrompt={isSystemPrompt}
                        />
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          )}
          {/* 4. Use playlist for all languages toggle */}
          <div className="prompt-flex-align-center">
            <Switch
              checked={formData.applyToAllLanguages !== false}
              onChange={(checked) =>
                handleFormChange("applyToAllLanguages", checked)
              }
              className="prompt-switch"
            />
            <Text>Use this playlist for all languages (default)</Text>
          </div>
          <Text type="secondary" className="prompt-text-secondary">
            Turn off to define per-language overrides below
          </Text>

          {/* 5. Overrides */}
          {formData.applyToAllLanguages === false && (
            <div>
              <Text strong className="prompt-section-title">
                Overrides
              </Text>

              <div className="prompt-margin-bottom">
                <CustomSelect
                  label="Language"
                  value={overrideLang || undefined}
                  placeholder="-- Select Language --"
                  onChange={(val: any) => {
                    setOverrideLang(val);
                  }}
                  className="prompt-full-width-select mt-6 mb-5"
                  labelClassName="font-normal"
                  options={languageOptions
                    .filter((lang) => lang.value !== formData.language)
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
                          getLanguageNameFromId(overrideLang) || "Unknown"
                        })`}
                      </Text>

                      {/* System Prompt - for Overrides */}
                      <Checkbox
                        checked={isAnnounceOverride}
                        onChange={(e) => {
                          const newValue = e.target.checked;

                          const result = toggleAnnounceOverride(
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
                                (p: Prompt) => !p.id.startsWith(result.prefix),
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

                      {overrideLibraryFiles.map((fileId) => {
                        const sysPrompt: any =
                          (formData.systemPrompts || []).find(
                            (p: Prompt) => p && p.id === fileId,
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
                                    <Input.Group
                                      compact
                                      className="prompt-full-width-select"
                                    >
                                      <Select
                                        placeholder="Select Session Property"
                                        value={sysPrompt.text || undefined}
                                        onChange={(value) => {
                                          const updated = (
                                            formData.systemPrompts || []
                                          ).map((p: Prompt) =>
                                            p.id === fileId
                                              ? { ...p, text: value }
                                              : p,
                                          );
                                          handleFormChange(
                                            "systemPrompts",
                                            updated,
                                          );
                                        }}
                                        className="prompt-select-70"
                                        showSearch
                                        filterOption={(input, option: any) =>
                                          (option?.label ?? "")
                                            .toLowerCase()
                                            .includes(input.toLowerCase())
                                        }
                                        options={savedSessionVariables.map(
                                          (prop: any) => ({
                                            value: prop.value,
                                            label: prop.label,
                                          }),
                                        )}
                                      />

                                      <Select
                                        placeholder="Select format"
                                        value={sysPrompt.type || undefined}
                                        onChange={(val) => {
                                          const updated = (
                                            formData.systemPrompts || []
                                          ).map((p: Prompt) =>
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
                                        className="prompt-select-30"
                                        options={
                                          systemAudioTypeOptions?.map(
                                            (opt) => ({
                                              label: opt.label,
                                              value: opt.label,
                                            }),
                                          ) || []
                                        }
                                      />
                                    </Input.Group>
                                  </Col>
                                </Row>

                                {/* Subtype + Add/Delete buttons */}
                                {sysPrompt.type && (
                                  <Row gutter={8} align="middle">
                                    <Col flex="auto">
                                      <Select
                                        placeholder="Select subtype"
                                        className="prompt-full-width-select"
                                        value={sysPrompt.subType}
                                        onChange={(val) => {
                                          const updated = (
                                            formData.systemPrompts || []
                                          ).map((p: Prompt) =>
                                            p.id === fileId
                                              ? { ...p, subType: val }
                                              : p,
                                          );
                                          handleFormChange(
                                            "systemPrompts",
                                            updated,
                                          );
                                        }}
                                      >
                                        {systemAudioTypeOptions
                                          ?.find(
                                            (opt) =>
                                              opt.label === sysPrompt.type,
                                          )
                                          ?.configs?.map((opt: any) => (
                                            <Select.Option
                                              key={opt.type}
                                              value={opt.type}
                                            >
                                              {opt.type}
                                            </Select.Option>
                                          ))}
                                      </Select>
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
                                                formData.overrides || {};
                                              const langOverrides =
                                                currentOverrides[
                                                  overrideLang
                                                ] || [];

                                              handleFormChange("overrides", {
                                                ...currentOverrides,
                                                [overrideLang]: [
                                                  ...langOverrides,
                                                  fileId,
                                                ],
                                              });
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
                                                (p: Prompt) => p.id !== fileId,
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
                                          fileId,
                                          languageIdForOverride,
                                        ) || "no-audio"
                                      }
                                      controls
                                      src={
                                        getAudioPathForLabel(
                                          fileId,
                                          languageIdForOverride,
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
                                            formData.overrides || {};
                                          const langOverrides =
                                            currentOverrides[overrideLang] ||
                                            [];

                                          handleFormChange("overrides", {
                                            ...currentOverrides,
                                            [overrideLang]: [
                                              ...langOverrides,
                                              fileId,
                                            ],
                                          });
                                          setOverrideLibraryFiles(
                                            overrideLibraryFiles.filter(
                                              (f) => f !== fileId,
                                            ),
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
              {Object.keys(formData.overrides || {}).length > 0 && (
                <div className="prompt-margin-bottom">
                  <Text strong className="prompt-section-title">
                    Selected Override Files - Drag to reorder
                  </Text>

                  <Tabs activeKey={activeTab} onChange={setActiveTab}>
                    {Object.entries(formData.overrides || {}).map(
                      ([lang, files]) => {
                        const languageName =
                          getLanguageNameFromId(lang) || "Unknown";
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
                                items={(files as string[]).map(
                                  (file: string, i: number) => `${file}__${i}`,
                                )}
                                strategy={verticalListSortingStrategy}
                              >
                                <div className="prompt-tab-content">
                                  {Array.isArray(files) &&
                                    (files as string[]).map((file, i) => {
                                      const uid = `${file}__${i}`;
                                      const sysPrompt: any =
                                        (formData.systemPrompts || []).find(
                                          (p: Prompt) => p && p.id === file,
                                        ) ||
                                        (file.startsWith("system-override-")
                                          ? {
                                              id: file,
                                              text: "",
                                              type: undefined,
                                            }
                                          : undefined);
                                      const isSystemPrompt = !!sysPrompt;
                                      const displayText = sysPrompt
                                        ? `${sysPrompt.text}${
                                            sysPrompt.type
                                              ? ` (${sysPrompt.type})`
                                              : ""
                                          }`
                                        : formatFileName(file);
                                      return (
                                        <OverrideSortableItem
                                          key={uid}
                                          uid={uid}
                                          file={file}
                                          displayText={displayText}
                                          lang={lang}
                                          onDelete={(overrideUid) => {
                                            const idx = parseInt(
                                              overrideUid.split("__").pop() ??
                                                "-1",
                                              10,
                                            );
                                            const langFiles: string[] =
                                              formData?.overrides?.[lang] || [];
                                            if (
                                              idx < 0 ||
                                              idx >= langFiles.length
                                            )
                                              return;
                                            const updated = langFiles.filter(
                                              (_, fi) => fi !== idx,
                                            );
                                            handleFormChange("overrides", {
                                              ...(formData.overrides || {}),
                                              [lang]: updated,
                                            });
                                          }}
                                          getAudioPathForLabel={
                                            getAudioPathForLabel
                                          }
                                          isSystemPrompt={isSystemPrompt}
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

      {/* 🔊 TTS Mode */}
      {formData.playType === "tts" && (
        <div className="prompt-section-container">
          <div className="prompt-margin-bottom">
            <Text strong className="prompt-section-title">
              Language
            </Text>
            <div className="prompt-flex-gap">
              <Select
                placeholder="Select language to enter text"
                className="prompt-flex-1"
                value={languageDropdownValue}
                onChange={addNewLanguageTab}
              >
                {languageOptions
                  .filter((lang) => !ttsLanguages.includes(lang.value))
                  .map((lang) => (
                    <Option key={lang.value} value={lang.value}>
                      {lang.label}
                    </Option>
                  ))}
              </Select>
            </div>
          </div>

          {/* TTS Tabs */}
          {formData?.ttsByLanguage &&
          Object.keys(formData.ttsByLanguage).length > 0 ? (
            <>
              <Tabs
                activeKey={currentLang}
                onChange={(lang) => {
                  setCurrentLang(lang);
                  handleFormChange("language", lang);
                }}
              >
                {Object.keys(formData?.ttsByLanguage).map((lang) => {
                  const tts = formData.ttsByLanguage[lang] || {};
                  if (!lang) return null;
                  const updateTTSField = (field: string, value: any) => {
                    const updated = {
                      ...formData?.ttsByLanguage,
                      [lang]: { ...tts, [field]: value },
                    };
                    handleFormChange("ttsByLanguage", updated);
                    sessionStorage.setItem(
                      "ttsByLanguage",
                      JSON.stringify(updated),
                    );
                  };

                  const getLanguageLabel = (code: string) => {
                    const langObj = languageOptions.find(
                      (l) => l.value === code,
                    );
                    return langObj ? langObj.label : code;
                  };

                  return (
                    <Tabs.TabPane tab={getLanguageLabel(lang)} key={lang}>
                      <div className="prompt-margin-bottom">
                        <Text strong className="prompt-section-title">
                          Text for {getLanguageLabel(lang)}
                        </Text>
                        <TextArea
                          rows={4}
                          placeholder={`Type your TTS message for ${getLanguageLabel(
                            lang,
                          )}...`}
                          value={tts.text || ""}
                          onChange={(e) =>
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
                            value={tts.speakingRate ?? 1}
                            onChange={(v) => updateTTSField("speakingRate", v)}
                          />
                        </div>

                        <div className="prompt-margin-bottom">
                          <Text strong>Pitch: {tts.pitch ?? 0} st</Text>
                          <Slider
                            min={-10}
                            max={10}
                            step={1}
                            value={tts.pitch ?? 0}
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
                            value={tts.volumeGainDb ?? 0}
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
                      formData.ttsByLanguage || {},
                    ) as any[];
                    const count = ttsValues.filter(
                      (tts) => tts.text && tts.text.trim() !== "",
                    ).length;
                    setSavedCount(count);
                  }}
                  disabled={
                    Object.keys(formData?.ttsByLanguage || {}).length === 0
                  }
                >
                  {(() => {
                    const total = Object.keys(
                      formData?.ttsByLanguage || {},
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
              <Text type="secondary">
                No language tabs available. Please add a language using the
                dropdown above.
              </Text>
            </div>
          )}
        </div>
      )}
    </>
  );
}
