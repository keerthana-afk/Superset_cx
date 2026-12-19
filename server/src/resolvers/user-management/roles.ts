import { GraphQLError } from "graphql";
import moment from "moment";
import { sequelize } from "../../models";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';

export default {
  Query: {
    roles: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 10,
          offset = 0,
          searchText,
          dateRange,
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

        const where: any = {};

        if (searchText) {
          where.name = { [LIKE_OP]: `%${searchText}%` };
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

        let order: any = [["name", "ASC"]];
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

        const { count, rows } = await context.models.role.findAndCountAll({
          attributes: [
            "id",
            "name",
            "permissions",
            "is_super_admin",
            "created_at",
            "created_by",
            "updated_at",
            "updated_by",
            [
              sequelize.cast(
                sequelize.literal(
                  "(SELECT COUNT(*) FROM users u WHERE u.role_id = role.id)",
                ),
                "INTEGER",
              ),
              "users_count",
            ],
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
        });

        return {
          totalCount: count,
          roles: rows.map((role: any) => {
            let roleData = role.get();
            return {
              ...roleData,
              users_count: Number(roleData.users_count),
              permissions: roleData?.permissions
                ? roleData?.permissions?.split(",")
                : [],
            };
          }),
        };
      } catch (error: any) {
        console.log(error, "error");
        throw new GraphQLError("Failed to fetch roles", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
  Mutation: {
    upsertRole: async (_: any, args: any, context: any) => {
      const transaction = await sequelize.transaction();
      let isSuperAdminPermissonModified = false;
      try {
        const existingRole = args?.id
          ? await context.models.role.findByPk(args?.id, { transaction })
          : null;

        // if (existingRole && existingRole.is_super_admin) {
        //   const newPermissions = args?.permissions || [];
        //   const existingPermissions =
        //     existingRole.permissions?.split(',') || [];

        //   const uniquePermissions: string[] = Array.from(
        //     new Set(newPermissions)
        //   );

        //   const isModified =
        //     uniquePermissions.length !== existingPermissions.length ||
        //     uniquePermissions.some((permission: string) => {
        //       return !existingPermissions.includes(permission);
        //     });

        //   if (isModified) {
        //     isSuperAdminPermissonModified = true;
        //     throw new Error();
        //   }
        // }

                if (args?.name) {
          args.name = args.name.trim();

          if (args.name.length === 0) {
            throw new GraphQLError("Role name cannot be empty or only spaces.", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }

          if (args.name.length > 50) {
            throw new GraphQLError("Role name exceeds maximum allowed length of 50 characters.", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }

          if (!/^[a-zA-Z0-9\s]+$/.test(args.name)) {
            throw new GraphQLError("Role name can only contain letters, numbers, and spaces.", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }

          const duplicateRole = await context.models.role.findOne({
            where: { name: args.name },
            transaction
          });
          if (duplicateRole && duplicateRole.id !== args?.id) {
            throw new GraphQLError(`${args.name} role already exists`, {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }
        }

        if (args?.id) {
          await context.models.role.update(
            {
              ...existingRole,
              ...args,
              permissions: args?.permissions?.join(",") || null,
              updated_at: moment.utc().format(),
              updated_by: context?.user?.id,
            },
            { where: { id: args?.id }, transaction },
          );
        } else {
          await context.models.role.create(
            {
              ...args,
              permissions: args?.permissions?.join(",") || null,
              created_at: moment.utc().format(),
              created_by: context?.user?.id,
              updated_at: moment.utc().format(),
              updated_by: context?.user?.id,
            },
            { transaction },
          );
        }

        await context.models.audit_log.create(
          {
            action: args?.id ? "Role Updated" : "Role Created",
            description: args?.id
              ? `Role "${args?.name}"  updated`
              : `New role "${args?.name}"  created`,
            type: "users",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction },
        );

        await transaction.commit();
        return {
          success: true,
          message: args?.id
            ? "Role updated successfully"
            : "Role created successfully",
        };
      } catch (error: any) {
        await transaction.rollback();
        if (error instanceof GraphQLError) throw error;
        console.log(error, "error");
        throw new GraphQLError(
          `${
            isSuperAdminPermissonModified
              ? "Super admin permissions cannot be modified"
              : "Failed to upsert a role"
          }`,
          {
            extensions: {
              code: "INTERNAL_SERVER_ERROR",
              details: error.message,
            },
          },
        );
      }
    },
    deleteRole: async (_: any, { id }: { id: number }, context: any) => {
      try {
        if (!id) {
          throw new GraphQLError("Role ID is required for deletion", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }

        // Check if the role exists
        const role = await context.models.role.findByPk(id);
        if (!role) {
          throw new GraphQLError("Role not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        // Check if the role is a super admin role
        if (role.is_super_admin) {
          throw new GraphQLError("Super admin role cannot be deleted", {
            extensions: { code: "FORBIDDEN" },
          });
        }

        // Check if the role is assigned to any users
        const assignedUsers = await context.models.user.count({
          where: { role_id: id },
        });

        if (assignedUsers > 0) {
          throw new GraphQLError(
            "Role cannot be deleted as it is assigned to users.",
            {
              extensions: { code: "FORBIDDEN" },
            },
          );
        }

        await role.update({
          deleted_by: Number(context?.user?.id),
        });

        // If all checks pass, delete the role
        await context.models.role.destroy({ where: { id } });

        await context.models.audit_log.create({
          action: "Role Deleted",
          description: `Role "${role?.name}" (ID: ${id}) deleted`,
          type: "users",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });

        return {
          success: true,
          message: "Role deleted successfully",
        };
      } catch (error: any) {
        console.error(error);
        throw new GraphQLError("Failed to delete role.", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
};
