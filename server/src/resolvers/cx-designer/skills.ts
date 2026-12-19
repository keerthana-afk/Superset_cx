import { GraphQLError } from "graphql";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import moment from "moment";

export default {
  Query: {
    // ── Skill Profiles ─────────────────────────────────────────────
    skillProfiles: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 20,
          offset = 0,
          searchText,
          orderBy = "name",
          orderDirection = "ASC",
        } = args;
        const where: any = {};
        if (searchText) where.name = { [LIKE_OP]: `%${searchText}%` };

        const { count, rows } =
          await context.models.skill_profile.findAndCountAll({
            where,
            limit,
            offset,
            order: [[orderBy, orderDirection.toUpperCase()]],
            include: [
              {
                model: context.models.user,
                as: "creator",
                attributes: ["first_name", "last_name"],
                required: false,
              },
              {
                model: context.models.user,
                as: "updator",
                attributes: ["first_name", "last_name"],
                required: false,
              },
            ],
          });

        return {
          totalCount: count,
          skillProfiles: rows.map((r: any) => r.get()),
        };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch skill profiles", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Skills ─────────────────────────────────────────────────────
    skills: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 50,
          offset = 0,
          searchText,
          skillProfileId,
          orderBy = "name",
          orderDirection = "ASC",
        } = args;
        const where: any = {};
        if (searchText)
          where[Op.or] = [
            { name: { [LIKE_OP]: `%${searchText}%` } },
            { number: { [LIKE_OP]: `%${searchText}%` } },
          ];
        if (skillProfileId) where.skill_profile_id = skillProfileId;

        const { count, rows } = await context.models.skill.findAndCountAll({
          where,
          limit,
          offset,
          order: [[orderBy, orderDirection.toUpperCase()]],
          include: [
            {
              model: context.models.skill_profile,
              as: "skill_profile",
              required: false,
            },
            {
              model: context.models.workflow_type,
              as: "workflow_type",
              required: false,
            },
            {
              model: context.models.user,
              as: "creator",
              attributes: ["first_name", "last_name"],
              required: false,
            },
            {
              model: context.models.user,
              as: "updator",
              attributes: ["first_name", "last_name"],
              required: false,
            },
          ],
        });

        return { totalCount: count, skills: rows.map((r: any) => r.get()) };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch skills", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    skill: async (_: any, { id }: any, context: any) => {
      try {
        const s = await context.models.skill.findByPk(id, {
          include: [
            {
              model: context.models.skill_profile,
              as: "skill_profile",
              required: false,
            },
            {
              model: context.models.workflow_type,
              as: "workflow_type",
              required: false,
            },
          ],
        });
        if (!s)
          throw new GraphQLError("Skill not found", {
            extensions: { code: "NOT_FOUND" },
          });
        return s.get();
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to fetch skill", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Skill Groups ───────────────────────────────────────────────
    skillGroups: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 20,
          offset = 0,
          searchText,
          orderBy = "group_name",
          orderDirection = "ASC",
        } = args;
        const where: any = {};
        if (searchText) where.group_name = { [LIKE_OP]: `%${searchText}%` };

        const { count, rows } =
          await context.models.skill_group.findAndCountAll({
            where,
            limit,
            offset,
            order: [[orderBy, orderDirection.toUpperCase()]],
            include: [
              {
                model: context.models.skill_group_skill,
                as: "skill_group_skills",
                required: false,
                include: [
                  { model: context.models.skill, as: "skill", required: false },
                ],
              },
              {
                model: context.models.user,
                as: "creator",
                attributes: ["first_name", "last_name"],
                required: false,
              },
              {
                model: context.models.user,
                as: "updator",
                attributes: ["first_name", "last_name"],
                required: false,
              },
            ],
          });

        return {
          totalCount: count,
          skillGroups: rows.map((r: any) => r.get()),
        };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch skill groups", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    skillGroup: async (_: any, { id }: any, context: any) => {
      try {
        const g = await context.models.skill_group.findByPk(id, {
          include: [
            {
              model: context.models.skill_group_skill,
              as: "skill_group_skills",
              include: [{ model: context.models.skill, as: "skill" }],
            },
          ],
        });
        if (!g)
          throw new GraphQLError("Skill group not found", {
            extensions: { code: "NOT_FOUND" },
          });
        return g.get();
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to fetch skill group", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    agentSkillMappings: async (
      _: any,
      { userId, skillId }: any,
      context: any,
    ) => {
      try {
        const where: any = {};
        if (userId) where.user_id = userId;
        if (skillId) where.skill_id = skillId;
        const { count, rows } =
          await context.models.agent_skill_mapping.findAndCountAll({
            where,
            include: [
              { model: context.models.skill, as: "skill", required: false },
            ],
          });
        return { totalCount: count, mappings: rows.map((r: any) => r.get()) };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch agent skill mappings", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },
  },

  Mutation: {
    // ── Skill Profiles ─────────────────────────────────────────────
    upsertSkillProfile: async (_: any, args: any, context: any) => {
      try {
        const { id, name, config } = args;
        if (id) {
          const existing = await context.models.skill_profile.findByPk(id);
          if (!existing)
            throw new GraphQLError("Skill profile not found", {
              extensions: { code: "NOT_FOUND" },
            });
          await context.models.skill_profile.update(
            {
              name,
              config,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
        } else {
          const dup = await context.models.skill_profile.findOne({
            where: { name },
          });
          if (dup)
            throw new GraphQLError(`Skill profile "${name}" already exists`, {
              extensions: { code: "BAD_USER_INPUT" },
            });
          await context.models.skill_profile.create({
            name,
            config,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }
        await context.models.audit_log.create({
          action: id ? "Skill Profile Updated" : "Skill Profile Created",
          description: `Skill profile "${name}" ${id ? "updated" : "created"}`,
          type: "skills",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return {
          success: true,
          message: id ? "Skill profile updated" : "Skill profile created",
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to upsert skill profile", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteSkillProfile: async (_: any, { id }: any, context: any) => {
      try {
        const profile = await context.models.skill_profile.findByPk(id);
        if (!profile)
          throw new GraphQLError("Skill profile not found", {
            extensions: { code: "NOT_FOUND" },
          });
        const count = await context.models.skill.count({
          where: { skill_profile_id: id },
        });
        if (count > 0)
          throw new GraphQLError(
            `Cannot delete — ${count} skill(s) use this profile`,
            { extensions: { code: "FORBIDDEN" } },
          );
        await context.models.skill_profile.destroy({ where: { id } });
        return { success: true, message: "Skill profile deleted" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete skill profile", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Skills ─────────────────────────────────────────────────────
    upsertSkill: async (_: any, args: any, context: any) => {
      try {
        const {
          id,
          name,
          number,
          skillProfileId,
          workflowTypeId = 1,
          skillId,
        } = args;
        if (id) {
          await context.models.skill.update(
            {
              name,
              number,
              skill_profile_id: skillProfileId,
              workflow_type_id: workflowTypeId,
              skill_id: skillId,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
        } else {
          const dup = await context.models.skill.findOne({ where: { number } });
          if (dup)
            throw new GraphQLError(`VDN number "${number}" already exists`, {
              extensions: { code: "BAD_USER_INPUT" },
            });
          await context.models.skill.create({
            name,
            number,
            skill_profile_id: skillProfileId,
            workflow_type_id: workflowTypeId,
            skill_id: skillId,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }
        await context.models.audit_log.create({
          action: id ? "Skill Updated" : "Skill Created",
          description: `Skill "${name}" (${number}) ${id ? "updated" : "created"}`,
          type: "skills",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return {
          success: true,
          message: id ? "Skill updated" : "Skill created",
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to upsert skill", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteSkill: async (_: any, { id }: any, context: any) => {
      try {
        const skill = await context.models.skill.findByPk(id);
        if (!skill)
          throw new GraphQLError("Skill not found", {
            extensions: { code: "NOT_FOUND" },
          });
        await context.models.skill.destroy({ where: { id } });
        return { success: true, message: "Skill deleted" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete skill", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Skill Groups ───────────────────────────────────────────────
    upsertSkillGroup: async (_: any, args: any, context: any) => {
      try {
        const { id, groupName, groupDescription } = args;
        if (id) {
          await context.models.skill_group.update(
            {
              group_name: groupName,
              group_description: groupDescription,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
        } else {
          const dup = await context.models.skill_group.findOne({
            where: { group_name: groupName },
          });
          if (dup)
            throw new GraphQLError(
              `Skill group "${groupName}" already exists`,
              { extensions: { code: "BAD_USER_INPUT" } },
            );
          await context.models.skill_group.create({
            group_name: groupName,
            group_description: groupDescription,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }
        await context.models.audit_log.create({
          action: id ? "Skill Group Updated" : "Skill Group Created",
          description: `Skill group "${groupName}" ${id ? "updated" : "created"}`,
          type: "skills",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return {
          success: true,
          message: id ? "Skill group updated" : "Skill group created",
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to upsert skill group", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteSkillGroup: async (_: any, { id }: any, context: any) => {
      try {
        const g = await context.models.skill_group.findByPk(id);
        if (!g)
          throw new GraphQLError("Skill group not found", {
            extensions: { code: "NOT_FOUND" },
          });
        await context.models.skill_group_skill.destroy({
          where: { group_id: id },
        });
        await context.models.skill_group.destroy({ where: { id } });
        return { success: true, message: "Skill group deleted" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete skill group", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    addSkillToGroup: async (
      _: any,
      { groupId, skillId }: any,
      context: any,
    ) => {
      try {
        const dup = await context.models.skill_group_skill.findOne({
          where: { group_id: groupId, skill_id: skillId },
        });
        if (dup)
          throw new GraphQLError("Skill already in this group", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        await context.models.skill_group_skill.create({
          group_id: groupId,
          skill_id: skillId,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return { success: true, message: "Skill added to group" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to add skill to group", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    removeSkillFromGroup: async (_: any, { id }: any, context: any) => {
      try {
        await context.models.skill_group_skill.destroy({ where: { id } });
        return { success: true, message: "Skill removed from group" };
      } catch (e: any) {
        throw new GraphQLError(
          e.message || "Failed to remove skill from group",
          { extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message } },
        );
      }
    },

    // ── Agent Skill Mappings ───────────────────────────────────────
    upsertAgentSkillMapping: async (_: any, args: any, context: any) => {
      try {
        const { id, userId, skillId, tier, weight } = args;
        if (id) {
          await context.models.agent_skill_mapping.update(
            {
              user_id: userId,
              skill_id: skillId,
              tier,
              weight,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
        } else {
          await context.models.agent_skill_mapping.create({
            user_id: userId,
            skill_id: skillId,
            tier,
            weight,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }
        return {
          success: true,
          message: id ? "Mapping updated" : "Mapping created",
        };
      } catch (e: any) {
        throw new GraphQLError(
          e.message || "Failed to upsert agent skill mapping",
          { extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message } },
        );
      }
    },

    deleteAgentSkillMapping: async (_: any, { id }: any, context: any) => {
      try {
        await context.models.agent_skill_mapping.destroy({ where: { id } });
        return { success: true, message: "Mapping deleted" };
      } catch (e: any) {
        throw new GraphQLError(
          e.message || "Failed to delete agent skill mapping",
          { extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message } },
        );
      }
    },
  },
};
