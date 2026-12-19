import models from "../../models";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import { hash } from "bcryptjs";
import jwt from "jsonwebtoken";
import { login } from "../../config/passport";
import { splitDomainLogin } from "../../config/ldap-auth";
import { decryptData, encryptData } from "../../utils/crypto";
import { fitAuditDescription } from "../../utils/common-function";

const writeAudit = async (row: {
  action: string;
  description: string;
  type: string;
  created_by?: number | null;
  updated_by?: number | null;
}) => {
  try {
    await models.audit_log.create({
      ...row,
      description: fitAuditDescription(row.description),
    });
  } catch (err: any) {
    console.error("[Audit Log] Failed to write:", err?.message || err);
  }
};

const generateToken = (userId: string) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET as string, {
    expiresIn: "1d",
  });
};

export default {
  Query: {
    verifyToken: async (_: any, __: any, { token }: { token?: any }) => {
      try {
        if (!token) return { validity: false, permissions: null };

        const decoded = jwt.verify(
          token,
          process.env.JWT_SECRET as string,
        ) as any;

        const userId = Number(decoded.id || decoded.userId);
        let user = await models.user.findByPk(userId, {
          include: [
            {
              model: models.role,
              as: "role",
              attributes: ["permissions"],
            },
          ],
        });

        let permissions = String(user?.role?.permissions || "")
          .split(",")
          .map((item: string) => item.trim())
          .filter(Boolean);
        return {
          validity: !!decoded,
          permissions: encryptData(permissions || []),
          id: user?.id,
          name: `${user?.first_name || ""} ${user?.last_name || ""}`,
          profile_img: user?.profile_img || "",
          email: user?.email || "",
        };
      } catch (error) {
        return false;
      }
    },

    checkUserAuthType: async (_: any, { email }: { email: string }) => {
      try {
        const cleaned = (email || "").trim();
        const domainLogin = splitDomainLogin(cleaned);
        const user = await models.user.findOne({
          where: {
            [Op.or]: [
              { email: { [LIKE_OP]: cleaned } },
              { username: { [LIKE_OP]: cleaned } },
              { first_name: { [LIKE_OP]: cleaned } },
              { last_name: { [LIKE_OP]: cleaned } },
              ...(domainLogin
                ? [
                    { email: { [LIKE_OP]: domainLogin.username } },
                    { username: { [LIKE_OP]: domainLogin.username } },
                  ]
                : []),
            ],
          },
        });
        if (user && (!domainLogin || user.social_source === "ldap" || user.email === cleaned || user.username === cleaned)) {
          console.log(
            `[checkUserAuthType] User found: "${user.email}" (authType: ${user.social_source || "local"})`,
          );
          return {
            exists: true,
            authType: user.social_source || "local",
            email: user.email,
          };
        }
        console.log(
          `[checkUserAuthType] User NOT found for input: "${cleaned}"`,
        );
        return {
          exists: false,
          authType: "local",
          email: cleaned,
        };
      } catch (err: any) {
        console.error(
          `[checkUserAuthType] Exception looking up user "${email}":`,
          err.message || err,
        );
        return {
          exists: false,
          authType: "local",
          email,
        };
      }
    },
  },
  Mutation: {
    logout: async (_: any, __: any, context: any) => {
      console.log("[LOGOUT MUTATION] Called. Context User:", context?.user);
      if (context?.user?.id) {
        console.log("[LOGOUT MUTATION] Creating audit log for:", context.user.email);
        await models.audit_log.create({
          action: "User Logout",
          description: `User "${context.user.email}" logged out`,
          type: "login",
          created_by: context.user.id,
          updated_by: context.user.id,
        });
        console.log("[LOGOUT MUTATION] Audit log created successfully.");
      } else {
        console.log("[LOGOUT MUTATION] Context user ID missing! Cannot create log.");
      }
      return true;
    },
    signup: async (
      _: any,
      {
        email,
        password,
        first_name,
        last_name,
      }: {
        email: string;
        password: string;
        first_name: string;
        last_name?: string;
      },
    ) => {
      try {
        if (!first_name || !password || !email)
          throw new Error("invalid details");
        const hashedPassword = await hash(password, 10);

        const user = await models.user.create({
          email,
          password: hashedPassword,
          first_name,
          last_name,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        await models.audit_log.create({
          action: "User Signup",
          description: `User "${user?.email}" signed up successfully`,
          type: "authentication",
          created_by: user.id,
          updated_by: user.id,
        });
        return { token: generateToken(user.id), user };
      } catch (err: any) {
        throw new Error("error occured");
      }
    },

    login: async (_: any, { email, password }: any, context: any) => {
      let ldapUser: any = null;
      try {
        const cleaned = (email || "").trim();
        console.log(
          `[Unified Login] ══════════════════════════════════════════`,
        );
        console.log(`[Unified Login] Attempting login for: "${cleaned}"`);

        // Check if user exists in local database by email or username.
        // DOMAIN\user matches the username part only for an LDAP user.
        const domainLogin = splitDomainLogin(cleaned);
        let existingUser = await models.user.findOne({
          where: {
            [Op.or]: [
              { email: { [LIKE_OP]: cleaned } },
              { username: { [LIKE_OP]: cleaned } },
            ],
          },
        });
        if (!existingUser && domainLogin) {
          const domainUser = await models.user.findOne({
            where: {
              social_source: "ldap",
              [Op.or]: [
                { email: { [LIKE_OP]: domainLogin.username } },
                { username: { [LIKE_OP]: domainLogin.username } },
              ],
            },
          });
          existingUser = domainUser;
        }

        // An LDAP user signs in from the existing local profile. No password is collected.
        if (existingUser && existingUser.social_source === "ldap") {
          ldapUser = existingUser;
          const userWithRole = await models.user.findByPk(existingUser.id, {
            include: [{ model: models.role, as: "role" }],
          });
          const token = jwt.sign(
            {
              id: existingUser.id,
              email: existingUser.email,
              username: existingUser.username,
            },
            process.env.JWT_SECRET as string,
            { expiresIn: "24h" },
          );
          const roleName = userWithRole?.role?.name || "-";
          const matchedBy =
            String(existingUser.email || "").toLowerCase() ===
            cleaned.toLowerCase()
              ? "email"
              : "username";
          await writeAudit({
            action: "LDAP Login",
            description: `LDAP login succeeded for "${cleaned}" as "${existingUser.email}" (user id ${existingUser.id}, username ${existingUser.username || "-"}, role "${roleName}"). Matched by ${matchedBy}. Signed in from the local LDAP profile; directory bind was not used.`,
            type: "login",
            created_by: existingUser.id,
            updated_by: existingUser.id,
          });
          return {
            token,
            user: userWithRole ? userWithRole.toJSON() : existingUser.toJSON(),
          };
        }

        // Local authentication via passport
        console.log(
          `[Unified Login] Authenticating "${cleaned}" via Local Strategy...`,
        );
        const decryptedPassword = password ? decryptData(password) : "";
        const decryptedData = {
          email: cleaned,
          password: decryptedPassword,
        };
        let result: any = await login(decryptedData);
        if (result && result.ok) {
          console.log(
            `[Unified Login] ✅ Local Authentication successful for "${cleaned}"`,
          );
          await models.audit_log.create({
            action: "User Login",
            description: `User "${cleaned}" logged in successfully`,
            type: "login",
            created_by: result.user.id,
            updated_by: result.user.id,
          });
          return result;
        }
        throw new Error("Invalid email or password.");
      } catch (err: any) {
        console.error(
          `[Unified Login] ❌ Login error for "${email}":`,
          err.message || err,
        );
        
        let failedUserId = null;
        try {
          const u = await models.user.findOne({ where: { email: (email || "").trim() } });
          if (u) failedUserId = u.id;
        } catch (e) {}

        if (ldapUser) {
          await writeAudit({
            action: "LDAP Login Failed",
            description: `LDAP login failed for "${(email || "").trim()}" (local user "${ldapUser.email}", id ${ldapUser.id}, username ${ldapUser.username || "-"}). ${err.message || "Login failed"}`,
            type: "login",
            created_by: ldapUser.id,
            updated_by: ldapUser.id,
          });
        } else {
          await models.audit_log.create({
            action: "User Login Failed",
            description: fitAuditDescription(
              `Failed login attempt for "${email}"`,
            ),
            type: "login",
            created_by: failedUserId,
            updated_by: failedUserId,
          });
        }

        throw new Error(err.message || "Invalid credentials");
      }
    },

    ldapLogin: async (_: any, { email, password }: any) => {
      console.log(
        `[LDAP Login Resolver] ══════════════════════════════════════════`,
      );
      console.log(
        `[LDAP Login Resolver] Initiating LDAP login for: "${email}"`,
      );
      try {
        process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
        const targetUrl = `${process.env.BASE_URL || "http://localhost:3002"}/auth/ldap`;
        console.log(
          `[LDAP Login Resolver] Posting credentials to: ${targetUrl}`,
        );

        const response = await fetch(targetUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: email,
            password: decryptData(password),
          }),
        });
        process.env.NODE_TLS_REJECT_UNAUTHORIZED = "1";

        if (!response.ok) {
          const errText = await response.text().catch(() => "");
          console.error(
            `[LDAP Login Resolver] ❌ Authentication failed with HTTP status ${response.status}: ${errText}`,
          );
          const failure = new Error(
            errText ||
              "LDAP Authentication failed. Check credentials or server binding.",
          );
          (failure as any).httpStatus = response.status;
          throw failure;
        }

        const data = await response.json();
        console.log(
          `[LDAP Login Resolver] ✅ LDAP Authentication SUCCESSFUL for: "${email}"`,
        );
        return data;
      } catch (error: any) {
        console.error(
          `[LDAP Login Resolver] ❌ Error:`,
          error.message || error,
        );
        const account = (email || "").trim() || "-";
        let failedUserId: number | null = null;
        try {
          const u = await models.user.findOne({
            where: {
              [Op.or]: [
                { email: { [LIKE_OP]: account } },
                { username: { [LIKE_OP]: account } },
              ],
            },
          });
          if (u) failedUserId = u.id;
        } catch (lookupErr) {
          console.error("[LDAP Login Resolver] User lookup for audit failed");
        }
        const status = error.httpStatus ? `HTTP ${error.httpStatus}. ` : "";
        let rawReason = String(error.message || "Login failed");
        try {
          const parsed = JSON.parse(rawReason);
          if (parsed?.message) rawReason = String(parsed.message);
        } catch {
          /* response body was plain text */
        }
        const reason = rawReason.replace(/\s+/g, " ").trim().slice(0, 140);
        await writeAudit({
          action: "LDAP Login Failed",
          description: `LDAP directory login failed for "${account}". ${status}${reason}`,
          type: "login",
          created_by: failedUserId,
          updated_by: failedUserId,
        });
        throw new Error(error.message || "Login failed");
      }
    },

    generateApiToken: async (_: any, { expiresIn, email }: any) => {
      try {
        let userEmail = email || "admin@admin.com";
        const user = await models.user.findOne({ where: { email: userEmail } });
        if (!user) {
          throw new Error(`User with email ${userEmail} not found`);
        }
        
        const payload = {
          id: user.id,
          userId: user.id,
          email: user.email,
          username: user.username,
        };

        const options: jwt.SignOptions = {};
        if (expiresIn && expiresIn.toLowerCase() !== "never") {
          options.expiresIn = expiresIn as any;
        }

        const token = jwt.sign(payload, process.env.JWT_SECRET as string, options);
        return token;
      } catch (err: any) {
        console.error("Error generating API token:", err.message);
        throw new Error("Failed to generate API token");
      }
    },
  },
};
