// What the laptop page and the phone page have to agree on.
export const COLOURS = ['#ff5a4f', '#4aa8ff', '#ffc531', '#4fd183'];
export const PREFIX = 'peakdrift-pads-';
// STUN only tells each device its own public address, which is needed when they are not on the same network
export const RTC = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
// Messages are a few bytes. The first byte says which kind it is
export const INPUT = 1, PING = 2;
export const code = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// INPUT: kind, sequence number (2 bytes), steering, gas, brake. Each message holds the whole state, so a lost one does no harm
export const packInput = (seq, i) => new Uint8Array([INPUT, seq & 255, seq >> 8 & 255, Math.round(i.steer * 127) + 128, Math.round(i.gas * 255), Math.round(i.brake * 255)]).buffer;
export const readInput = b => ({ seq: b[1] | b[2] << 8, steer: (b[3] - 128) / 127, gas: b[4] / 255, brake: b[5] / 255 });
// sequence numbers wrap round at 65536
export const newer = (a, b) => (a - b & 65535) < 32768 && a !== b;
