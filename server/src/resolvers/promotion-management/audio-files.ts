import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { GraphQLError } from "graphql";
import GraphQLUpload, { FileUpload } from "graphql-upload/GraphQLUpload.mjs";
import { sequelize } from "../../models";
import type { Context } from "../../type/promotion-management/audio-files";
import { validateUser, logAudit } from "../../utils/common-function";
import { Op, QueryTypes } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import { orderedConcatSql, utcNowSql } from "../../utils/db-helpers";
import { spawn } from "child_process";
import { Transform, Readable } from "stream";

dotenv.config();
const BASE_URL = process.env.BASE_URL || "http://localhost:3002";
const UPLOAD_DIR = path.resolve("uploads", "audio-files").replace(/\\/g, "/");

// TEMP — remove before deploy. Logs conversion for the first uploaded file only.
let audioConversionLoggedOnce = false;

try {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
} catch (error) {
  console.error("Error creating upload directory:", error);
  throw new GraphQLError("Failed to create upload directory.", {
    extensions: { code: "INTERNAL_SERVER_ERROR" },
  });
}



const resolveFfmpegPath = (): string => {
  try {
    const installerPath = require("@ffmpeg-installer/ffmpeg").path;
    if (installerPath && fs.existsSync(installerPath)) {
      return installerPath;
    }
    console.warn(
      `@ffmpeg-installer/ffmpeg binary not found at ${installerPath}, falling back to system ffmpeg`,
    );
  } catch (err) {
    console.warn(
      `Failed to resolve @ffmpeg-installer/ffmpeg, falling back to system ffmpeg: ${(err as Error).message}`,
    );
  }
  return "ffmpeg";
};

const ffmpegPath = resolveFfmpegPath();

const sanitizeStorageName = (value: string) =>
  value.replace(/[^a-zA-Z0-9.\-_]/g, "_");

// Convert every upload to 8 kHz mono μ-law WAV, same as AgnoCon.
const convertAudioFile = async (
  stream: Readable,
  outputPath: string,
  maxFileSize: number,
  filename: string,
): Promise<void> => {
  return new Promise((resolve, reject) => {
    let fileSize = 0;
    let errorHandled = false;

    const ffmpeg = spawn(ffmpegPath, [
      "-y",
      "-i",
      "pipe:0",
      "-acodec",
      "pcm_mulaw",
      "-ar",
      "8000",
      "-ac",
      "1",
      "-f",
      "wav",
      outputPath,
    ]);

    const cleanup = () => {
      if (!errorHandled) {
        errorHandled = true;
        stream.destroy();
        ffmpeg.kill();
        if (fs.existsSync(outputPath)) {
          try {
            fs.unlinkSync(outputPath);
          } catch (err) {
            console.warn(`Failed to cleanup: ${outputPath}`);
          }
        }
      }
    };

    const sizeTracker = new Transform({
      transform(chunk, _encoding, callback) {
        fileSize += chunk.length;
        if (fileSize > maxFileSize) {
          cleanup();
          reject(
            new GraphQLError(
              `File exceeds ${maxFileSize / 1024 / 1024}MB limit`,
              { extensions: { code: "BAD_REQUEST" } },
            ),
          );
        } else {
          callback(null, chunk);
        }
      },
    });

    stream.pipe(sizeTracker).pipe(ffmpeg.stdin);

    let stderrData = "";
    ffmpeg.stderr.on("data", (data) => {
      stderrData += data.toString();
    });

    ffmpeg.on("close", (code: number) => {
      if (!errorHandled) {
        if (code === 0) {
          resolve();
        } else {
          cleanup();
          reject(
            new GraphQLError(
              `FFmpeg conversion failed for ${filename}: ${stderrData}`,
              { extensions: { code: "CONVERSION_FAILED" } },
            ),
          );
        }
      }
    });

    ffmpeg.on("error", (err: Error) => {
      if (!errorHandled) {
        cleanup();
        reject(err);
      }
    });

    stream.on("error", (err) => {
      if (!errorHandled) {
        cleanup();
        reject(err);
      }
    });
  });
};

const handleFileUpload = async (
  files: Promise<FileUpload>[],
  groupName: string,
  languageCode: string,
) => {
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
  const BATCH_SIZE = 5;
  const resolvedFiles = await Promise.all(files);

  const safeGroupName = sanitizeStorageName(groupName);
  const safeLanguageCode = sanitizeStorageName(languageCode || "unknown");

  const uploadedFiles: {
    filePath: string;
    publicPath: string;
    fileSize: number;
    mimetype: string;
    filename: string;
  }[] = [];

  const failedFiles: { filename: string; error: any }[] = [];

  try {
    for (let i = 0; i < resolvedFiles.length; i += BATCH_SIZE) {
      const batch = resolvedFiles.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.allSettled(
        batch.map(async (file) => {
          const { createReadStream, filename } = file;
          let safeFilename = sanitizeStorageName(filename);
          if (!safeFilename.toLowerCase().endsWith(".wav")) {
            safeFilename = safeFilename.replace(/\.[^/.]+$/, "") + ".wav";
          }

          const finalFilePath = path
            .resolve(
              "uploads",
              "audio-files",
              safeGroupName,
              safeLanguageCode,
              safeFilename,
            )
            .replace(/\\/g, "/");

          fs.mkdirSync(path.dirname(finalFilePath), { recursive: true });

          const logThisFile = !audioConversionLoggedOnce;
          if (logThisFile) audioConversionLoggedOnce = true;

          try {
            // TEMP — remove before deploy (search: audioConversionLoggedOnce)
            if (logThisFile) {
              console.log(
                `[audio-upload] Converting "${filename}" to 8 kHz mono u-law WAV as "${safeFilename}"`,
              );
            }
            await convertAudioFile(
              createReadStream(),
              finalFilePath,
              MAX_FILE_SIZE,
              filename,
            );

            const stats = fs.statSync(finalFilePath);
            // TEMP — remove before deploy (search: audioConversionLoggedOnce)
            if (logThisFile) {
              console.log(
                `[audio-upload] Converted "${filename}" -> ${finalFilePath} (${stats.size} bytes)`,
              );
            }
            const publicPath = `/uploads/audio-files/${safeGroupName}/${safeLanguageCode}/${safeFilename}`;

            return {
              filePath: finalFilePath,
              publicPath,
              fileSize: stats.size,
              mimetype: "audio/wav",
              filename: safeFilename,
            };
          } catch (error) {
            const reason = (error as Error)?.message || String(error);
            console.error(
              `[audio-upload] Not saved "${filename}": ${reason}`,
            );
            if (fs.existsSync(finalFilePath)) {
              try {
                fs.unlinkSync(finalFilePath);
              } catch (err) {
                console.warn(`Failed to clean up file: ${finalFilePath}`, err);
              }
            }
            throw error;
          }
        }),
      );

      batchResults.forEach((result, idx) => {
        if (result.status === "fulfilled") {
          uploadedFiles.push(result.value);
        } else {
          failedFiles.push({
            filename: batch[idx].filename,
            error: result.reason,
          });
        }
      });
    }

    if (failedFiles.length > 0) {
      console.error(
        `[audio-upload] Missing ${failedFiles.length} file(s): ${failedFiles
          .map(
            (file) =>
              `${file.filename} (${file.error?.message || "failed"})`,
          )
          .join("; ")}`,
      );
      if (uploadedFiles.length === 0) {
        const reason =
          failedFiles[0]?.error?.message || "All files failed to upload";
        throw new GraphQLError(reason, {
          extensions: { code: "UPLOAD_FAILED", failedFiles },
        });
      }
    }

    return { uploadedFiles, failedFiles };
  } catch (uploadError) {
    throw uploadError instanceof GraphQLError
      ? uploadError
      : new GraphQLError("Failed to upload files.", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
  }
};

// Resolvers
export default {
  Upload: GraphQLUpload,
  Query: {
    audioFiles: async (
      _: any,
      {
        limit = 10,
        offset = 0,
        search,
        language_id,
        group_id,
        orderBy,
        orderDirection = "ASC",
        includeMappings = false,
      }: {
        limit?: number;
        offset?: number;
        search?: string;
        language_id?: string;
        group_id?: string;
        orderBy?: string;
        orderDirection?: "ASC" | "DESC";
        includeMappings?: boolean;
      },
      { models, user }: Context,
    ) => {
      validateUser(user);

      const where: any = {};

      if (search) {
        where.file_name = { [Op.like]: `%${search}%` };
      }

      if (
        language_id &&
        language_id !== "undefined" &&
        language_id !== "null"
      ) {
        const parsedLangId = Number(language_id);
        if (!isNaN(parsedLangId)) {
          where.language_id = parsedLangId;
        } else {
          const langRecord = await models.language.findOne({
            where: { name: { [LIKE_OP]: String(language_id).trim() } },
          });
          if (langRecord) {
            where.language_id = langRecord.id;
          } else {
            where.language_id = -1;
          }
        }
      }
      if (group_id && group_id !== "undefined" && group_id !== "null") {
        const parsedGroupId = Number(group_id);
        if (!isNaN(parsedGroupId)) {
          where.audio_group_id = parsedGroupId;
        } else {
          const groupRecord = await models.audio_group.findOne({
            where: { name: { [LIKE_OP]: String(group_id).trim() } },
          });
          if (groupRecord) {
            where.audio_group_id = groupRecord.id;
          } else {
            where.audio_group_id = -1;
          }
        }
      }

      let order: any = [["file_name", "ASC"]];
      if (orderBy && orderDirection) {
        const direction = orderDirection.toUpperCase();
        if (!["ASC", "DESC"].includes(direction)) {
          throw new GraphQLError("Invalid order direction", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
        order = [[orderBy, direction]];
      }

      try {
        const { count, rows } = await models.audio_file.findAndCountAll({
          where,
          attributes: [
            "id",
            "file_name",
            "file_path",
            "file_size",
            "language_id",
            "audio_group_id",
            "mime_type",
            "created_at",
            "updated_by",
            "created_by",
            "updated_at",
          ],
          include: [
            {
              model: models.language,
              attributes: ["id", "name"],
            },
            includeMappings &&
              models.location_audio_mappings && {
                model: models.location_audio_mappings,
                attributes: ["id", "location_id"],
                as: "location_audio_mappings",
                required: false,
                include: [
                  models.location && {
                    model: models.location,
                    attributes: ["id", "location_name"],
                    as: "location",
                    required: false,
                  },
                ].filter(Boolean),
              },
            includeMappings &&
              models.promotion_audio_mappings && {
                model: models.promotion_audio_mappings,
                attributes: ["id", "promotion_id"],
                as: "audioMappings",
                required: false,
                include: [
                  models.promotion && {
                    model: models.promotion,
                    attributes: ["id", "name"],
                    as: "promotion",
                    required: false,
                  },
                ].filter(Boolean),
              },
          ].filter(Boolean),
          order,
          limit,
          offset,
        });

        const audioFiles = rows.map((file: any) => {
          const fileData = file.get();
          const activeLocations = (fileData.location_audio_mappings || [])
            .map((l: any) => l?.location?.location_name)
            .filter(Boolean);
          const activePromotions = (fileData.audioMappings || [])
            .map((l: any) => l?.promotion?.name)
            .filter(Boolean);
          return {
            ...fileData,
            activeLocations,
            activePromotions,
          };
        });

        return {
          audioFiles,
          totalCount: count,
        };
      } catch (error) {
        console.error("Error fetching audio files:", error);
        throw new GraphQLError("Failed to retrieve audio files.", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
    fetchIVRAudioFiles: async (
      _: any,
      { promoName, language }: { promoName?: String; language?: String },
      { models }: Context,
    ) => {
      if (!promoName) {
        throw new GraphQLError("Promotion name is required.", {
          extensions: { code: "BAD_REQUEST" },
        });
      }

      language ||= "en";
      try {
        const [promotion, languageRecord] = await Promise.all([
          models.promotion.findOne({
            where: { slug: promoName },
            attributes: ["id", "promotion_type"],
          }),
          models.language.findOne({
            where: { language_code: language },
            attributes: ["id"],
          }),
        ]);

        if (!promotion || !languageRecord?.id) {
          throw new GraphQLError(
            !promotion
              ? `'${promoName}' not found.`
              : `Language with code '${language}' not found.`,
            {
              extensions: { code: "NOT_FOUND" },
            },
          );
        }

        const languageId = languageRecord.id;

        //  validate if the audio mappings exist
        let audioPathsString = "";
        if (promotion.promotion_type === "generic") {
          const [results] = await sequelize.query(
            `
                  SELECT ${orderedConcatSql(sequelize.getDialect(), "af.file_path", "pam.play_order")} AS audio_paths
              FROM promotion_audio_mappings pam
              INNER JOIN audio_files af ON pam.audio_file_id = af.id
              WHERE
                pam.promotion_id = :promotionId
                AND af.language_id = :languageId;
            `,
            {
              replacements: {
                promotionId: promotion.id,
                languageId: languageId,
              },
              type: QueryTypes.SELECT,
            },
          );

          audioPathsString =
            (results as { audio_paths: string }).audio_paths || "";
        } else {
          const [results] = await sequelize.query(
            `
                    SELECT ${orderedConcatSql(sequelize.getDialect(), "af.file_path", "olm.play_order ASC")} AS audio_paths
              FROM outage_location_mappings olm
              INNER JOIN location_audio_mappings lam 
                ON olm.location_id = lam.location_id AND lam.language_id = :languageId
              INNER JOIN audio_files af 
                ON lam.audio_file_id = af.id
              WHERE
                olm.promotion_id = :promotionId
                AND olm.from_date IS NOT NULL
                AND olm.to_date IS NOT NULL
                AND olm.from_date <= ${utcNowSql(sequelize.getDialect())}
                AND olm.to_date >= ${utcNowSql(sequelize.getDialect())}
            `,
            {
              replacements: {
                promotionId: promotion.id,
                languageId: languageId,
              },
              type: QueryTypes.SELECT,
            },
          );

          audioPathsString =
            (results as { audio_paths: string }).audio_paths || "";
        }

        return {
          promoName,
          audioPath: audioPathsString,
        };
      } catch (error) {
        console.error("Error fetching audio file path:", error);

        throw new GraphQLError("Error fetching audio file path:", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      }
    },
  },

  Mutation: {
    uploadAudioFile: async (
      _: any,
      args: { files: FileUpload[]; language_id: number; group_id: number },
      { models, user }: Context,
    ) => {
      validateUser(user);

      const { files, language_id, group_id } = args;

      if (!files || !Array.isArray(files) || files.length === 0) {
        throw new GraphQLError("At least one file is required for upload.", {
          extensions: { code: "BAD_REQUEST" },
        });
      }

      let committed = false;
      let transaction: any = null;

      try {
        const audioGroup = await models.audio_group.findByPk(group_id);
        const language = await models.language.findByPk(language_id);

        if (!audioGroup || !language) {
          throw new GraphQLError(
            !audioGroup ? "Audio group not found" : "Language not found",
            { extensions: { code: "NOT_FOUND" } },
          );
        }

        const uploadResults = await handleFileUpload(
          files.map((file) => Promise.resolve(file)),
          audioGroup.name,
          language.language_code || "unknown",
        );

        transaction = await sequelize.transaction();

        if (!uploadResults || uploadResults.uploadedFiles.length === 0) {
          throw new GraphQLError("File upload failed. No files returned.", {
            extensions: { code: "UPLOAD_ERROR" },
          });
        }

        let uploadedCount = 0;
        let updatedCount = 0;

        for (const upload of uploadResults.uploadedFiles) {
          const fileUrl = BASE_URL + "/server" + upload.publicPath;
          const fileName = upload.filename;

          const existingFile = await models.audio_file.findOne({
            where: {
              audio_group_id: group_id,
              language_id: language_id,
              file_name: fileName,
            },
            transaction,
          });

          if (existingFile) {
            const previousPath = existingFile.file_path;
            await existingFile.update(
              {
                file_size: upload.fileSize,
                file_path: fileUrl,
                mime_type: upload.mimetype,
                updated_by: Number(user.id),
              },
              { transaction },
            );
            updatedCount++;

            if (previousPath && previousPath !== fileUrl) {
              const oldDiskPath = previousPath
                .replace((BASE_URL || "") + "/server", path.join(process.cwd()))
                .replace(/\\/g, "/");
              if (oldDiskPath && fs.existsSync(oldDiskPath)) {
                try {
                  fs.unlinkSync(oldDiskPath);
                } catch (err) {
                  console.warn(`Failed to remove replaced file: ${oldDiskPath}`, err);
                }
              }
            }
          } else {
            await models.audio_file.create(
              {
                file_name: fileName,
                file_size: upload.fileSize,
                file_path: fileUrl,
                language_id: language_id,
                audio_group_id: group_id,
                mime_type: upload.mimetype,
                created_by: Number(user.id),
              },
              { transaction },
            );
            uploadedCount++;
          }
        }

        await logAudit({
          models,
          action: "Audio Files Uploaded",
          description: `${uploadedCount} Audio File(s) Uploaded, ${updatedCount} replaced`,
          type: "uploads",
          created_by: Number(user.id),
          updated_by: Number(user.id),
        });

        await transaction.commit();
        committed = true;
        console.log(
          `[audio-upload] Saved ${uploadedCount}, replaced ${updatedCount}, missing ${uploadResults.failedFiles.length}.`,
        );

        if (uploadResults.failedFiles.length > 0) {
          const failedNames = uploadResults.failedFiles
            .map(
              (file) =>
                `${file.filename}: ${file.error?.message || "failed"}`,
            )
            .join("; ");
          throw new GraphQLError(
            `${uploadedCount} file(s) uploaded and ${updatedCount} replaced. Some files failed: ${failedNames.slice(0, 500)}`,
            { extensions: { code: "PARTIAL_UPLOAD" } },
          );
        }

        return true;
      } catch (error: any) {
        if (transaction && !committed) {
          await transaction.rollback();
        }
        console.error(
          `[audio-upload] Request failed before the files were saved: ${error?.message || error}`,
        );

        if (error instanceof GraphQLError) {
          throw error;
        }

        throw new GraphQLError("Failed to process audio files.", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    deleteAudioFile: async (
      _: any,
      { id }: { id: number },
      { models, user }: Context,
    ) => {
      validateUser(user);
      if (!id) {
        throw new GraphQLError("ID is required for deleting an audio file", {
          extensions: { code: "BAD_REQUEST" },
        });
      }
      const transaction = await sequelize.transaction();
      try {
        const file = await models.audio_file.findOne({
          where: { id },
          transaction,
        });

        if (!file) {
          throw new GraphQLError("Audio file not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        if (file.audio_group_id) {
          const audioGroup = await models.audio_group.findByPk(
            file.audio_group_id,
            {
              transaction,
            },
          );
          const defaultGroups = [
            "ivrflowprompts",
            "queueflowprompts",
            "general",
          ];
          if (
            audioGroup &&
            defaultGroups.includes(audioGroup.name?.toLowerCase())
          ) {
            throw new GraphQLError(
              `Audio files belonging to default group "${audioGroup.name}" cannot be deleted.`,
              {
                extensions: { code: "FORBIDDEN" },
              },
            );
          }
        }

        const isInPromotions = models.promotion_audio_mappings
          ? await models.promotion_audio_mappings.count({
              where: { audio_file_id: id },
              transaction,
            })
          : 0;

        const isInLocations = models.location_audio_mappings
          ? await models.location_audio_mappings.count({
              where: { audio_file_id: id },
              transaction,
            })
          : 0;

        if (isInPromotions > 0 || isInLocations > 0) {
          throw new GraphQLError(
            "Cannot delete audio file. Audio file is in use",
            {
              extensions: { code: "BAD_REQUEST" },
            },
          );
        }

        const actualFilePath = file.file_path
          .replace((BASE_URL || "") + "/server", path.join(process.cwd()))
          .replace(/\\/g, "/");
        if (actualFilePath && fs.existsSync(actualFilePath)) {
          try {
            fs.unlinkSync(actualFilePath);
          } catch (error) {
            console.error("Error deleting file from filesystem:", error);
          }
        }

        await file.destroy({ transaction });

        await transaction.commit();
        // Log the audit
        await logAudit({
          models,
          action: "Audio File Deleted",
          description: `Audio File   ${id} Deleted`,
          type: "uploads",
          created_by: Number(user.id),
          updated_by: Number(user.id),
        });
        return true;
      } catch (error: any) {
        await transaction.rollback();
        console.error("Error deleting audio file:", error);

        if (error instanceof GraphQLError) {
          throw error;
        }
        throw new GraphQLError("Failed to delete audio file", {
          extensions: {
            code: "INTERNAL_SERVER_ERROR",
            details: error.message,
          },
        });
      }
    },

    deleteAudioFiles: async (
      _: any,
      { ids }: { ids: (number | string)[] },
      { models, user }: Context,
    ) => {
      validateUser(user);
      if (!ids || !ids.length) {
        throw new GraphQLError("IDs are required for deleting audio files", {
          extensions: { code: "BAD_REQUEST" },
        });
      }
      const transaction = await sequelize.transaction();
      try {
        const numericIds = ids.map((id) => Number(id));
        const files = await models.audio_file.findAll({
          where: { id: numericIds },
          transaction,
        });

        if (!files || !files.length) {
          throw new GraphQLError("No audio files found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        const groupIds = Array.from(
          new Set(files.map((f: any) => f.audio_group_id).filter(Boolean)),
        );
        if (groupIds.length > 0) {
          const groupRecords = await models.audio_group.findAll({
            where: { id: groupIds },
            transaction,
          });
          const defaultGroups = [
            "ivrflowprompts",
            "queueflowprompts",
            "general",
          ];
          const hasDefaultGroupFile = groupRecords.some((g: any) =>
            defaultGroups.includes(g.name?.toLowerCase()),
          );
          if (hasDefaultGroupFile) {
            throw new GraphQLError(
              `Selected files include audio files belonging to default groups which cannot be deleted.`,
              {
                extensions: { code: "FORBIDDEN" },
              },
            );
          }
        }

        const isInPromotions = models.promotion_audio_mappings
          ? await models.promotion_audio_mappings.count({
              where: { audio_file_id: numericIds },
              transaction,
            })
          : 0;

        const isInLocations = models.location_audio_mappings
          ? await models.location_audio_mappings.count({
              where: { audio_file_id: numericIds },
              transaction,
            })
          : 0;

        if (isInPromotions > 0 || isInLocations > 0) {
          throw new GraphQLError(
            "Cannot delete some audio files as they are currently in use",
            {
              extensions: { code: "BAD_REQUEST" },
            },
          );
        }

        for (const file of files) {
          const actualFilePath = file.file_path
            .replace((BASE_URL || "") + "/server", path.join(process.cwd()))
            .replace(/\\/g, "/");
          if (actualFilePath && fs.existsSync(actualFilePath)) {
            try {
              fs.unlinkSync(actualFilePath);
            } catch (error) {
              console.error("Error deleting file from filesystem:", error);
            }
          }
        }

        await models.audio_file.destroy({
          where: { id: numericIds },
          transaction,
        });

        await transaction.commit();
        await logAudit({
          models,
          action: "Audio Files Bulk Deleted",
          description: `Audio Files [${numericIds.join(", ")}] Deleted`,
          type: "uploads",
          created_by: Number(user.id),
          updated_by: Number(user.id),
        });
        return true;
      } catch (error: any) {
        await transaction.rollback();
        console.error("Error bulk deleting audio files:", error);
        if (error instanceof GraphQLError) {
          throw error;
        }
        throw new GraphQLError("Failed to delete audio files", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
};
