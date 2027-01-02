#!/usr/bin/env node
// Sign in from a terminal instead of through the stt_login tool. Stop the MCP server first: they share one browser profile.
process.env.STT_LOGIN_WAIT_MS ||= "300000";
const { closeBrowser, login } = await import("./lib/browser.mjs");

console.log("A browser window is opening. Complete the human check and press Sign in. Waiting up to 5 minutes.");
let code = 0;
try {
  const done = await login();
  console.log(done ? "Signed in. The session is saved for the server." : "No sign-in seen. Run npm run login to try again.");
  code = done ? 0 : 1;
} catch (e) {
  console.error(e.message);
  code = 1;
}
await closeBrowser();
process.exit(code);
