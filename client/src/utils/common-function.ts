import ExcelJS from "exceljs";
import CryptoJS from "crypto-js";

const cxDesignerSecretKey = import.meta.env.VITE_CRYPTO_SECRET_KEY || "";

/**
 * Decrypt a plain AES-encrypted string value (used for cx-designer config fields).
 */
const decryptPlainString = (encryptedText: string): string => {
  const trimmed = encryptedText.trim();
  const bytes = CryptoJS.AES.decrypt(trimmed, cxDesignerSecretKey);
  const decrypted = bytes.toString(CryptoJS.enc.Utf8);
  if (!decrypted) {
    throw new Error("Decryption resulted in empty string");
  }
  return decrypted;
};

/**
 * Check if a value looks like an AES-encrypted (base64) string.
 */
const isEncryptedString = (value: string): boolean => {
  if (!value || typeof value !== "string" || value.length < 20) {
    return false;
  }
  const trimmed = value.trim();
  const base64Pattern = /^[A-Za-z0-9+/=]+$/;
  if (!base64Pattern.test(trimmed)) {
    return false;
  }
  try {
    const bytes = CryptoJS.AES.decrypt(trimmed, cxDesignerSecretKey);
    return bytes.toString(CryptoJS.enc.Utf8).length > 0;
  } catch {
    return false;
  }
};

/**
 * Decrypt every string field in a config object. Fields that don't look
 * encrypted are left untouched. Used by cx-designer's workflow JSON export.
 */
export const decryptConfig = (
  config: Record<string, any>,
): Record<string, any> => {
  if (!config || typeof config !== "object") {
    return config;
  }

  let decryptedConfig: Record<string, any> = { ...config };

  for (const key of Object.keys(decryptedConfig)) {
    const value = decryptedConfig[key];
    if (value && typeof value === "string") {
      try {
        if (isEncryptedString(value)) {
          decryptedConfig[key] = decryptPlainString(value);
        }
      } catch {
        // Keep the original value if decryption fails
      }
    }
  }

  return decryptedConfig;
};

const saveWorkbook = async (workbook: ExcelJS.Workbook, fileName: string) => {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${fileName}.xlsx`;
  anchor.click();
  window.URL.revokeObjectURL(url);
};

export const exportToExcel = async (
  data: any[],
  header: string,
  fileName: string,
  columns?: any[],
) => {
  const headerArray = columns
    ? columns?.map((item) => item?.title)
    : header.split(",");

  const flattenObject = (obj: any): string[] => {
    const values: string[] = [];

    for (const key in obj) {
      if (typeof obj[key] === "object" && obj[key] !== null) {
        const childValues = flattenObject(obj[key]);
        if (childValues.length > 0) {
          values.push(childValues.join(" "));
        }
      } else {
        values.push(String(obj[key] || ""));
      }
    }

    return values;
  };

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Sheet1");
  const cleanHeaders = headerArray.map((col) => String(col || "").trim());
  worksheet.columns = cleanHeaders.map((col) => ({ header: col, key: col }));

  data.forEach((row) => {
    const flattenedRow = flattenObject(row);
    const rowObj: Record<string, any> = {};
    cleanHeaders.forEach((col, index) => {
      const dataId = columns
        ? columns?.find((cols) => cols.title === col)
        : null;
      rowObj[col] = columns
        ? dataId?.render
          ? dataId?.render(dataId?.dataIndex ? row[dataId?.dataIndex] : row)
          : row[dataId?.dataIndex]
        : flattenedRow[index] || "";
    });
    worksheet.addRow(rowObj);
  });

  await saveWorkbook(workbook, fileName);
};

export const exportToExcelMultipleSheets = async (
  sheets: {
    sheetName: string;
    data: any[];
    header: string;
    columns?: any[];
  }[],
  fileName: string,
) => {
  const workbook = new ExcelJS.Workbook();

  const flattenObject = (obj: any): string[] => {
    const values: string[] = [];
    for (const key in obj) {
      if (typeof obj[key] === "object" && obj[key] !== null) {
        const childValues = flattenObject(obj[key]);
        if (childValues.length > 0) {
          values.push(childValues.join(" "));
        }
      } else {
        values.push(String(obj[key] || ""));
      }
    }
    return values;
  };

  sheets.forEach(({ sheetName, data, header, columns }) => {
    const headerArray = columns
      ? columns.map((item) => item?.title)
      : header.split(",");

    const worksheet = workbook.addWorksheet(sheetName || "Sheet");
    const cleanHeaders = headerArray.map((col) => String(col || "").trim());
    worksheet.columns = cleanHeaders.map((col) => ({ header: col, key: col }));

    data.forEach((row) => {
      const flattenedRow = flattenObject(row);
      const rowObj: Record<string, any> = {};
      cleanHeaders.forEach((col, index) => {
        const dataId = columns?.find((colDef) => colDef.title === col);
        rowObj[col] = columns
          ? dataId?.render
            ? dataId.render(
                dataId.dataIndex ? row[dataId.dataIndex] : row,
                row,
              )
            : row[dataId.dataIndex]
          : flattenedRow[index] || "";
      });
      worksheet.addRow(rowObj);
    });
  });

  await saveWorkbook(workbook, fileName);
};

export const convertFileToBase64 = (file: File) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (error) => reject(error);
  });
};

export const formatFileSize = (bytes: number): string => {
  if (isNaN(bytes)) return "0 Bytes";
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  const index = Math.min(i, sizes.length - 1);

  return `${parseFloat((bytes / Math.pow(k, index)).toFixed(2))} ${
    sizes[index]
  }`;
};

export const getImageFromServer = (
  fileName: string,
  folderName: string,
  parentFolder: string = "images",
) => {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost";
  return `${baseUrl}/${parentFolder}/${folderName}/${fileName}`;
};

export const getLogoUrl = (url?: string) => {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('data:')) return url;
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:3002";
  return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
};
