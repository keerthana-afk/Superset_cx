import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { Button, Image, Tooltip } from "antd";
import { all_routes } from "../../../feature-module/router/all_routes";
import { useQuery } from "@apollo/client";
import { GET_USER_BY_ID } from "../../../core/data/queries/users";
import { VERIFY_TOKEN } from "../../../core/data/queries/signin";
import { decryptData } from "../../../utils/crypto/crypto";
import EmployeeForm from "./form";
import CommonModal from "../../../common/modal";
import { Typography } from "antd";
import { useSelector } from "react-redux";
import { RootState } from "../../../core/data/redux/store";
import { permissionSchema } from "../../../core/data/constants";
import Breadcrumbs from "../../../common/breadcrumb";
import Footer from "../../../common/footer";
import { disableLoader } from "../../../utils/loader";
import { getImageFromServer } from "../../../utils/common-function";
import { HiCheckBadge } from "react-icons/hi2";
import { LuBadgeX } from "react-icons/lu";
import { startCase } from "lodash";

const { Text } = Typography;

const permissionList = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [];
};

const EmployeeDetails = () => {
  const [previewProfileImg, setPreviewProfileImg] = useState(false);
  const location = useLocation();
  const { id: routeUserId } = useParams();
  const { permissions, loggedUserId } = useSelector(
    (state: RootState) => state.auth,
  );
  const { data: tokenData } = useQuery(VERIFY_TOKEN, {
    fetchPolicy: "network-only",
  });
  const isMyProfile = location.pathname === all_routes.myProfile;
  const id = isMyProfile ? loggedUserId : routeUserId;
  const grantedPermissions = useMemo(() => {
    const encrypted = tokenData?.verifyToken?.permissions;
    if (encrypted) {
      try {
        return permissionList(decryptData(encrypted));
      } catch {
        return permissionList(permissions);
      }
    }
    return permissionList(permissions);
  }, [tokenData, permissions]);
  const canViewUsers = grantedPermissions.includes(permissionSchema.VIEW_USER);
  const canEditEmployee = grantedPermissions.includes(
    permissionSchema.UPDATE_USER,
  );

  const { data, refetch, loading } = useQuery(GET_USER_BY_ID, {
    fetchPolicy: "network-only",
    variables: { id },
    skip: !id,
  });

  const employee = useMemo(() => ({ ...(data?.user || {}) }), [data]);

  const openForm = ({
    trigger,
    canEdit,
  }: {
    trigger: any;
    canEdit: boolean;
  }) => {
    if (!canEdit) return null;
    return (
      <CommonModal
        title="Edit User"
        triggerText={trigger}
        okText="Update"
        view={
          <EmployeeForm
            employeeData={employee}
            onSuccess={() => {
              refetch();
            }}
          />
        }
      />
    );
  };

  useEffect(() => {
    !loading && disableLoader();
  }, [loading]);

  return (
    <>
      {/* Page Wrapper */}
      <div className="page-wrapper">
        <div className="content">
          <Breadcrumbs
            title={isMyProfile ? "My Profile" : "User"}
            data={
              isMyProfile && !canViewUsers
                ? [{ title: "My Profile" }]
                : [
                    { title: "User Management" },
                    { title: "Users", link: all_routes?.users },
                    {
                      title: `${employee?.first_name || ""} ${
                        employee?.last_name || ""
                      }`,
                    },
                  ]
            }
            rightContent={
              <div className="d-flex my-xl-auto right-content align-items-center flex-wrap "></div>
            }
          />
          <div className="row">
            <div className="col-xl-6 theiaStickySidebar">
              <div className="card card-bg-1">
                <div className="card-body p-0">
                  <div className="avatar relative overflow-hidden  avatar-xl avatar-rounded border border-2 border-white m-auto d-flex mb-2 position-relative profile-preview">
                    <span className="profile-preview-mask">
                      <i
                        onClick={() => setPreviewProfileImg(true)}
                        className="ti ti-eye text-white fs-16"
                      />
                    </span>
                    <Image
                      preview={{
                        visible: previewProfileImg,
                        onVisibleChange: setPreviewProfileImg,
                      }}
                      className="rounded-circle"
                      src={
                        employee?.profile_img
                          ? getImageFromServer(
                              employee?.profile_img,
                              "profile-images",
                            )
                          : `/assets/img/profiles/others-profile.png`
                      }
                    />
                  </div>
                  <div className="text-center px-3 pb-3 border-bottom">
                    <div className="mb-3">
                      <h5 className="d-flex align-items-center justify-content-center mb-1">
                        {(employee?.first_name || "") +
                          " " +
                          (employee?.last_name || "")}

                        <Tooltip
                          title={`User is ${
                            !employee?.deleted_at ? "Enabled" : "Disabled"
                          }`}
                        >
                          {!employee?.deleted_at ? (
                            <HiCheckBadge
                              size={17}
                              className="text-success ms-1"
                            />
                          ) : (
                            <LuBadgeX size={17} className="text-danger ms-1" />
                          )}
                        </Tooltip>
                      </h5>
                    </div>
                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-3">
                        <span className="d-inline-flex align-items-center">
                          <i className="ti ti-user-hexagon me-2" />
                          Username
                        </span>
                        <Text className="d-inline-flex align-items-center fw-medium">
                          {employee?.username || employee?.email}
                        </Text>
                      </div>
                      <div className="d-flex align-items-center justify-content-between mb-3">
                        <span className="d-inline-flex align-items-center">
                          <i className="ti ti-mail me-2" />
                          Email
                        </span>
                        <Text className="d-inline-flex align-items-center">
                          {employee?.email || "-"}
                        </Text>
                      </div>
                      <div className="d-flex align-items-center justify-content-between mb-3">
                        <span className="d-inline-flex align-items-center">
                          <i className="ti ti-shield-lock me-2" />
                          Auth Type
                        </span>
                        <span
                          className={`badge rounded-pill px-2.5 py-1 fs-11 fw-semibold ${employee?.social_source === "ldap" ? "bg-primary-subtle text-primary border border-primary-subtle" : "bg-success-subtle text-success border border-success-subtle"}`}
                        >
                          {employee?.social_source === "ldap"
                            ? "LDAP"
                            : "Local"}
                        </span>
                      </div>
                      <div className="d-flex align-items-center justify-content-between mb-3">
                        <span className="d-inline-flex align-items-center">
                          <i className="ti ti-gender-male me-2" />
                          Gender
                        </span>
                        <p className="text-dark text-end mb-0">
                          {startCase(employee?.gender || "")}
                        </p>
                      </div>
                      <div className="d-flex align-items-center justify-content-between mb-3">
                        <span className="d-inline-flex align-items-center">
                          <i className="ti ti-user me-2" />
                          Role
                        </span>
                        <p className="text-dark text-end mb-0">
                          {employee?.role?.name}
                        </p>
                      </div>
                      <div className="row gx-2 mt-3">
                        <div className="col-12">
                          <div>
                            {openForm({
                              trigger: (
                                <Button
                                  className="btn btn-dark w-100"
                                  type="text"
                                  size="large"
                                >
                                  <i className="ti ti-edit" />
                                  Edit Info
                                </Button>
                              ),
                              canEdit: canEditEmployee,
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </div>
      {/* /Page Wrapper */}
    </>
  );
};

export default EmployeeDetails;
