import { Op } from "sequelize";
import models, { sequelize } from "../../models";
import { hash } from "bcryptjs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import * as lodash from "lodash";
import GraphQLUpload, { FileUpload } from "graphql-upload/GraphQLUpload.mjs";
import { uploadFileInPublic } from "../../utils/common-function";
import { p } from "graphql-ws/dist/common-DY-PBNYy";
import { GraphQLError } from "graphql";

const userFields = [
  "first_name",
  "last_name",
  "username",
  "email",
  "password",
  "social_source",
  "profile_img",
  "gender",
  "role_id",
  "created_by",
  "updated_by",
  "deleted_by",
];

export default {
  Upload: GraphQLUpload,
  Query: {
    user: async (_: any, { id }: { id: any }) => {
      try {
        let result = await models.user.findOne({
          where: { id: id },
          attributes: [
            "id",
            "first_name",
            "last_name",
            "username",
            "email",
            "profile_img",
            "gender",
            "role_id",
            "social_source",
            ["deleted_at", "deleted_at"],
          ],
          include: [{ model: models.role, as: "role", attributes: ["name"] }],
          paranoid: false,
        });

        return result.get({ plain: true });
      } catch (err) {
        console.log(err);
        throw new Error("Error occured on fetching user");
      }
    },

    users: async (
      _: any,
      {
        offset = 0,
        limit = 10,
        search = "",
        status = undefined,
        orderBy,
        orderDirection = "ASC",
      }: {
        offset: number;
        limit: number;
        search?: string;
        status?: "active" | "inactive";
        orderBy?: string;
        orderDirection?: "ASC" | "DESC";
      },
    ) => {
      try {
        const whereCondition: any = {};

        if (status !== undefined) {
          whereCondition.deleted_at =
            status === "active" ? null : { [Op.ne]: null };
        }

        if (search) {
          whereCondition[Op.or] = [
            { first_name: { [Op.like]: `%${search}%` } },
            { last_name: { [Op.like]: `%${search}%` } },
            { username: { [Op.like]: `%${search}%` } },
            { email: { [Op.like]: `%${search}%` } },
            sequelize.where(
              sequelize.fn("concat", sequelize.col("first_name"), " ", sequelize.col("last_name")),
              { [Op.like]: `%${search}%` }
            ),
          ];
        }

        let order: any = [["first_name", "ASC"]];
        if (orderBy && orderDirection) {
          const direction = orderDirection.toUpperCase();
          if (!["ASC", "DESC"].includes(direction)) {
            throw new GraphQLError("Invalid order direction", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }
          if (orderBy === "role") {
            order = [["role", "name", direction]];
          } else order = [[orderBy, direction]];
        }

        const { rows: users, count: totalCount } =
          await models.user.findAndCountAll({
            where: whereCondition,
            offset,
            limit,
            attributes: [
              "id",
              "first_name",
              "last_name",
              "username",
              "email",
              "profile_img",
              "gender",
              "role_id",
              "social_source",
              ["deleted_at", "deleted_at"],
            ],
            include: [
              {
                model: models.role,
                as: "role",
                attributes: ["name"],
              },
            ],
            order,
            paranoid: false,
          });

        return {
          users: users?.map((user: any) => user.get({ plain: true })),
          totalCount,
        };
      } catch (err) {
        console.log(err);
        throw new Error("Error occured on fetching user");
      }
    },
  },
  Mutation: {
    upsertUser: async (_: any, { input }: any, context: any) => {
      const transaction = await sequelize.transaction();
      try {
        const { id, password, profile_img_file, ...rest } = input;
        let hashedPassword = password;

        const existingUser = id
          ? await models.user.findOne({
              where: { id: id },
              paranoid: false,
              transaction,
            })
          : null;

        const hasNewPassword =
          password && typeof password === "string" && password.trim() !== "";
        hashedPassword = hasNewPassword
          ? await hash(password.trim(), 10)
          : existingUser?.password;

        const defaultPassword = await hash("admin123", 10);
        if (profile_img_file) {
          const uploaded = await uploadFileInPublic(
            profile_img_file,
            existingUser?.profile_img,
            "profile-images",
          );
          if (!uploaded) throw new Error("Failed uploading profile image");
          rest.profile_img = uploaded;
        }
        const userData = lodash.pick(rest, userFields);
        let user;
        if (id) {
          user = await models.user.update(
            {
              ...userData,
              gender: userData.gender || "male", // Temporary workaround
              password: hashedPassword || defaultPassword,
              updated_at: new Date(),
            },
            {
              where: { id },
              returning: true,
              transaction,
              paranoid: false,
            },
          );
        } else {
          user = await models.user.create(
            {
              ...userData,
              gender: userData.gender || "male", // Temporary workaround
              password: hashedPassword || defaultPassword,
              created_at: new Date(),
              updated_at: new Date(),
            },
            {
              returning: true,
              transaction,
            },
          );
        }
        console.log(user);
        await models.audit_log.create({
          action: existingUser?.id ? "User Updated" : "User Created",
          description: existingUser?.id
            ? `User "${userData?.first_name} ${
                userData?.last_name || ""
              }" updated`
            : `New user "${userData?.first_name} ${
                userData?.last_name || ""
              }"  created`,
          type: "users",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });

        await transaction.commit();
        return true;
      } catch (error: any) {
        await transaction.rollback();
        console.error("Error upserting user:", error);
        
        if (error.name === 'SequelizeUniqueConstraintError') {
          const field = error.errors?.[0]?.path;
          if (field === 'email' || field === 'users_email_key') {
            throw new Error("A user with this email already exists.");
          }
          if (field === 'username' || field === 'users_username_key') {
            throw new Error("A user with this username already exists.");
          }
          throw new Error("A user with this information already exists.");
        }

        if (error.code === '23505') {
          if (error.constraint === 'users_email_key' || (error.detail && error.detail.includes('email'))) {
            throw new Error("A user with this email already exists.");
          }
          if (error.constraint === 'users_username_key' || (error.detail && error.detail.includes('username'))) {
            throw new Error("A user with this username already exists.");
          }
          throw new Error("A user with this information already exists.");
        }

        throw new Error(error.message || "Failed to upsert user.");
      }
    },

    disableUser: async (
      _: any,
      { id, is_active }: { id: number; is_active: boolean },
      context: any,
    ) => {
      const transaction = await sequelize.transaction();
      try {
        const user = await models.user.findByPk(id, {
          transaction,
          paranoid: false,
        });
        if (!user) {
          throw new Error("User not found");
        }

        if (!is_active) await user.destroy({ transaction });
        else await user.restore({ transaction });

        const username = `${user.first_name || ""} ${user?.last_name || ""}`;
        await context.models.audit_log.create(
          {
            action: is_active ? "User Enabled" : "User Disabled",
            description: is_active
              ? `User "${username}"  enabled`
              : `New user "${username}"  disabled`,
            type: "users",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction },
        );
        await transaction.commit();
        return {
          success: true,
          message: `User ${is_active ? "enabled" : "disabled"} successfully`,
        };
      } catch (err) {
        await transaction.rollback();
        console.log(err);
        throw new Error("Failed to update user");
      }
    },

    deleteUser: async (_: any, { id }: { id: number }, context: any) => {
      try {
        if (!id) {
          throw new Error("User ID is required for deletion");
        }
        
        if (Number(id) === Number(context?.user?.id)) {
          throw new Error("You cannot delete yourself");
        }

        const user = await context.models.user.findByPk(id, { paranoid: false });
        if (!user) {
          throw new Error("User not found");
        }

        await context.models.user.destroy({ where: { id }, force: true });

        const username = `${user.first_name || ""} ${user?.last_name || ""}`;
        await context.models.audit_log.create({
          action: "User Deleted",
          description: `User "${username}" (ID: ${id}) deleted`,
          type: "users",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });

        return {
          success: true,
          message: "User deleted successfully",
        };
      } catch (error: any) {
        console.error(error);
        throw new Error(error.message || "Failed to delete user.");
      }
    },
  },
};
