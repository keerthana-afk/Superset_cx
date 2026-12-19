// Shared types for the Grafana-style "Data Transformations" pipeline.
// A view's pipeline runs, in order, on the rows produced by the existing
// per-row Calculations feature (see TransformationRule in the view pages),
// so it stays backward compatible with every view saved before this feature
// existed (an empty/absent pipeline is a no-op).

export type ReduceCalc =
  | 'sum'
  | 'mean'
  | 'min'
  | 'max'
  | 'count'
  | 'first'
  | 'last'
  | 'range'
  | 'diff'
  | 'stdDev';

export type FilterOperator = '==' | '!=' | '>' | '<' | '>=' | '<=' | 'contains' | 'notContains';

export type FilterCondition = {
  field: string;
  operator: FilterOperator;
  value: string;
};

export type StringFormat =
  | 'upper'
  | 'lower'
  | 'title'
  | 'camel'
  | 'snake'
  | 'kebab'
  | 'trim'
  | 'substring';

export type FieldType = 'number' | 'string' | 'boolean' | 'time';

// The four live telemetry buckets a source can point at (see `liveAnalyticsData`).
export type DataBucketName = 'Agent' | 'Skill' | 'VDN' | 'Campaign';

export type ReduceStep = {
  id: string;
  type: 'reduce';
  fields: string[];
  calc: ReduceCalc;
  alias?: string;
};

export type FilterByValueStep = {
  id: string;
  type: 'filterByValue';
  mode: 'include' | 'exclude';
  matchAll: boolean; // true = AND all conditions, false = OR
  conditions: FilterCondition[];
};

export type FilterFieldsByNameStep = {
  id: string;
  type: 'filterFieldsByName';
  mode: 'include' | 'exclude';
  useRegex: boolean;
  pattern?: string;
  fields?: string[];
};

export type OrganizeFieldsStep = {
  id: string;
  type: 'organizeFields';
  order: string[]; // explicit desired order; fields not listed keep relative order at the end
  hidden: string[];
  renames: Record<string, string>;
};

export type RenameByRegexStep = {
  id: string;
  type: 'renameByRegex';
  pattern: string;
  replacement: string;
  applyToAllFields: boolean;
  field?: string;
};

export type SortByStep = {
  id: string;
  type: 'sortBy';
  field: string;
  desc: boolean;
};

export type GroupByCalculation = {
  field: string;
  calc: ReduceCalc;
  alias?: string;
};

export type GroupByStep = {
  id: string;
  type: 'groupBy';
  groupFields: string[];
  calculations: GroupByCalculation[];
};

export type LimitStep = {
  id: string;
  type: 'limit';
  count: number;
};

export type FormatStringStep = {
  id: string;
  type: 'formatString';
  field: string;
  format: StringFormat;
  substringStart?: number;
  substringEnd?: number;
};

export type FormatTimeStep = {
  id: string;
  type: 'formatTime';
  field: string;
  format: string; // e.g. 'YYYY-MM-DD HH:mm:ss'
};

export type ConvertFieldTypeStep = {
  id: string;
  type: 'convertFieldType';
  field: string;
  targetType: FieldType;
};

export type ConcatenateFieldsStep = {
  id: string;
  type: 'concatenateFields';
  secondaryBuckets: DataBucketName[];
};

export type RowsToFieldsStep = {
  id: string;
  type: 'rowsToFields';
  keyField: string;
  valueField: string;
};

export type TransposeStep = {
  id: string;
  type: 'transpose';
};

export type JoinByFieldStep = {
  id: string;
  type: 'joinByField';
  secondaryBucket: DataBucketName;
  joinField: string;
  secondaryJoinField?: string; // defaults to joinField
  mode: 'inner' | 'outer';
};

export type JoinByLabelsStep = {
  id: string;
  type: 'joinByLabels';
  secondaryBucket: DataBucketName;
  labelField: string; // shared label/group field, e.g. agentgroup
};

export type MergeStep = {
  id: string;
  type: 'merge';
  secondaryBuckets: DataBucketName[];
};

export type SeriesToRowsStep = {
  id: string;
  type: 'seriesToRows';
  secondaryBuckets: DataBucketName[];
  sourceLabelField?: string; // column added to tag which bucket a row came from
};

export type ConfigFromResultsStep = {
  id: string;
  type: 'configFromResults';
  sourceBucket: DataBucketName;
  matchField: string;
  copyFields: string[];
};

export type TransformationStep =
  | ReduceStep
  | FilterByValueStep
  | FilterFieldsByNameStep
  | OrganizeFieldsStep
  | RenameByRegexStep
  | SortByStep
  | GroupByStep
  | LimitStep
  | FormatStringStep
  | FormatTimeStep
  | ConvertFieldTypeStep
  | ConcatenateFieldsStep
  | RowsToFieldsStep
  | TransposeStep
  | JoinByFieldStep
  | JoinByLabelsStep
  | MergeStep
  | SeriesToRowsStep
  | ConfigFromResultsStep;

export type TransformationStepType = TransformationStep['type'];

export const TRANSFORMATION_STEP_OPTIONS: Array<{
  value: TransformationStepType;
  label: string;
  group: 'Row & field ops' | 'Combine data sources';
  description: string;
}> = [
  { value: 'reduce', label: 'Reduce', group: 'Row & field ops', description: 'Collapse one or more fields to a single calculated value (sum, mean, min, max, ...).' },
  { value: 'filterByValue', label: 'Filter by value', group: 'Row & field ops', description: 'Keep or remove rows matching one or more conditions.' },
  { value: 'filterFieldsByName', label: 'Filter fields by name', group: 'Row & field ops', description: 'Show or hide columns by exact name or regex pattern.' },
  { value: 'organizeFields', label: 'Organize fields', group: 'Row & field ops', description: 'Reorder, rename, and hide columns.' },
  { value: 'renameByRegex', label: 'Rename by regex', group: 'Row & field ops', description: 'Rename one or all columns using a regex pattern and replacement.' },
  { value: 'sortBy', label: 'Sort by', group: 'Row & field ops', description: 'Sort rows by a column, ascending or descending.' },
  { value: 'groupBy', label: 'Group by', group: 'Row & field ops', description: 'Group rows by one or more fields and calculate aggregates per group.' },
  { value: 'limit', label: 'Limit', group: 'Row & field ops', description: 'Keep only the first N rows (or last N with a negative count).' },
  { value: 'formatString', label: 'Format string', group: 'Row & field ops', description: 'Change text case or trim/substring a text field.' },
  { value: 'formatTime', label: 'Format time', group: 'Row & field ops', description: 'Reformat a date/time field into a custom display format.' },
  { value: 'convertFieldType', label: 'Convert field type', group: 'Row & field ops', description: 'Change a field between number, string, boolean, and time.' },
  { value: 'rowsToFields', label: 'Rows to fields', group: 'Row & field ops', description: 'Pivot row values into columns using a key/value field pair.' },
  { value: 'transpose', label: 'Transpose', group: 'Row & field ops', description: 'Flip rows into columns and columns into rows.' },
  { value: 'concatenateFields', label: 'Concatenate fields', group: 'Combine data sources', description: 'Stack rows from other live buckets (Agent/Skill/VDN/Campaign) into this table.' },
  { value: 'joinByField', label: 'Join by field', group: 'Combine data sources', description: 'Join this table with another live bucket by a shared field.' },
  { value: 'joinByLabels', label: 'Join by labels', group: 'Combine data sources', description: 'Join this table with another live bucket using a shared group/label field.' },
  { value: 'merge', label: 'Merge', group: 'Combine data sources', description: 'Merge rows from other live buckets into this table, matching on shared fields.' },
  { value: 'seriesToRows', label: 'Series to rows', group: 'Combine data sources', description: 'Combine rows from multiple live buckets into one row set, tagged by source.' },
  { value: 'configFromResults', label: 'Config from source results', group: 'Combine data sources', description: 'Copy field values (e.g. thresholds) from another live bucket by matching key.' },
];
