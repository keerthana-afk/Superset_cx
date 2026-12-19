// Color scheme definitions for CX Designer canvas theming.
// These map the colorScheme setting in Redux to actual color values.
export const colorSchemes: Record<
  string,
  { primary: string; secondary: string }
> = {
  blue: { primary: "#1677ff", secondary: "#e6f4ff" },
  purple: { primary: "#722ed1", secondary: "#f9f0ff" },
  green: { primary: "#52c41a", secondary: "#f6ffed" },
  teal: { primary: "#13c2c2", secondary: "#e6fffb" },
  orange: { primary: "#fa8c16", secondary: "#fff7e6" },
  red: { primary: "#f5222d", secondary: "#fff1f0" },
};

// Font family options for form builder / theme designer
export const fontFamilies: { label: string; value: string }[] = [
  { label: "Inter", value: "Inter, sans-serif" },
  { label: "Roboto", value: "Roboto, sans-serif" },
  { label: "Open Sans", value: "'Open Sans', sans-serif" },
  { label: "Poppins", value: "Poppins, sans-serif" },
  { label: "Lato", value: "Lato, sans-serif" },
  { label: "Nunito", value: "Nunito, sans-serif" },
  { label: "Arial", value: "Arial, sans-serif" },
  {
    label: "System Default",
    value: "-apple-system, BlinkMacSystemFont, sans-serif",
  },
];
