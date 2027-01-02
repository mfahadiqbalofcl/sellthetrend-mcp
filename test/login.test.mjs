import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { startSite } from "./site.mjs";

test("login fills in the saved details, leaves the pressing to a person, and notices when it is done", { timeout: 40_000 }, async () => {
  const site = await startSite();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stt-"));
  Object.assign(process.env, { STT_ENV_FILE: "none", STT_DATA_DIR: dir, STT_BASE_URL: site.url, STT_HEADLESS: "true", STT_EMAIL: "a@example.com", STT_PASSWORD: "pw", STT_LOGIN_WAIT_MS: "2500" });
  const { closeBrowser, login, openPage } = await import("../lib/browser.mjs");
  try {
    assert.equal(await login({ hidden: true }), false);
    const page = await openPage();
    assert.equal(await page.inputValue("[name=email]"), "a@example.com");
    assert.ok(!site.seen.includes("POST /login"));
    const waiting = login({ hidden: true });
    await page.getByRole("button", { name: "Sign in" }).click();
    assert.equal(await waiting, true);
  } finally {
    await closeBrowser();
    site.stop();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
});
