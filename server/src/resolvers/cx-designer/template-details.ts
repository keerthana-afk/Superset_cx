import { Op } from "sequelize";
import models, { sequelize } from "../../models";
import { GraphQLError } from "graphql";

export default {
  Query: {
    getTemplateContent: async (_: any, args: any) => {
      try {
        const { template_id, template_content_id } = args;
        const detail = await models.template_detail.findOne({
          where: {
            [Op.and]: [{ template_id }, { template_content_id }],
          },
        });
        if (!detail) return null;
        const res = detail.toJSON ? detail.toJSON() : detail;
        if (typeof res.template_content_details === "string") {
          res.template_content_details = JSON.parse(
            res.template_content_details,
          );
        }
        return res;
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error getting template content");
      }
    },

    getAllTemplateContent: async (_: any, args: any) => {
      try {
        const { template_id } = args;
        const details = await models.template_detail.findAll({
          where: { template_id },
        });
        return details.map((d: any) => {
          const res = d.toJSON ? d.toJSON() : d;
          if (typeof res.template_content_details === "string") {
            res.template_content_details = JSON.parse(
              res.template_content_details,
            );
          }
          return res;
        });
      } catch (err: any) {
        throw new GraphQLError(
          err.message || "Error getting all template content",
        );
      }
    },
  },

  Mutation: {
    addTemplateContent: async (_: any, { input }: any, context: any) => {
      const transaction = await sequelize.transaction();
      try {
        const { template_id, template_content_id, template_content_details } =
          input || {};
        if (!template_id || !template_content_id || !template_content_details) {
          throw new Error("Invalid or missing input data");
        }

        let templateDetail = await models.template_detail.findOne({
          where: { template_id, template_content_id },
          transaction,
        });

        if (!templateDetail) {
          templateDetail = await models.template_detail.create(
            {
              workspace_id: input.workspace_id || 1,
              template_id,
              template_content_id,
              template_content_details: [template_content_details],
              created_by: context?.user?.id || null,
            },
            { transaction },
          );
        } else {
          const raw = templateDetail.template_content_details;
          const existingDetails: any[] = Array.isArray(raw)
            ? raw
            : typeof raw === "string"
              ? JSON.parse(raw)
              : [];
          await templateDetail.update(
            {
              template_content_details: [
                ...existingDetails,
                template_content_details,
              ],
              updated_by: context?.user?.id || null,
            },
            { transaction },
          );
        }

        await transaction.commit();
        return {
          id: templateDetail.id,
          success: true,
          message: "Template content inserted successfully",
        };
      } catch (err: any) {
        await transaction.rollback();
        throw new GraphQLError(err.message || "Error adding template content");
      }
    },

    updateTemplateContent: async (_: any, { input }: any, context: any) => {
      const transaction = await sequelize.transaction();
      try {
        const {
          template_id,
          template_content_id,
          content_detail_id,
          template_content_details,
        } = input || {};

        if (
          !template_id ||
          !template_content_id ||
          !content_detail_id ||
          !template_content_details
        ) {
          throw new Error("Invalid or missing input data");
        }

        const templateDetail = await models.template_detail.findOne({
          where: { template_id, template_content_id },
          transaction,
        });

        if (!templateDetail) {
          throw new Error("Template detail not found");
        }

        const raw = templateDetail.template_content_details;
        const existingDetails: any[] = Array.isArray(raw)
          ? raw
          : typeof raw === "string"
            ? JSON.parse(raw)
            : [];

        const updatedDetails = existingDetails.map((item: any) =>
          String(item.id) === String(content_detail_id)
            ? { ...item, ...template_content_details }
            : item,
        );

        await templateDetail.update(
          {
            template_content_details: updatedDetails,
            updated_by: context?.user?.id || null,
          },
          { transaction },
        );

        await transaction.commit();
        return {
          id: templateDetail.id,
          success: true,
          message: "Template content updated successfully",
        };
      } catch (err: any) {
        await transaction.rollback();
        throw new GraphQLError(
          err.message || "Error updating template content",
        );
      }
    },

    deleteTemplateContent: async (_: any, { input }: any, context: any) => {
      const transaction = await sequelize.transaction();
      try {
        const { template_id, template_content_id, content_detail_id } =
          input || {};

        if (!template_id || !template_content_id || !content_detail_id) {
          throw new Error("Invalid or missing input data");
        }

        const templateDetail = await models.template_detail.findOne({
          where: { template_id, template_content_id },
          transaction,
        });

        if (!templateDetail) {
          throw new Error("Template detail not found");
        }

        const raw = templateDetail.template_content_details;
        const existingDetails: any[] = Array.isArray(raw)
          ? raw
          : typeof raw === "string"
            ? JSON.parse(raw)
            : [];

        const newDetails = existingDetails.filter(
          (item: any) => String(item.id) !== String(content_detail_id),
        );

        await templateDetail.update(
          {
            template_content_details: newDetails,
            updated_by: context?.user?.id || null,
          },
          { transaction },
        );

        await transaction.commit();
        return {
          id: templateDetail.id,
          success: true,
          message: "Template content deleted successfully",
        };
      } catch (err: any) {
        await transaction.rollback();
        throw new GraphQLError(
          err.message || "Error deleting template content",
        );
      }
    },

    deleteTemplateDetail: async (_: any, { input }: any) => {
      const transaction = await sequelize.transaction();
      try {
        const { template_id, template_content_id } = input || {};

        const templateDetail = await models.template_detail.findOne({
          where: { template_id, template_content_id },
          transaction,
        });

        if (templateDetail) {
          await templateDetail.destroy({ transaction });
        }

        await transaction.commit();
        return {
          success: true,
          message: "Template detail deleted successfully",
        };
      } catch (err: any) {
        await transaction.rollback();
        throw new GraphQLError(err.message || "Error deleting template detail");
      }
    },
  },
};
