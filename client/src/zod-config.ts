import { z } from "zod";

// Keep the Zod 3 message for missing values ("Required") after upgrading to Zod 4.
// Returning undefined falls back to Zod's default message for every other issue.
z.config({
  customError: (iss) =>
    iss.code === "invalid_type" && iss.input === undefined ? "Required" : undefined,
});
