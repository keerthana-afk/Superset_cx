import { GraphQLError } from "graphql";
import { FileUpload } from "graphql-upload/GraphQLUpload.mjs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";

/** audit_logs.description is Sequelize.STRING, stored as VARCHAR(255). */
export const AUDIT_DESCRIPTION_MAX = 255;

export const fitAuditDescription = (description: string): string => {
  const text = String(description ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= AUDIT_DESCRIPTION_MAX) return text;
  return `${text.slice(0, AUDIT_DESCRIPTION_MAX - 3)}...`;
};

export const validateUser = (user: any) => {
  if (!user?.id) {
    throw new GraphQLError("Unauthorized: User not authenticated", {
      extensions: { code: "UNAUTHORIZED" },
    });
  }
};

export const logAudit = async ({
  models,
  action,
  description,
  type,
  created_by,
  updated_by,
}: {
  models: any;
  action: string;
  description: string;
  type: string;
  created_by: number;
  updated_by?: number;
}) => {
  try {
    await models.audit_log.create({
      action,
      description: fitAuditDescription(description),
      type,
      created_by,
      updated_by: updated_by || created_by,
    });
  } catch (err: any) {
    throw new GraphQLError("Failed to write audit log", {
      extensions: {
        code: "AUDIT_LOG_ERROR",
        details: err.message,
      },
    });
  }
};

export const uploadFileInPublic = async (
  file: FileUpload,
  existingImg: string | false,
  folderName: string,
  parentFolder: string = "images",
) => {
  try {
    const folderPath = path.join(process.cwd(), parentFolder, folderName);

    const { createReadStream, filename, mimetype } = await file;
    const stream = createReadStream();
    const extension = path.extname(filename) || `.${mimetype.split("/")[1]}`;
    const fileName = `${uuidv4()}${extension}`;
    const filePath = path.join(folderPath, fileName);

    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }

    existingImg && deleteFileFromPublic(existingImg, folderName);

    await new Promise((resolve, reject) => {
      const out = fs.createWriteStream(filePath);
      stream.pipe(out);
      out.on("finish", () => resolve(true));
      out.on("error", reject);
    });

    return fileName;
  } catch (err: any) {
    console.log(err);
    return false;
  }
};

export const deleteFileFromPublic = (
  fileName: string,
  folderName: string,
  parentFolder: string = "images",
) => {
  try {
    const folderPath = path.join(process.cwd(), parentFolder, folderName);
    const deletePath = path.join(folderPath, fileName);
    fs.existsSync(deletePath) && fs.unlinkSync(deletePath);
    return true;
  } catch (err: any) {
    console.log(err);
    return false;
  }
};
