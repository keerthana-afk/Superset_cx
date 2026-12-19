import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { loginSuccess } from "../../../core/data/redux/authSlice";
import { all_routes } from "../../router/all_routes";

const AuthSuccess = () => {
  const routes = all_routes;
  const navigation = useNavigate();
  const dispatch = useDispatch();
  useEffect(() => {
    // Extract query parameters from URL
    const params = new URLSearchParams(window.location.search);
    const data = params.get("data");
    if (data) {
      try {
        const userData = JSON.parse(data);
        dispatch(loginSuccess(userData));
        navigation(routes.adminDashboard);
      } catch (error) {
        console.error("Failed to parse user data:", error);
      }
    }
  }, [dispatch, navigation, routes.adminDashboard]);

  return (
    <div id="global-loader">
      <div className="page-loader"></div>
    </div>
  );
};

export default AuthSuccess;
