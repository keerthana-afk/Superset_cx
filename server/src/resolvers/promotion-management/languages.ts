import { GraphQLError } from "graphql";
import type {
  Context,
  UpsertLanguageArgs,
} from "../../type/promotion-management/languages";
import { sequelize } from "../../models";
import { validateUser, logAudit } from "../../utils/common-function";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';

export default {
  Query: {
    languages: async (
      _: any,
      {
        limit = 20,
        offset = 0,
        search,
        existingIds = [],
      }: {
        limit?: number | null;
        offset?: number;
        search?: string;
        existingIds: number[];
      },
      { models, user }: Context,
    ) => {
      try {
        validateUser(user);
        const where: any = {};
        if (search) {
          where.name = {
            [LIKE_OP]: `%${search}%`,
          };
        }
        if (existingIds.length) {
          ((limit = null),
            (where.id = {
              [Op.or]: [existingIds],
            }));
        }

        const { count, rows } = await models.language.findAndCountAll({
          attributes: ["id", "name", "language_code"],
          where,
          order: [["name", "ASC"]],
          limit,
          offset,
        });

        return {
          languages: rows.map((language: any) => language.get()),
          totalCount: count,
        };
      } catch (error: any) {
        if (error instanceof GraphQLError) {
          throw error;
        }
        throw new GraphQLError("Failed to fetch languages", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
    getActiveLanguages: async (
      _: any,
      {
        limit = 20,
        offset = 0,
        search,
      }: { limit?: number; offset?: number; search?: string },
      { models, user }: Context,
    ) => {
      try {
        validateUser(user);
        const where = search
          ? {
              name: {
                [LIKE_OP]: `%${search}%`,
              },
            }
          : {};
        const { count, rows } = await models.language.findAndCountAll({
          order: [["name", "ASC"]],
          where,
          limit,
          offset,
          include: [
            {
              model: models.audio_file,
              as: "audio_files",
              attributes: [],
              required: true,
            },
          ],
          distinct: true,
        });

        // Fetch languages with pagination and optional search
        return {
          languages: rows.map((language: any) => language.get()),
          totalCount: count,
        };
      } catch (error: any) {
        if (error instanceof GraphQLError) {
          throw error;
        }
        throw new GraphQLError("Failed to fetch languages", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
  Mutation: {
    upsertLanguage: async (
      _: any,
      args: UpsertLanguageArgs,
      { models, user }: Context,
    ) => {
      const transaction = await sequelize.transaction();

      try {
        validateUser(user);

        const { type, id, name, language_code } = args;
        const isInsert = type === "insert";
        const isUpdate = type === "update";

        if (!isInsert && !isUpdate) {
          throw new GraphQLError(
            "Invalid operation type. Allowed types: insert, update",
            {
              extensions: { code: "BAD_REQUEST" },
            },
          );
        }
        if (!name?.trim() || !language_code?.trim()) {
          throw new GraphQLError(
            "name and language_code are required and cannot be empty",
            {
              extensions: { code: "BAD_REQUEST" },
            },
          );
        }
        if (isInsert) {
          const existingLanguage = await models.language.findOne({
            where: { language_code },
          });

          if (existingLanguage) {
            throw new GraphQLError(
              "A name with this language_code already exists",
              {
                extensions: { code: "BAD_REQUEST" },
              },
            );
          }

          await models.language.create(
            {
              name,
              language_code,
              created_by: user.id,
            },
            { transaction },
          );

          await transaction.commit();
          await logAudit({
            models,
            action: "Language Created",
            description: `Language "${name}" created`,
            type: "locations",
            created_by: user?.id,
            updated_by: user?.id,
          });
          return true;
        }

        if (isUpdate) {
          if (!id) {
            throw new GraphQLError("ID is required for updating a language", {
              extensions: { code: "BAD_REQUEST" },
            });
          }

          const language = await models.language.findOne({ where: { id } });

          if (!language) {
            throw new GraphQLError("language not found", {
              extensions: { code: "NOT_FOUND" },
            });
          }

          await language.update(
            {
              ...(name && { name }),
              ...(language_code && { language_code }),
              updated_by: user.id,
            },
            { transaction },
          );

          await transaction.commit();

          await logAudit({
            models,
            action: "Language Updated",
            description: `Language "${name}" updated`,
            type: "locations",
            created_by: user?.id,
            updated_by: user?.id,
          });
          return true;
        }
      } catch (error: any) {
        await transaction.rollback();

        if (error instanceof GraphQLError) {
          throw error;
        }
        throw new GraphQLError("Failed to upsert language", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    deleteLanguage: async (
      _: any,
      { id }: { id: number },
      { models, user }: Context,
    ) => {
      try {
        validateUser(user);
        if (!id) {
          throw new GraphQLError("ID is required for deleting a Language", {
            extensions: { code: "BAD_REQUEST" },
          });
        }

        const language = await models.language.findOne({ where: { id } });

        if (!language) {
          throw new GraphQLError("language not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }
        // Delete the language from the database
        await language.destroy();

        await logAudit({
          models,
          action: "Language Deleted",
          description: `Language "${language.name}" deleted`,
          type: "locations",
          created_by: user?.id,
          updated_by: user?.id,
        });
        return true;
      } catch (error: any) {
        if (error instanceof GraphQLError) {
          throw error;
        }
        throw new GraphQLError("Failed to delete language", {
          extensions: {
            code: "INTERNAL_SERVER_ERROR",
            details: error.message,
          },
        });
      }
    },
  },
};
