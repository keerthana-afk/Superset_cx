import { GraphQLError } from "graphql";
import moment from "moment";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import { sequelize } from "../../models";
import GraphQLUpload from "graphql-upload/GraphQLUpload.mjs";

export default {
  Upload: GraphQLUpload,
  Query: {
    audioGroups: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 10,
          offset = 0,
          searchText,
          orderBy,
          orderDirection = "ASC",
        } = args;

        if (limit <= 0 || offset < 0) {
          throw new GraphQLError(
            "Limit must be greater than 0, and offset cannot be negative.",
            {
              extensions: { code: "BAD_USER_INPUT" },
            },
          );
        }

        // Handle dynamic ordering
        let order: any = [["name", "ASC"]];
        if (orderBy && orderDirection) {
          const direction = orderDirection.toUpperCase();
          if (!["ASC", "DESC"].includes(direction)) {
            throw new GraphQLError("Invalid order direction", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }
          order = [[orderBy, direction]];
        }

        const where: any = {};

        if (searchText) {
          where.name = { [LIKE_OP]: `%${searchText}%` };
        }

        const { count, rows } =
          await context.models.audio_group.findAndCountAll({
            attributes: [
              "id",
              "name",
              "created_at",
              "created_by",
              "updated_at",
              "updated_by",
              [
                sequelize.literal(`(
                  SELECT COUNT(*)
                  FROM audio_files AS audio_file
                    WHERE audio_file.audio_group_id = audio_group.id
                )`),
                "audio_files_count",
              ],
            ],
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
            where,
            limit,
            offset,
            order,
          });

        return {
          totalCount: count,
          audioGroups: rows?.map((audioGroup: any) => ({
            ...audioGroup?.get(),
          })),
        };
      } catch (error: any) {
        console.error("Error fetching audio groups:", error);
        throw new GraphQLError("Failed to fetch audio groups", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
  Mutation: {
    upsertAudioGroup: async (_: any, args: any, context: any) => {
      try {
        const existingGroup = args?.id
          ? await context.models.audio_group.findByPk(args?.id)
          : null;

        const isGroupNameExists = await context.models.audio_group.findOne({
          where: {
            name: {
              [LIKE_OP]: args.name,
            },
          },
        });

        if (
          isGroupNameExists &&
          ((existingGroup && args.id !== isGroupNameExists.id) ||
            !existingGroup)
        )
          throw new GraphQLError(
            `Group of name ${args.name} is already exist`,
            {
              extensions: {
                code: "BAD_USER_INPUT",
                details: `Group of name ${args.name} is already exist`,
              },
            },
          );

        if (args?.id) {
          await context.models.audio_group.update(
            {
              name: args?.name,
              updated_at: moment.utc().format(),
              updated_by: context?.user?.id,
            },
            {
              where: { id: args?.id },
            },
          );
        } else {
          await context.models.audio_group.create({
            name: args?.name,
            created_at: moment.utc().format(),
            created_by: context?.user?.id,
            updated_at: moment.utc().format(),
            updated_by: context?.user?.id,
          });
        }

        // Log the action in the audit log
        await context.models.audit_log.create({
          action: args?.id ? "Group Updated" : "Group Created",
          description: args?.id
            ? `Group "${args?.name}" updated`
            : `New Group "${args?.name}" created`,
          type: "audio-groups",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });

        return {
          success: true,
          message: args?.id
            ? "Group updated successfully"
            : "Group created successfully",
        };
      } catch (error: any) {
        throw new GraphQLError(
          error.message || "Failed to upsert a audio group",
          {
            extensions: {
              code: "INTERNAL_SERVER_ERROR",
              details: error.message,
            },
          },
        );
      }
    },
    deleteAudioGroup: async (_: any, { id }: { id: number }, context: any) => {
      try {
        if (!id) {
          throw new GraphQLError("Group ID is required for deletion", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }

        const audio_group = await context.models.audio_group.findByPk(id);
        if (!audio_group) {
          throw new GraphQLError("Group not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        const defaultGroups = ["ivrflowprompts", "queueflowprompts", "general"];
        if (defaultGroups.includes(audio_group?.name?.toLowerCase())) {
          throw new GraphQLError(
            `Default group "${audio_group?.name}" cannot be deleted.`,
            {
              extensions: { code: "FORBIDDEN" },
            },
          );
        }

        // Check if the audio_group is assigned to any assets
        const audioGroup = await context.models.audio_file.count({
          where: { audio_group_id: id },
        });

        if (audioGroup > 0) {
          throw new GraphQLError(
            `Group ${
              audio_group?.name || ""
            } cannot be deleted as it is assigned to assets.`,
            {
              extensions: { code: "FORBIDDEN" },
            },
          );
        }
        await context.models.audio_group.destroy({
          where: { id },
          force: true,
        });

        await context.models.audit_log.create({
          action: "Group Deleted",
          type: "audio-groups",
          description: `Group "${audio_group?.name}" deleted`,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });

        return {
          success: true,
          message: "Audio group deleted successfully",
        };
      } catch (error: any) {
        throw new GraphQLError(
          `${error.message || "Failed to delete a audio group"}`,
          {
            extensions: {
              code: "INTERNAL_SERVER_ERROR",
              details: error.message,
            },
          },
        );
      }
    },
  },
};
