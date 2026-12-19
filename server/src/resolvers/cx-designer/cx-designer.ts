import { GraphQLError } from "graphql";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import moment from "moment";

export default {
  Query: {
    // ── Callbacks ──────────────────────────────────────────────────
    callbacks: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 20,
          offset = 0,
          searchText,
          isActive,
          orderBy = "callback_name",
          orderDirection = "ASC",
        } = args;
        const where: any = {};
        if (searchText) where.callback_name = { [LIKE_OP]: `%${searchText}%` };
        if (isActive !== undefined) where.is_active = isActive;

        const { count, rows } = await context.models.callback.findAndCountAll({
          where,
          limit,
          offset,
          order: [[orderBy, orderDirection.toUpperCase()]],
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
        });

        return { totalCount: count, callbacks: rows.map((r: any) => r.get()) };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch callbacks", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    callback: async (_: any, { id }: any, context: any) => {
      try {
        const cb = await context.models.callback.findByPk(id);
        if (!cb)
          throw new GraphQLError("Callback not found", {
            extensions: { code: "NOT_FOUND" },
          });
        return cb.get();
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to fetch callback", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Node Dictionaries ────────────────────────────────────────────
    nodeDictionaries: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 100,
          offset = 0,
          channel,
          searchText,
          type,
          orderBy = "name",
          orderDirection = "ASC",
        } = args;
        const where: any = { deleted_at: null };
        if (channel) where.channel = channel;
        if (type && Array.isArray(type) && type.length > 0)
          where.type = { [Op.in]: type };
        if (searchText)
          where[Op.or] = [
            { name: { [LIKE_OP]: `%${searchText}%` } },
            { type: { [LIKE_OP]: `%${searchText}%` } },
          ];

        const safeOrderBy = [
          "name",
          "type",
          "channel",
          "created_at",
          "updated_at",
        ].includes(orderBy)
          ? orderBy
          : "name";
        const safeOrderDir =
          (orderDirection || "ASC").toUpperCase() === "DESC" ? "DESC" : "ASC";

        const { count, rows } =
          await context.models.node_dictionary.findAndCountAll({
            where,
            limit,
            offset,
            order: [[safeOrderBy, safeOrderDir]],
          });
        return {
          totalCount: count,
          nodeDictionaries: rows.map((r: any) => r.get()),
        };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch node dictionaries", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Node Properties ────────────────────────────────────────────
    nodeProperties: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 100,
          offset = 0,
          channel,
          searchText,
          propertyType,
        } = args;
        const where: any = { deleted_at: null };
        if (channel) where.channel = channel;
        if (propertyType) where.property_type = { [LIKE_OP]: propertyType };
        if (searchText)
          where[Op.or] = [
            { property: { [LIKE_OP]: `%${searchText}%` } },
            { property_label: { [LIKE_OP]: `%${searchText}%` } },
          ];

        const { count, rows } =
          await context.models.node_property.findAndCountAll({
            where,
            limit,
            offset,
            order: [["property_label", "ASC"]],
          });
        return {
          totalCount: count,
          nodeProperties: rows.map((r: any) => r.get()),
        };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch node properties", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── System Audio Types ─────────────────────────────────────────
    systemAudioTypes: async (_: any, __: any, context: any) => {
      try {
        const rows = await context.models.system_audio_type.findAll({
          order: [["format", "ASC"]],
        });
        return rows.map((r: any) => r.get());
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch system audio types", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },
  },

  Mutation: {
    // ── Callbacks ──────────────────────────────────────────────────
    upsertCallback: async (_: any, args: any, context: any) => {
      try {
        const {
          id,
          callbackName,
          config,
          maxCallTries,
          windowTimezone,
          callIntervalSec,
          outOfWindow,
          isActive = true,
          outboundCallerId,
          callbackDate,
        } = args;

        const payload = {
          callback_name: callbackName,
          config: config || [],
          max_call_tries: maxCallTries,
          window_timezone: windowTimezone,
          call_interval_sec: callIntervalSec,
          out_of_window: outOfWindow,
          is_active: isActive,
          outbound_caller_id: outboundCallerId,
          callback_date: callbackDate || [],
        };

        if (id) {
          await context.models.callback.update(
            {
              ...payload,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
        } else {
          const dup = await context.models.callback.findOne({
            where: { callback_name: callbackName },
          });
          if (dup)
            throw new GraphQLError(
              `Callback "${callbackName}" already exists`,
              { extensions: { code: "BAD_USER_INPUT" } },
            );
          await context.models.callback.create({
            ...payload,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }

        await context.models.audit_log.create({
          action: id ? "Callback Updated" : "Callback Created",
          description: `Callback "${callbackName}" ${id ? "updated" : "created"}`,
          type: "callbacks",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return {
          success: true,
          message: id ? "Callback updated" : "Callback created",
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to upsert callback", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteCallback: async (_: any, { id }: any, context: any) => {
      try {
        const cb = await context.models.callback.findByPk(id);
        if (!cb)
          throw new GraphQLError("Callback not found", {
            extensions: { code: "NOT_FOUND" },
          });
        await context.models.callback.destroy({ where: { id } });
        await context.models.audit_log.create({
          action: "Callback Deleted",
          description: `Callback "${cb.callback_name}" deleted`,
          type: "callbacks",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return { success: true, message: "Callback deleted" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete callback", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    toggleCallback: async (_: any, { id, isActive }: any, context: any) => {
      try {
        await context.models.callback.update(
          {
            is_active: isActive,
            updated_by: context?.user?.id,
            updated_at: moment.utc().format(),
          },
          { where: { id } },
        );
        const toggledCb = await context.models.callback.findByPk(id);
        await context.models.audit_log.create({
          action: isActive ? "Callback Activated" : "Callback Deactivated",
          description: `Callback "${toggledCb?.callback_name || id}" ${isActive ? "activated" : "deactivated"}`,
          type: "workflows",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return {
          success: true,
          message: `Callback ${isActive ? "activated" : "deactivated"}`,
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to toggle callback", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Node Dictionary ────────────────────────────────────────────
    upsertNodeDictionary: async (_: any, args: any, context: any) => {
      try {
        const { id, name, type, content, channel = "voice" } = args;
        if (id) {
          await context.models.node_dictionary.update(
            {
              name,
              type,
              content,
              channel,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
          return { success: true, message: "Template updated", id };
        } else {
          const created = await context.models.node_dictionary.create({
            name,
            type,
            content,
            channel,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
          return { success: true, message: "Template created", id: created.id };
        }
      } catch (e: any) {
        throw new GraphQLError(
          e.message || "Failed to upsert node dictionary",
          { extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message } },
        );
      }
    },

    deleteNodeDictionary: async (_: any, { id }: any, context: any) => {
      try {
        await context.models.node_dictionary.update(
          { deleted_at: moment.utc().format() },
          { where: { id } },
        );
        return { success: true, message: "Template deleted" };
      } catch (e: any) {
        throw new GraphQLError(
          e.message || "Failed to delete node dictionary",
          { extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message } },
        );
      }
    },

    // ── Node Property ──────────────────────────────────────────────
    upsertNodeProperty: async (_: any, args: any, context: any) => {
      try {
        const {
          id,
          property,
          propertyType,
          propertyLabel,
          propertyDataType,
          propertyValue,
          propertyDescription,
          channel = "voice",
        } = args;
        const payload = {
          property,
          property_type: propertyType,
          property_label: propertyLabel,
          property_data_type: propertyDataType,
          property_value: propertyValue,
          property_description: propertyDescription,
          channel,
        };

        if (id) {
          const existing = await context.models.node_property.findByPk(id);
          await context.models.node_property.update(
            {
              ...payload,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
          const changes: string[] = [];
          if (existing) {
            if (property !== undefined && property !== existing.property)
              changes.push(`Property: "${existing.property}" ? "${property}"`);
            if (propertyLabel !== undefined && propertyLabel !== existing.property_label)
              changes.push(`Label: "${existing.property_label}" ? "${propertyLabel}"`);
            if (propertyType !== undefined && propertyType !== existing.property_type)
              changes.push(`Type: "${existing.property_type}" ? "${propertyType}"`);
            if (propertyDataType !== undefined && propertyDataType !== existing.property_data_type)
              changes.push(`Data Type: "${existing.property_data_type}" ? "${propertyDataType}"`);
            if (propertyValue !== undefined && propertyValue !== existing.property_value)
              changes.push(`Value: "${existing.property_value}" ? "${propertyValue}"`);
            if (channel !== undefined && channel !== existing.channel)
              changes.push(`Channel: "${existing.channel}" ? "${channel}"`);
          }
          await context.models.audit_log.create({
            action: "Node Property Updated",
            description: changes.length
              ? `Property "${propertyLabel || property}" updated. ${changes.join(" | ")}`
              : `Property "${propertyLabel || property}" updated`,
            type: "workflows",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        } else {
          await context.models.node_property.create({
            ...payload,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
          await context.models.audit_log.create({
            action: "Node Property Created",
            description: `Property "${propertyLabel || property}" (type: ${propertyType}, channel: ${channel}) created`,
            type: "workflows",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }
        return {
          success: true,
          message: id ? "Property updated" : "Property created",
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to upsert node property", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteNodeProperty: async (_: any, { id }: any, context: any) => {
      try {
        const prop = await context.models.node_property.findByPk(id);
        await context.models.node_property.update(
          { deleted_at: moment.utc().format() },
          { where: { id } },
        );
        await context.models.audit_log.create({
          action: "Node Property Deleted",
          description: `Property "${prop?.property_label || prop?.property || id}" (type: ${prop?.property_type}, channel: ${prop?.channel}) deleted`,
          type: "workflows",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return { success: true, message: "Node property deleted" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete  property", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── System Audio Types ─────────────────────────────────────────
    upsertSystemAudioType: async (_: any, args: any, context: any) => {
      try {
        const { id, format, configs } = args;
        if (id) {
          await context.models.system_audio_type.update(
            {
              format,
              configs,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
        } else {
          await context.models.system_audio_type.create({
            format,
            configs,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }
        return {
          success: true,
          message: id ? "Audio type updated" : "Audio type created",
        };
      } catch (e: any) {
        throw new GraphQLError(
          e.message || "Failed to upsert system audio type",
          { extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message } },
        );
      }
    },
  },
};
