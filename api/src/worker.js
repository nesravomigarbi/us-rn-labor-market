import { handle } from "./app.js";

export default {
  async fetch(request) {
    return handle(request);
  },
};
