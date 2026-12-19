import { trustStoreService } from "../../services/trust-store.service";
import { GraphQLError } from "graphql";

export const trustStoreResolvers = {
  Query: {
    getTrustStoreCertificates: async (_: any, __: any, context: any) => {
      if (!context.user) {
        throw new GraphQLError("Unauthorized", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      return trustStoreService.listCertificates();
    },
    getTrustStoreCertificatePem: async (
      _: any,
      { filename }: { filename: string },
      context: any,
    ) => {
      if (!context.user) {
        throw new GraphQLError("Unauthorized", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      try {
        return await trustStoreService.getCertificatePem(filename);
      } catch (error: any) {
        throw new GraphQLError(error?.message || "Failed to read certificate", {
          extensions: { code: "NOT_FOUND" },
        });
      }
    },
  },
  Mutation: {
    uploadTrustStoreCertificate: async (
      _: any,
      { filename, pem }: { filename: string; pem: string },
      context: any,
    ) => {
      if (!context.user) {
        throw new GraphQLError("Unauthorized", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      try {
        return await trustStoreService.importFromPEM(filename, pem);
      } catch (error: any) {
        throw new GraphQLError(
          error?.message || "Failed to upload certificate",
          {
            extensions: { code: "TRUST_STORE_UPLOAD_FAILED" },
          },
        );
      }
    },
    renameTrustStoreCertificate: async (
      _: any,
      {
        oldFilename,
        newFilename,
      }: { oldFilename: string; newFilename: string },
      context: any,
    ) => {
      if (!context.user) {
        throw new GraphQLError("Unauthorized", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      return trustStoreService.renameCertificate(oldFilename, newFilename);
    },
    deleteTrustStoreCertificate: async (
      _: any,
      { filename }: { filename: string },
      context: any,
    ) => {
      if (!context.user) {
        throw new GraphQLError("Unauthorized", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      const deleted = await trustStoreService.deleteCertificate(filename);
      if (!deleted) {
        throw new GraphQLError(`Certificate "${filename}" was not found`, {
          extensions: { code: "NOT_FOUND" },
        });
      }
      return true;
    },
  },
};

export default trustStoreResolvers;
