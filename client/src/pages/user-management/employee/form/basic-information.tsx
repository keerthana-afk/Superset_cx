import {
  Image,
  Radio,
  Typography,
  Upload,
  UploadFile,
  GetProp,
  UploadProps,
} from "antd";
import { useState } from "react";
import { genderOptions, genders } from "../../../../utils/constants";
import { toast } from "react-toastify";
import CustomInput from "../../../../common/input";
import { PlusCircle } from "react-feather";
import { useQuery } from "@apollo/client";
import { USER_OPTIONS } from "../../../../core/data/queries/users";
import CustomSelect from "../../../../common/select";
import { getImageFromServer } from "../../../../utils/common-function";

type FileType = Parameters<GetProp<UploadProps, "beforeUpload">>[0];

const UserForm = ({
  userInformation,
  onFormChange,
  errors,
}: {
  userInformation: any;
  errors?: Record<string, string>;
  onFormChange: (name: string, value: any) => void;
}) => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState("");

  const { data: options } = useQuery(USER_OPTIONS, {
    fetchPolicy: "network-only",
  });

  const [fileList, setFileList] = useState<any>(
    userInformation?.profile_img_file || userInformation?.profile_img
      ? [
          {
            uid: "-1",
            name: "Profile Picture",
            status: "done",
            url:
              (userInformation?.profile_img_file &&
                URL.createObjectURL(userInformation?.profile_img_file)) ||
              getImageFromServer(
                userInformation?.profile_img,
                "profile-images",
              ),
          },
        ]
      : [],
  );

  const handleFormchange = (name: string, value: any) => {
    onFormChange(name, value);
  };

  const handleBeforeUpload = async (file: File, fileList: any) => {
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      toast.error("File size must be less than 5mb");
      return false;
    }
    return true;
  };

  const handleRemoveImage = (file: any) => {
    handleFormchange("profile_img_file", null);
    handleFormchange("profile_img", null);
    setFileList([]); // Clear file list on remove
  };

  const customUploadRequest = (imageFile: any) => {
    const reader = new FileReader();
    reader.addEventListener("load", async () => {
      setFileList([
        {
          uid: imageFile.file.uid,
          name: imageFile.file.name,
          status: "done",
          url: reader.result,
          isNew: true,
        },
      ]);
      handleFormchange("profile_img_file", imageFile.file);
    });
    reader.readAsDataURL(imageFile.file);
  };

  const getBase64 = (file: FileType): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });

  const handlePreview = async (file: UploadFile) => {
    if (!file.url && !file.preview) {
      file.preview = await getBase64(file.originFileObj as FileType);
    }

    setPreviewImage(file.url || (file.preview as string));
    setPreviewOpen(true);
  };

  return (
    <form
      autoComplete="off"
      onSubmit={(e) => e.preventDefault()}
      className="col-md-12 container"
    >
      <div className="row">
        <div className="col-md-6">
          <div className="col-md-12 mb-4">
            <CustomInput
              label="First Name"
              name="user_first_name"
              id="user_first_name"
              autoComplete="off"
              value={userInformation?.first_name || ""}
              onChange={(e: any) =>
                handleFormchange("first_name", e.target.value)
              }
              error={errors?.first_name}
            />
          </div>
          <div className="col-md-12 mb-4">
            <CustomInput
              label="Last Name"
              name="user_last_name"
              id="user_last_name"
              autoComplete="off"
              value={userInformation?.last_name || ""}
              onChange={(e: any) =>
                handleFormchange("last_name", e.target.value)
              }
              error={errors?.last_name}
            />
          </div>
        </div>
        <div className="col-md-6 d-flex align-items-center justify-content-center">
          <div
            className="d-flex align-items-center justify-content-center flex-wrap row-gap-3 w-100 rounded-3 p-3 m-auto shadow-2xs"
            style={{
              background: "var(--primary-transparent, rgba(14, 92, 68, 0.06))",
              border: "1.5px dashed var(--primary-bg, #0e5c44)",
              minHeight: "125px",
              borderRadius: "12px",
            }}
          >
            <div className="profile-upload">
              <div className="profile-uploader d-flex align-items-center justify-content-center">
                <Image
                  wrapperStyle={{ display: "none" }}
                  preview={{
                    visible: previewOpen,
                    onVisibleChange: (visible) => setPreviewOpen(visible),
                    afterOpenChange: (visible) =>
                      !visible && setPreviewImage(""),
                  }}
                  src={previewImage}
                />

                <Upload
                  listType="picture-circle"
                  fileList={fileList}
                  onRemove={handleRemoveImage}
                  maxCount={1}
                  multiple={false}
                  onPreview={handlePreview}
                  customRequest={customUploadRequest}
                  beforeUpload={handleBeforeUpload}
                  {...{ name: "profile_img_file" }}
                  showUploadList={{
                    showRemoveIcon: true,
                    showDownloadIcon: false,
                    showPreviewIcon: true,
                  }}
                >
                  {fileList.length >= 1 ? null : (
                    <div className="d-flex align-items-center justify-content-center bg-default-avatar">
                      <Image
                        className="rounded-circle"
                        preview={false}
                        src={`/assets/img/profiles/${
                          userInformation?.gender || "male"
                        }-profile.png`}
                      />
                      <span className="upload-mask">
                        <PlusCircle />
                      </span>
                    </div>
                  )}
                </Upload>
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-6 mb-4">
          <CustomInput
            label="Username"
            name="user_username_field"
            id="user_username_field"
            autoComplete="off"
            isRequired={true}
            value={userInformation?.username || ""}
            onChange={(e: any) => handleFormchange("username", e.target.value)}
            error={errors?.username}
          />
        </div>
        <div className="col-md-6 mb-4">
          <CustomInput
            label="Email"
            name="user_email_field"
            id="user_email_field"
            autoComplete="off"
            isRequired={true}
            value={userInformation?.email || ""}
            onChange={(e: any) => handleFormchange("email", e.target.value)}
            error={errors?.email}
          />
        </div>
        <div className="col-md-6 mb-4">
          <CustomSelect
            label="Role"
            isRequired={true}
            value={userInformation?.role_id?.toString() || ""}
            onChange={(value: any) =>
              handleFormchange("role_id", value ? Number(value) : value)
            }
            error={errors?.role_id}
            options={options?.getRoles || []}
            allowClear={false}
            autoComplete="off"
          />
        </div>
        <div className="col-md-6 mb-4">
          <CustomSelect
            label="Auth Type"
            isRequired={true}
            value={userInformation?.social_source || "local"}
            onChange={(value: any) => handleFormchange("social_source", value)}
            error={errors?.social_source}
            options={[
              { label: "Local", value: "local" },
              { label: "LDAP", value: "ldap" },
            ]}
            allowClear={false}
            showSearch={false}
            autoComplete="off"
          />
        </div>
        {userInformation?.social_source !== "ldap" && (
          <div className="col-md-6 mb-4">
            <CustomInput
              label="Password"
              type="password"
              name="user_password_field"
              id="user_password_field"
              isRequired={!userInformation?.id}
              autoComplete="new-password"
              placeholder={
                userInformation?.id
                  ? "Leave blank to keep the current password"
                  : "Enter password"
              }
              value={userInformation?.password || ""}
              onChange={(e: any) =>
                handleFormchange("password", e.target.value)
              }
              error={errors?.password}
            />
          </div>
        )}
        <div className="col-md-6 mb-4">
          <Typography className="form-label">Gender</Typography>
          <Radio.Group
            size="small"
            className="w-100 pt-2"
            block
            options={genderOptions}
            defaultValue={genders.MALE}
            optionType="button"
            buttonStyle="solid"
            value={userInformation?.gender || ""}
            onChange={(e) => handleFormchange("gender", e.target.value)}
          />
          {errors?.gender && (
            <Typography.Text type="danger">{errors?.gender}</Typography.Text>
          )}
        </div>
      </div>
    </form>
  );
};

export default UserForm;
