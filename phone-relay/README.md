# Peak Drift relay

Joins phones to the laptop for phone controllers. The laptop and its phones meet in a room named by the QR code. The relay introduces them, and passes the phones' controls along when a firewall or network stops them linking directly. It stores and logs nothing.

It is one Cloudflare Worker with one Durable Object per room, and fits the free plan. Four phones on the relay use about 32,000 of the 100,000 free requests a day for each hour of play, so roughly three hours. Phones with a direct link use almost none. When the allowance runs out the relay stops until midnight UTC, and nothing is charged.

Only pages on `jjjfff.github.io` and `localhost` may connect. To allow another, change `PAGES` in `src/index.js`.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/jjjfff/jjjfff.github.io/tree/main/phone-relay)

To run it here: `npm install`, then `npm run dev`. The test page uses `ws://localhost:8787` when it is opened from `localhost`.
