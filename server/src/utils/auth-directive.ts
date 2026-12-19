import _ from "lodash";
import { GraphQLSchema, defaultFieldResolver, GraphQLError } from "graphql";
import { mapSchema, getDirective, MapperKind } from "@graphql-tools/utils";

const authDirectiveTransformer = (schema: GraphQLSchema) => {
  return mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (fieldConfig) => {
      const authDirective = getDirective(schema, fieldConfig, "auth")?.[0];

      if (authDirective) {
        const { requires } = authDirective;
        const { resolve = defaultFieldResolver } = fieldConfig;

        fieldConfig.resolve = async function (source, args, context, info) {
          const user = context.user;

          if (!user) {
            throw new GraphQLError("Unauthorized user", {
              extensions: { code: "UNAUTHORIZED" },
            });
          }

          if (!Array.isArray(requires) || requires?.length === 0) {
            throw new Error("Invalid permissions array in @auth directive");
          }

          const hasPermission =
            _.intersection(user.permissions, requires)?.length > 0;

          const isSelfEdit =
            info?.fieldName === "upsertUser" &&
            args?.input?.id === user?.id?.toString(); // Allowing user to edit thier profile

          if (!hasPermission && !isSelfEdit) {
            throw new GraphQLError("You don't have permission to access", {
              extensions: {
                code: "FORBIDDEN",
              },
            });
          }

          return resolve(source, args, context, info);
        };
      }

      return fieldConfig;
    },
  });
};

export default authDirectiveTransformer;
