import { GraphQLError } from "graphql";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import axios from "axios";
import * as https from "https";

export default {
  Query: {
    applicationServerProvider: async (_: any, args: any, context: any) => {
      try {
        const found = await context.models.auth_provider.findOne({
          where: { name: 'application_server' },
        });
        if (found) {
          found.config = JSON.parse(found.config || "{}");
        }
        return found;
      } catch (error: any) {
        console.error("Failed to fetch application server provider", error);
        throw new GraphQLError("Failed to fetch application server provider", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
    applicationServerProviders: async (_: any, args: any, context: any) => {
      try {
        const found = await context.models.auth_provider.findAll({
          where: { name: 'application_server' },
        });
        return found.map((f: any) => {
          f.config = JSON.parse(f.config || "{}");
          return f;
        });
      } catch (error: any) {
        console.error("Failed to fetch application server providers", error);
        throw new GraphQLError("Failed to fetch application server providers", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
    connectors: async (_: any, args: any, context: any) => {
      try {
        const found = await context.models.auth_provider.findAll({
          where: { name: { [Op.in]: ['application_server', 'websocket_connector'] } },
        });
        return found.map((f: any) => {
          f.config = JSON.parse(f.config || "{}");
          return f;
        });
      } catch (error: any) {
        console.error("Failed to fetch connectors", error);
        throw new GraphQLError("Failed to fetch connectors", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    }
  },

  Mutation: {
    upsertApplicationServerProvider: async (_: any, args: any, context: any) => {
      console.log(`\n[AppServer] ══════════════════════════════════════════════`);
      console.log(`[AppServer] upsertApplicationServerProvider called`);
      try {
        const { id, display_name, config, name } = args;
        const providerName = name || 'application_server';
        const displayName = display_name || 'Application Server';
        console.log(`[AppServer] providerName: "${providerName}", displayName: "${displayName}"`);
        console.log(`[AppServer] config received:`, JSON.stringify(config, null, 2));

        const configString = typeof config === 'string' ? config : JSON.stringify(config);
        
        console.log(`[AppServer] Validating duplicate name...`);
        const { Op } = require("sequelize");
        const duplicateCheck = await context.models.auth_provider.findOne({
          where: {
            name: providerName,
            display_name: { [LIKE_OP]: displayName },
            ...(id && { id: { [Op.ne]: id } })
          }
        });
        if (duplicateCheck) {
          return { success: false, message: `A connector with the name "${displayName}" already exists.` };
        }

        console.log(`[AppServer] Searching for existing auth_provider...`);
        let found = null;
        if (id) {
          found = await context.models.auth_provider.findByPk(id);
        }
        console.log(`[AppServer] Existing record found: ${found ? `YES (id=${found.id})` : 'NO'}`);
        
        if (found) {
          console.log(`[AppServer] Updating existing record id=${found.id}...`);
          await found.update({ config: configString, display_name: displayName });
          console.log(`[AppServer] ✅ Update successful`);
        } else {
          console.log(`[AppServer] Creating new auth_provider record...`);
          const created = await context.models.auth_provider.create({
            name: providerName,
            display_name: displayName,
            config: configString,
            is_enabled: true,
            created_by: context?.user?.id ?? null,
            updated_by: context?.user?.id ?? null,
          });
          console.log(`[AppServer] ✅ Create successful, new id=${created.id}`);
        }
        console.log(`[AppServer] ══════════════════════════════════════════════\n`);
        return { success: true, message: "Application server saved successfully" };
      } catch (error: any) {
        console.error(`[AppServer] ❌ SAVE FAILED`);
        console.error(`[AppServer] Error name   :`, error.name);
        console.error(`[AppServer] Error message:`, error.message);
        console.error(`[AppServer] Error details:`, error.original?.message || error.parent?.message || '');
        console.error(`[AppServer] Full stack   :`, error.stack);
        console.error(`[AppServer] ══════════════════════════════════════════════\n`);
        throw new GraphQLError(`Failed to save application server: ${error.message}`, {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.original?.message || error.message },
        });
      }
    },

    testApplicationServerConnection: async (_: any, args: any, context: any) => {
      console.log(`\n[AppServerTest] ═══════════════════════════════════════════`);
      console.log(`[AppServerTest] Raw args received:`, JSON.stringify(args, null, 2));
      try {
        const { config } = args;
        // Frontend sends 'apiKey' (camelCase), not 'api_key'
        const apiKey = config?.apiKey || config?.api_key || '';
        const tlsRejectUnauthorized = config?.tlsRejectUnauthorized !== false;
        const serverFolders = config?.serverFolders || [];
        // Support flat serverUrls list too (legacy)
        const flatServerUrls: string[] = config?.serverUrls || [];

        console.log(`[AppServerTest] apiKey present: ${!!apiKey}`);
        console.log(`[AppServerTest] serverFolders count: ${serverFolders.length}`);
        console.log(`[AppServerTest] flat serverUrls: ${flatServerUrls}`);

        if (!apiKey) {
          return { success: false, message: 'API Key is required for connection test.' };
        }

        // Build the list of URLs to probe
        const urlsToTest: string[] = [];

        // From serverFolders (new structure)
        serverFolders.forEach((folder: any) => {
          (folder.serverUrls || []).forEach((url: string) => {
            const clean = String(url || '').trim().replace(/\/+$/, '');
            if (clean) urlsToTest.push(clean);
          });
        });

        // From flat serverUrls (fallback)
        flatServerUrls.forEach((url: string) => {
          const clean = String(url || '').trim().replace(/\/+$/, '');
          if (clean && !urlsToTest.includes(clean)) urlsToTest.push(clean);
        });

        if (urlsToTest.length === 0) {
          return { success: false, message: 'No server URLs found to test. Please add URLs in the Server Folders tab.' };
        }

        // Get the endpoint path from config
        const endpointPath = config?.getWorkflowStatusUrl || '/CustomerIntegrationService/getApplicationStatus';

        console.log(`[AppServerTest] URLs to test: ${urlsToTest.join(', ')}`);
        console.log(`[AppServerTest] Endpoint path: ${endpointPath}`);

        const agent = new https.Agent({ rejectUnauthorized: tlsRejectUnauthorized });

        const testPromises = urlsToTest.map(async (baseUrl: string) => {
          const fullUrl = baseUrl + endpointPath;
          console.log(`[AppServerTest] Probing: POST ${fullUrl}`);
          const response = await axios({
            method: 'POST',
            url: fullUrl,
            data: { appid: '__connection_test__' },
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            httpsAgent: agent,
            timeout: 10000,
            validateStatus: () => true,
          });
          console.log(`[AppServerTest] Response from ${fullUrl}: HTTP ${response.status}`, response.data);
          if (response.status === 401) {
            throw new Error(`Failed on ${fullUrl}: Authentication failed on ${fullUrl}`);
          }
          if (response.status >= 500) {
            throw new Error(`Failed on ${fullUrl}: Server returned HTTP ${response.status}`);
          }
          return response;
        });

        await Promise.all(testPromises);

        console.log(`[AppServerTest] ✅ All connections tested successfully.`);
        return { success: true, message: `Connected successfully to ${urlsToTest.length} server(s).` };
      } catch (error: any) {
        console.error(`[AppServerTest] ❌ Test Failed:`, error.message);
        return { success: false, message: error.message };
      }
    },

    deleteApplicationServerProvider: async (_: any, args: any, context: any) => {
      try {
        const { id } = args;
        if (!id) throw new Error("ID is required");
        const deleted = await context.models.auth_provider.destroy({
          where: { id }
        });
        if (deleted) {
          return { success: true, message: "Application server deleted successfully" };
        }
        return { success: false, message: "Application server not found" };
      } catch (error: any) {
        throw new GraphQLError(`Failed to delete application server: ${error.message}`, {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
    deleteConnector: async (_: any, args: any, context: any) => {
      try {
        const { id } = args;
        if (!id) throw new Error("ID is required");
        const deleted = await context.models.auth_provider.destroy({
          where: { id }
        });
        if (deleted) {
          return { success: true, message: "Connector deleted successfully" };
        }
        return { success: false, message: "Connector not found" };
      } catch (error: any) {
        throw new GraphQLError(`Failed to delete connector: ${error.message}`, {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    }
  }
};
