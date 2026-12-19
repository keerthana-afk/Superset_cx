import React from "react";
import { Link } from "react-router-dom";
import { all_routes } from "../feature-module/router/all_routes";

const Breadcrumbs = ({
  title,
  data,
  rightContent,
}: {
  title?: string;
  data: { title: string; link?: string; onClick?: () => void }[];
  rightContent?: React.ReactElement;
}) => {
  return (
    <div className="d-md-flex d-block align-items-center justify-content-between page-breadcrumb mb-1">
      <div className="my-auto mb-1">
        <h2 className="mb-1">{title}</h2>
        <nav>
          <ol className="breadcrumb mb-0">

            {data?.map((item, index) =>
              item?.link && Object.values(all_routes).includes(item?.link) ? (
                <Link
                  key={index}
                  to={item?.link}
                  className={`breadcrumb-item ${
                    data?.length - 1 === index ? "active" : ""
                  }`}
                >
                  {item?.title}
                </Link>
              ) : item?.onClick ? (
                <Link
                  key={index}
                  to="#"
                  onClick={(e) => {
                    e.preventDefault();
                    item.onClick && item.onClick();
                  }}
                  className={`breadcrumb-item ${
                    data?.length - 1 === index ? "active" : ""
                  }`}
                >
                  {item?.title}
                </Link>
              ) : (
                <li
                  key={index}
                  className={`breadcrumb-item ${
                    data?.length - 1 === index ? "active" : ""
                  }`}
                >
                  {item?.title}
                </li>
              ),
            )}
          </ol>
        </nav>
      </div>
      {rightContent}
    </div>
  );
};

export default Breadcrumbs;
