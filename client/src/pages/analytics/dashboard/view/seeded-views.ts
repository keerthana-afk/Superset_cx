/**
 * List of all seeded/default View Manager names from server/database/seeders/constants.js
 * These views are seeded at workspace_id: 0 and should NOT be editable by any user.
 */
export const SEEDED_VIEW_NAMES: ReadonlySet<string> = new Set([
  'Def_Summary_Dashboard',
  'Def_Skill_Dashboard',
  'Def_Agent_Dashboard',
  'Def_Summary_Dashboard_1',
  'Default_CMS_view_CC_summary',
  'Default_CMS_Agent_CC_summary',
  'Default_CMS_Skill_CC_summary',
  'Summary_Agent_Table',
  'Summary_Agents_Available',
  'Summary_Agent_NotReady',
  'Summary_Agent_OnCall',
  'Summary_Answered_Calls',
  'Summary_Waiting_Calls',
  'Summary_Call_Waiting_Time',
  'Summary_Abandoned_Calls',
  'Summary_Column_Chart',
  'Summary_Table_View',
  'Summary_Average_ACD_Time',
  'Summary_Efficiency',
  'Summary_SLA',
  'Summary_Total_Calls',
  'Summary_Abandoned_Rate',
  'Detail_Agent_Report',
  'Detail_Skill_Report',
]);

/**
 * Returns true if the given view name is a seeded/default view
 * that should not be editable.
 */
export function isSeededView(name?: string | null): boolean {
  if (!name) return false;
  return SEEDED_VIEW_NAMES.has(name);
}
