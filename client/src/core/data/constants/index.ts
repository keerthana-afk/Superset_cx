import moment from "moment";
import { z } from "zod";

export const rolePermissionSchema = z.object({
  name: z
    .string()
    .min(1, { message: "Name is required" })
    .min(3, { message: "Role name should be more than 3 characters" }),
  permissions: z
    .array(z.string())
    .min(1, { message: "At least one permission must be selected" }),
});

export type RolePermissionInput = z.infer<typeof rolePermissionSchema>;

export const permissionSchema = {
  // 1. Users
  VIEW_USER: "viewUser",
  CREATE_USER: "createUser",
  UPDATE_USER: "updateUser",
  DELETE_USER: "deleteUser",

  // 2. Roles and Permissions
  VIEW_ROLE: "viewRole",
  CREATE_ROLE: "createRole",
  UPDATE_ROLE: "updateRole",
  DELETE_ROLE: "deleteRole",

  // 3. Authentication
  VIEW_AUTH_PROVIDER: "viewAuthProvider",
  UPDATE_AUTH_PROVIDER: "updateAuthProvider",

  // 4. Audit Logs
  VIEW_AUDIT_LOGS: "viewAuditLogs",

  // 5. Report Settings
  VIEW_REPORT_SETTINGS: "viewReportSettings",
  CREATE_REPORT_SETTINGS: "createReportSettings",
  UPDATE_REPORT_SETTINGS: "updateReportSettings",
  DELETE_REPORT_SETTINGS: "deleteReportSettings",
  MANAGE_DASHBOARD_REPORTS: "manageDashboardReports",

  // 6. General Settings
  VIEW_GENERAL_SETTINGS: "viewGeneralSettings",
  UPDATE_GENERAL_SETTINGS: "updateGeneralSettings",

  // 7. Workflows
  VIEW_WORKFLOW: "viewWorkflow",
  CREATE_WORKFLOW: "createWorkflow",
  UPDATE_WORKFLOW: "updateWorkflow",
  DELETE_WORKFLOW: "deleteWorkflow",
  VIEW_WORKFLOW_GROUP: "viewWorkflowGroup",

  // 8. Audio Group
  VIEW_AUDIO_GROUPS: "viewAudioGroup",
  CREATE_AUDIO_GROUPS: "createAudioGroup",
  UPDATE_AUDIO_GROUPS: "updateAudioGroup",
  DELETE_AUDIO_GROUPS: "deleteAudioGroup",

  // 9. Properties
  VIEW_NODE_CONFIG: "viewNodeConfig",
  UPDATE_NODE_CONFIG: "updateNodeConfig",
  VIEW_PROPERTIES: "viewProperties",
  CREATE_PROPERTIES: "createProperties",
  UPDATE_PROPERTIES: "updateProperties",
  DELETE_PROPERTIES: "deleteProperties",

  // 10. Holiday List
  VIEW_HOLIDAY_LIST: "viewHolidayList",
  CREATE_HOLIDAY_LIST: "createHolidayList",
  UPDATE_HOLIDAY_LIST: "updateHolidayList",
  DELETE_HOLIDAY_LIST: "deleteHolidayList",

  // 11. Applications
  VIEW_APPLICATIONS: "viewApplications",
  CREATE_APPLICATIONS: "createApplications",
  UPDATE_APPLICATIONS: "updateApplications",
  DELETE_APPLICATIONS: "deleteApplications",

  // 12 & 13. Historical & Live Reports
  VIEW_HISTORICAL_REPORTS: "viewHistoricalReports",
  VIEW_LIVE_REPORTS: "viewLiveReports",
  VIEW_DASHBOARD_REPORTS: "viewDashboardReports",
  
  // 14. Analytics
  MANAGE_CUSTOM_DASHBOARDS: "manageCustomDashboards",
  MANAGE_VIEW_MANAGER: "manageViewManager",

};

export const permissionGroups = [
  {
    category: "Administration",
    icon: "user-star",
    items: [
      {
        name: "Users",
        view: permissionSchema.VIEW_USER,
        create: permissionSchema.CREATE_USER,
        update: permissionSchema.UPDATE_USER,
        delete: permissionSchema.DELETE_USER,
      },
      {
        name: "Roles and Permissions",
        view: permissionSchema.VIEW_ROLE,
        create: permissionSchema.CREATE_ROLE,
        update: permissionSchema.UPDATE_ROLE,
        delete: permissionSchema.DELETE_ROLE,
      },
      {
        name: "Audit Logs",
        view: permissionSchema.VIEW_AUDIT_LOGS,
      },
      {
        name: "Report Settings",
        view: permissionSchema.VIEW_REPORT_SETTINGS,
        create: permissionSchema.CREATE_REPORT_SETTINGS,
        update: permissionSchema.UPDATE_REPORT_SETTINGS,
        delete: permissionSchema.DELETE_REPORT_SETTINGS,
      },
      {
        name: "General Settings",
        view: permissionSchema.VIEW_GENERAL_SETTINGS,
        update: permissionSchema.UPDATE_GENERAL_SETTINGS,
      },
    ],
  },
  {
    category: "CX Designer",
    icon: "git-branch",
    items: [
      {
        name: "Workflows",
        view: permissionSchema.VIEW_WORKFLOW,
        create: permissionSchema.CREATE_WORKFLOW,
        update: permissionSchema.UPDATE_WORKFLOW,
        delete: permissionSchema.DELETE_WORKFLOW,
      },
      {
        name: "Audio Group",
        view: permissionSchema.VIEW_AUDIO_GROUPS,
        create: permissionSchema.CREATE_AUDIO_GROUPS,
        update: permissionSchema.UPDATE_AUDIO_GROUPS,
        delete: permissionSchema.DELETE_AUDIO_GROUPS,
      },
      {
        name: "Properties",
        view: permissionSchema.VIEW_PROPERTIES,
        create: permissionSchema.CREATE_PROPERTIES,
        update: permissionSchema.UPDATE_PROPERTIES,
        delete: permissionSchema.DELETE_PROPERTIES,
      },
      {
        name: "Holiday List",
        view: permissionSchema.VIEW_HOLIDAY_LIST,
        create: permissionSchema.CREATE_HOLIDAY_LIST,
        update: permissionSchema.UPDATE_HOLIDAY_LIST,
        delete: permissionSchema.DELETE_HOLIDAY_LIST,
      },
      {
        name: "Applications",
        view: permissionSchema.VIEW_APPLICATIONS,
        create: permissionSchema.CREATE_APPLICATIONS,
        update: permissionSchema.UPDATE_APPLICATIONS,
        delete: permissionSchema.DELETE_APPLICATIONS,
      },
    ],
  },
  {
    category: "Analytics",
    icon: "chart-histogram",
    items: [
      {
        name: "Dashboard Reports",
        view: permissionSchema.VIEW_DASHBOARD_REPORTS,
        update: permissionSchema.MANAGE_DASHBOARD_REPORTS,
      },
/*
      {
        name: "Custom Dashboards",
        view: permissionSchema.MANAGE_CUSTOM_DASHBOARDS,
      },
      {
        name: "View Manager",
        view: permissionSchema.MANAGE_VIEW_MANAGER,
      },
*/
      {
        name: "Historical Reports",
        view: permissionSchema.VIEW_HISTORICAL_REPORTS,
      },
      {
        name: "Live Reports",
        view: permissionSchema.VIEW_LIVE_REPORTS,
      },
    ],
  },
];

export const rolesSchema = permissionGroups.flatMap((group) =>
  group.items.map((item) => ({ ...item, category: group.category })),
);

export const DateRangePresets = {
  Today: [moment().toDate(), moment().toDate()],
  Yesterday: [
    moment().subtract(1, "days").toDate(),
    moment().subtract(1, "days").toDate(),
  ],
  "Last 7 Days": [moment().subtract(6, "days").toDate(), moment().toDate()],
  "Last 30 Days": [moment().subtract(29, "days").toDate(), moment().toDate()],
  "This Month": [
    moment().startOf("month").toDate(),
    moment().endOf("month").toDate(),
  ],
  "Last Month": [
    moment().subtract(1, "month").startOf("month").toDate(),
    moment().subtract(1, "month").endOf("month").toDate(),
  ],
};

export const departmentSchema = z.object({
  code: z.string().min(1, { message: "Department code is required" }),
  name: z.string().min(1, { message: "Department name is required" }),
});

export type DepartmentInput = z.infer<typeof departmentSchema>;

export const designationSchema = z.object({
  code: z.string().min(1, { message: "Designation code is required" }),
  name: z.string().min(1, { message: "Designation name is required" }),
});

export type DesignationInput = z.infer<typeof designationSchema>;

export const branchSchema = z.object({
  name: z.string().min(1, { message: "Name is required" }),
  address: z.string().min(1, { message: "Address is required" }),
  phone1: z.string().min(1, { message: "Phone number is required" }),
  phone2: z.string().optional(),
  country_code: z.string().min(1, { message: "Country is required" }),
  state_id: z.string().min(1, { message: "State is required" }),
  city_id: z.string().min(1, { message: "City is required" }),
});

export type BranchInput = z.infer<typeof branchSchema>;
export const PRESET_BOT_AVATARS = [
  "https://cdn-icons-png.flaticon.com/512/4712/4712109.png",
  "https://cdn-icons-png.flaticon.com/512/4712/4712112.png",
  "https://cdn-icons-png.flaticon.com/512/4712/4712110.png",
];

export const PRESET_BG_COLORS = [
  { label: "Gray Light", value: "#f3f4f6", darkValue: "#111827" },
  { label: "White/Full Dark", value: "#ffffff", darkValue: "#000000" },
  { label: "Blue", value: "#eff6ff", darkValue: "#1e3a8a" },
  { label: "Indigo", value: "#eef2ff", darkValue: "#312e81" },
  { label: "Purple", value: "#f5f3ff", darkValue: "#4c1d95" },
  { label: "Pink", value: "#fdf2f8", darkValue: "#831843" },
  { label: "Rose", value: "#fff1f2", darkValue: "#881337" },
  { label: "Red", value: "#fef2f2", darkValue: "#7f1d1d" },
  { label: "Orange", value: "#fff7ed", darkValue: "#7c2d12" },
  { label: "Amber", value: "#fffbeb", darkValue: "#78350f" },
  { label: "Yellow", value: "#fefce8", darkValue: "#713f12" },
  { label: "Lime", value: "#f7fee7", darkValue: "#365314" },
  { label: "Green", value: "#f0fdf4", darkValue: "#14532d" },
];

export const PRESET_BG_IMAGES = [
  {
    label: "Classic Doodle",
    url: "https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png",
  },
  {
    label: "Cubes",
    url: "https://www.transparenttextures.com/patterns/cubes.png",
  },
  {
    label: "Diamonds",
    url: "https://www.transparenttextures.com/patterns/diamond-upholstery.png",
  },
  {
    label: "Subtle Dots",
    url: "https://www.transparenttextures.com/patterns/subtle-dots.png",
  },
  {
    label: "Triangles",
    url: "https://www.transparenttextures.com/patterns/double-lined-grid.png",
  },
  {
    label: "Leaves",
    url: "https://www.transparenttextures.com/patterns/leaf.png",
  },
  {
    label: "Diagonal",
    url: "https://www.transparenttextures.com/patterns/diagonal-stripes.png",
  },
  {
    label: "Carbon Fiber",
    url: "https://www.transparenttextures.com/patterns/carbon-fibre.png",
  },
  {
    label: "Grid",
    url: "https://www.transparenttextures.com/patterns/grid-me.png",
  },
  {
    label: "Paper",
    url: "https://www.transparenttextures.com/patterns/paper-fibers.png",
  },
  {
    label: "Circles",
    url: "https://www.transparenttextures.com/patterns/circle-blues.png",
  },
  {
    label: "Food",
    url: "https://www.transparenttextures.com/patterns/food.png",
  },
  {
    label: "Geometry",
    url: "https://www.transparenttextures.com/patterns/geometry.png",
  },
  {
    label: "Notebook",
    url: "https://www.transparenttextures.com/patterns/notebook.png",
  },
  {
    label: "Padded",
    url: "https://www.transparenttextures.com/patterns/padded-little.png",
  },
];

export const PRESET_ACCENT_COLORS = [
  "#3b82f6",
  "#0ea5e9",
  "#06b6d4",
  "#10b981",
  "#22c55e",
  "#84cc16",
  "#eab308",
  "#f59e0b",
  "#f97316",
  "#ef4444",
  "#ec4899",
  "#d946ef",
  "#8b5cf6",
  "#6366f1",
];

export const getContrastColor = (hexColor: string) => {
  if (!hexColor || hexColor === "transparent") return "#1f2937";
  try {
    const hex = hexColor.replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 128 ? "#1f2937" : "#ffffff";
  } catch {
    return "#1f2937";
  }
};
