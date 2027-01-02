// The looks: how the light, sky, air, road and film stock are set. Every look is a list of numbers, so one can turn slowly into another while you drive.
import * as T from 'three';
export const SUND = [-.60, .20, .75]; // the sun and the moon stand in the same place, because the long shadows of the hills and trees are worked out once
const P = {
  film: { sunC: '#ffb673', sunI: 8.4, hemi: ['#93a7cc', '#6b5c48', 2.35], env: .95, ex: 1.75, fog: .00015, top: 170, ref: 290, base: .32, low: 1.15, far: [.34, .42, .56], near: [1.75, 1.02, .55], leaf: 1, wet: 0, lamps: 0, air: 0, rain: 0, sky: 0, con: 1.62, sat: 1.42, push: 1.38, warm: 1, day: 1, win: .80, glow: 1, street: 0, flare: .030, disc: [26, 15, 6], blob: [60, 32, 13], dim: 1, amb: [.39, .48, .64] },
};
const from = (b, o) => ({ ...P[b], ...o }), off = { disc: [0, 0, 0], blob: [0, 0, 0] };
P.mist = from('film', { sunC: '#ffd0a0', sunI: 5.2, hemi: ['#b4bfce', '#7a7468', 2.6], fog: .00042, top: 55, ref: 250, base: .10, low: 6.5, con: 1.5, sat: 1.35, far: [.62, .66, .70], near: [1.75, 1.30, .92], ex: 1.35, leaf: .7, wet: .35, lamps: .35, sky: 1, disc: [30, 20, 11], blob: [34, 23, 14], amb: [.7, .75, .8], push: 1.38 });
P.rain = from('film', { ...off, sunC: '#c9d6e6', sunI: .55, hemi: ['#a9b6c6', '#4f4d48', 2.1], env: .9, fog: .0010, low: 1.6, far: [.30, .345, .39], near: [.40, .43, .455], ex: 1.7, leaf: .10, wet: 1, lamps: 1, air: .5, rain: 1, sky: 2, warm: 0, con: 1.55, sat: 1.35, push: 1.3, day: .6, street: .45, dim: .5, amb: [.345, .397, .449] });
P.dusk = from('film', { ...off, sunC: '#ffb48c', sunI: .45, hemi: ['#6f8fc8', '#4a4350', 1.15], env: .8, fog: .00030, low: 2.6, far: [.075, .125, .235], near: [.95, .40, .22], leaf: .05, wet: .45, lamps: 1, air: .28, sky: 3, con: 1.42, sat: 1.32, day: .22, win: .38, glow: 2, street: .9, flare: .10, dim: .22, blob: [2.6, .9, .35], amb: [.086, .144, .27] });
P.night = from('film', { ...off, sunC: '#9fbcf2', sunI: 1.1, hemi: ['#5673a8', '#2a2f3a', .85], env: .9, con: 1.22, sat: 1.25, fog: .00034, low: 3, far: [.012, .019, .034], near: [.030, .042, .064], ex: 1.9, leaf: .035, wet: .5, lamps: 1.1, air: .35, sky: 4, day: .09, win: .38, glow: 1.6, street: 1, flare: .10, disc: [3.2, 3.5, 4], blob: [.5, .6, .8], dim: .035, amb: [.006, .008, .012] });
P.nightrain = from('night', { ...off, sunI: .10, hemi: ['#5b6f94', '#2a2e38', .55], wet: 1, rain: 1, air: .7, fog: .0011, far: [.012, .017, .026], near: [.017, .023, .034], sky: 5, dim: .03 });
P.duskmist = from('dusk', { sunI: .30, hemi: ['#8291b4', '#4d4854', 1.35], fog: .0011, top: 55, ref: 250, base: .16, low: 6.5, far: [.150, .185, .265], near: [.78, .40, .27], ex: 1.6, wet: .45, air: .5, sky: 6, day: .24, blob: [.8, .32, .16], amb: [.130, .165, .240] });
P.duskrain = from('dusk', { sunI: .20, hemi: ['#7084a6', '#403e48', 1.05], fog: .0010, low: 1.7, far: [.066, .090, .138], near: [.200, .150, .155], ex: 1.75, wet: 1, rain: 1, air: .6, lamps: 1.05, sky: 6, day: .18, street: 1, dim: .15, blob: [0, 0, 0], amb: [.080, .108, .162] });
P.nightmist = from('night', { sunI: .60, hemi: ['#5b739f', '#2a2f3a', .80], fog: .0013, top: 55, ref: 250, base: .18, low: 6.5, far: [.034, .045, .066], near: [.105, .130, .175], air: .8, sky: 6, disc: [.8, .9, 1.05], blob: [.5, .6, .8], amb: [.028, .037, .054] });
P.snow = from('dusk', { sunC: '#ffc9a8', sunI: .55, hemi: ['#8ea6d2', '#77809c', 1.75], fog: .00085, low: 1.8, far: [.150, .195, .315], near: [.62, .38, .34], ex: 1.75, wet: .42, air: .34, con: 1.40, sat: 1.36, day: .34, win: .22, glow: 2.4, amb: [.150, .195, .310] }); // dusk, and the Santa chase
P.snowday = from('mist', { sunC: '#ffd2a6', sunI: 3.4, hemi: ['#a9bfe4', '#8f94a4', 1.35], fog: .00075, top: 170, ref: 290, base: .32, low: 1.8, far: [.56, .65, .80], near: [1.62, 1.27, .98], ex: 1.22, wet: .42, lamps: .35, air: 0, sky: 1, sat: 1.25, push: 1.3, dim: .8, disc: [14, 9, 5], blob: [16, 10, 6], amb: [.42, .48, .56] });
P.snownight = from('night', { sunC: '#9fbcf2', sunI: .60, hemi: ['#6480b4', '#3c4356', .80], fog: .00095, low: 2, far: [.030, .040, .064], near: [.052, .068, .100], ex: 1.7, wet: .42, air: .4, sky: 5, disc: [0, 0, 0], blob: [0, 0, 0], dim: .06, amb: [.040, .052, .080] });
for (const k in P) { const p = P[k]; p.sunC = new T.Color(p.sunC).toArray(); p.hs = new T.Color(p.hemi[0]).toArray(); p.hg = new T.Color(p.hemi[1]).toArray(); p.hi = p.hemi[2]; delete p.hemi; }
export const XMAS = { on: false }, GROUND = { snow: false }; // both set once, before the country is built: is it the Santa chase, and does snow lie on the ground?
// The two settings, and the look that each pair of them gives
export const LOOKS = { Evening: { Clear: 'film', Mist: 'mist', Rain: 'rain', Snow: 'snowday' }, Dusk: { Clear: 'dusk', Mist: 'duskmist', Rain: 'duskrain', Snow: 'snow' }, Night: { Clear: 'night', Mist: 'nightmist', Rain: 'nightrain', Snow: 'snownight' } };
export const TIMES = Object.keys(LOOKS), WEATHERS = Object.keys(LOOKS.Evening), CHANGING = 'Changing';
// They used to be one setting. This reads its old names, which are still in saved settings and under older screenshots
export const oldLook = k => ({ Mist: ['Evening', 'Mist'], Rain: ['Evening', 'Rain'], Dusk: ['Dusk', 'Clear'], Night: ['Night', 'Clear'], 'Night rain': ['Night', 'Rain'], Changing: [CHANGING, CHANGING] })[k] || ['Evening', 'Clear'];
// What a changing race goes through, as [share of the race, look]. Snow is not in it, because it is part of how the country is built. There are two of each, taken in turn from race to race. First, when both settings change:
const BOTH = [[[0, 'film'], [.14, 'film'], [.30, 'rain'], [.50, 'rain'], [.66, 'dusk'], [.74, 'dusk'], [.92, 'night'], [1, 'night']], [[0, 'mist'], [.12, 'mist'], [.28, 'film'], [.42, 'film'], [.60, 'dusk'], [.68, 'dusk'], [.86, 'nightrain'], [1, 'nightrain']]];
const steps = (list, look) => list.flatMap((k, i) => [[[0, .40, .82][i], look(k)], [[.18, .60, 1][i], look(k)]]); // three stops, with a slow turn between them
const SKIES = [['Clear', 'Mist', 'Rain'], ['Rain', 'Mist', 'Clear']], made = {};
export const turnsFor = (time, weather) => made[time + weather] ||= time === CHANGING && weather === CHANGING ? BOTH : time === CHANGING ? [0, 1].map(() => steps(TIMES, k => LOOKS[k][weather])) : SKIES.map(s => steps(s, k => LOOKS[time][k]));
export const L = { ...P.film, a: 'film', b: 'film', t: 0 }; // the light as it is now
export const LK = new Float32Array(40); // the same numbers for the shaders, which all read this one list
export const LKU = '\n#ifndef LKU\n#define LKU\nuniform vec4 uLK[10];\n#endif\n';
export function mix(a, b, t) {
  const A = P[a], B = P[b]; for (const k in A) L[k] = Array.isArray(A[k]) ? A[k].map((x, i) => x + (B[k][i] - x) * t) : A[k] + (B[k] - A[k]) * t; L.a = a; L.b = b; L.t = t;
  L.fog = Math.exp(Math.log(A.fog) * (1 - t) + Math.log(B.fog) * t); L.rain = Math.max(0, B.rain > A.rain ? (L.rain - .45) / .55 : (L.rain - .6) / .4); // cloud first, then rain
  L.sun = L.sunI <= 1.2 ? 0 : Math.min(1, (L.sunI - 1.2) / 1.3); // how much of the real sun shadows to use
  LK.set([...L.far, L.low, ...L.near, L.base, L.top, L.ref, L.leaf, L.sunI, L.wet, L.win, L.glow, L.day, ...L.amb, L.lamps > .01 ? 1 : 0, A.sky, B.sky, t, L.dim, ...L.disc, L.street, ...L.blob, L.sun, L.con, L.sat, L.push, L.warm, L.rain, L.flare, L.lamps > .5 && !L.sun ? 1 : 0, 0]);
}
// A thunderstorm is the rain of the same time and place, made darker. storm: 0 or 1, read by storm.js for the lightning and by weather.js for heavier, slanting rain
for (const k of ['dusk', 'nightmist', 'night']) P[k + 'out'] = { ...P[k], win: 0, glow: 0, street: 0 }; // a power cut: the blockout of mission 1
for (const k in P) P[k].storm = 0;
for (const t in LOOKS) { const r = P[LOOKS[t].Rain], k = r.day > .4 ? .42 : r.day > .12 ? .62 : .85, dim = a => a.map(x => x * k); P[LOOKS[t].Rain + 'storm'] = { ...r, storm: 1, far: dim(r.far), near: dim(r.near), amb: dim(r.amb), hi: r.hi * (.35 + .65 * k), sunI: r.sunI * k, env: r.env * (.5 + .5 * k), day: r.day * (.3 + .7 * k), dim: r.dim * k, street: Math.max(r.street, .9), lamps: Math.max(r.lamps, 1.05), sky: 6, fog: r.fog * 1.1 }; LOOKS[t].Thunderstorm = LOOKS[t].Rain + 'storm'; }
WEATHERS.splice(WEATHERS.indexOf('Rain') + 1, 0, 'Thunderstorm');
mix('film', 'film', 0);
export const stormOf = k => Object.values(LOOKS).find(t => Object.values(t).includes(k))?.Thunderstorm || k; // the thunderstorm at the same time of day
export const at = (turn, p) => { let i = 1; while (i < turn.length - 1 && p > turn[i][0]) i++; const [x, a] = turn[i - 1], [y, b] = turn[i], t = Math.min(1, Math.max(0, (p - x) / (y - x))); return a === b || t >= 1 ? [b, b, 0] : [a, b, t * t * (3 - 2 * t)]; };
export const share = u => { u.uLK = { value: LK }; u.uHL = { value: HL }; return u; };
// Car lamps: for four cars, where the headlamps are and how strong, then which way they point and how strong the tail lamps are. Every surface, the rain, the spray and the air read the same list, with no extra lights in the scene.
export const HL = new Float32Array(40); HL.fill(1e-6); // the last eight are the helicopter's searchlight: place and strength, direction and how far it reaches
export const BEAM = `uniform vec4 uHL[10];
vec3 searchAt(vec3 w){if(uHL[8].w<1.)return vec3(0.);vec3 d=w-uHL[8].xyz;float r=length(d),c=dot(d/r,uHL[9].xyz);return vec3(.90,.96,1.)*uHL[8].w*smoothstep(.9945,.9968,c)*(.75+.5*smoothstep(.996,.9998,c))*smoothstep(1.7,1.15,r/uHL[9].w)/(r*r+60.);}
float beam(vec3 u,vec3 f){float h=dot(normalize(u.xz+1e-5),normalize(f.xz)),v=u.y-f.y;float side=smoothstep(.70,.985,h);return side*(exp(-pow((v+.012)/.050,2.))*1.5+.30*smoothstep(.02,-.05,v)+.012)+smoothstep(.985,.9995,h)*exp(-pow((v+.004)/.035,2.))*2.6;}
vec3 lampAt(int i,vec3 d){vec3 f=uHL[i*2+1].xyz;float I=uHL[i*2].w,B=uHL[i*2+1].w;if(I+B<.01)return vec3(0.);float r2=dot(d,d),r=sqrt(r2);vec3 u=d/r;float c=dot(u,f);if(c>.4)return vec3(1.,.93,.82)*I*beam(u,f)*smoothstep(150.,60.,r)/(r2+70.);
  vec3 e=d+f*4.3;float q=dot(e,e);float b=-dot(e/sqrt(q),f);return b>0.?vec3(1.,.045,.02)*B*b/(q+1.6)*smoothstep(14.,3.,sqrt(q)):vec3(0.);}`;
