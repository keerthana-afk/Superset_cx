declare module "react-select" {
  import React from "react";
  const Select: React.ComponentType<any>;
  export default Select;
}

declare interface Window {
  __REDUX_DEVTOOLS_EXTENSION_COMPOSE__?: any;
}

declare const module: {
  hot?: {
    accept: (path?: string, callback?: () => void) => void;
  };
};
