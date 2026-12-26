# Peak Drift relay

Passes messages between the laptop and the phones steering its cars when the two can't link directly. The pages encrypt everything, so the relay can't read it, and it keeps and logs nothing. Only pages on `jjjfff.github.io` and `localhost` may connect.

It is one small Node server for Render's free plan, in Frankfurt. The free plan sleeps after 15 minutes without use and takes about a minute to wake, which the page waits for.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/jjjfff/jjjfff.github.io)

The page expects it at `peak-drift-relay.onrender.com`. If Render gives it another address, change the first entry of `SERVERS` in `phone-test/relay.js`.

To run it here: `npm install`, then `PORT=1880 npm start`. The test page uses `ws://localhost:1880` when it is opened from `localhost`.
