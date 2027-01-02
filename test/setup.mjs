// Starts the real server with a hidden browser, pointed at the stand-in site.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { startSite } from "./site.mjs";

const entry = path.join(import.meta.dirname, "..", "server.mjs");

export async function setUp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stt-"));
  const site = await startSite();
  let client;
  return {
    get client() { return client; },
    async connect(extra = {}) {
      client = new Client({ name: "test", version: "1" });
      await client.connect(new StdioClientTransport({
        command: process.execPath, args: [entry], stderr: "ignore",
        env: { PATH: process.env.PATH, HOME: process.env.HOME, STT_ENV_FILE: path.join(dir, "none"), STT_DATA_DIR: dir, STT_BASE_URL: site.url, STT_HEADLESS: "true", ...extra },
      }));
    },
    async call(name, args = {}) {
      const r = await client.callTool({ name, arguments: args });
      const text = r.content[0].text;
      if (r.isError) return { error: text };
      try { return JSON.parse(text); } catch { return text ?? r.content[0]; }
    },
    async signIn() {
      await this.call("stt_navigate", { pathOrUrl: "/dashboard/desk" });
      await this.call("stt_fill", { selector: "[name=password]", value: "x", submit: true });
      await new Promise((r) => setTimeout(r, 500));
    },
    async tearDown() {
      await client.close();
      site.stop();
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
