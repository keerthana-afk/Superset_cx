import React, { useState } from "react";
import { Popover } from "antd";
import ImageWithBasePath from "../core/common/imageWithBasePath";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@apollo/client";
import {
  GET_SHORT_NOTIFICATIONS,
  MARK_AS_READ,
} from "../core/data/queries/notifications";
import moment from "moment";
import { unionBy } from "lodash";
import { toast } from "react-toastify";

const Notification: React.FC = () => {
  const [open, setOpen] = useState<boolean>(false);
  const [limit] = useState<number>(10);
  const [offset, setOffset] = useState<number>(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [unread, setUnread] = useState<number>(0);

  const mergeNotifications = (existing: any[] = [], newData: any[] = []) => {
    return unionBy(existing, newData, "id");
  };

  useQuery(GET_SHORT_NOTIFICATIONS, {
    variables: {
      limit,
      offset,
    },
    fetchPolicy: "network-only",
    onCompleted: (data: any) => {
      if (offset === 0) {
        setNotifications(data?.notifications?.notifications || []);
      } else {
        setNotifications((prevNotifications) =>
          mergeNotifications(
            prevNotifications,
            data?.notifications?.notifications || [],
          ),
        );
      }
      setTotalCount(data?.notifications?.totalCount || 0);
      setUnread(data?.notifications?.unreadCount || 0);
    },
  });

  useQuery(GET_SHORT_NOTIFICATIONS, {
    variables: {
      limit,
      offset: 0,
    },
    fetchPolicy: "network-only",
    pollInterval: 30000,
    onCompleted: (data: any) => {
      setNotifications((prevNotifications) =>
        mergeNotifications(
          prevNotifications,
          data?.notifications?.notifications || [],
        ),
      );
      setTotalCount(data?.notifications?.totalCount || 0);
      setUnread(data?.notifications?.unreadCount || 0);
    },
  });

  const [markAsRead] = useMutation(MARK_AS_READ);

  const handleMarkAsRead = async (id?: number) => {
    if (unread > 0) {
      const { data } = await markAsRead({ variables: { id } });
      if (data?.markAsRead?.success) {
        setNotifications((prevNotifications) => {
          if (id) {
            return prevNotifications.map((notification) =>
              notification?.id === id
                ? { ...notification, status: "read" }
                : notification,
            );
          } else {
            return prevNotifications.map((notification) => ({
              ...notification,
              status: "read",
            }));
          }
        });
        if (id) {
          setUnread((prev) => prev - 1);
        } else {
          setUnread(0);
        }
        toast.success(
          data?.markAsRead?.message || "Notification marked as read",
        );
      }
    } else {
      toast.error("Notification already marked as read");
    }
  };

  const handleLoadMore = () => {
    if (totalCount > limit) {
      if (offset + limit < totalCount) setOffset(offset + limit);
    }
  };

  return (
    <Popover
      content={
        <div className="p-2 notification-dropdown">
          <div className="d-flex align-items-center justify-content-between border-bottom p-0 pb-3 mb-3">
            <h4 className="notification-title">Notifications ({unread})</h4>
            <div className="d-flex align-items-center">
              <div
                className="text-primary fs-15 me-3 lh-1"
                onClick={() => handleMarkAsRead()}
                role="button"
              >
                Mark all as read
              </div>
            </div>
          </div>
          <div className="noti-content">
            <div className="d-flex flex-column">
              {notifications?.map((item: any, index: number) => (
                <div
                  key={index}
                  className="border-bottom mb-3 pb-3"
                  role="button"
                >
                  <div className="d-flex align-items-center">
                    <span className="avatar avatar-lg me-2 flex-shrink-0">
                      <ImageWithBasePath
                        src="assets/img/profiles/avatar-27.jpg"
                        alt="Profile"
                      />
                    </span>
                    <div
                      className="flex-grow-1"
                      onClick={() => handleMarkAsRead(Number(item?.id))}
                    >
                      <p
                        className={`mb-1 ${
                          item?.status === "unread" ? "fw-bolder" : ""
                        }`}
                        title={item?.message}
                      >
                        {item?.message}
                      </p>
                      <span>{moment.utc(item.created_at).fromNow()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="d-flex p-0">
            {!(notifications?.length >= totalCount) && (
              <div className="btn btn-primary w-100" onClick={handleLoadMore}>
                Load More
              </div>
            )}
          </div>
        </div>
      }
      trigger="click"
      open={open}
      onOpenChange={() => setOpen(!open)}
    >
      <Link to="#" className="btn btn-menubar position-relative me-1">
        <i className="ti ti-bell"></i>
        <span className="notification-status-dot"></span>
      </Link>
    </Popover>
  );
};

export default Notification;
