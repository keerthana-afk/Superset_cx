import React from "react";
type StatusCards = {
  statusTitle: string;
  title: string;
  status?: string;
  statusClass?: string;
  icon: string | React.ReactElement;
  statusIcon?: string | React.ReactElement;
  iconClass?: string;
  className?: string;
};
function StatusCard({
  statusTitle,
  title,
  status,
  statusClass,
  icon,
  statusIcon,
  iconClass,
  className,
}: StatusCards) {
  return (
    <div className={`col-lg-3 col-md-1 d-flex ${className}`}>
      <div className="card flex-fill">
        <div className="card-body d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center overflow-hidden">
            {!!icon && (
              <div>
                <span
                  className={`avatar avatar-lg rounded-circle ${iconClass}`}
                >
                  {icon}
                </span>
              </div>
            )}
            <div className="ms-2 overflow-hidden">
              {!!statusTitle && (
                <p className="fs-12 fw-medium mb-1 text-truncate">
                  {statusTitle}
                </p>
              )}
              {!!title && <h4>{title}</h4>}
            </div>
          </div>
          <div>
            <span
              className={`badge badge-sm badge-soft-purple fw-normal ${statusClass}`}
            >
              {statusIcon}
              {status}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default StatusCard;
