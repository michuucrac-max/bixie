// Combined Altare entrypoint. Platform runtimes remain isolated and can also
// be started independently with "npm run start:discord" or "npm run start:matador".
import "./platforms/matador/index.js";
export { client, OWNER_ID, GIF_TOKEN } from "./platforms/discord/index.js";
export { matadorRuntime } from "./platforms/matador/index.js";
