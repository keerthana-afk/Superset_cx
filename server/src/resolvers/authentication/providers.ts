import { GraphQLError } from "graphql";
import moment from "moment";
import { Op } from "sequelize";
import * as lodash from "lodash";
import GraphQLJSON from "graphql-type-json";
import { initializeProviders } from "../../config/passport";

import { diagnoseLDAP } from "../../config/ldap-auth";
import { resolveLdapUser } from "../../config/ldap-user-mapping";
import { fitAuditDescription } from "../../utils/common-function";

const clipAuditValue = (value: any): string => {
  const text =
    value === undefined || value === null || String(value).trim() === ""
      ? "-"
      : String(value).replace(/\s+/g, " ").trim();
  return text.length > 40 ? `${text.slice(0, 37)}...` : text;
};

const writeConfigAudit = async (
  models: any,
  userId: number | null | undefined,
  action: string,
  description: string,
) => {
  try {
    await models.audit_log.create({
      action,
      description: fitAuditDescription(description),
      type: "authentication",
      created_by: userId || null,
      updated_by: userId || null,
    });
  } catch (err: any) {
    console.error("[LDAP Config Audit] Failed to write:", err?.message || err);
  }
};

const providerFields = [
  "id",
  "name",
  "display_name",
  "config",
  "is_enabled",
  "role_id",
];

export default {
  JSON: GraphQLJSON,
  Query: {
    authProvider: async (_: any, args: any, context: any) => {
      try {
        const authProvider = await context.models.auth_provider.findOne({
          attributes: [
            "id",
            "name",
            "display_name",
            "config",
            "role_id",
            "is_enabled",
            "created_at",
            "created_by",
            "updated_at",
            "updated_by",
          ],
          include: [
            {
              model: context.models.role,
              required: false,
            },
          ],
        });

        if (!authProvider) {
          throw new GraphQLError("Authentication provider not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }
        authProvider.config = JSON.parse(authProvider.config || "{}");
        return authProvider;
      } catch (error: any) {
        console.log(error);
        throw new GraphQLError("Failed to fetch Authentication provider", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },

  Mutation: {
    upsertAuthProvider: async (_: any, args: any, context: any) => {
      try {
        const { id } = args;
        const existingAuthProvider = id
          ? await context.models.auth_provider.findByPk(id)
          : null;

        const isSameTypeExist = await context.models.auth_provider.findOne({
          where: {
            name: args.name,
            is_enabled: true,
          },
        });

        if (
          isSameTypeExist &&
          (!existingAuthProvider ||
            (id !== isSameTypeExist.id && args.is_enabled))
        )
          throw new GraphQLError(
            `Provider of type ${args.name} is already exist in active state`,
            {
              extensions: {
                code: "BAD_USER_INPUT",
                details: `Provider of type ${args.name} is already exist in active state`,
              },
            },
          );

        let providerData = lodash.pick(args, providerFields);
        providerData.config = JSON.stringify(providerData.config);

        const timestamp = moment.utc().format();
        const userId = context?.user?.id;

        const providerDataWithMeta = {
          ...providerData,
          updated_at: timestamp,
          updated_by: userId,
        };

        if (id) {
          await context.models.auth_provider.update(
            {
              ...providerDataWithMeta,
              created_at: existingAuthProvider.created_at,
              created_by: existingAuthProvider.created_by,
            },
            { where: { id } },
          );
        } else {
          await context.models.auth_provider.create({
            ...providerDataWithMeta,
            created_at: timestamp,
            created_by: userId,
          });
        }

        let previousConfig: any = {};
        try {
          previousConfig = JSON.parse(existingAuthProvider?.config || "{}");
        } catch {
          previousConfig = {};
        }
        const nextConfig = args.config || {};
        const roleName = async (roleId: any) => {
          if (!roleId) return "-";
          const role = await context.models.role.findByPk(roleId, {
            attributes: ["name"],
          });
          return role?.name || String(roleId);
        };
        const previousRole = await roleName(existingAuthProvider?.role_id);
        const nextRole = await roleName(args.role_id);
        const enabledText = (value: any) =>
          value === false ? "off" : "on";

        let description: string;
        if (!existingAuthProvider) {
          description = `LDAP configuration created. Display "${clipAuditValue(args.display_name)}", URL "${clipAuditValue(nextConfig.url)}", Bind DN "${clipAuditValue(nextConfig.bindDN)}", Search base "${clipAuditValue(nextConfig.searchBase)}", Filter "${clipAuditValue(nextConfig.searchFilter)}", Role "${clipAuditValue(nextRole)}", Enabled ${enabledText(args.is_enabled)}. Bind password set.`;
        } else {
          const changes: string[] = [];
          const track = (label: string, before: any, after: any) => {
            const from = clipAuditValue(before);
            const to = clipAuditValue(after);
            if (from !== to) changes.push(`${label} "${from}" -> "${to}"`);
          };
          track("Display", existingAuthProvider.display_name, args.display_name);
          track("URL", previousConfig.url, nextConfig.url);
          track("Bind DN", previousConfig.bindDN, nextConfig.bindDN);
          track("Search base", previousConfig.searchBase, nextConfig.searchBase);
          track("Filter", previousConfig.searchFilter, nextConfig.searchFilter);
          track(
            "Secure connection",
            previousConfig.secureConnectionEnabled ? "on" : "off",
            nextConfig.secureConnectionEnabled ? "on" : "off",
          );
          track("Role", previousRole, nextRole);
          if (enabledText(existingAuthProvider.is_enabled) !== enabledText(args.is_enabled)) {
            changes.push(
              `Enabled ${enabledText(existingAuthProvider.is_enabled)} -> ${enabledText(args.is_enabled)}`,
            );
          }
          const previousPassword = previousConfig.bindCredentials || "";
          const nextPassword = nextConfig.bindCredentials || "";
          if (previousPassword !== nextPassword) {
            changes.push(
              previousPassword ? "Bind password changed" : "Bind password set",
            );
          }
          description = changes.length
            ? `LDAP configuration updated. ${changes.join("; ")}.`
            : `LDAP configuration saved for "${clipAuditValue(args.display_name)}". No field values changed.`;
        }

        await writeConfigAudit(
          context.models,
          userId,
          existingAuthProvider
            ? "LDAP Configuration Updated"
            : "LDAP Configuration Created",
          description,
        );

        await initializeProviders();

        return {
          success: true,
          message: id
            ? "Authentication provider updated successfully"
            : "Authentication provider created successfully",
        };
      } catch (error: any) {
        console.log(error);
        throw new GraphQLError(
          `${error.message || "Failed to upsert a authentication provider"}`,
          {
            extensions: {
              code: "INTERNAL_SERVER_ERROR",
              details: error.message,
            },
          },
        );
      }
    },

    testLdapConnection: async (
      _: any,
      {
        url,
        bindDN,
        bindCredentials,
        searchBase,
        searchFilter,
        secureConnectionEnabled,
        testUsername,
        testPassword,
      }: any,
      context: any,
    ) => {
      const userId = context?.user?.id;
      if (!url || !bindDN || !bindCredentials) {
        await writeConfigAudit(
          context?.models,
          userId,
          "LDAP Connection Test Failed",
          "LDAP connection test failed. URL, Bind DN, and Bind Credentials are required.",
        );
        return {
          success: false,
          message: "LDAP URL, Bind DN, and Bind Credentials are all required.",
        };
      }
      try {
        const result = await diagnoseLDAP(
          {
            url,
            bindDN,
            bindCredentials,
            searchBase: searchBase || "",
            searchFilter: searchFilter || "",
            secureConnectionEnabled: !!secureConnectionEnabled,
          },
          { username: testUsername, password: testPassword },
        );
        let success = result.success;
        let message: string;
        if (!result.success) {
          message = `${result.error || "LDAP test failed"}${result.hint ? ` - ${result.hint}` : ""}`;
        } else if (!testUsername) {
          message =
            "LDAP server connection and service-account bind successful. Enter a test username to also check user search and login.";
        } else if (!testPassword) {
          message = `User found: ${result.user?.dn}. Enter the test password to also check the user login.`;
        } else {
          message = `LDAP login successful for ${result.user?.dn}.`;
        }

        if (result.success && result.user && testPassword) {
          const mapping = await resolveLdapUser(result.user);
          if (mapping.ok) {
            message += " The user can log in.";
          } else {
            success = false;
            message = `LDAP works, but login would fail: ${mapping.message}${mapping.hint ? ` - ${mapping.hint}` : ""}`;
          }
        }

        await writeConfigAudit(
          context?.models,
          userId,
          success ? "LDAP Connection Test" : "LDAP Connection Test Failed",
          `LDAP connection test ${success ? "succeeded" : "failed"}. URL "${clipAuditValue(url)}", Bind DN "${clipAuditValue(bindDN)}". ${clipAuditValue(message)}`,
        );
        return {
          success,
          message,
          traceId: result.traceId,
          steps: result.trace?.steps || [],
          user: result.user || null,
        };
      } catch (err: any) {
        const reason = String(err.message || err)
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 80);
        await writeConfigAudit(
          context?.models,
          userId,
          "LDAP Connection Test Failed",
          `LDAP connection test failed. URL "${clipAuditValue(url)}", Bind DN "${clipAuditValue(bindDN)}". ${reason}`,
        );
        return {
          success: false,
          message: `LDAP Connection Error: ${err.message || err}`,
        };
      }
    },
  },
};
