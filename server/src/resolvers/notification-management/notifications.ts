import { GraphQLError } from "graphql";
import { Op } from "sequelize";
import { sequelize } from "../../models";

export default {
  Query: {
    notifications: async (_: any, args: any, context: any) => {
      try {
        const { limit = 10, offset = 0 } = args;

        if (limit <= 0 || offset < 0) {
          throw new GraphQLError(
            "Limit must be greater than 0, and offset cannot be negative.",
            {
              extensions: { code: "BAD_USER_INPUT" },
            },
          );
        }

        const where: any = { user_id: context?.user?.id };

        const { count, rows } =
          await context.models.notification.findAndCountAll({
            attributes: [
              "id",
              "user_id",
              "type",
              "message",
              "status",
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
            order: [
              ["created_at", "DESC"],
              ["id", "DESC"],
              ["status", "DESC"],
            ],
          });

        const readCount = await context.models.notification.count({
          where: { ...where, status: "read" },
        });

        const unreadCount = await context.models.notification.count({
          where: { ...where, status: "unread" },
        });

        return {
          readCount,
          unreadCount,
          totalCount: count,
          notifications: rows.map((notification: any) => ({
            ...notification.get(),
          })),
        };
      } catch (error: any) {
        throw new GraphQLError("Failed to fetch notifications", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
  Mutation: {
    markAsRead: async (_: any, { id }: { id?: string }, context: any) => {
      try {
        const userId = context?.user?.id || 1;

        if (id) {
          const notification = await context.models.notification.findByPk(id);

          if (!notification) {
            throw new GraphQLError("Notification not found", {
              extensions: { code: "NOT_FOUND" },
            });
          }

          await notification.update({ status: "read" });

          return {
            success: true,
            message: "Notification marked as read successfully.",
          };
        } else {
          await context.models.notification.update(
            { status: "read" },
            {
              where: { user_id: userId, status: "unread" },
            },
          );

          return {
            success: true,
            message: "All notifications marked as read successfully.",
          };
        }
      } catch (error: any) {
        throw new GraphQLError("Failed to mark as read", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
};
