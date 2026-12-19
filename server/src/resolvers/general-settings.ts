import { GraphQLError } from "graphql";
import type {
  Context,
  UpdateGeneralSettingsArgs,
} from "../type/general-settings";
import { logAudit } from "../utils/common-function";
import { sequelize } from "../models";
import {
  fetchSupersetDashboards,
  testSupersetConnectionRaw,
} from "../utils/superset-client";
import {
  fetchGrafanaDashboards,
  testGrafanaConnectionRaw,
} from "../utils/grafana-client";
import fs from "fs";
import path from "path";

/**
 * Secret settings (e.g. SUPERSET_PASSWORD) are never sent to the browser.
 * The client receives SECRET_MASK; sending SECRET_MASK back keeps the stored value.
 */
export const SECRET_MASK = "••••••••";
const isSecretField = (field?: string | null) => /(_PASSWORD|_SECRET|_TOKEN)$/i.test(String(field || ""));
const unmask = (v?: string | null): string | undefined => (v === SECRET_MASK || v === null ? undefined : v);

/**
 * Setting types managed by dedicated, permission-checked APIs (BI Studio →
 * Metadata Connection). They are never listed or written through the generic
 * general-settings operations.
 */
const PROTECTED_TYPES = new Set(["SUPERSET_META"]);
const protectedTypeError = () =>
  new GraphQLError("This setting is managed in BI Studio → Metadata Connection", {
    extensions: { code: "FORBIDDEN" },
  });

export default {
  Query: {
    generalSettings: async (_: any, args: any, context: any) => {
      try {
        const where: any = {};
        if (args?.type) where.type = args?.type;

        const generalSettings = await context.models.general_settings.findAll({
          attributes: ["id", "type", "field", "value"],
          where,
        });

        return generalSettings
          .filter((setting: any) => !PROTECTED_TYPES.has(setting.type))
          .map((setting: any) => {
          const row = setting.get();
          return isSecretField(row.field) && row.value ? { ...row, value: SECRET_MASK } : row;
        });
      } catch (error: any) {
        console.log(error);
        throw new GraphQLError("Failed to fetch general settings", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
  Mutation: {
    updateGeneralSettings: async (
      __: any,
      args: UpdateGeneralSettingsArgs,
      { models, user }: Context,
    ) => {
      const transaction = await sequelize.transaction();

      try {
        const { id, type, field, value } = args;
        if (PROTECTED_TYPES.has(type)) throw protectedTypeError();
        if (value === SECRET_MASK) {
          // Masked secret sent back unchanged → keep the stored value.
          await transaction.rollback();
          return id ? await models.general_settings.findByPk(id) : null;
        }

        if (
          type !== "BI_TOOLS" &&
          type !== "APPLICATION_BRANDING" &&
          value.trim() === ""
        ) {
          throw new GraphQLError(
            "Value is required and must be a non-empty string",
            {
              extensions: { code: "BAD_USER_INPUT" },
            },
          );
        }
        let generalSetting;
        if (id) {
          generalSetting = await models.general_settings.findByPk(id);

          if (!generalSetting) {
            throw new GraphQLError("General Setting not found with given ID", {
              extensions: { code: "NOT_FOUND" },
            });
          }
          if (PROTECTED_TYPES.has(generalSetting.type)) throw protectedTypeError();

          const oldValue = generalSetting.value;

          await generalSetting.update(
            {
              value,
              updated_by: user?.id,
            },
            { transaction },
          );

          await logAudit({
            models,
            action: "General Settings Updated",
            description: `Setting ${field || ""} updated.`,
            type: "generalSettings",
            created_by: user?.id,
            updated_by: user?.id,
          });
        } else {
          generalSetting = await models.general_settings.create(
            {
              type,
              field,
              value,
              created_by: user?.id,
            },
            { transaction },
          );
        }
        await transaction.commit();
        return generalSetting;
      } catch (error: any) {
        await transaction.rollback();
        throw new GraphQLError("Failed to update", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
    upsertGeneralSetting: async (
      __: any,
      {
        id,
        type,
        field,
        value,
      }: { id?: number; type: string; field?: string; value: string },
      { models, user }: Context,
    ) => {
      if (PROTECTED_TYPES.has(type)) throw protectedTypeError();
      if (value === SECRET_MASK) {
        return models.general_settings.findOne({ where: { type, field: field || "config" } });
      }
      const transaction = await sequelize.transaction();
      try {
        const targetField = field || "config";
        let setting = await models.general_settings.findOne({
          where: { type, field: targetField },
          transaction,
        });

        if (setting) {
          await setting.update(
            {
              value,
              updated_by: user?.id,
            },
            { transaction },
          );
        } else {
          setting = await models.general_settings.create(
            {
              type,
              field: targetField,
              value,
              created_by: user?.id,
              updated_by: user?.id,
            },
            { transaction },
          );
        }

        await transaction.commit();
        return setting;
      } catch (error: any) {
        await transaction.rollback();
        throw new GraphQLError("Failed to upsert setting", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
    uploadWorkspaceLogo: async (
      _: any,
      {
        file_name,
        base64,
        content_type,
      }: { file_name: string; base64: string; content_type?: string },
    ) => {
      try {
        const uploadDir = path.resolve("uploads", "branding");
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }

        const cleanBase64 = base64.includes(",")
          ? base64.split(",")[1]
          : base64;
        const buffer = Buffer.from(cleanBase64, "base64");

        const unique = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
        let safeName = file_name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
        if (!safeName.includes(".")) {
          const ext = (content_type || "image/png").split("/")[1] || "png";
          safeName = `${safeName}.${ext}`;
        }
        const fileNameWithUnique = `${unique}-${safeName}`;
        const filePath = path.join(uploadDir, fileNameWithUnique);

        fs.writeFileSync(filePath, buffer);

        const relativePath = `/uploads/branding/${fileNameWithUnique}`;

        return {
          success: true,
          message: "Logo uploaded successfully",
          path: relativePath,
        };
      } catch (error: any) {
        throw new GraphQLError(`Failed to upload logo: ${error.message}`, {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
    deleteWorkspaceLogo: async (_: any, { file_url }: { file_url: string }) => {
      try {
        if (file_url) {
          const fileName = path.basename(file_url);
          const filePath = path.resolve("uploads", "branding", fileName);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }
        return {
          success: true,
          message: "Logo deleted successfully",
        };
      } catch (error: any) {
        return {
          success: false,
          message: `Failed to delete logo: ${error.message}`,
        };
      }
    },
    testBiConnection: async (
      _: any,
      {
        source,
        url,
        username,
        password,
      }: { source: string; url?: string; username?: string; password?: string },
    ) => {
      try {
        if (source === "superset") {
          await testSupersetConnectionRaw(url, username, unmask(password));
          return {
            success: true,
            message: "Successfully connected to Superset!",
          };
        } else if (source === "grafana") {
          await testGrafanaConnectionRaw(url, username, unmask(password));
          return {
            success: true,
            message: "Successfully connected to Grafana!",
          };
        }
        return { success: false, message: "Unknown source" };
      } catch (error: any) {
        return { success: false, message: error.message };
      }
    },
  },
};
