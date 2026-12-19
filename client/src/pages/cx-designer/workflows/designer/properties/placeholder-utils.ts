export const PROPERTY_PLACEHOLDERS: Record<string, string> = {
  // Global Properties
  AudioLibrarySource: "path",
  AudioLibraryPath: "D:\\<audiofolder>\\",
  StandardAudioLibrarySource: "path",
  StandardAudioLibraryPath: "D:\\<audiofolder>\\",
  GlobalBargeInEnabled: "TRUE",
  MaxNoInputAttempts: "3",
  MaxNoMatchAttempts: "3",
  RetryCumulativeEnabled: "TRUE",
  RetryCumulativeMaxAttempts: "5",
  ApiTimeout: "8",
  InterDigitTimeout: "8",
  NoInputTimeout: "15",
  RestrictAniEnabled: "FALSE",
  AniMappingRules: "ANI Rules",
  FlatFileBasePath: "C:\\flatfiles",
  CallHistoryFilePath: "C:\\logs\\call_history.log",
  TransactionHistoryFilePath: "C:\\logs\\transaction_history.log",
  CallHistoryFileHeader: "ANI,DNIS,Language",
  TransactionHistoryFileHeader: "TxID,Time,Status",
  TerminationKey: "#",

  // Session Properties
  Session_ANI: "ANI Number",
  Session_DNIS: "DNIS Number",
  Session_Language: "en-US",
  Session_UCID: "UCID",
};

export const getPropertyPlaceholderVal = (
  propertyName: string,
  valueType: string,
  subtype?: string,
  nodePropertiesOptions: any[] = [],
): string => {
  const key = propertyName ? propertyName.trim() : "";

  // 1. If it's an array, return 'value1, value2, value3' except for the special audio source properties which default to PATH
  if (valueType === "array") {
    if (key === "AudioLibrarySource" || key === "StandardAudioLibrarySource") {
      return "path";
    } else {
      return "value1, value2, value3";
    }
  }

  // 2. Try mapping first for non-array types
  if (PROPERTY_PLACEHOLDERS[key]) {
    return PROPERTY_PLACEHOLDERS[key];
  }

  // 3. Try nodePropertiesOptions from DB/API
  if (nodePropertiesOptions && nodePropertiesOptions.length > 0) {
    const opt = nodePropertiesOptions.find(
      (o: any) => o.label === key || o.property === key || o.value === key,
    );
    if (opt) {
      if (opt.property_placeholder) {
        return opt.property_placeholder;
      }
      if (opt.property_value !== undefined && opt.property_value !== "") {
        return opt.property_value;
      }
      if (opt.property_description) {
        return opt.property_description;
      }
    }
  }

  // 4. Defaults based on data type
  if (valueType === "boolean") {
    return "TRUE";
  }
  if (valueType === "json") {
    return '{"key": "value"}';
  }

  return "Enter value";
};
