import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface AuthState {
  isAuthenticated: boolean;
  token: string | null;
  permissions?: string[] | null;
  loggedUserId?: string | null;
  user: any;
}

type UserDetails = {
  permissions: string[];
  id: string;
  name?: string;
  email?: string;
  profile_img?: string;
};

const initialState: AuthState = {
  isAuthenticated: !!localStorage.getItem("token"),
  token: localStorage.getItem("token"),
  permissions: [],
  user: {},
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    loginSuccess: (state, action: PayloadAction<string>) => {
      state.isAuthenticated = true;
      state.token = action.payload;
      const payload: any = action.payload;
      const userdata = payload.user && JSON.stringify(payload.user);
      localStorage.setItem("token", payload.token);
      localStorage.setItem("user", userdata);
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.token = null;
      state.permissions = null;
      state.loggedUserId = null;
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    },
    updateUserDetails: (state, action: PayloadAction<UserDetails>) => {
      const { permissions, id, name, profile_img, email } = action.payload;
      state.permissions = permissions;
      state.loggedUserId = id;
      state.user = { name, profile_img, email };
    },
  },
});

export const { loginSuccess, logout, updateUserDetails } = authSlice.actions;
export default authSlice.reducer;
