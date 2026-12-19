import moment from "moment";
import $ from "jquery";

// Handle Vite's ESM to CommonJS interop where moment might be wrapped in an object
const actualMoment =
  typeof moment === "function" ? moment : (moment as any).default || moment;

(window as any).moment = actualMoment;
(window as any).$ = $;
(window as any).jQuery = $;
