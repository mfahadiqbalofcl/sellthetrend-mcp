import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { startSite } from "./site.mjs";

test("login fills in the saved details, never on another website, and notices when it is done", { timeout: 40_000 }, async () => {
  const site = await startSite();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stt-"));
  Object.assign(process.env, { STT_ENV_FILE: "none", STT_DATA_DIR: dir, STT_BASE_URL: site.url, STT_HEADLESS: "true", STT_EMAIL: "a@example.com", STT_PASSWORD: "pw", STT_LOGIN_WAIT_MS: "2500" });
  const { closeBrowser, login, openPage } = await import("../lib/browser.mjs");
  try {
    const page = await openPage();
    for (const how of ["loginSendsAway", "loginMovesAway"]) {
      site[how] = true;
      assert.equal(await login({ hidden: true }), false);
      assert.equal(await page.textContent("h1"), "Elsewhere");
      assert.equal(await page.inputValue("[name=email]"), "", how);
      assert.equal(await page.inputValue("[name=password]"), "", how);
      site[how] = false;
    }
    assert.equal(await login({ hidden: true }), false);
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
