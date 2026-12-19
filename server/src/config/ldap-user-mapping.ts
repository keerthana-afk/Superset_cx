import { Op } from "sequelize";
import models from "../models";
import type { LDAPUserProfile } from "./ldap-auth";

export type LdapUserMapping =
  | { ok: true; user: any; ldapEmail?: string; ldapUsername?: string }
  | {
      ok: false;
      code: string;
      message: string;
      hint?: string;
    };

/**
 * Maps a directory account to a user that already exists in COJ.
 * There is no workspace. The user must already be marked LDAP, and the
 * email or username must match mail, userPrincipalName, or sAMAccountName.
 */
export async function resolveLdapUser(profile: LDAPUserProfile): Promise<LdapUserMapping> {
  const ldapEmail = profile.mail || profile.userPrincipalName;
  const ldapUsername = profile.sAMAccountName;
  if (!ldapEmail && !ldapUsername) {
    return {
      ok: false,
      code: "LDAP_PROFILE_ERROR",
      message: "No identifier (email/username) found in the LDAP profile",
      hint: "The directory entry has no mail, userPrincipalName, or sAMAccountName, or the service account cannot read them.",
    };
  }

  const matches = [
    ...(ldapEmail ? [{ email: ldapEmail }, { username: ldapEmail }] : []),
    ...(ldapUsername ? [{ email: ldapUsername }, { username: ldapUsername }] : []),
  ];

  const user = await models.user.findOne({
    where: {
      [Op.and]: [{ [Op.or]: matches }, { social_source: "ldap" }],
    },
  });

  if (!user) {
    return {
      ok: false,
      code: "USER_NOT_FOUND",
      message: `No existing LDAP user matches ${[ldapEmail, ldapUsername].filter(Boolean).join(" or ")}.`,
      hint: `Create a user with auth type LDAP whose email or username equals one of: ${[ldapEmail, ldapUsername].filter(Boolean).join(", ")}.`,
    };
  }

  return { ok: true, user, ldapEmail, ldapUsername };
}
