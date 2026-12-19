import {
  useState,
  forwardRef,
  useImperativeHandle,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { Upload, Button, Alert, Modal, Progress, Spin } from "antd";
import {
  InboxOutlined,
  CloseOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import { RcFile, UploadFile } from "antd/es/upload/interface";
import CustomSelect from "../../common/select";
const { Dragger } = Upload;

type DragDropUploaderProps = {
  multiple?: boolean;
  options?: any;
  onUpload: (
    files: RcFile[],
    language_id: number,
    group_id: number,
    onProgress?: (uploadedCount: number, totalCount: number) => void,
  ) => Promise<any>;
  onSuccess?: (message: string) => void;
  handleClose?: () => void;
  defaultGroupId?: number;
  defaultGroupName?: string;
};
export interface DragDropUploaderHandle {
  submitForm: () => Promise<void>;
}

// Extend UploadFile to include your custom 'isInvalid' property
interface CustomUploadFile extends UploadFile {
  isInvalid?: boolean;
}

const DragDropUploader = forwardRef<
  DragDropUploaderHandle,
  DragDropUploaderProps
>(
  (
    {
      multiple = true,
      onUpload,
      onSuccess,
      handleClose,
      options,
      defaultGroupId,
      defaultGroupName,
    },
    ref,
  ) => {
    const [fileList, setFileList] = useState<CustomUploadFile[]>([]);
    const [languageId, setLanguageId] = useState<number | null>(null);
    const [groupId, setGroupId] = useState<number | null>(
      defaultGroupId || null,
    );
    const [errors, setErrors] = useState<string[]>([]);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<{
      current: number;
      total: number;
    } | null>(null);
    const pendingFilesRef = useRef<CustomUploadFile[]>([]);
    const uploadTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Sync defaultGroupId when options load so the group name shows in dropdown
    useEffect(() => {
      if (defaultGroupId !== undefined && defaultGroupId !== null) {
        setGroupId(Number(defaultGroupId));
      }
    }, [defaultGroupId]);

    const languageOptions = useMemo(() => {
      const raw = options?.getLanguages?.languages || [];
      return raw.map((item: any) => ({
        value: Number(item.value ?? item.id),
        label: item.label ?? item.name ?? String(item.value ?? item.id),
      }));
    }, [options]);

    const groupOptions = useMemo(() => {
      const raw = options?.getAudioGroups?.audioGroups || [];
      const mapped = raw.map((item: any) => ({
        value: Number(item.value ?? item.id),
        label: item.label ?? item.name ?? String(item.value ?? item.id),
      }));

      if (
        defaultGroupId !== undefined &&
        defaultGroupId !== null &&
        !mapped.some((opt: any) => opt.value === Number(defaultGroupId))
      ) {
        mapped.push({
          value: Number(defaultGroupId),
          label: defaultGroupName || `Group ${defaultGroupId}`,
        });
      }

      return mapped;
    }, [options, defaultGroupId, defaultGroupName]);

    const allowedExtensions = [".wav", ".mp3"];

    const uploadProps: UploadProps = {
      name: "file",
      multiple,
      fileList,
      showUploadList: false,
      accept: ".wav,.mp3",
      beforeUpload: (file: RcFile) => {
        const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
        const isAudio =
          file.type === "audio/wav" ||
          file.type === "audio/mpeg" ||
          allowedExtensions.includes(ext);

        if (!isAudio) {
          setErrors((prev) => [
            ...new Set([
              ...prev,
              `"${file.name}" is not a valid audio file (only .wav and .mp3 are allowed)`,
            ]),
          ]);
          return false;
        }

        // Buffer drops to avoid excessive re-renders
        pendingFilesRef.current.push({
          uid: file.uid,
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified,
          status: "done",
          originFileObj: file,
          isInvalid: false,
        } as CustomUploadFile);

        if (uploadTimeoutRef.current) clearTimeout(uploadTimeoutRef.current);
        uploadTimeoutRef.current = setTimeout(() => {
          setFileList((prev) => [
            ...prev,
            ...(pendingFilesRef.current as CustomUploadFile[]),
          ]);
          pendingFilesRef.current = [];
          uploadTimeoutRef.current = null;
        }, 50);

        return false;
      },
      onRemove: (fileToRemove) => {
        setFileList((prev) => prev.filter((f) => f.uid !== fileToRemove.uid));
        setErrors([]);
      },
    };

    const resetForm = useCallback(() => {
      setFileList([]);
      setLanguageId(null);
      setGroupId(defaultGroupId || null);
      setErrors([]);
    }, [defaultGroupId]);

    const submitForm = useCallback(async () => {
      const newErrors: string[] = [];

      const invalidFiles = fileList.filter(
        (f) => (f as CustomUploadFile).isInvalid,
      );
      if (invalidFiles.length) {
        const names = invalidFiles.map((f) => `- ${f.name}`).join("\n");
        newErrors.push(`Please remove the following invalid files:\n${names}`);
      }

      const validFiles = fileList
        .filter((f) => !(f as CustomUploadFile).isInvalid)
        .map((f) => f.originFileObj as RcFile);

      if (!validFiles.length && !invalidFiles.length) {
        newErrors.push("Please upload at least one valid audio file.");
      }
      if (!languageId) newErrors.push("Please select a language.");
      if (!groupId) newErrors.push("Please select an audio group.");

      if (newErrors.length) {
        setErrors(newErrors);
        return;
      }

      setUploading(true);
      setUploadProgress({ current: 0, total: validFiles.length });
      try {
        const result = await onUpload(
          validFiles,
          languageId!,
          groupId!,
          (current, total) => {
            setUploadProgress({ current, total });
          },
        );

        const failedNames: string[] = [];
        const uploadResult = result?.data?.uploadAudioFile;
        if (Array.isArray(uploadResult)) {
          uploadResult.forEach(({ name, success }: any) => {
            if (!success) failedNames.push(name);
          });
        }

        if (!failedNames.length && !result?.errors?.length) {
          const count = validFiles.length;
          const successMessage =
            count === 1
              ? `"${validFiles[0].name}" uploaded successfully!`
              : `${count} files uploaded successfully!`;
          resetForm();
          onSuccess?.(successMessage);
          handleClose?.();
        } else {
          const uploadErrors = result?.errors?.length
            ? [result.errors[0]?.message || "Upload failed"]
            : [`${failedNames.length} file(s) failed to upload.`];
          setErrors(uploadErrors);
          if (failedNames.length) {
            const failedSet = new Set(failedNames);
            setFileList((prev) =>
              prev.map(
                (f) =>
                  ({
                    ...f,
                    status: failedSet.has(f.name) ? "error" : "done",
                  }) as CustomUploadFile,
              ),
            );
          }
        }
      } catch (err: any) {
        setErrors([err?.message || "Network error occurred."]);
      } finally {
        setUploading(false);
        setUploadProgress(null);
      }
    }, [
      fileList,
      languageId,
      groupId,
      onUpload,
      resetForm,
      onSuccess,
      handleClose,
    ]);

    useImperativeHandle(ref, () => ({ submitForm }), [submitForm]);

    return (
      <div className="flex flex-col gap-4">
        {/* Drag and Drop Area — matching Agnocon CX Designer style */}
        <Dragger
          {...uploadProps}
          disabled={uploading}
          style={{
            border: "2px dashed #1890ff",
            borderRadius: "8px",
            background: "#fafafa",
          }}
        >
          <p className="ant-upload-drag-icon flex justify-center">
            <InboxOutlined style={{ color: "#1890ff", fontSize: "48px" }} />
          </p>
          <p
            className="ant-upload-text"
            style={{ fontSize: "16px", fontWeight: 500 }}
          >
            Click or drag file to this area to upload
          </p>
          <p
            className="ant-upload-hint"
            style={{ padding: "0 20px", color: "#999" }}
          >
            Support for a single or bulk upload. Only .wav and .mp3 files are
            allowed. Files are converted to 8 kHz mono WAV after upload.
          </p>
        </Dragger>

        {/* File count indicator */}
        {fileList.length > 0 && (
          <div className="d-flex justify-content-between align-items-center my-2 p-2 bg-light rounded border">
            <span
              style={{ fontSize: "14px", fontWeight: 500 }}
              className="text-dark ms-1"
            >
              {fileList.length} {fileList.length === 1 ? "file" : "files"}{" "}
              selected
            </span>
            <Button
              type="link"
              danger
              onClick={() => {
                setFileList([]);
                setErrors([]);
              }}
              style={{ fontSize: "14px", fontWeight: 500 }}
            >
              Clear All
            </Button>
          </div>
        )}

        {/* Validation / upload errors */}
        {errors.length > 0 && (
          <Alert
            message={
              <ul className="list-disc pl-4 m-0">
                {errors.map((err, i) => (
                  <li key={i} style={{ whiteSpace: "pre-line" }}>
                    {err}
                  </li>
                ))}
              </ul>
            }
            type="error"
            closable
            closeIcon={<CloseOutlined />}
            onClose={() => setErrors([])}
          />
        )}

        {/* Language & Group selectors — labels + style match Agnocon CX Designer */}
        <div className="grid grid-cols-2 gap-3">
          <CustomSelect
            label="Language"
            value={languageId ?? undefined}
            onChange={(val) => {
              setLanguageId(val ? Number(val) : null);
              setErrors([]);
            }}
            placeholder="Select Language"
            options={languageOptions}
            allowClear
            disabled={uploading}
            showSearch
            filterOption={(input: any, option: any) =>
              String(option?.label ?? "")
                .toLowerCase()
                .includes(input.toLowerCase())
            }
          />

          <CustomSelect
            label="Audio Group"
            value={groupId ?? undefined}
            onChange={(val) => {
              setGroupId(val ? Number(val) : null);
              setErrors([]);
            }}
            placeholder="Select Audio Group"
            options={groupOptions}
            allowClear
            disabled={uploading}
            showSearch
            filterOption={(input: any, option: any) =>
              String(option?.label ?? "")
                .toLowerCase()
                .includes(input.toLowerCase())
            }
          />
        </div>

        {/* Uploading progress modal popup */}
        <Modal
          open={uploading}
          closable={false}
          footer={null}
          centered
          maskClosable={false}
          width={420}
        >
          <div className="text-center p-4">
            <Spin
              indicator={
                <LoadingOutlined
                  style={{ fontSize: 42, color: "#f26522" }}
                  spin
                />
              }
              className="mb-3"
            />
            <h5 className="fw-bold mb-2" style={{ color: "#2c3e50" }}>
              Uploading Audio Files
            </h5>
            <p className="text-muted mb-3" style={{ fontSize: "14px" }}>
              {uploadProgress && uploadProgress.total > 0
                ? `Uploaded ${uploadProgress.current} of ${uploadProgress.total} files (${Math.round((uploadProgress.current / uploadProgress.total) * 100)}%)`
                : "Preparing files for upload..."}
            </p>
            <Progress
              percent={
                uploadProgress && uploadProgress.total > 0
                  ? Math.round(
                      (uploadProgress.current / uploadProgress.total) * 100,
                    )
                  : 0
              }
              status="active"
              strokeColor="#f26522"
            />
            <small
              className="text-muted d-block mt-3"
              style={{ fontSize: "12px" }}
            >
              Please do not close or refresh this page while upload is in
              progress.
            </small>
          </div>
        </Modal>
      </div>
    );
  },
);

export default DragDropUploader;
