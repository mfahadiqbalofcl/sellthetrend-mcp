// Settings, read once at start. Every value can be set in .env or in the MCP client's own config.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const envFile = process.env.STT_ENV_FILE || path.join(ROOT, ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile); // values already set by the client win

const env = process.env;
const DATA = env.STT_DATA_DIR || ROOT;
const BASE = (env.STT_BASE_URL || "https://www.sellthetrend.com").replace(/\/+$/, "");

export const config = {
  base: BASE,
  email: env.STT_EMAIL || "",
  password: env.STT_PASSWORD || "",
  headless: env.STT_HEADLESS === "true",
  allowEvaluate: env.STT_ALLOW_EVALUATE === "true",
  loginUrl: env.STT_LOGIN_URL || `${BASE}/login`,
  dashboardUrl: env.STT_DASHBOARD_URL || `${BASE}/dashboard/desk`,
  loginWaitMs: Number(env.STT_LOGIN_WAIT_MS) || 45_000,
  profileDir: path.join(DATA, ".auth", "profile"),
  reportsDir: path.join(DATA, "reports"),
  proxy: env.STT_PROXY_SERVER
    ? { server: env.STT_PROXY_SERVER, username: env.STT_PROXY_USERNAME || undefined, password: env.STT_PROXY_PASSWORD || undefined }
    : undefined,
};

export const searchUrl = (keyword) => `${BASE}/dashboard/products/everything?search=${encodeURIComponent(keyword)}`;

const site = new URL(BASE);
const root = site.hostname.replace(/^www\./, "");

/** True for pages on Sell The Trend itself, the only place the signed-in session may be used. */
export function onSite(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  return u.protocol === site.protocol && u.port === site.port && (u.hostname === root || u.hostname.endsWith(`.${root}`));
}

/** Turns "/dashboard/desk" or a full address into an address on the site, or throws. */
export function siteUrl(pathOrUrl) {
  let url;
  try { url = new URL(pathOrUrl, `${BASE}/`).href; } catch { throw new Error(`"${pathOrUrl}" is not a valid path or address.`); }
  if (!onSite(url)) throw new Error(`This server only opens pages on ${root}. "${pathOrUrl}" is somewhere else.`);
  return url;
}
