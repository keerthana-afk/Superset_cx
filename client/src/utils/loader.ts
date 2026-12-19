// src/utils/loader.ts
import store from "../core/data/redux/store";
import { setLoader } from "../core/data/redux/themeSettingSlice";

export const enableLoader = () => {
  store.dispatch(setLoader("enable"));
};

export const disableLoader = (delay = 200) => {
  setTimeout(() => {
    store.dispatch(setLoader("disable"));
  }, delay);
};
