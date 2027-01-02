# Sell The Trend MCP

An unofficial MCP server for [Sell The Trend](https://www.sellthetrend.com). Ask your AI assistant about a niche, and it searches your own account, compares the products and saves a PDF or CSV report.

Sell The Trend has no public API. This server opens a browser window on your computer, you sign in by hand, and it reads the pages your account can already see.

![Two pages of a sample report: a product list, then cost, margin, stores and suppliers for one product](docs/report.jpg)

*Sample report. The products are invented. Run `npm run sample` to make this file yourself.*

## Before you start

- This is for your own account. Automating a website can be against its terms, so read Sell The Trend's terms first. The risk is yours.
- The project is not connected to Sell The Trend.
- When their page layout changes, some tools may stop reading products until the code is updated.

## Install

You need Node.js 20.12 or newer, a Sell The Trend account and an MCP client.

```bash
git clone https://github.com/mfahadiqbalofcl/sellthetrend-mcp.git
cd sellthetrend-mcp
npm install
npx playwright install chromium
```

Add the server to your MCP client's config, with the full path to the folder:

```json
{
  "mcpServers": {
    "sellthetrend": {
      "command": "node",
      "args": ["/full/path/to/sellthetrend-mcp/server.mjs"]
    }
  }
}
```

Restart the client. `sellthetrend` should show as connected.

## Sign in

Ask your assistant to sign in to Sell The Trend. A browser window opens. Complete the human check and press Sign in.

The session is saved in `.auth/` inside this folder and used again next time, until the site signs you out. Then sign in again. To have the form filled in for you, put your details in a file named `.env`:

```
STT_EMAIL=you@example.com
STT_PASSWORD=your-password
```

Git ignores both `.env` and `.auth/`. Keep them private: anyone who has them can use your account.

## Things to ask

- "Research cable organizers and show me the ten with the most orders."
- "Open the details for the top three. Which one leaves the most after product cost?"
- "Write a PDF report on desk accessories with your recommendation at the top."
- "Save the same list as a CSV."

## Tools

| Tool | What it does |
|---|---|
| `stt_status` | Says whether you are signed in |
| `stt_login` | Opens the sign-in window |
| `stt_research` | Searches a niche and lists products with price, orders and tracked sales |
| `stt_product_details` | Reads cost, margin, break-even ROAS, competition, stores, suppliers and ad targeting for up to six products |
| `stt_research_report` | Saves a PDF or CSV report in `reports/` |
| `stt_navigate` | Opens any Sell The Trend page |
| `stt_snapshot` | Reads the text, links and buttons of the open page |
| `stt_extract` | Reads parts of the page by CSS selector |
| `stt_click`, `stt_fill` | Click or type on the open page |
| `stt_screenshot` | Takes a picture of the open page |

`stt_research` reads the first page of results.

Margin is price minus product cost, as a share of the price. Break-even ROAS is price divided by what is left after product cost. Neither includes shipping, payment fees or returns. Orders and sales are Sell The Trend's own estimates.

## Settings

All are optional. Set them in `.env` or in the `env` block of your MCP client's config.

| Name | What it does | Default |
|---|---|---|
| `STT_EMAIL`, `STT_PASSWORD` | Fill in the sign-in form | empty |
| `STT_DATA_DIR` | Where the session and reports are kept | this folder |
| `STT_LOGIN_WAIT_MS` | How long `stt_login` waits for you | `45000` |
| `STT_HEADLESS` | `true` hides the browser. Signing in by hand needs it visible | `false` |
| `STT_ALLOW_EVALUATE` | `true` adds `stt_evaluate`, which runs JavaScript in the page | `false` |
| `STT_PROXY_SERVER`, `STT_PROXY_USERNAME`, `STT_PROXY_PASSWORD` | For networks that need a proxy | empty |

## Safety

- Tools only open and read pages on sellthetrend.com. If a page leads to another website, nothing is read from it and your password is not filled in there.
- `stt_click` and `stt_fill` act on your real account. Keep your client's approval prompt on for them.
- Page text is written by other people and could contain instructions aimed at an AI. That is why `stt_evaluate` is off unless you turn it on.
- Reports are printed in a second browser that is not signed in and has scripts switched off.

## If something goes wrong

| What you see | What to do |
|---|---|
| Not signed in | Run `stt_login` and finish signing in |
| The browser profile is in use | Another copy of the server is running. Close it, or give this one its own `STT_DATA_DIR` |
| The browser cannot start | Run `npx playwright install chromium` in this folder |
| No products could be read | Run `stt_snapshot`. If the page does show products, its layout has changed: please open an issue |

## Development

```bash
npm test
```

The tests start the real server against a small stand-in site on your computer, with invented products. They never contact Sell The Trend, so they cannot tell you when its layout changes.

```
server.mjs         the MCP server and its tools
login.mjs          sign in from a terminal: npm run login
lib/browser.mjs    browser window, sign-in, reading pages
lib/parse.mjs      page text to product data
lib/report.mjs     PDF and CSV
lib/config.mjs     settings
```

## License

MIT
