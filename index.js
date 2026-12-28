// Backwards-compatible launcher. Discord and Matador now have isolated entry points.
export { client, OWNER_ID, GIF_TOKEN } from "./platforms/discord/index.js";
