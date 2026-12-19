import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import models from "../../models";
import { GraphQLError } from "graphql";

export default {
  Query: {
    tags: async (_: any, args: any) => {
      try {
        const { workspaceId, limit = 10, offset = 0, searchText = "" } = args;

        const where: any = { workspace_id: Number(workspaceId) };
        if (searchText) {
          where.name = { [LIKE_OP]: `%${searchText}%` };
        }

        const { count, rows } = await models.tag.findAndCountAll({
          where,
          limit,
          offset,
          order: [["created_at", "DESC"]],
        });

        return {
          list: rows,
          total: count,
        };
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error fetching tags");
      }
    },

    allTags: async (_: any, args: any) => {
      try {
        const { workspaceId } = args;

        const tags = await models.tag.findAll({
          where: { workspace_id: Number(workspaceId) },
          order: [["name", "ASC"]],
        });

        return {
          list: tags,
          total: tags.length,
        };
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error fetching all tags");
      }
    },

    entityTags: async (_: any, args: any) => {
      try {
        const { entity_type, entity_id } = args;

        const entityTags = await models.entity_tag.findAll({
          where: { entity_type, entity_id },
          raw: true,
        });

        const tagIds = entityTags.map((et: any) => et.tag_id);
        if (!tagIds.length) return [];

        const tags = await models.tag.findAll({
          where: { id: { [Op.in]: tagIds } },
        });

        return tags;
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error fetching entity tags");
      }
    },
  },

  Mutation: {
    createTag: async (_: any, args: any, context: any) => {
      try {
        const { workspace_id, name, color } = args.input || {};

        const existing = await models.tag.findOne({
          where: { workspace_id: Number(workspace_id), name },
        });
        if (existing) {
          throw new Error("Tag name already exists in this workspace");
        }

        const tag = await models.tag.create({
          workspace_id: Number(workspace_id),
          name,
          color: color || "#3b82f6",
          created_by: context?.user?.id || null,
          updated_by: context?.user?.id || null,
        });

        return {
          id: tag.id,
          success: true,
          message: "Tag created successfully",
        };
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error creating tag");
      }
    },

    updateTag: async (_: any, args: any, context: any) => {
      try {
        const { id, name, color } = args.input || {};

        const tag = await models.tag.findByPk(id);
        if (!tag) {
          throw new Error("Tag not found");
        }

        await tag.update({
          name: name !== undefined ? name : tag.name,
          color: color !== undefined ? color : tag.color,
          updated_by: context?.user?.id || null,
        });

        return {
          id: tag.id,
          success: true,
          message: "Tag updated successfully",
        };
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error updating tag");
      }
    },

    deleteTag: async (_: any, args: any) => {
      try {
        const { id } = args;

        const tag = await models.tag.findByPk(id);
        if (!tag) {
          throw new Error("Tag not found");
        }

        await models.entity_tag.destroy({ where: { tag_id: id } });
        await tag.destroy();

        return {
          success: true,
          message: "Tag deleted successfully",
        };
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error deleting tag");
      }
    },

    syncEntityTags: async (_: any, args: any, context: any) => {
      try {
        const { tag_ids, entity_type, entity_id } = args.input || {};

        await models.entity_tag.destroy({
          where: { entity_type, entity_id },
        });

        if (tag_ids && tag_ids.length > 0) {
          await Promise.all(
            tag_ids.map((tagId: number) =>
              models.entity_tag.create({
                tag_id: tagId,
                entity_type,
                entity_id,
                created_by: context?.user?.id || null,
              }),
            ),
          );
        }

        return {
          success: true,
          message: "Entity tags synchronized successfully",
        };
      } catch (err: any) {
        throw new GraphQLError(err.message || "Error syncing entity tags");
      }
    },
  },
};
