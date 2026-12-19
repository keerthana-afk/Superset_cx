import { gql } from "@apollo/client";

export const GET_TRUST_STORE_CERTIFICATES = gql`
  query GetTrustStoreCertificates {
    getTrustStoreCertificates {
      filename
      subject
      issuer
      validFrom
      validTo
      fingerprint
      isCA
    }
  }
`;

export const GET_TRUST_STORE_CERTIFICATE_PEM = gql`
  query GetTrustStoreCertificatePem($filename: String!) {
    getTrustStoreCertificatePem(filename: $filename) {
      filename
      pem
      subject
      fingerprint
      isCA
    }
  }
`;

export const UPLOAD_TRUST_STORE_CERTIFICATE = gql`
  mutation UploadTrustStoreCertificate($filename: String!, $pem: String!) {
    uploadTrustStoreCertificate(filename: $filename, pem: $pem) {
      filename
      subject
      issuer
      validFrom
      validTo
      fingerprint
      isCA
    }
  }
`;

export const RENAME_TRUST_STORE_CERTIFICATE = gql`
  mutation RenameTrustStoreCertificate(
    $oldFilename: String!
    $newFilename: String!
  ) {
    renameTrustStoreCertificate(
      oldFilename: $oldFilename
      newFilename: $newFilename
    )
  }
`;

export const DELETE_TRUST_STORE_CERTIFICATE = gql`
  mutation DeleteTrustStoreCertificate($filename: String!) {
    deleteTrustStoreCertificate(filename: $filename)
  }
`;
