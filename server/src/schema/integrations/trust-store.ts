import { gql } from "graphql-tag";

export const trustStoreSchema = gql`
  type TrustStoreCertificate {
    filename: String!
    subject: String!
    issuer: String!
    validFrom: String!
    validTo: String!
    fingerprint: String!
    isCA: Boolean!
  }

  type TrustStoreCertificatePem {
    filename: String!
    pem: String!
    subject: String!
    fingerprint: String!
    isCA: Boolean!
  }

  extend type Query {
    getTrustStoreCertificates: [TrustStoreCertificate!]!
    getTrustStoreCertificatePem(filename: String!): TrustStoreCertificatePem!
  }

  extend type Mutation {
    uploadTrustStoreCertificate(
      filename: String!
      pem: String!
    ): TrustStoreCertificate!
    renameTrustStoreCertificate(
      oldFilename: String!
      newFilename: String!
    ): Boolean!
    deleteTrustStoreCertificate(filename: String!): Boolean!
  }
`;

export default trustStoreSchema;
