# Changelog

## 0.2.2

Fixed
- Saved sign-in details are also kept back if the sign-in page moves to another website while the form is being filled in.

## 0.2.1

Fixed
- A Sell The Trend page that led to another website could be read by the tools. Now nothing is read from it.
- Saved sign-in details are no longer filled in if the sign-in page leads to another website.

## 0.2.0

Added
- `stt_product_details`: margin, break-even ROAS, stores, suppliers and targeting without writing a report.
- CSV reports, sorting and a minimum number of orders.
- Tests that run the server against a stand-in site.

Changed
- New report design.
- The browser opens only when a tool needs it, and tools only open Sell The Trend addresses.
- The browser window is visible unless `STT_HEADLESS=true`. Before, it was hidden unless you set `false`.
- Tools called at the same time take turns.
- `stt_evaluate` is off unless `STT_ALLOW_EVALUATE=true`.
- Node.js 20.12 or newer is needed.

Fixed
- Details of one product could end up under another product's name.
- Products that could not be read are now named in the result.
- Text and links from product pages are fully escaped in reports.

Removed
- `stt_search_products` and `stt_winning_products`: use `stt_research`.
- `stt_save_session`: the session saves itself.
- `STT_MANUAL_LOGIN`, `STT_SEARCH_PATH`, `STT_CARD_SELECTOR` and `STT_WINNING_PATH`.

## 0.1.0

First version.
