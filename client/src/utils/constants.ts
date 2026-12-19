import _ from "lodash";
import moment from "moment";

export const genders = {
  MALE: "male",
  FEMALE: "female",
  OTHERS: "others",
};

export const MaritialStatus = {
  MARRIED: "married",
  SINGLE: "single",
  DIVORCED: "divorced",
  WIDOWED: "widowed",
};

export const ActiveStatus = {
  ACTIVE: "active",
  INACTIVE: "inactive",
};

export const reportTypes = {
  CALL_DETAIL: "callDetail",
  CALLER_MENU_ACCESS: "callerMenuAccess",
  REPEATED_CALLER_DETAILS: "repeatedCallerDetails",
  CALL_OVERFLOW_SUMMARY: "callOverflowSummary",
  DEPARTMENT_CALL_SUMMARY: "departmentCallSummary",
  MENU_SUMMARY: "menuSummary",
  SURVEY_DETAIL: "surveyDetail",
  SURVEY_SUMMARY: "surveySummary",
};

export const loginProviderNames = {
  GOOGLE: "google",
  FACEBOOK: "facebook",
  LDAP: "ldap",
};

export const genderOptions = Object.keys(genders)?.map((item) => {
  let value = genders[item as keyof typeof genders];
  return { label: value, value };
});

export const MaritialStatusOptions = Object.keys(MaritialStatus)?.map(
  (item) => {
    let value = MaritialStatus[item as keyof typeof MaritialStatus];
    return { label: value, value };
  },
);
export const ReportTypeOptions = Object.keys(reportTypes)?.map((item) => {
  let value = reportTypes[item as keyof typeof reportTypes];
  return { label: _.startCase(_.toLower(item?.replaceAll("_", " "))), value };
});
export const statusOptions = [
  { label: ActiveStatus?.ACTIVE, value: true },
  { label: ActiveStatus?.INACTIVE, value: false },
];

export const DateRangePresets = {
  Today: [moment().startOf("day").toDate(), moment().endOf("day").toDate()],
  Yesterday: [
    moment().subtract(1, "days").startOf("day").toDate(),
    moment().subtract(1, "days").endOf("day").toDate(),
  ],
  "Last 7 Days": [
    moment().subtract(6, "days").startOf("day").toDate(),
    moment().endOf("day").toDate(),
  ],
  "Last 30 Days": [
    moment().subtract(29, "days").startOf("day").toDate(),
    moment().endOf("day").toDate(),
  ],
  "This Month": [
    moment().startOf("month").startOf("day").toDate(),
    moment().endOf("month").endOf("day").toDate(),
  ],
  "Last Month": [
    moment().subtract(1, "month").startOf("month").startOf("day").toDate(),
    moment().subtract(1, "month").endOf("month").endOf("day").toDate(),
  ],
};
