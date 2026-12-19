import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import models, { sequelize } from "../../models";
import { GraphQLError } from "graphql";

const TEMPLATE_TYPE_TO_ENTITY: Record<number, string> = {
  1: "org_structure",
  2: "call_reason",
  3: "canned_message",
  4: "sms_template",
  5: "email_template",
  6: "notready_reason",
  7: "address_book",
  8: "attachment",
  9: "form",
  10: "transfer_list",
  11: "holiday_list",
};

const TEMPLATE_TYPE_SLUGS: Record<string, number> = {
  "holiday list": 11,
  holiday_list: 11,
  holiday: 11,
  "call reason": 2,
  call_reason: 2,
  "canned messages": 3,
  canned_messages: 3,
  "sms template": 4,
  sms_template: 4,
  "email template": 5,
  email_template: 5,
  "not ready reason": 6,
  notready_reason: 6,
  "address book": 7,
  address_book: 7,
  "attachment template": 8,
  attachment: 8,
  "form template": 9,
  form: 9,
  "transfer list": 10,
  transfer_list: 10,
};

export default {
  Query: {
    getTemplates: async (_: any, args: any) => {
      try {
        const {
          template_type_id,
          workspace_id,
          limit = 10,
          offset = 0,
          searchText = "",
          orderBy,
          orderDirection = "DESC",
          tag_ids,
        } = args;

        if (!template_type_id || !workspace_id) {
          throw new Error("Invalid Input details");
        }

        const andConditions: any[] = [
          { workspace_id: Number(workspace_id) },
          { template_type_id: Number(template_type_id) },
        ];

        if (searchText) {
          andConditions.push({
            template_name: { [LIKE_OP]: `%${searchText}%` },
          });
        }

        if (tag_ids && tag_ids.length > 0) {
          const entityType =
            TEMPLATE_TYPE_TO_ENTITY[template_type_id] || "template";
          const taggedRows = await models.entity_tag.findAll({
            where: {
              entity_type: entityType,
              tag_id: { [Op.in]: tag_ids },
            },
            attributes: ["entity_id"],
            raw: true,
          });
          const allowedIds = taggedRows.map((r: any) => r.entity_id);
          andConditions.push({ id: { [Op.in]: allowedIds } });
        }

        const where = { [Op.and]: andConditions };
        let order: any = [["created_at", "DESC"]];

        if (orderBy) {
          const direction = (orderDirection || "DESC").toUpperCase();
          order = [[orderBy, direction]];
        }

        const { count, rows } = await models.template.findAndCountAll({
          where,
          limit,
          offset,
          order,
        });

        // Attach tag details for each template
        const entityType =
          TEMPLATE_TYPE_TO_ENTITY[template_type_id] || "template";
        const listWithTags = await Promise.all(
          rows.map(async (row: any) => {
            const templateJson = row.toJSON ? row.toJSON() : row;
            const entityTags = await models.entity_tag.findAll({
              where: {
                entity_type: entityType,
                entity_id: templateJson.id,
              },
              raw: true,
            });
            const tagIds = entityTags.map((et: any) => et.tag_id);
            const tags = tagIds.length
              ? await models.tag.findAll({
                  where: { id: { [Op.in]: tagIds } },
                  raw: true,
                })
              : [];

            return {
              ...templateJson,
              template_tags:
                typeof templateJson.template_tags === "string"
                  ? JSON.parse(templateJson.template_tags)
                  : templateJson.template_tags || { tagname: [] },
              tags,
            };
          }),
        );

        return {
          list: listWithTags,
          total: count,
        };
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error fetching templates");
      }
    },

    getTemplateNames: async (_: any, args: any) => {
      try {
        const { template_type_id, workspace_id } = args;

        const templates = await models.template.findAll({
          attributes: ["template_name"],
          where: {
            workspace_id: Number(workspace_id),
            template_type_id: Number(template_type_id),
          },
          raw: true,
        });

        return templates.map((t: any) => t.template_name);
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error fetching template names");
      }
    },

    getTreeStructure: async (_: any, args: any) => {
      try {
        const { template_id } = args;

        const template = await models.template.findOne({
          where: { id: Number(template_id) },
        });

        if (!template) {
          throw new Error("Template not found");
        }

        const result = template.toJSON ? template.toJSON() : template;
        if (typeof result.template_data === "string") {
          result.template_data = JSON.parse(result.template_data);
        }
        if (typeof result.template_tags === "string") {
          result.template_tags = JSON.parse(result.template_tags);
        }

        return result;
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error fetching tree structure");
      }
    },

    getCXTreeWithDetails: async (_: any, args: any) => {
      try {
        const { workspace_id, template_type, tags } = args;

        const lowerType = String(template_type).toLowerCase().trim();
        const template_type_id = TEMPLATE_TYPE_SLUGS[lowerType] || 11;

        const where: any = {
          workspace_id: Number(workspace_id),
          template_type_id,
          template_enabled: true,
        };

        const templates = await models.template.findAll({
          where,
          include: [
            {
              model: models.template_detail,
              as: "template_details",
            },
          ],
        });

        const normalizedTemplates = templates.map((t: any) => {
          const result = t.toJSON ? t.toJSON() : t;
          if (typeof result.template_data === "string") {
            result.template_data = JSON.parse(result.template_data);
          }
          if (typeof result.template_tags === "string") {
            result.template_tags = JSON.parse(result.template_tags);
          }

          result.template_details = (result.template_details || []).map(
            (d: any) => {
              const dr = d.toJSON ? d.toJSON() : d;
              if (typeof dr.template_content_details === "string") {
                dr.template_content_details = JSON.parse(
                  dr.template_content_details,
                );
              }
              return dr;
            },
          );
          return result;
        });

        let filteredTemplates = normalizedTemplates;
        if (tags && tags.length > 0) {
          filteredTemplates = normalizedTemplates.filter((t: any) => {
            const templateTags = t.template_tags?.tagname || [];
            return tags.some((tag: string) => templateTags.includes(tag));
          });
        }

        const enrichMenu = (menu: any[], detailsMap: Map<string, any[]>) => {
          return menu.map((node) => {
            const newNode = { ...node };
            const cId = node.contentId ? String(node.contentId) : null;
            const cName = node.name ? String(node.name) : null;
            if (cId && detailsMap.has(cId)) {
              newNode.content_details = detailsMap.get(cId);
            } else if (cName && detailsMap.has(cName)) {
              newNode.content_details = detailsMap.get(cName);
            }
            if (node.menu && Array.isArray(node.menu)) {
              newNode.menu = enrichMenu(node.menu, detailsMap);
            }
            return newNode;
          });
        };

        return filteredTemplates.map((t: any) => {
          const detailsMap = new Map<string, any[]>();
          (t.template_details || []).forEach((d: any) => {
            const key = String(d.template_content_id);
            const existing = detailsMap.get(key) || [];
            const contentDetails = Array.isArray(d.template_content_details)
              ? d.template_content_details
              : d.template_content_details
                ? [d.template_content_details]
                : [];
            detailsMap.set(key, [...existing, ...contentDetails]);
          });

          const templateData = JSON.parse(
            JSON.stringify(t.template_data || {}),
          );
          if (templateData.menu && Array.isArray(templateData.menu)) {
            templateData.menu = enrichMenu(templateData.menu, detailsMap);
          }

          return {
            id: t.id,
            template_name: t.template_name,
            template_data: templateData,
          };
        });
      } catch (err: any) {
        throw new GraphQLError(
          err.message || "Error fetching tree with details",
        );
      }
    },
  },

  Mutation: {
    createTemplate: async (_: any, args: any, context: any) => {
      const transaction = await sequelize.transaction();
      try {
        const {
          workspace_id,
          template_name,
          root_name,
          template_type_id,
          template_data,
          template_tags,
          template_enabled = true,
          tag_ids,
        } = args.input || {};

        if (!workspace_id || !template_name || !template_type_id) {
          throw new Error("Required fields missing");
        }

        // Duplicate name check (case-insensitive, works on all DB dialects)
        const existingNames = await models.template.findAll({
          where: {
            workspace_id: Number(workspace_id),
            template_type_id: Number(template_type_id),
          },
          attributes: ['id', 'template_name'],
          raw: true,
        });
        const nameExists = existingNames.some(
          (t: any) =>
            String(t.template_name).trim().toLowerCase() ===
            template_name.trim().toLowerCase()
        );
        if (nameExists) {
          throw new Error(`A holiday list named "${template_name.trim()}" already exists. Please use a different name.`);
        }

        const initialTree = template_data || {
          menu: [
            {
              id: "root_1",
              label: root_name || template_name,
              content_details: [],
            },
          ],
        };

        const newTemplate = await models.template.create(
          {
            workspace_id: Number(workspace_id),
            template_type_id: Number(template_type_id),
            template_name,
            template_data: initialTree,
            template_tags: template_tags || { tagname: [] },
            template_enabled,
            created_by: context?.user?.id || null,
            updated_by: context?.user?.id || null,
          },
          { transaction },
        );

        if (tag_ids && Array.isArray(tag_ids) && tag_ids.length > 0) {
          const entityType =
            TEMPLATE_TYPE_TO_ENTITY[template_type_id] || "template";
          await Promise.all(
            tag_ids.map((tagId: number) =>
              models.entity_tag.create(
                {
                  tag_id: tagId,
                  entity_type: entityType,
                  entity_id: newTemplate.id,
                  created_by: context?.user?.id || null,
                },
                { transaction },
              ),
            ),
          );
        }

        await transaction.commit();
        return {
          id: newTemplate.id,
          success: true,
          message: "Template created successfully",
        };
      } catch (err: any) {
        await transaction.rollback();
        throw new GraphQLError(err.message || "Error creating template");
      }
    },

    updateTemplate: async (_: any, args: any, context: any) => {
      const transaction = await sequelize.transaction();
      try {
        const {
          id,
          workspace_id,
          template_name,
          template_tags,
          template_enabled,
          tag_ids,
        } = args.input || {};

        const template = await models.template.findByPk(id);
        if (!template) {
          throw new Error("Template not found");
        }

        // Duplicate name check on update (case-insensitive, exclude self, works on all DB dialects)
        if (template_name !== undefined && template_name.trim()) {
          const existingNames = await models.template.findAll({
            where: {
              workspace_id: template.workspace_id,
              template_type_id: template.template_type_id,
              id: { [Op.ne]: Number(id) },
            },
            attributes: ['id', 'template_name'],
            raw: true,
          });
          const nameExists = existingNames.some(
            (t: any) =>
              String(t.template_name).trim().toLowerCase() ===
              template_name.trim().toLowerCase()
          );
          if (nameExists) {
            throw new Error(`A holiday list named "${template_name.trim()}" already exists. Please use a different name.`);
          }
        }

        const updateData: any = {
          updated_by: context?.user?.id || null,
        };
        if (template_name !== undefined)
          updateData.template_name = template_name;
        if (template_enabled !== undefined)
          updateData.template_enabled = template_enabled;
        if (template_tags !== undefined)
          updateData.template_tags = template_tags;

        await template.update(updateData, { transaction });

        if (tag_ids !== undefined && Array.isArray(tag_ids)) {
          const entityType =
            TEMPLATE_TYPE_TO_ENTITY[template.template_type_id] || "template";
          await models.entity_tag.destroy({
            where: {
              entity_type: entityType,
              entity_id: template.id,
            },
            transaction,
          });

          if (tag_ids.length > 0) {
            await Promise.all(
              tag_ids.map((tagId: number) =>
                models.entity_tag.create(
                  {
                    tag_id: tagId,
                    entity_type: entityType,
                    entity_id: template.id,
                    created_by: context?.user?.id || null,
                  },
                  { transaction },
                ),
              ),
            );
          }
        }

        await transaction.commit();
        return {
          id: template.id,
          success: true,
          message: "Template updated successfully",
        };
      } catch (err: any) {
        await transaction.rollback();
        throw new GraphQLError(err.message || "Error updating template");
      }
    },

    updateTreeStrucuture: async (_: any, args: any, context: any) => {
      try {
        const { template_id, template_data } = args.input || {};

        const template = await models.template.findByPk(template_id);
        if (!template) {
          throw new Error("Template not found");
        }

        await template.update({
          template_data,
          updated_by: context?.user?.id || null,
        });

        return {
          id: template.id,
          success: true,
          message: "Tree structure updated successfully",
        };
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error updating tree structure");
      }
    },

    deleteTemplate: async (_: any, args: any) => {
      const transaction = await sequelize.transaction();
      try {
        const { id } = args;

        const template = await models.template.findByPk(id);
        if (!template) {
          throw new Error("Template not found");
        }

        const entityType =
          TEMPLATE_TYPE_TO_ENTITY[template.template_type_id] || "template";

        await models.template_detail.destroy({
          where: { template_id: id },
          transaction,
        });

        await models.entity_tag.destroy({
          where: { entity_type: entityType, entity_id: id },
          transaction,
        });

        await template.destroy({ transaction });

        await transaction.commit();
        return {
          success: true,
          message: "Template deleted successfully",
        };
      } catch (err: any) {
        await transaction.rollback();
        throw new GraphQLError(err.message || "Error deleting template");
      }
    },
  },
};
