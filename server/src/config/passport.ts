import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as FacebookStrategy } from "passport-facebook";
import LdapStrategy from "passport-ldapauth";
import bcrypt from "bcryptjs";
import models from "../models";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { GraphQLError } from "graphql";
import { Op } from "sequelize";
import { LIKE_OP } from '../utils/core/dialect-helper';
import { fitAuditDescription } from "../utils/common-function";
import { resolveLdapUser } from "./ldap-user-mapping";
import { buildSSLOptions } from "../utils/ssl-utils";

const ldapSuccessDescription = async (
  profile: any,
  user: any,
  created: boolean,
) => {
  let roleName = "-";
  if (user?.role_id) {
    const role = await models.role.findByPk(user.role_id, {
      attributes: ["name"],
    });
    if (role?.name) roleName = role.name;
  }
  const account =
    profile?.sAMAccountName ||
    profile?.uid ||
    profile?.cn ||
    user?.email ||
    "-";
  const mail = profile?.mail || "-";
  const upn = profile?.userPrincipalName || "-";
  const display = profile?.displayName || profile?.cn || "-";
  return fitAuditDescription(
    `LDAP directory login succeeded for "${user?.email || account}". Directory account "${account}", display "${display}", mail "${mail}", upn "${upn}". Local user id ${user?.id} (${created ? "created" : "existing"}), role "${roleName}".`,
  );
};

export const loginProviderNames = {
  LDAP: "ldap",
};

export const loginProviderStrategy = {
  [loginProviderNames.LDAP]: LdapStrategy,
};

export const getLoginProviders = async () => {
  return [
    {
      name: loginProviderNames.LDAP,
      strategy: loginProviderStrategy[loginProviderNames.LDAP],
    },
  ];
};

dotenv.config();

// Register local strategy for username/password login
passport.use(
  "local",
  new LocalStrategy(
    {
      usernameField: "email",
      passwordField: "password",
      passReqToCallback: true,
    },
    async (req: any, email: string, password: string, done: any) => {
      try {
        const cleaned = (email || "").trim();
        const user = await models.user.findOne({
          where: {
            [Op.or]: [
              { email: { [LIKE_OP]: cleaned } },
              { username: { [LIKE_OP]: cleaned } },
            ],
          },
        });
        if (!user) return done(null, false);
        let isValid = user.password
          ? await bcrypt.compare(password, user.password)
          : false;
        if (!isValid && user.password && typeof password === "string") {
          isValid = await bcrypt.compare(password.trim(), user.password);
        }
        if (!isValid) return done(null, false);
        const tokenPayload = {
          id: user.id,
          email: user.email,
          username: user.username,
        };
        const token = generateToken(tokenPayload);
        return done(null, {
          ok: true,
          token,
          user: { ...user.dataValues, password: null },
        });
      } catch (err) {
        return done(err, false);
      }
    },
  ),
);

const generateToken = (user: any) => {
  return jwt.sign({ ...user }, process.env.JWT_SECRET as string, {
    expiresIn: (process.env.JWT_EXPIRES_IN || "2d") as any,
  });
};

const handleOauthCallback = async (provider: any, profile: any, done: any) => {
  try {
    const email =
      profile?.sAMAccountName ||
      profile?.mail ||
      profile?.userPrincipalName ||
      profile?.cn ||
      profile?.uid;
    console.log(`[LDAP Auth Callback] Received profile from LDAP:`, profile);
    console.log(
      `[LDAP Auth Callback] Extracted LDAP account/email: "${email}"`,
    );

    const mapping = await resolveLdapUser({
      dn: profile?.dn,
      mail: profile?.mail,
      cn: profile?.cn,
      sn: profile?.sn,
      givenName: profile?.givenName,
      sAMAccountName: profile?.sAMAccountName,
      userPrincipalName: profile?.userPrincipalName,
    });
    if (!mapping.ok) {
      return done(null, false, { message: mapping.message });
    }
    const user = mapping.user;
    const created = false;

    const tokenPayload = {
      id: user.id,
      email: user.email,
    };
    const token = generateToken(tokenPayload);
    const userData = user.dataValues;
    const data = {
      ok: true,
      token,
      user: {
        ...userData,
        password: null,
      },
    };

    await models.audit_log.create({
      action: "LDAP Login",
      description: await ldapSuccessDescription(profile, user, created),
      type: "login",
      created_by: user.id,
      updated_by: user.id,
    });

    console.log(
      `[LDAP Auth Callback] User "${email}" successfully authenticated & token generated!`,
    );
    return done(null, data);
  } catch (error: any) {
    console.error(`[LDAP Auth Callback] Error:`, error);
    return done(error, null);
  }
};

export const initializeProviders = async () => {
  try {
    const providers = await getLoginProviders();

    const activeProviderNames = new Set(providers.map((p: any) => p.name));

    Object.keys((passport as any)._strategies || {}).forEach((strategyName) => {
      if (
        !activeProviderNames.has(strategyName) &&
        strategyName !== "session" &&
        strategyName !== "local"
      ) {
        delete (passport as any)._strategies[strategyName];
      }
    });

    const record = await models.auth_provider.findOne({
      where: { name: loginProviderNames.LDAP },
    });
    if (record) {
      try {
        let config = record.config ? JSON.parse(record.config) : {};
        const secure = !!(config.secureConnectionEnabled || config.use_secure_connection);
        const url = String(config.url || "");
        const usesTls = url.startsWith("ldaps://") || /:(636|3269)(\/|$)/.test(url);
        if (usesTls) {
          config.tlsOptions = secure
            ? buildSSLOptions("LDAP", true, false)
            : { rejectUnauthorized: false };
        } else {
          delete config.tlsOptions;
        }

        passport.use(
          "ldapauth",
          new (LdapStrategy as any)(
            {
              server: config,
              handleErrorsAsFailures: true,
            },
            async (profile: any, done: any) =>
              handleOauthCallback(record, profile, done),
          ),
        );
      } catch (err) {
        console.log(err);
      }
    }

    // Fallback default LDAP provider if none configured in database
    if (providers?.length) return;
    passport.use(
      "ldapauth",
      new (LdapStrategy as any)(
        {
          server: {
            url: "ldaps://192.168.8.10:636",
            bindDN: "CN=Administrator,CN=Users,DC=agnoshin,DC=com",
            bindCredentials: "Admin@123",
            searchBase: "DC=agnoshin,DC=com",
            searchFilter: "(sAMAccountName={{username}})",
            tlsOptions: { rejectUnauthorized: false },
          },
          handleErrorsAsFailures: true,
        },
        async (profile: any, done: any) => {
          try {
            const email = profile?.mail;
            let user = await models.user.findOne({
              where: { email: email },
            });
            let created = false;
            if (!user && email) {
              created = true;
              const hashedPassword = await bcrypt.hash("Welcome@123", 10);
              user = await models.user.create({
                first_name: profile?.givenName || profile?.displayName,
                last_name: profile?.givenName ? profile?.sn : undefined,
                email: email,
                role_id: 1, // have to assign a default role
                password: hashedPassword,
                social_source: "ldap",
              });
            }
            if (!user) {
              return done(null, false, {
                message: "Directory profile had no mail attribute.",
              });
            }

            const tokenPayload = {
              id: user.id,
              email: user.email,
            };
            const token = generateToken(tokenPayload);
            const userData = user.dataValues;
            const data = {
              ok: true,
              token,
              user: {
                ...userData,
                password: null,
              },
            };

            await models.audit_log.create({
              action: "LDAP Login",
              description: await ldapSuccessDescription(profile, user, created),
              type: "login",
              created_by: user.id,
              updated_by: user.id,
            });

            return done(null, data);
          } catch (err) {
            console.log(err);
            return done(err, false);
          }
        },
      ),
    );
  } catch (err) {
    console.log(err);
  }
};
initializeProviders();

// Serialize & Deserialize User
passport.serializeUser((user: any, done: any) => {
  const userData = user.user;
  return done(null, userData.id);
});

passport.deserializeUser(async (id: number, done: any) => {
  try {
    const user = await models.user.findByPk(id);
    if (!user) return done(null, false);
    return done(null, user);
  } catch (err) {
    return done(err);
  }
});

export const login = ({
  email,
  password,
}: {
  email: string;
  password: string;
}) => {
  return new Promise((resolve, reject) => {
    passport.authenticate("local", (err: any, employeeDetails: any) => {
      if (!employeeDetails)
        reject(
          new GraphQLError("Invalid credentials.", {
            extensions: {
              code: "BAD_USER_INPUT",
              details: "Invalid credentials.",
            },
          }),
        );
      resolve(employeeDetails);
    })({ body: { email, password } });
  });
};

export default passport;
