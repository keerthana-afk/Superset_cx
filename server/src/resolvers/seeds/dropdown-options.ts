import { Op } from "sequelize";
import { ivrModels, sequelize } from "../../models";
import { orderBy } from "lodash";

const dropdownResolver = {
  Query: {
    getRoles: async (_: any, __: any, context: any) => {
      const data = await context.models.role.findAll({
        attributes: ["id", "name"],
        order: [["name", "ASC"]],
      });
      return data.map(
        ({ id, name }: { id: string | number; name: string }) => ({
          value: id,
          label: name,
        }),
      );
    },
    getUsers: async (_: any, __: any, context: any) => {
      const data = await context.models.user.findAll({
        attributes: ["id", "first_name", "last_name"],
        orderBy: [
          ["first_name", "ASC"],
          ["last_name", "ASC"],
        ],
      });
      return data.map(
        ({
          id,
          first_name,
          last_name,
        }: {
          id: string | number;
          first_name: string;
          last_name?: string;
        }) => ({
          value: id,
          label: `${first_name || ""} ${last_name || ""}`,
        }),
      );
    },
    getAuditActions: async (_: any, args: any, context: any) => {
      const { type, excludeType } = args || {};
      const where: any = {};
      
      if (type) {
        if (type === "workflows") {
          where.type = { [Op.in]: ["workflows", "workflow-groups"] };
        } else {
          where.type = type;
        }
      }
      
      if (excludeType) {
        if (excludeType === "workflows") {
          where.type = { [Op.notIn]: ["workflows", "workflow-groups"] };
        } else {
          where.type = { [Op.ne]: excludeType };
        }
      }

      const data = await context.models.audit_log.findAll({
        attributes: [
          [sequelize.fn("DISTINCT", sequelize.col("action")), "action"],
        ],
        where,
        raw: true,
      });

      return data.map(({ action }: { action: string }) => ({
        value: action,
        label: action,
      }));
    },
    getLanguages: async (_: any, __: any, context: any) => {
      const data = await context.models.language.findAll({
        attributes: ["id", "name"],
        order: [["name", "ASC"]],
      });
      return data.map(
        ({ id, name }: { id: string | number; name: string }) => ({
          value: id,
          label: name,
        }),
      );
    },
    getDefaultLanguage: async (_: any, __: any, context: any) => {
      const data = await context.models.language.findOne({
        where: { language_code: "en" },
        attributes: ["id", "name"],
      });
      return {
        value: data?.id,
        label: data?.name,
      };
    },
    getAudioGroups: async (_: any, __: any, context: any) => {
      const data = await context.models.audio_group.findAll({
        attributes: ["id", "name"],
        order: [["name", "ASC"]],
      });
      return data.map(
        ({ id, name }: { id: string | number; name: string }) => ({
          value: id,
          label: name,
        }),
      );
    },

    // ivr options
    getCallerNumbers: async (_: any, __: any, context: any) => {
      const data = await ivrModels.callhistory.findAll({
        attributes: ["str_cli"],
      });
      const uniqueNumbers = new Set(
        data?.map(({ str_cli }: { str_cli: string }) => str_cli),
      );
      return Array.from(uniqueNumbers)?.map((number: any) => ({
        value: number,
        label: number,
      }));
    },
    getCallerIds: async (_: any, __: any, context: any) => {
      const data = await ivrModels.callhistory.findAll({
        attributes: ["str_ucid"],
      });
      const uniqueNumbers = new Set(
        data?.map(({ str_ucid }: { str_ucid: string }) => str_ucid),
      );
      return Array.from(uniqueNumbers)?.map((number: any) => ({
        value: number,
        label: number,
      }));
    },

    getSurveyAgentIds: async (_: any, __: any, context: any) => {
      const data = await ivrModels.survey_response.findAll({
        attributes: ["AgentLoginId"],
      });
      const uniqueIds = new Set(
        data?.map(({ AgentLoginId }: { AgentLoginId: string }) => AgentLoginId),
      );
      return Array.from(uniqueIds)
        ?.filter(Boolean)
        ?.map((number: any) => ({
          value: number,
          label: number,
        }));
    },

    getSurveyDepartments: async (_: any, __: any, context: any) => {
      const data = await ivrModels.survey_response.findAll({
        attributes: ["Department"],
      });
      const uniqueDepartments = new Set(
        data?.map(({ Department }: { Department: string }) => Department),
      );
      return Array.from(uniqueDepartments)
        ?.filter(Boolean)
        ?.map((number: any) => ({
          value: number,
          label: number,
        }));
    },

    getSurveyCustomers: async (_: any, __: any, context: any) => {
      const data = await ivrModels.survey_response.findAll({
        attributes: ["ANI"],
      });
      const uniqueANIs = new Set(data?.map(({ ANI }: { ANI: string }) => ANI));
      return Array.from(uniqueANIs)
        ?.filter(Boolean)
        ?.map((number: any) => ({
          value: number,
          label: number,
        }));
    },

    getExitMenus: async (_: any, __: any, context: any) => {
      const data = await ivrModels.callhistory.findAll({
        attributes: ["str_exit_location"],
      });
      const uniqueMenus = new Set(
        data?.map(
          ({ str_exit_location }: { str_exit_location: string }) =>
            str_exit_location,
        ),
      );
      return Array.from(uniqueMenus)?.map((number: any) => ({
        value: number,
        label: number,
      }));
    },
  },
};

export default dropdownResolver;
