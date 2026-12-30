// What the game and the phone's page have to agree on.
// STUN only tells each device its own public address, which is needed when they are not on the same network
export const RTC = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
// Messages are a few bytes. The first byte says which kind it is
export const INPUT = 1, PING = 2;
// how often the phone sends, in ms: every frame when linked directly, a little less often through the relay
export const BEAT = { direct: 1000 / 60, relay: 25 };
export const code = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
// the QR code's link ends in the number of the message server, then 16 letters that nobody can guess
export const LINK = /^([0-3])([a-z0-9]{16})$/, QUIET = 3000; // QUIET: ms without a word on the relay before the other end counts as gone
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// INPUT: kind, sequence number (2 bytes), steering, gas, brake, buttons held (1 handbrake), how many times each of two buttons has been pressed (reset, weapon: 4 bits each), and the thumb up or down.
// Each message holds the whole state, so a lost one does no harm: a press that was missed still shows in the next count
export const packInput = (seq, i) => new Uint8Array([INPUT, seq & 255, seq >> 8 & 255, Math.round(i.steer * 127) + 128, Math.round(i.gas * 255), Math.round(i.brake * 255), i.hand ? 1 : 0, i.resets & 15 | (i.uses & 15) << 4, Math.round(i.y * 127) + 128]);
export const readInput = b => ({ seq: b[1] | b[2] << 8, steer: clamp((b[3] - 128) / 127, -1, 1), gas: b[4] / 255, brake: b[5] / 255, hand: b[6] & 1, resets: b[7] & 15, uses: b[7] >> 4, y: clamp(((b[8] ?? 128) - 128) / 127, -1, 1) });
// sequence numbers wrap round at 65536
export const newer = (a, b) => (a - b & 65535) < 32768 && a !== b;
