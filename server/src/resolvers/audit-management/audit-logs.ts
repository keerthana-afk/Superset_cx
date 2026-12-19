import { GraphQLError } from "graphql";
import { Op } from "sequelize";
import { sequelize } from "../../models";

export default {
  Query: {
    auditLogs: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 10,
          offset = 0,
          searchText,
          dateRange,
          action,
          loggedBy,
          orderBy,
          orderDirection = "DESC",
          type,
          excludeType,
        } = args;

        if (limit <= 0 || offset < 0) {
          throw new GraphQLError(
            "Limit must be greater than 0, and offset cannot be negative.",
            {
              extensions: { code: "BAD_USER_INPUT" },
            },
          );
        }

        const where: any = {};

        if (searchText) {
          where[Op.or] = [
            { description: { [Op.like]: `%${searchText}%` } },
            { action: { [Op.like]: `%${searchText}%` } },
            { '$creator.first_name$': { [Op.like]: `%${searchText}%` } },
            { '$creator.last_name$': { [Op.like]: `%${searchText}%` } },
            sequelize.where(
              sequelize.fn("concat", sequelize.col("creator.first_name"), " ", sequelize.col("creator.last_name")),
              { [Op.like]: `%${searchText}%` }
            ),
          ];
        }

        if (dateRange && dateRange.length === 2) {
          const startDate = new Date(dateRange[0]);
          const endDate = new Date(dateRange[1]);
          
          if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
            throw new GraphQLError("Invalid date format in dateRange", {
              extensions: { code: "BAD_USER_INPUT" }
            });
          }
          if (endDate < startDate) {
            throw new GraphQLError("End date cannot be earlier than start date", {
              extensions: { code: "BAD_USER_INPUT" }
            });
          }

          where.created_at = {
            [Op.between]: dateRange,
          };
        }

        if (action) {
          where.action = action;
        }

        if (loggedBy) {
          where.created_by = loggedBy;
        }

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

        let order: any = [["created_at", "DESC"]];
        if (orderBy && orderDirection) {
          const direction = orderDirection.toUpperCase();
          if (!["ASC", "DESC"].includes(direction)) {
            throw new GraphQLError("Invalid order direction", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }
          if (orderBy === "creator") {
            order = [
              [
                { model: context.models.user, as: "creator" },
                "first_name",
                direction,
              ],
            ];
          } else {
            order = [[orderBy, direction]];
          }
        }

        const { count, rows } = await context.models.audit_log.findAndCountAll({
          attributes: [
            "id",
            "action",
            "description",
            "type",
            "created_at",
            "created_by",
            "updated_at",
            "updated_by",
          ],
          include: [
            {
              model: context.models.user,
              as: "creator",
              attributes: ["first_name", "last_name"],
            },
            {
              model: context.models.user,
              as: "updator",
              attributes: ["first_name", "last_name"],
            },
          ],
          where,
          limit,
          offset,
          order,
          subQuery: false, // Prevent subquery issues with nested conditions
        });

        return {
          totalCount: count,
          auditLogs: rows.map((logs: any) => ({
            ...logs.get(),
          })),
        };
      } catch (error: any) {
        throw new GraphQLError("Failed to fetch audit logs", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
};
