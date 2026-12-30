import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeTrack, reverse, pacing, HALF } from './track.js';
import { Car, CAR, TOR, MERLIN, CRAG, ROAD, wetGrip } from './physics.js';
import { steerFor } from './driver.js';
import { makePack, LEVELS, EVEN } from './pack.js';
import { makeRivals, keep } from './cars.js';
import { markFlaps, cutFlaps, flappy, makeFlaps } from './flaps.js';
import { front, store, next, PAINTS, CARS, tagOf } from './front.js';
import { COURSES } from './courses.js';
import { makeShowroom } from './showroom.js';
import { menus, sound } from './menus.js';
import { readPads, presses } from './pads.js';
import { controls } from './hints.js';
import { loadLand, unpack } from './land.js';
import { cut } from './cut.js';
import { LAID } from './laid.js';
import { makeWorld, SUN } from './world.js';
import { makeFilm, SWOOP } from './film.js';
import { makeLens } from './lens.js';
import { L as LK, HL, LKU, share, LOOKS, TIMES, WEATHERS, CHANGING, oldLook, turnsFor, at, XMAS, GROUND } from './look.js';
import { makeXmas } from './xmas.js';
import { makePlume } from './plume.js';
import { makeTracks } from './tracks.js';
import { wrapped } from './fairy.js';
import { makeAudio } from './audio.js';
import { makeDamage, hurtable } from './damage.js';
import { makeSky } from './sky.js';
import { makeFire } from './fire.js';
import { makeMoments } from './moments.js';
import { makeDrama } from './drama.js';
import { makeDuo } from './duo.js';
import { makeParty } from './party.js';
import { makeCrash } from './crash.js';
import { makeBattle } from './battle.js';
import { makeReplay } from './replay.js';
import { makeGhost, pack16 } from './ghost.js';
import { makeMan, fitSeat } from './man.js';
import { loadBeasts } from './beasts.js';
import { makeWildlife } from './wildlife.js';
import { makeSnap, reopen } from './snap.js';
import { makeDrone } from './drone.js';
import { makeStorm } from './storm.js';
const $ = i => document.getElementById(i), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window, handheld = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches; // touch: the screen can be touched. handheld: that is the only way to point at things, as on a phone
const thumbs = () => handheld || S.touch === 'Auto' ? touch : S.touch === 'On'; // are the steering slider and pedals on the screen? A phone has nothing else to drive with, so there it is not a choice

// ---------------------------------------------------------------- options
const fileFor = () => LAID[S.route]; // the first two courses share one stretch of road
const ONEWAY = 'Moor crossing', oneWay = () => S.route === ONEWAY, laps = () => oneWay() || XMAS.on ? 1 : +S.laps;
const OPTS = { split: ['Split the screen', ['Side by side', 'Top and bottom']], laps: ['Laps', ['1', '2', '3']], time: ['Time of day', [...TIMES, CHANGING]], weather: ['Weather', [...WEATHERS, CHANGING]], level: ['Rivals', ['Club', 'Pro', 'Elite']], gearbox: ['Gearbox', ['Auto', 'Manual']], aids: ['Driver aids', ['Full', 'Sport', 'Off']], touch: ['Touch controls', ['Auto', 'On', 'Off']], line: ['Speed guide', ['On', 'Off']], ghost: ['Ghost of your best lap', ['On', 'Off']], damage: ['Damage', ['On', 'Off']], animals: ['Animals', ['On', 'Off']], picture: ['Picture', ['Auto', 'Low', 'Medium', 'High']], sound: ['Sound', ['On', 'Off']] };
const saved = store.get('set', {}); if (saved.look && !saved.time) [saved.time, saved.weather] = oldLook(saved.look); delete saved.look;
const S = Object.assign({ paint: 'Silver', damage: 'On', animals: 'On', picture: 'Auto', laps: '1', level: 'Pro', gearbox: 'Auto', line: 'On', ghost: 'On', sound: 'On', time: 'Evening', weather: 'Clear', cam: 0 }, saved);
S.players = ['2', 'party'].includes(next?.get('players')) ? next.get('players') : '1'; /* party: whoever has joined with a phone or a controller, see party.js */ S.route = front.route; S.paint = front.paint; S.car = front.car; front.onPaint = k => { S.paint = k; show?.paint(colour()); }; S.split ||= 'Side by side'; S.aids ||= 'Sport'; if (!OPTS.touch[1].includes(S.touch)) S.touch = 'Auto'; document.body.classList.toggle('touch', thumbs()); if (!LEVELS[S.level]) S.level = 'Pro';

// The cars to choose from. Only the chosen one is fetched, and the other if you switch to it
const RIDES = {
  Sport: { c: CAR, file: 'car.bin', size: 2.4e6, key: 'P|', skin: /^body/, mid: -1.22, eye: 1.12, cabin: [-.36, .590, -.07], bonnet: [0, .60, -1.22], strut: [.36, .56], hang: .07, over: .82, up: .47, shade: -.27, seat: [0, 0, 0], rival: 'rival.bin', kin: 'R|', disc: [.2764, .1065], track: .79, tuck: .01, back: [1.04, 1.04, 1.16] }, // mid and eye: how it stands on show. strut: how far the wheels can travel. rival: the lighter copy that the others drive. disc: how big the turning part of its wheel is, and how far out
  Tor: { c: TOR, file: 'tor.bin', size: 1.8e6, key: 'T|', skin: /^(body|glass)/, mid: -1.32, eye: 1.25, cabin: [.372, .660, .50], bonnet: [0, .66, -1.02], strut: [.50, .73], hang: .09, over: 1.1, up: .63, shade: .18, seat: [0, .166, -.732], rival: 'tor-rival.bin', kin: 'Q|', disc: [.2645, .0950], track: .782, tuck: 0, back: [1, 1, 1], paint: 'Black', dials: { tilt: 14, rev: [.7745, .965, -.285], mph: [.7745, .965, -.462], len: .060, max: 8000 } }, // you sit on the right in this one

  Merlin: { c: MERLIN, file: 'merlin.bin', size: 1.7e6, key: 'M|', skin: /^(body|glass)/, mid: -1.36, eye: 1.10, cabin: [.356, .640, .335], bonnet: [0, .62, -.80], strut: [.42, .60], hang: .08, over: .86, up: .50, shade: .20, seat: [.055, .100, -.716], rival: 'merlin-rival.bin', kin: 'N|', disc: [.1770, .0805], track: .7195, tuck: 0, back: [1, 1, 1], paint: 'Chalk', own: true, thin: true, flaps: true, rake: [.8829, .4695, 0], dials: { tilt: 6.84, rev: [.6994, .8272, -.360], len: .050, max: 10000 } }, // own: it wears its own paint (Works in mats) and stripes, and paint is only the nearest colour for the map. thin: its panels are seen from both sides, under the arches and on the mudflaps. flaps: it has mudflaps that swing. rake: the axle of the steering wheel
  Crag: { /* wide: how much room it needs on show */ c: CRAG, file: 'crag.bin', size: 2.9e6, key: 'C|', skin: /^(body|glass)/, mid: -1.60, eye: 1.32, wide: 5.6, cabin: [.385, .815, .20], bonnet: [0, .82, -1.10], strut: [.49, .77], hang: .10, over: 1.28, up: .64, shade: .29, seat: [.057, .445, -.745], rival: 'crag-rival.bin', kin: 'G|', disc: [.2440, .1050], track: .727, tuck: 0, back: [1, 1, 1], paint: 'Chalk', dot: '#a5803c', own: true, thin: true, one: /^(Cab|Lamp|LED|Trim|Silver|Tail|Light|Reflector|Blue|Lit|White)/, low: /^(Dusty|Cast) satin/, rake: [.9135, .4067, 0], dials: { tilt: 16.7, rev: [.7990, 1.277, -.279], mph: [.7990, 1.277, -.491], len: .053, max: 6000, top: 120 } } };
const colour = () => RIDES[S.car].paint || S.paint, parse = async b => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await b, ''), quiet = p => { p.catch(() => { }); return p; }, json = f => quiet(fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); }));
const got = {}, carGlb = (k, seen) => got[k] ||= quiet(parse(quiet(unpack(RIDES[k].file, seen))).catch(e => { delete got[k]; throw e; }));
const others = {}, rivalGlb = k => others[k] ||= quiet(parse(quiet(unpack(RIDES[k].rival))).catch(e => { delete others[k]; throw e; }));
const MIX = ['Sport', 'Tor', 'Merlin', 'Crag', 'Merlin', 'Tor', 'Sport'], fields = () => XMAS.on ? rivalGlb('Sport').then(g => ({ Sport: g })) : Promise.all(Object.keys(RIDES).map(async k => [k, await (k === S.car ? rivalGlb(k) : rivalGlb(k).catch(() => null))])).then(L => Object.fromEntries(L.filter(q => q[1]))); // what each of the seven rivals drives. If one of the cars can't be had, its drivers take the same car as you
rivalGlb(S.car);
const mine = carGlb(S.car, n => { if (!show) front.progress('Loading the car, ' + (n / 1e6).toFixed(1) + ' MB', Math.min(.4, n / RIDES[S.car].size * .4)); }), panelFile = Promise.all([json('panels.json'), json('tor-panels.json'), json('merlin-panels.json'), json('crag-panels.json')]).then(L => Object.assign({}, ...L)), manFile = quiet(fetch('driver.glb').then(r => { if (!r.ok) throw new Error('driver.glb'); return r.arrayBuffer(); })); quiet(panelFile);
let show = null; // the car on show at the front of the game
const kind0 = S.car, shown0 = mine.then(glb => { show = makeShowroom($('show'), touch); show.car(kind0, glb, RIDES[kind0]); show.paint(RIDES[kind0].paint || S.paint); show.screen(front.at); front.onScreen = at => show?.screen(at); }); shown0.catch(e => { console.error(e); front.fail(); });
let switching = 0, switched = false; front.onCar = async k => { // another car chosen: show it as soon as it is here, and once the game is built, put it on the road too
  const id = ++switching, was = worn?.k || kind0; S.car = k; front.wait(true); try { await shown0; const glb = await carGlb(k); if (id !== switching) return; show?.car(k, glb, RIDES[k]); show?.paint(colour()); if (switched) await deck(k); if (document.body.dataset.ready) await wear(k); } catch (e) { console.error(e); if (id === switching) { front.wait(false); $('fSum').textContent = 'That car did not load. Try again.'; if (was !== k) { switching++; front.ride(was); } } return; } if (id === switching) front.wait(false); };
let worn = null; // the outfit your car has on: its model, materials, dials and wheels. Declared here because the choice can come first
S.route = await front.picked; XMAS.on = front.mode === 'xmas'; if (next?.get('go') === 'shot') S.weather = next.get('weather') || 'Clear'; GROUND.snow = XMAS.on || S.weather === 'Snow'; const layFile = XMAS.on ? json('xmas-wrap.json') : null, deck = async k => { if (!XMAS.on) return; const l = (await layFile)[k]; show?.lights(k, () => wrapped(l.strands, { show: true }, l.clips)); }; if (XMAS.on) { OPTS.level[0] = 'Santa’s driving'; S.players = '1'; } front.progress('Loading the course', .4); await shown0; await deck(S.car); // nothing heavy starts until a course is chosen, so the title, the map and the car stay smooth
const OPEN = oneWay(), HERE = fileFor(), RING = S.route === 'Grand loop', KEPT = HERE.course.plain && COURSES[S.route].best[0], land = await loadLand('roads.bin').then(l => cut(l, HERE)).catch(e => { front.fail(); throw e; });
const ways = [makeTrack(land)]; if (HERE.course.low) ways.push(reverse(ways[0], HERE.course.low)); const trk = { ...ways[0] }, car = new Car((x, z, o) => trk.ground(x, z, o), RIDES[S.car].c), audio = makeAudio();
switched = true; let xmas = null; const pack = makePack(trk, car, XMAS.on ? [['Santa', 'Red']] : undefined), film = makeFilm(trk, trk.H, (x, z, r) => world.treeNear(x, z, r));
const R = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
let duo = null; const lens = makeLens(R), scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .25, 30000);
// Picture settings. px is the most pixels drawn in a frame, whatever the size of the window or the screen; view is how far the plants and full trees reach
const LOOK = { Low: { px: .62e6, q: 0, view: 0, msaa: 2 }, Medium: { px: 1.15e6, q: 1, view: 1, msaa: 4 }, High: { px: 2.6e6, q: 2, view: 2, msaa: 4 } }, VIEW = [[45, 110, 9], [85, 120, 9], [130, 230, 30]];
const look = { px: 0, max: 0, min: .5e6, view: 1, calm: 0, tries: 0, grew: 0 }; let pr = 1;
function setLook() { const L = LOOK[S.picture]; look.auto = !L; look.max = L ? L.px : touch ? 1.6e6 : 2.1e6; look.px = L ? L.px : touch ? 1.6e6 : 1.35e6; look.view = L ? L.view : touch ? 1 : 2; look.top = look.view; look.calm = look.tries = look.grew = 0; look.trial = null; lens.q = L ? L.q : 2; look.msaa = L ? L.msaa : 4; lens.msaa(look.msaa); if (world) world.lean = look.view === 0; fit(); }
function fit() { pr = Math.min(devicePixelRatio || 1, touch ? 1.6 : 2, Math.sqrt(look.px / Math.max(1, innerWidth * innerHeight))); R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); steerHome(); if (duo?.live) duo.size(); }

// ---------------------------------------------------------------- load
const step = (msg, v) => { front.progress(msg, v); return new Promise(r => setTimeout(r, 16)); };
const rig = new T.Group(); scene.add(rig); let parts = {}, mats = {}, model, world, cluster, rivals, man;
const closet = {}; // the cars, once each has been driven
function outfit(k, glb) { // everything about your car that you can see, made once for each kind
  const r = RIDES[k], w = closet[k] = { k, r, c: r.c, parts: parts = {}, mats: mats = {}, model: model = new T.Group() }; model.rotation.y = -Math.PI / 2; model.position.set(0, -r.c.cg, -r.c.L * (1 - r.c.front)); rig.add(model);
  model.add(glb.scene); for (const o of [...glb.scene.children]) parts[o.name] = o;
  glb.scene.traverse(o => { if (!o.isMesh) return; const m = o.material, g = o.parent.name; if (!mats[m.name] && m.name !== 'Paint' && !m.vertexColors && m.metalness < .5) { const l = Math.max(m.color.r, m.color.g, m.color.b); if (l > .4) m.color.multiplyScalar((m.name === 'Plate white' ? .2 : .4) / l); } mats[m.name] = m; m.side = /lens|glass/i.test(m.name) || r.one?.test(m.name) ? T.FrontSide : T.DoubleSide; if (m.transparent) { m.depthWrite = false; m.envMapIntensity = 1.2; o.renderOrder = 2; } if (/Headlight lens/.test(m.name)) { o.renderOrder = 3; m.envMapIntensity = .5; }
    if (g === 'shadow') { o.castShadow = true; o.material = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }); return; } o.castShadow = /Tyre rubber|Wheel dark/.test(m.name); if (/Paint|satin|gloss/.test(m.name) || g === 'interior' || g === 'steer') o.receiveShadow = true; });
  for (const k in parts) if (/wheel|caliper/.test(k)) parts[k].rotation.order = 'YZX';
  if (r.own) { mats.Works = mats.Paint; mats.Works.envMapIntensity = 1.25; delete mats.Paint; } else { Object.assign(mats.Paint, { clearcoat: undefined }); mats.Paint = swapPaint(glb.scene); }
  if (mats['Lamp bowl']) { const m = mats['Lamp bowl']; m.emissive.set('#ffe9bd'); m.emissiveMap = m.map; m.emissiveIntensity = 0; } // spotlights that light up at night, see pose()
  if (k === 'Sport') { fitSeat(parts.interior); w.shape = () => rivals.shape('Sport', 1); } else w.shape = () => { const L = []; model.updateMatrixWorld(true); const inv = new T.Matrix4().copy(model.matrixWorld).invert(); glb.scene.getObjectByName('shadow').traverse(o => { if (!o.isMesh) return; const g = o.geometry.attributes.normal ? o.geometry : o.geometry.clone(); if (g !== o.geometry) g.computeVertexNormals(); L.push([g, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)]); }); return L; };
  if (r.flaps) { /* the flaps that move, and none in the shape that casts the shadow, or a stiff one would shade them */ w.flaps = makeFlaps(); model.updateMatrixWorld(true); const inv = new T.Matrix4().copy(model.matrixWorld).invert(), on = new Set(); glb.scene.traverse(o => { if (o.isMesh && o.parent.name === 'body' && /^(Black satin plastic|Livery)$/.test(o.material.name) && markFlaps(o.geometry, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))) on.add(o.material); else if (o.isMesh && o.parent.name === 'shadow') cutFlaps(o.geometry, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)); }); for (const m of on) flappy(m, w.flaps.u); }
  if (r.low) { const g = w.low = new T.Group(); parts.body.add(g); for (const o of [...parts.body.children]) if (o.isMesh && r.low.test(o.material.name)) g.add(o); } // the running gear: not drawn from the driver's seat, where it can't be seen
  r.dials ? makeNeedles(r.dials) : makeCluster(); makeWheelBlur(); Object.assign(w, { cluster, blur }); return w;
}
async function wear(k) { // change cars. Only ever before a race, from the first screens
  const [glb, rg] = await Promise.all([carGlb(k), fields()]), r = RIDES[k]; if (S.car !== k || worn?.k === k) return; if (worn) rig.remove(worn.model); const w = worn = closet[k] || outfit(k, glb); w.rg = rg; ({ parts, mats, model, cluster, blur } = w); rig.add(model); man.near.position.set(...r.seat); model.add(man.near); if (!damage) return; // the rest is finished off by load()
  finish(); if (setRoute.k !== undefined) wetRoad(true); toGrid(); applyOpts(); R.compile(scene, cam); redraw = true;
}
function finish() { const w = worn; car.fit(w.c); field(w); hurtMine(w); xmas?.wear(w); drama.wear(w); ghost.wear(w); model.traverse(o => { if (o.material) keep(o.material); }); } // keep: the lens must not smear your own car
function field(w) { // the seven others
  rivals ||= makeRivals(scene, { geo: fx.blob.geometry, mat: fx.blob.material }, damage); for (const k in w.rg) if (!rivals.has(k)) rivals.kind(k, w.rg[k], rivalDisc(w.rg[k], RIDES[k]), RIDES[k].c, RIDES[k]); if (XMAS.on && rivals.list.length) return; cast(); if (XMAS.on) xmas.dress(rivals.list[0]);
}
function cast() { // who drives what. A second player has the same car as the first, so that it is fair
  if (!rivals) return; const kind = (e, i) => XMAS.on ? 'Sport' : e.human || !rivals.has(MIX[i]) ? worn.k : MIX[i]; rivals.cast(pack.cars.map((e, i) => { const k = kind(e, i); pack.seat(e, RIDES[k].c, XMAS.on ? null : EVEN[worn.k][k]); return [e, k]; }));
}
// sheep and birds. Fetched only if they are wanted. If the files cannot be had, the game goes on without them
let wild = null, herd = null; const fetchHerd = () => herd ||= loadBeasts('', touch).catch(e => { console.warn('No animals', e); return herd = null; }); if (S.animals !== 'Off') fetchHerd();
async function animals() { const on = S.animals !== 'Off'; if (on && !wild && world) { const beasts = await fetchHerd(); if (beasts && !wild) { wild = makeWildlife({ scene, H: (x, z) => world.H(x, z), trk: ways[0], land, beasts, touch, bare: world.bare }); redraw = true; } } wild?.show(S.animals !== 'Off'); }
const seenBy = () => [pack.me, ...pack.cars.filter(e => e.human || e.out !== 3)].map(({ car: c, human }, i) => ({ you: i === 0 || duo.live && human, x: c.p[0], y: c.p[1], z: c.p[2], vx: c.v[0], vz: c.v[2], speed: Math.hypot(c.v[0], c.v[2]) })); // every car the animals should mind
async function load() {
  man = makeMan(await parse(manFile)); while (!worn) await wear(S.car);
  await step('Building the road', .45); world = await makeWorld(R, scene, ways[0], v => step(v < .5 ? 'Shaping the hills' : v < .7 ? 'Building stone walls' : v < .8 ? 'Planting trees' : 'Growing the heather', .45 + v * .5), land);
  drone = film.drone = makeDrone({ trk, H: (x, z) => world.H(x, z), solid: (x, z) => world.solid(x, z), trees: () => world.trees.all, cars: () => pack.all, air: () => clamp(LK.rain * .35 + LK.storm * .65, 0, 1), sun: () => [SUN, clamp((LK.sunI - 1) / 3, 0, 1)] });
  sky = film.sky = makeSky({ scene, H: (x, z) => world.H(x, z), road: ways[0], wooded: (x, z, r) => world.treeNear(x, z, r) }); makeFx(); makeHurt(await panelFile);
  fire = makeFire({ scene, H: (x, z) => world.H(x, z), touch }); drama = makeDrama({ fire, sky, pack, rivals: () => rivals, audio, film, car, cam, lap, race, shake: v => { if (!film.on) shake = Math.min(1.8, Math.max(shake, v)); }, say, playing: () => state === 'drive', climb: () => setRoute.k }); moments = makeMoments({ scene, H: (x, z) => world.H(x, z), trk, fire, touch, course: OPEN ? 'Moor crossing' : RING ? 'Grand loop' : KEPT ? '' : 'Moor start', on: () => !setRoute.k }); audio.craft(moments.flown); if (moments.fw) { moments.fw.onBurst = (p, c, k) => audio.bang(...ear(p), k); moments.fw.onFire = p => audio.rocket(...ear(p)); } makeExtras(); if (XMAS.on) xmas = makeXmas({ scene, trk, pack, lay: await layFile, touch }); else if (GROUND.snow) drifts = makeDrifts(); finish(); setLook(); applyOpts(); toGrid();
  await animals(); await step('Warming up', .97); R.compile(scene, cam); lens.warm();
  if (worn.k !== S.car) await wear(S.car); // changed your mind while the course was loading
  document.body.dataset.ready = 1; { const b = $('fMode'); b.hidden = !XMAS.on; if (XMAS.on) $('fRace').textContent = 'Chase Santa'; front.onMode = () => { front.mode = XMAS.on ? '' : 'xmas'; again('garage'); }; } front.onRace = () => leave(() => { S.players = '1'; begin(); }); front.onTwo = () => leave(() => { S.players = '2'; begin(); }); front.onParty = gather; $('fParty').hidden = handheld; /* this screen is a phone itself */ front.onBattle = () => { toGrid(); about(); helpText(); }; front.onMap = pickCourse; about(); front.onWatch = () => leave(() => { watch(); caption([0, 'Peak Drift', '']); });
  if (S.players === 'party' && /^(race|party)$/.test(next?.get('go'))) { front.ready(); gather(); } else if (next?.get('go') === 'race') front.onRace(); else if (next?.get('go') === 'watch') front.onWatch(); else if (next?.get('go') === 'shot') leave(() => reopen(near, next)); else front.ready();
}
const crowd = () => S.players === 'party' ? Math.max(1, party?.count() || 0) : +S.players, regroup = () => duo.n !== crowd() || !!duo.party !== (S.players === 'party' && !!party); // how many are to play, and whether the cars on the grid are for someone else
const begin = () => { if (race.phase !== 'ready' || S.players === 'party' || regroup()) toGrid(); start(); };
let party = null, lobby = null; // the players who have joined with phones and controllers
async function gather() { // the screen where they join
  S.players = 'party'; if (elsewhere('party')) return; const m = await import('./lobby.js'); party ||= makeParty({ tell: () => ({ battle: BATTLE(), stage: front.at === 'party' ? 'join' : lap.done ? 'end' : 'race' }) }); party.colour = n => tint(duo.of(n)); party.race(0);
  lobby = m.lobby({ party, front, battle: BATTLE(), go: () => { lobby.close(); lobby = null; leave(() => { S.players = 'party'; begin(); }); }, back: () => { lobby.close(); lobby = null; S.players = '1'; front.up(); applyOpts(); about(); } }); party.open();
}
function leave(go) { if (worn.k !== S.car) return; front.close(); applyOpts(); show?.close(); show = null; go(); } // from the car on show into the game
let moments = null, damage = null, sky = null, fire = null, drama = null, crash = null, replay = null, ghost = null, arms = null; const BATTLE = () => front.mode === 'battle'; // rockets and bashing
function makeExtras() { // big crashes, falling trees and lamp posts, the guns, the ghost car and the replay
  const hearAt = p => duo.live ? [Math.min(...duo.cams.slice(0, duo.n).map(c => c.position.distanceTo(v1.set(...p)))), 0] : ear(p), num = e => pack.all.indexOf(e), ear = p => { const e = cam.matrixWorld.elements, x = p[0] - cam.position.x, y = p[1] - cam.position.y, z = p[2] - cam.position.z, d = Math.hypot(x, y, z) || 1; return [d, (x * e[0] + y * e[1] + z * e[2]) / d]; };
  storm = makeStorm({ scene, H: (x, z) => world.H(x, z), audio, ear: hearAt, shake: v => { if (!film.on) shake = Math.max(shake, v); } });
  crash = makeCrash({ pack, trk, fire, damage,
    onBoom: e => { replay.note('boom', num(e)); audio.hit(9); if (e === pack.me) { if (!duo.live && (!arms.on || state === 'drive')) slow = arms.on ? .7 : 1.1; navigator.vibrate?.([120, 40, 200]); glide = null; if (film.on) { film.look = { kind: 'drone', o: { len: 5 } }; film.next(); } } else if (!arms.on && !e.human && state === 'drive' && !film.on) say(e.name + ' has crashed out', 1.8); },
    onBack: e => { replay.note('back', num(e)); if (e === pack.me) { man.reset(); snap = duo.P[0].snap = true; clearSkid(); hand = film.on || lap.self ? 0 : 1; lap.idle = 0; } else if (e.human) duo.P[e.seat].snap = true; else { e.off = e.stuck = 0; e.jump = 1; } arms.back(e); } });
  arms = makeBattle({ scene, trk, pack, fire, audio, crash, note: (...a) => replay.note(...a), ear: hearAt, watching: e => e === pack.me && (film.on || G.auto),
    onWreck: (e, by) => { if (film.on || state !== 'drive') return; for (const [k, p] of (duo.live ? duo.all() : [pack.me]).entries()) { if (e === p) say2(k, by ? `${by === pack.me && !duo.on ? 'You' : by.name} wrecked you` : 'You wrecked the car', 2.4); else if (by === p) { say2(k, `You wrecked ${e.name}`, 2); audio.beep(980, .09, .14); } } },
    onHurt: (e, n) => { if (e === pack.me && state === 'drive' && !film.on && !duo.live) { sting = Math.min(1, sting + n * .05); if (n > 6) shake = Math.min(1.8, shake + n * .03); navigator.vibrate?.(n > 10 ? 50 : 12); } },
    onShot: (e, o, hit) => { if (film.on || state !== 'drive') return; say2(duo.live ? e.seat || 0 : 0, (hit ? 'Hit ' : 'Missed ') + (o === pack.me && !duo.on ? 'yourself' : o.name), 1.4); if (hit) audio.beep(880, .08, .14); },
    onTake: e => { if (!film.on && state === 'drive') { audio.beep(660, .07, .16); audio.beep(990, .10, .12); } } });
  replay = makeReplay({ pack, trk, damage, trees: world.trees, posts: world.posts, crash, fire, arms: () => arms }); ghost = makeGhost({ scene });
  for (const e of pack.all) e.car.fell = (t, x, z, v) => { (t.post ? world.posts : world.trees).fall(t.id, x, z, v); replay.note(t.post ? 'post' : 'tree', t.id, x, z, v); };
  world.trees.onFall = (t, v) => { const y = world.H(t.x, t.z), [d, pan] = ear([t.x, y, t.z]); audio.tree?.(d, pan, clamp(t.h / 12, 0, 1)); for (let i = 0; i < 5; i++) emit([t.x, y + .3, t.z], [t.dx * v * .15 + Math.random() * 2 - 1, .8 + Math.random(), t.dz * v * .15 + Math.random() * 2 - 1], .7, 1.4, 1, .22); };
  world.posts.onFall = (t, v) => { const y = world.H(t.x, t.z), [d, pan] = ear([t.x, y, t.z]), k = Math.min(1, v / 25), to = [t.dx * v * .6, 1.5, t.dz * v * .6]; audio.post?.(d, pan, .5 + .5 * k); fire.spark([t.x, y + .25, t.z], to, 8 + 14 * k | 0, 1.3); if (LK.street > .01) { fire.spark([t.x + t.nx * 1.3, y + 5.6, t.z + t.nz * 1.3], [0, .5, 0], 16, 1.3); } for (let i = 0; i < 3; i++) emit([t.x, y + .2, t.z], [t.dx * v * .12 + Math.random() - .5, .6 + Math.random(), t.dz * v * .12 + Math.random() - .5], .5, 1, 1, .16); };
  world.posts.onLand = (t, w) => { const [x, z] = [t.x + t.dx * 3, t.z + t.dz * 3], y = world.H(x, z), [d, pan] = ear([x, y, z]); if (w > .3) audio.post?.(d, pan, Math.min(.8, w * .22), true); if (!t.n) for (let i = 2; i < 6; i++) { const x = t.x + t.dx * i, z = t.z + t.dz * i; emit([x, world.H(x, z) + .15, z], [Math.random() - .5, .4, Math.random() - .5], .5, .9, 1, .12); } };
  world.trees.onLand = t => { if (t.n) return; for (let i = 1; i < 5; i++) { const x = t.x + t.dx * t.h * i * .2, z = t.z + t.dz * t.h * i * .2; emit([x, world.H(x, z) + .3, z], [Math.random() * 3 - 1.5, .7, Math.random() * 3 - 1.5], .9, 1.6, 1, .20); } };
}
const seen = { rub: new Map() };
function jot(dt) { // what the replay needs to know about this moment
  if (race.phase !== 'go' || replay.on) return; pack.all.forEach((e, k) => { const c = e.car; if (c.blows?.length) replay.note('hit', k, c.blows.map(b => [b[0], b[1], b[2]])); if (c.rub && pack.t - (seen.rub.get(k) ?? -1) > .09) { seen.rub.set(k, pack.t); replay.note('rub', k, c.rub.slice()); } }); replay.rec(dt);
}
function makeHurt(table) { // your own car's bodywork, ready to be bent
  damage = makeDamage({ table }); makeHurt.table = table; for (const e of pack.all) e.car.solid = (x, z) => { const l = world.solid(x, z), w = sky.wreck; return w && Math.hypot(x - w[0], z - w[1]) < 12 ? [...(l || []), w] : l; };
  damage.hit = (c, v) => { if ((c === car || duo.live && duo.all().some(e => e.car === c)) && state === 'drive') audio.hit(Math.min(9, v + 2)); };
}
function hurtMine(w) {
  if (w.hurt) { damage.wear(w.hurt); return; } const table = makeHurt.table; model.updateMatrixWorld(true); const inv = new T.Matrix4().copy(model.matrixWorld).invert(), skin = [], u = {};
  model.traverse(o => { if (!o.isMesh || !w.r.skin.test(o.name)) return; const key = w.r.key + o.material.name; if (!table[key]) return; const glass = /glass|lens/i.test(o.material.name); skin.push({ mesh: { get geometry() { return o.geometry; }, set geometry(g) { o.geometry = g; }, matrix: new T.Matrix4().multiplyMatrices(inv, o.matrixWorld), material: o.material, renderOrder: o.renderOrder, receiveShadow: o.receiveShadow }, key, soft: glass ? .35 : 1 }); });
  hurtable(mats.Paint || mats.Works, 'paint', u); if (mats.Livery) hurtable(mats.Livery, 'paint', u); for (const k in mats) if (/ glass$|lens$/i.test(k)) hurtable(mats[k], 'glass'); else if (/LED white|Lamp bowl|Light bar|Reflector/.test(k)) hurtable(mats[k], 'lamp'); else if (/Black gloss|Black satin/.test(k)) hurtable(mats[k], 'plain');
  damage.prime(w.hurt = damage.add(car, model, skin, { u, still: keep })); damage.wear(w.hurt);
}
// The first loop, the one-way course and the long loop are separate worlds, and a phone only has room for one, so changing between them loads the game again
const again = go => { store.set('set', S); location.hash = new URLSearchParams({ route: S.route, players: S.players, go, mode: front.mode }); location.reload(); return true; }, thaw = () => !XMAS.on && (S.weather === 'Snow') !== GROUND.snow, elsewhere = go => (fileFor() !== HERE || thaw()) && again(go); // thaw: snow has been chosen or given up, and the country has to be built again for that
function pickCourse() { front.map(k => { S.route = k; store.set('set', S); if (elsewhere('garage')) return; front.done(); applyOpts(); }); } // the map, opened from the first screen
// A wet road: less grip for every car, and a lower speed to aim for on the guide line and for the rivals, who brake sooner too
function wetRoad(now) { const w = LK.wet; if (!now && Math.abs(w - (wetRoad.w || 0)) < .02 && (w || !wetRoad.w)) return; wetRoad.w = ROAD.wet = w; const g = wetGrip(24); trk.lineV = pacing(trk, g * car.c.pace); const L = new Map(); for (const e of pack.cars) { const v = e.trust && !e.human && g * e.car.c.pace * e.trust; if (v && !L.has(v)) L.set(v, pacing(trk, v)); e.car.lineV = v ? L.get(v) : null; } }
function setRoute() { if (fileFor() !== HERE) return; const k = S.route === 'Hill climb' ? 1 : 0; if (setRoute.k === k) return; setRoute.k = k; Object.assign(trk, ways[k]); wetRoad(true); film.route(k); world?.route?.(k); }
function swapPaint(root) { const m = new T.MeshPhysicalMaterial({ name: 'Paint', clearcoat: 1, clearcoatRoughness: .025, envMapIntensity: 1.25, side: T.DoubleSide }); root.traverse(o => { if (o.isMesh && o.material.name === 'Paint') o.material = m; }); return m; }

// ---------------------------------------------------------------- live instrument cluster in the cabin
function makeCluster() {
  const c = document.createElement('canvas'); c.width = 688; c.height = 200; const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(.344, .1), new T.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false })), nx = .9517, ny = .307; const X = new T.Vector3(0, 0, -1), N = new T.Vector3(nx, ny, 0), Y = new T.Vector3().crossVectors(N, X); m.matrixAutoUpdate = false; m.matrix.makeBasis(X, Y, N); m.matrix.setPosition(.838 + nx * .0035, .862 + ny * .0035, .36); model.add(m); cluster = { m, c, g: c.getContext('2d'), tx, t: 0 };
}
function makeNeedles(d) { // the other cars have real dials, so only the needles move
  const g = new T.Group(), s = Math.sin(d.tilt * Math.PI / 180), c = Math.cos(d.tilt * Math.PI / 180), k = d.len / .06, red = new T.MeshBasicMaterial({ color: '#ff5a2a', toneMapped: false }), dark = new T.MeshStandardMaterial({ color: '#0b0b0c', roughness: .3 });
  const one = at => { if (!at) return null; const o = new T.Group(), n = new T.Group(); o.matrixAutoUpdate = false; o.matrix.makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(-s, c, 0), new T.Vector3(c, s, 0)); o.matrix.setPosition(...at); const a = new T.Mesh(new T.PlaneGeometry(d.len, .0030 * k), red), b = new T.Mesh(new T.CircleGeometry(.0085 * k, 20), dark); a.position.x = d.len / 3; b.position.z = .0015; n.add(a); o.add(n, b); g.add(o); return n; };
  model.add(g); cluster = { m: g, rev: one(d.rev), mph: one(d.mph), max: d.max, top: d.top || 160, t: 0 };
}
function drawCluster() {
  if (cluster.rev) { const to = (n, v) => { n.rotation.z = (225 - 270 * clamp(v, 0, 1)) * Math.PI / 180; }; to(cluster.rev, car.rpm / cluster.max); if (cluster.mph) to(cluster.mph, Math.abs(car.vf) * 2.23694 / cluster.top); return; } // revs in thousands, speed in miles an hour
  const { g, tx } = cluster, k = 2000; g.clearRect(0, 0, 688, 200); g.textAlign = 'center'; g.textBaseline = 'middle';
  const dial = (off, r, v, n) => { const x = 344 + off * k, y = 100, R0 = r * k; g.strokeStyle = '#e9eef0'; for (let i = 0; i <= n; i++) { const a = (225 - 270 * i / n) * Math.PI / 180; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(a) * R0 * .82, y - Math.sin(a) * R0 * .82); g.lineTo(x + Math.cos(a) * R0 * .94, y - Math.sin(a) * R0 * .94); g.stroke(); } const a = (225 - 270 * clamp(v, 0, 1)) * Math.PI / 180; g.strokeStyle = '#ff3b2f'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * R0 * .8, y - Math.sin(a) * R0 * .8); g.stroke(); return [x, y, R0]; };
  dial(-.13, .03, .55, 4); dial(.13, .03, .72, 4); dial(.07, .038, clamp(car.boost, 0, 1) * .8, 8); { const [x, y, r] = [344 - .07 * k, 100, 76]; g.fillStyle = '#e9eef0'; g.font = '600 52px Saira,Arial'; g.fillText(Math.round(Math.abs(car.vf) * 3.6), x, y - 4); g.font = '500 17px Saira,Arial'; g.fillText('km/h', x, y + 32); }
  const [x, y, r] = dial(0, .046, car.rpm / 8000, 16); g.fillStyle = '#e9eef0'; g.font = '600 15px Saira,Arial'; for (let i = 0; i <= 8; i++) { const a = (225 - 270 * i / 8) * Math.PI / 180; g.fillText(i, x + Math.cos(a) * r * .66, y - Math.sin(a) * r * .66); } g.fillStyle = '#4fe08a'; g.font = '700 28px Saira,Arial'; g.fillText(gearName(), x, y + 48); tx.needsUpdate = true;
}
const gearName = () => car.gear < 0 ? 'R' : S.gearbox === 'Auto' && state !== 'drive' ? 'D' : String(car.gear);

// ---------------------------------------------------------------- skid marks, smoke, racing line, contact shadow
let fx;
function makeFx() {
  const NQ = 1500, pos = new Float32Array(NQ * 12), al = new Float32Array(NQ * 4), idx = []; for (let i = 0; i < NQ; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('a', new T.BufferAttribute(al, 1).setUsage(T.DynamicDrawUsage)); g.setIndex(idx);
  const skid = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(.012,.012,.013,v);}' })); skid.frustumCulled = false; scene.add(skid);
  const NP = 140, pp = new Float32Array(NP * 3), pd = new Float32Array(NP * 4), pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('d', new T.BufferAttribute(pd, 4));
  const puff = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: share({ h: { value: 600 } }), vertexShader: 'attribute vec4 d;varying vec4 v;uniform float h;void main(){v=d;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=d.x*h*projectionMatrix[1][1]/max(.5,-m.z);}', fragmentShader: LKU + 'varying vec4 v;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;float a=smoothstep(1.,.1,r)*v.y;if(a<.004)discard;vec3 c=mix(vec3(.36,.34,.33),vec3(' + (GROUND.snow ? '1.25,1.32,1.45' : '.17,.13,.09') + '),v.z)*uLK[3].w;gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' })); puff.frustumCulled = false; puff.renderOrder = 4; scene.add(puff);
  const P = Array.from({ length: NP }, () => ({ t: 1, l: 1, p: [0, -99, 0], v: [0, 0, 0], k: 0, a: 0 }));
  const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute([-.85, 0, .75, 0, 0, -.85, .85, 0, .75, 0, 0, 0], 3)); ag.setIndex([0, 3, 1, 3, 2, 1]);
  const line = new T.InstancedMesh(ag, new T.MeshBasicMaterial({ transparent: true, opacity: .6, side: T.DoubleSide, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 60); line.frustumCulled = false; line.setColorAt(0, new T.Color()); scene.add(line);
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const q = c.getContext('2d'), im = q.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const dx = Math.max(0, Math.abs(x - 63.5) / 64 * 1.25 - .88), dy = Math.max(0, Math.abs(y - 127.5) / 128 * 2.75 - 2.2), d = Math.hypot(dx, dy) / .42; im.data[(y * 128 + x) * 4 + 3] = 255 * Math.pow(clamp(1 - d, 0, 1), 1.6); } q.putImageData(im, 0, 0);
  const blob = new T.Mesh(new T.PlaneGeometry(2.5, 5.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); blob.renderOrder = 1; scene.add(blob);
  fx = { skid, NQ, qi: 0, last: [[], [], [], []], puff, P, pi: 0, line, blob };
}
const V3 = () => new T.Vector3(), v1 = V3(), v2 = V3(), v3 = V3(), q1 = new T.Quaternion(), M1 = new T.Matrix4(), col = new T.Color();
// What the cars do to the snow in an ordinary race: powder behind the nearest few, and tracks behind them all. The Santa chase has its own
let drifts = null;
function makeDrifts() {
  const plume = makePlume(scene, touch ? 1.5 : 2.5), tracks = makeTracks(scene, touch ? 9000 : 16000);
  return { plume, tracks, reset() { plume.reset(); tracks.reset(); }, step(dt) { const own = duo.live ? duo.all() : [pack.me], far = e => Math.min(...own.map(o => Math.hypot(e.car.p[0] - o.car.p[0], e.car.p[2] - o.car.p[2]))), L = pack.all.filter(e => !own.includes(e) && e.out < 2 && !e.crashed).map(e => [far(e), e]).filter(q => q[0] < 160).sort((a, b) => a[0] - b[0]).map(q => q[1]), cars = [...own, ...L].map(e => e.car); plume.step(dt, cars.slice(0, 5)); tracks.step(cars); } };
}
function emit(p, v, size, life, k, a) { const e = fx.P[fx.pi = (fx.pi + 1) % fx.P.length]; e.t = 0; e.l = life; e.p = p; e.v = v; e.s = size; e.k = k; e.a = a; }
function effects(dt) {
  const pos = fx.skid.geometry.attributes.position, al = fx.skid.geometry.attributes.a; let dirty = false;
  for (const [n, { car }] of (duo.live ? duo.all() : [pack.me]).entries()) car.wh.forEach((w, i) => { const sp = Math.hypot(w.vx || 0, w.vy || 0), slide = Math.hypot(w.vy || 0, w.w * w.R - (w.vx || 0)), dirt = w.g.type > 1, s = !w.contact || GROUND.snow ? 0 : dirt ? clamp(sp / 9, 0, .55) : (1 - .75 * LK.wet) * clamp((w.slip - 1.0) * .75, 0, .8) * clamp(slide / 1.6, 0, 1); const marks = fx.last[n], L = marks[i];
    if (s > .03) { const hw = w.front ? .11 : .145, sx = car.m[0], sz = car.m[6], y = w.g.h + .012, c = [w.cx - sx * hw, y, w.cz - sz * hw, w.cx + sx * hw, y, w.cz + sz * hw, s]; if (!L) marks[i] = c; else if (Math.hypot(c[0] - L[0], c[2] - L[2]) > .34) { const q = fx.qi; pos.array.set(L.slice(0, 6), q * 12); pos.array.set(c.slice(0, 6), q * 12 + 6); al.array.set([L[6], L[6], s, s].map(x => x * (dirt ? .5 : .75)), q * 4); fx.qi = (q + 1) % fx.NQ; marks[i] = c; dirty = true; } }
    else marks[i] = null;
    if (w.contact && Math.random() < dt * 60 * .5) { if (dirt && sp > 5 && !GROUND.snow) emit([w.cx, w.g.h + .15, w.cz], [car.v[0] * .25 + Math.random() - .5, .7 + Math.random(), car.v[2] * .25 + Math.random() - .5], .55, 1.1, 1, clamp(sp / 40, .08, .34)); else if (!dirt && w.slip > 1.35 && slide > 3.2) emit([w.cx, w.g.h + .15, w.cz], [car.v[0] * .2 + (Math.random() - .5) * 1.4, .5 + Math.random() * .8, car.v[2] * .2 + (Math.random() - .5) * 1.4], .5, 1.5, 0, clamp((slide - 2) / 14, .05, .30) * (1 - .8 * LK.wet)); } });
  if (dirty) pos.needsUpdate = al.needsUpdate = true;
  const p = fx.puff.geometry.attributes.position, d = fx.puff.geometry.attributes.d; fx.P.forEach((e, i) => { e.t += dt / e.l; if (e.t < 1) { for (let k = 0; k < 3; k++) { e.p[k] += e.v[k] * dt; e.v[k] *= 1 - dt * 1.3; } p.setXYZ(i, ...e.p); d.setXYZW(i, e.s * (1 + e.t * 4.2), e.a * (1 - e.t) ** 1.4 * Math.min(1, e.t * 9), e.k, 0); } else { d.setXYZW(i, 0, 0, 0, 0); p.setXYZ(i, 0, -99, 0); } }); p.needsUpdate = d.needsUpdate = true;
  fx.puff.material.uniforms.h.value = innerHeight * pr * .5;
}
function drawLine(car = pack.me.car, done = lap.done) {
  const on = S.line === 'On' && state === 'drive' && !film.on && !done && race.phase === 'go'; fx.line.visible = on; if (!on) return; const i0 = Math.ceil((car.cg.i + 3) / 3) * 3;
  for (let k = 0; k < 60; k++) { const i = trk.ix(i0 + k * 3), a = trk.at(i, trk.line[i], .03), b = trk.at(i + 1, trk.line[trk.ix(i + 1)], .03); v1.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize(); v2.set(-trk.TZ[i], -trk.B[i], trk.TX[i]).normalize(); v3.crossVectors(v1, v2); M1.makeBasis(v2, v3, v1); const f = clamp((60 - k) / 20, 0, 1) * clamp(k / 2 + .4, 0, 1); M1.scale(v3.set(f, 1, f)); M1.setPosition(...a); fx.line.setMatrixAt(k, M1);
    const e = car.speed - trk.lineV[i]; col.setRGB(...(e > 4 ? [1, .07, .05] : e > -1.5 ? [1, .62, .05] : [.75, .95, 1])); fx.line.setColorAt(k, col); }
  fx.line.instanceMatrix.needsUpdate = fx.line.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- input
const inp = { x: 0, gas: 0, brake: 0, hand: 0, keys: {}, sx: 0, gasT: 0, brakeT: 0, handT: 0, padX: null, rocketT: 0 };
const home = { x: 0, y: 0 }, tch = { steer: null, ped: new Map() };
function steerHome() { const r = $('steer').getBoundingClientRect(); if (!r.width) return; home.x = Math.min(r.width * .5, 130); home.y = r.height - 62; moveTrack(home.x, home.y); }
function moveTrack(x, y) { $('track').style.left = x + 'px'; $('track').style.top = y + 'px'; }
const SPAN = 74;
$('steer').addEventListener('pointerdown', e => { if (tch.steer !== null) return; tch.steer = e.pointerId; $('steer').setPointerCapture(e.pointerId); const r = $('steer').getBoundingClientRect(), x = clamp(e.clientX - r.left, 98, Math.max(98, r.width - 60)); tch.ox = r.left + x; moveTrack(x, clamp(e.clientY - r.top, 36, r.height - 36)); inp.sx = clamp((e.clientX - tch.ox) / SPAN, -1, 1); });
$('steer').addEventListener('pointermove', e => { if (e.pointerId !== tch.steer) return; const d = e.clientX - tch.ox; if (Math.abs(d) > SPAN * 1.25) tch.ox += d - Math.sign(d) * SPAN * 1.25; inp.sx = clamp(d / SPAN, -1, 1); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('steer').addEventListener(n, e => { if (e.pointerId === tch.steer) { tch.steer = null; inp.sx = 0; moveTrack(home.x, home.y); } });
function pedal(e, up) { // sliding a thumb from one pedal to the other works, and the higher the press the harder the pedal
  if (up) tch.ped.delete(e.pointerId); else { const a = $('gas').getBoundingClientRect(), b = $('brake').getBoundingClientRect(), k = e.clientX > (a.left + b.right) / 2 ? 'gas' : 'brake', r = k === 'gas' ? a : b, up = BATTLE() && k === 'gas' && e.clientY < r.top - 4; if (up && !tch.ped.get(e.pointerId)?.[2]) inp.rocketT = 1; tch.ped.set(e.pointerId, [k, clamp(.35 + (r.bottom - e.clientY) / r.height * .95, .35, 1), up]); } // in battle the rocket is above the gas. A thumb on it still holds the gas down, unless another is braking
  inp.gasT = inp.brakeT = 0; const stop = [...tch.ped.values()].some(q => q[0] === 'brake'); for (const [k, v, up] of tch.ped.values()) { if (up && stop) continue; k === 'gas' ? inp.gasT = Math.max(inp.gasT, v) : inp.brakeT = Math.max(inp.brakeT, v); } }
$('pedals').addEventListener('pointerdown', e => { $('pedals').setPointerCapture(e.pointerId); pedal(e); }); $('pedals').addEventListener('pointermove', e => tch.ped.has(e.pointerId) && pedal(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('pedals').addEventListener(n, e => pedal(e, 1));
$('hand').addEventListener('pointerdown', () => inp.handT = 1); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('hand').addEventListener(n, () => inp.handT = 0);
$('up').addEventListener('pointerdown', () => car.shift(1)); $('dn').addEventListener('pointerdown', () => car.shift(-1));
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.repeat || front.on) return; const k = e.code; inp.keys[k] = 1; if (duo.live && state === 'drive') { e.preventDefault(); if (duo.party && !/^(KeyC|KeyP|Escape)$/.test(k)) return; if (k === 'KeyC') S.cam = S.cam ? 0 : 1; else if (k === 'KeyR') rescue(); else if (k === 'KeyE') car.shift(1); else if (k === 'KeyQ') car.shift(-1); else if (k === 'Escape' || k === 'KeyP') pause(); else duo.key(k); return; } if (/Arrow|Space/.test(k) && state === 'drive') e.preventDefault(); if (state === 'replay') { if (k === 'Space' || k === 'KeyP') { e.preventDefault(); $('rpP').click(); } if (k === 'Escape') endReplay(); if (k === 'KeyC') $('rpC').click(); if (/ArrowLeft|ArrowRight/.test(k)) { e.preventDefault(); jump(replay.t + (k === 'ArrowLeft' ? -5 : 5)); } return; } if (state !== 'drive') return; if (k === 'KeyC') { if (film.on) takeOver(); else nextCam(); } if (/Arrow|Key[WASD]$/.test(k) && film.on && state === 'drive') takeOver(); if (k === 'KeyF') { if (film.on) takeOver(); else if (BATTLE()) inp.rocketT = 1; else watch(); } if (/^Key[GJK]$/.test(k)) inp.rocketT = 1; if (k === 'KeyR') rescue(); if (k === 'KeyE' || k === 'ShiftLeft') car.shift(1); if (k === 'KeyQ' || k === 'ControlLeft') car.shift(-1); if (k === 'Escape' || k === 'KeyP') pause(); });
addEventListener('keyup', e => { inp.keys[e.code] = 0; }); addEventListener('blur', () => { inp.keys = {}; });
const held1 = presses(); let padWait = false; // after a menu, whatever is still held down is ignored until it has been let go
function readInput(dt) {
  const Q = duo.party, K = Q ? {} : inp.keys, two = duo.on, L = (!two && K.ArrowLeft || K.KeyA ? 1 : 0), Rr = (!two && K.ArrowRight || K.KeyD ? 1 : 0); let gas = inp.gasT, brk = inp.brakeT, hand0 = inp.handT || (K.Space ? 1 : 0), x = null;
  if (!two && K.ArrowUp || K.KeyW) gas = 1; if (!two && K.ArrowDown || K.KeyS) brk = 1;
  const pads = readPads(Q ? 'each' : two); Q?.look(pads); if (padWait) { if (pads.some(p => p.used)) pads.length = 0; else padWait = false; } const padOf = n => Q ? Q.padOf(n, pads) : pads[n], p1 = padOf(0) || null, ph = Q && duo.phone(0), hits = p => { const h = held1.read(p); if (h.pause && state === 'drive') pause(); return h; };
  if (two && !padWait) for (let n = 0; n < duo.n; n++) duo.P[n].pad = (Q ? Q.names(n) : pads[n]?.names) || null; for (let n = 1; n < duo.n; n++) { const p2 = padOf(n), h = p2 && hits(p2); duo.input(n, dt, K, p2 ? { x: p2.x, gas: p2.v.gas, brake: p2.v.brake, hand: p2.v.hand, up: h.up, dn: h.dn, reset: h.reset, rocket: h.rocket || h.gun } : null); }
  if (p1 && state === 'drive') { const h = hits(p1); if (Math.abs(p1.x) > 0) x = p1.x; gas = Math.max(gas, p1.v.gas); brk = Math.max(brk, p1.v.brake); hand0 = Math.max(hand0, p1.v.hand); if (film.on && h.ok) takeOver(); else if (state === 'drive') { const f = BATTLE(); if (f && (h.rocket || h.gun)) inp.rocketT = 1; if (h.up && !(f && h.rocket)) car.shift(1); if (h.dn && !(f && h.gun)) car.shift(-1); if (h.cam) two ? S.cam = S.cam ? 0 : 1 : nextCam(); if (h.reset) rescue(); } }
  if (ph && state === 'drive') { gas = Math.max(gas, ph.gas); brk = Math.max(brk, ph.brake); hand0 = Math.max(hand0, ph.hand); if (ph.rocket) inp.rocketT = 1; if (ph.reset) rescue(); if (film.on && Q.seats.some((s, n) => n < duo.n && duo.phone(n)?.gas > .1)) takeOver(); }
  const slide = tch.steer !== null ? inp.sx : ph ? ph.steer : 0, thumb = tch.steer !== null || !!ph?.steer, tgt = thumb ? Math.sign(slide) * Math.abs(slide) ** 1.35 : x !== null ? Math.sign(x) * Math.abs(x) ** 1.4 : Rr - L, rate = thumb || ph ? 11 : x !== null ? 9 : (tgt === 0 || Math.sign(tgt) !== Math.sign(inp.x) ? 5.5 : 2.6); inp.x += clamp(tgt - inp.x, -rate * dt, rate * dt);
  if (film.on && state === 'drive' && !lap.done && (gas > .1 || brk > .1 || hand0 > 0 || Math.abs(tgt) > .15)) takeOver();
  if (state === 'drive' && !film.on && !lap.done && !lap.over && race.phase !== 'intro') { // on your own view the car drives itself until you touch a control, and again if you leave the controls alone
    if (ph?.gone) lap.idle = Math.max(lap.idle, 6); /* nobody has the wheel */ const used = gas > .1 || brk > .1 || hand0 > 0 || Math.abs(tgt) > .15 || tch.steer !== null || tch.ped.size > 0; if (used) { if (lap.self) { lap.self = false; if (race.phase === 'go' && car.speed > 3) { hand = HAND; } } lap.idle = 0; } else if (race.phase === 'go' && !lap.self && !G.auto && (lap.idle += dt) > 6) { lap.self = true; hand = 0; const g = car.cg; if (Math.abs(g.lat) > HALF + .5 || -car.m[2] * g.tx - car.m[8] * g.tz < .5) rescue(); } }
  if (hand > 0) hand -= dt * (gas > .1 || brk > .1 || Math.abs(tgt) > .1 ? 3.5 : 1);
  inp.gas += clamp(gas - inp.gas, -9 * dt, 5.5 * dt); inp.brake += clamp(brk - inp.brake, -10 * dt, (ph ? 15 : 6) * dt); inp.hand = hand0;
}
function trigger(dt) { // battle mode: what each player's fingers are doing, then every shot
  if (!arms.on) { inp.rocketT = 0; return; } const mine = duo.live ? duo.all().map((e, n) => [e, duo.P[n].i]) : [[pack.me, inp]], on = state === 'drive' && !film.on && race.phase === 'go';
  for (const [e, i] of mine) { if (film.on && e === pack.me || G.auto) continue; if (i.rocketT && on && !arms.launch(e)) { audio.beep(180, .05, .10); if (!e.boom && !e.done) say2(duo.live ? e.seat || 0 : 0, e.rk ? 'Nobody to fire at' : 'No rocket. Drive over one to pick it up', 1.6); } i.rocketT = 0; }
  arms.step(dt, race.phase === 'go');
}
let sting = 0; const say2 = (k, t, d) => duo.live ? duo.say(k, t, d) : k || say(t, d);
// ---------------------------------------------------------------- the film: watch the road, take over whenever you like
function filmUi() { const on = film.on; document.body.classList.toggle('film', on); $('pads').hidden = !thumbs() || on || state !== 'drive' || duo.on; if (duo.on && !on && state === 'drive' && !lap.done && race.phase !== 'intro' && !lap.demo) { if (!duo.live) duo.start(cam); } else if (state !== 'pause') duo.stop(); $('take').hidden = $('setup').hidden = !on || state !== 'drive' || lap.done; $('fly').hidden = $('take').hidden || !lap.demo; $('take').textContent = race.phase === 'intro' && !lap.demo ? 'Skip to the start' : 'Take the wheel'; if (!on) $('cap').classList.remove('on'); if (!on) audio.far(0); }
function watch() { if (lap.done || state === 'end') toGrid(); if (race.phase === 'ready' && elsewhere('watch')) return; if (race.phase !== 'ready' && race.phase !== 'intro') { const g = car.cg, hd = -car.m[2] * g.tx - car.m[8] * g.tz; if (Math.abs(g.lat) > HALF || hd < .7) rescue(); pack.me.off = clamp(car.cg.lat - trk.line[trk.ix(car.cg.i + 8)], -2, 2); film.on = true; film.reset(); } lap.demo = true; hand = 0; start(); $('msg').classList.remove('on'); filmUi(); }
function takeOver() { if (!film.on || state !== 'drive' || lap.done) return; if (race.phase === 'intro') { if (!lap.demo) lights(); else { lap.demo = false; lights(); } return; } film.on = false; lap.demo = false; lap.self = false; lap.idle = 0; hand = race.phase === 'go' ? HAND : 0; if (S.cam > 3) S.cam = 0; snap = true; filmUi(); steerHome(); }
function caption(p) { $('cap').firstElementChild.textContent = p[1]; $('cap').lastElementChild.textContent = p[2]; $('cap').classList.add('on'); caption.t = 5; }
$('take').onclick = takeOver; $('c').addEventListener('pointerdown', () => { if (film.on) takeOver(); }); addEventListener('pointerdown', () => { lap.rest = -1e9; });
function drive() {
  const i = car.in, a = S.aids; car.as.auto = S.gearbox === 'Auto' || duo.auto(0); car.as.abs = a !== 'Off'; car.as.tc = a !== 'Off'; car.as.esc = a === 'Full';
  let gas = inp.gas, brk = inp.brake; const R = car.gear < 0;
  if (race.phase !== 'go') { i.throttle = lap.demo || lap.self ? .3 : gas; i.brake = 1; i.hand = 1; i.steer = steerFor(car, inp.x, 0); return; } // held on the grid
  if (car.as.auto) { // hold the brake at a standstill to reverse, as in most driving games
    if (!R && brk > .5 && gas < .05 && car.vf < .4) { drive.t = (drive.t || 0) + 1 / 60; if (drive.t > .35) { car.shift(-1); drive.t = 0; } } else if (R && gas > .3 && car.vf > -1.5) { car.shift(1); } else drive.t = 0; if (R) [gas, brk] = [brk * .6, gas]; }
  i.throttle = gas; i.brake = brk; i.hand = inp.hand; i.steer = steerFor(car, inp.x, (car.vf > 0 ? 1 : 0) * (a === 'Full' ? 1 : a === 'Sport' ? .85 : .6));
  const self = film.on || lap.done || lap.self || lap.over;
  if (self || hand > 0) { // the car drives itself in the film, and holds the wheel for a moment while you take over
    if (!self) pack.me.off = clamp(car.cg.lat - trk.line[trk.ix(car.cg.i + 8)], -2, 2);
    const f = pack.steer(pack.me, 1 / 60, lap.done || lap.over ? .8 : .925, lap.done || lap.over ? 19 : self ? 99 : Math.max(12, car.speed)), w = self ? 1 : clamp(hand, 0, 1); i.steer = lerp(i.steer, f.steer, w); i.throttle = lerp(i.throttle, f.throttle, w); i.brake = lerp(i.brake, f.brake, w); if (self) { i.hand = 0; car.as.auto = car.as.abs = car.as.tc = car.as.esc = true; } if (R && w === 1) car.shift(1);
  }
  if (pack.me.boom) { i.throttle = i.steer = 0; i.brake = .4; i.hand = 1; return; }
  if (G.auto) { Object.assign(i, pack.steer(pack.me, 1 / 60, G.pace || .95)); }
}

// ---------------------------------------------------------------- lap timing
const lap = { done: false, demo: false, helped: false, n: 0, t: 0, best: store.get('best', {}), laps: store.get('laps', {}), mine: [], idle: 0, self: false, selfT: 0, selfAll: 0, sp: [] }, race = { phase: 'ready', t: 0 }; // phases: ready, intro, lights, go
let hand = 0, slow = 0; const HAND = 2.2, ORD = ['', 'st', 'nd', 'rd'], nth = p => p + (ORD[p] || 'th');
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
let msgT = 0; const say = (t, d = 2.2) => { if (duo?.live) return duo.say(0, t, d); $('msg').textContent = t; $('msg').classList.add('on'); msgT = d; };
// Lap times. The five best are kept for each route, with the time at every twentieth of the lap so that you can see how you compare as you go.
const lapText = e => OPEN ? (Math.max(0, pack.goal() - Math.max(0, e.prog)) / 1000).toFixed(1) + ' km to go' : 'Lap ' + Math.min(pack.laps, Math.max(0, Math.floor(e.prog / trk.L)) + 1) + '/' + pack.laps;
const NSP = 20, own = () => tagOf(worn?.k || 'Sport'), lapKey = last => (OPEN ? 'crossing' : KEPT ? KEPT : RING ? 'grand' : (setRoute.k ? 'climb' : 'moor') + (last && !setRoute.k ? ' short' : '')) + own(), lastLap = () => lap.n >= pack.laps - 1, topLap = () => lap.laps[lapKey(lastLap())]?.[0], lapFmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
const ghostRec = k => ghostRec[k] ??= store.get('ghost.' + k, null) || false;
function keepGhost(k, t) { const g = ghostRec(k); if (g && g.t <= t) return; try { ghostRec[k] = { t, d: pack16((q, o) => replay.at(q, o), lap.t0, lap.t0 + t) }; store.set('ghost.' + k, ghostRec[k]); } catch (e) { console.warn(e); } }
const callGhost = () => { const k = lapKey(lastLap()); ghost?.load(k, ghostRec(k) || null); };
function lapDone(t, last) { const own = lap.selfT < 4 && !lap.demo && !duo.on && !BATTLE(), k = lapKey(last), L = lap.laps[k] ||= [], top = L[0]?.t; lap.mine.push({ t, own }); if (own) { const g = S.ghost === 'On' && ghostRec(k); if (g) lap.vs = Math.min(lap.vs ?? 1e9, t - g.t); if (!L.length || t <= L[0].t) (lap.kept ||= {})[k] = t; keepGhost(k, t); } if (own) { L.push({ t, level: S.level, day: new Date().toISOString().slice(0, 10), sp: lap.sp.slice() }); L.sort((a, b) => a.t - b.t); L.length = Math.min(5, L.length); store.set('laps', lap.laps); } lap.selfT = 0; lap.sp = []; lap.d = null; return { own, rec: own && (top === undefined || t < top), gap: own && top !== undefined ? t - top : null }; }
function splits() { const me = pack.me, goal = lastLap() && !setRoute.k ? pack.goal() - lap.n * trk.L : trk.L, q = Math.floor((me.prog - lap.n * trk.L) / goal * NSP), t = pack.t - lap.t0; while (lap.sp.length < q && q < NSP) { lap.sp.push(+t.toFixed(3)); const b = topLap()?.sp?.[lap.sp.length - 1]; lap.d = b === undefined ? null : t - b; } }
function bestLine() { const b = BATTLE() ? null : topLap(), e = $('best'), h = !b ? '' : 'Best ' + lapFmt(b.t) + (lap.d == null || lap.selfT >= 4 ? '' : `<b class="${lap.d <= 0 ? 'up' : 'dn'}">${lap.d <= 0 ? '−' : '+'}${Math.abs(lap.d).toFixed(1)}</b>`); if (e.k !== h) { e.innerHTML = e.k = h; e.hidden = !h; } }
let glide = null; // carries the camera smoothly from where the drone stops to the view you drive with
function lights() { glide = { t: 1.7, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov }; lap.self = !lap.demo; lap.idle = 0; race.phase = 'lights'; race.t = 0; race.k = 0; race.hold = 5 * .8 + .5 + Math.random() * 1.1; film.grid = false; film.on = lap.demo; if (lap.demo) { film.reset(); film.look = { kind: 'follow', o: { len: 13 } }; } snap = true; $('lights').hidden = false; $('lights').className = ''; for (const e of $('lights').children) e.className = ''; world.setLamps(0); filmUi(); steerHome(); }
function timing(dt) { // grid film, start lights, then the race
  race.t += dt; const me = pack.me;
  if (race.phase === 'intro' && race.t > SWOOP) lights();
  if (race.phase === 'lights') { const k = Math.min(5, Math.floor(race.t / .8)); if (k > race.k) { race.k = k; $('lights').children[k - 1].className = 'on'; world.setLamps(k); audio.beep(620, .14); } if (race.t > race.hold) { race.phase = 'go'; race.t = 0; pack.on = true; $('lights').className = 'go'; world.setLamps(5, true); audio.beep(1240, .5, .26); say('Go!', 1.1); if (duo.live) for (let n = 1; n < duo.n; n++) duo.say(n, 'Go!', 2.6); lap.n = 0; lap.t0 = 0; lap.selfT = lap.selfAll = 0; lap.sp = []; lap.mine = []; lap.d = null; if (!XMAS.on && !BATTLE()) callGhost(); } }
  if (race.phase !== 'go') return;
  if (race.t > 1.6 && !$('lights').hidden) $('lights').hidden = true; if (race.t > 9 && race.t - dt <= 9) world.setLamps(0);
  if (duo.live) { if (me.done) lap.over = true; if (duo.timing() && (duo.end = (duo.end || 0) + dt) > 3.2) bothHome(); wrongWay(dt); return; }
  if (XMAS.on) return chase(dt, me); if (lap.done) return; if (film.on || lap.self || hand > .3) { lap.selfT += dt; lap.selfAll += dt; } splits(); const n = Math.max(0, Math.floor(me.prog / trk.L));
  if (n > lap.n && !me.done) { const t = pack.t - lap.t0, r = lapDone(t, false); lap.t0 = pack.t; lap.n = n; if (!BATTLE()) callGhost(); if (!film.on) say((r.rec ? 'Best lap ' : 'Lap time ') + lapFmt(t) + (r.gap != null ? ' (' + (r.gap < 0 ? '−' : '+') + Math.abs(r.gap).toFixed(2) + ')' : '') + (n === pack.laps - 1 ? ', last lap' : ''), 3.4); }
  wrongWay(dt);
  if (me.pos !== race.pos) { if (race.pos && race.t > 4 && !film.on && race.t - (race.pt || 0) > 2) { race.pt = race.t; say(nth(me.pos), 1.2); } race.pos = me.pos; }
  if (me.done) { lap.fast = lapDone(me.done - lap.t0, true); lap.done = true; glide = null; lap.self = false; lap.place = me.pos; lap.fin = 5.4; slow = 2.6; $('msg').classList.remove('on'); const k = S.level + pack.laps + (OPEN ? 'x' : RING ? 'g' : KEPT ? KEPT : setRoute.k ? 'r' : '') + own(), clean = lap.selfAll < 4 && !lap.demo && !BATTLE(); lap.rec = clean && (!lap.best[k] || me.done < lap.best[k]); if (lap.rec) { lap.best[k] = me.done; store.set('best', lap.best); } lap.key = k; film.on = true; film.reset(); film.end = true; film.look = { kind: 'finish' }; film.next(); caption([0, nth(me.pos) + ' place', fmt(me.done)]); filmUi(); audio.beep(880, .5, .12); }
}
const pts = n => Math.round(n).toLocaleString('en-GB');
function chase(dt, me) { // the Santa chase: points instead of places
  if (lap.done) return; if (film.on || lap.self || hand > .3) { lap.selfT += dt; lap.selfAll += dt; } wrongWay(dt); if (!me.done) return;
  const k = S.route + own(), B = store.get('xmas2', {}), clean = lap.selfAll < 4 && !lap.demo; lap.done = true; glide = null; lap.self = false; lap.place = me.pos; lap.fin = 5.4; slow = 2.6; $('msg').classList.remove('on'); lap.rec = clean && xmas.score > (B[k] || 0); lap.was = B[k] || 0; if (lap.rec) { B[k] = xmas.score; store.set('xmas2', B); }
  film.on = true; film.reset(); film.end = true; film.look = { kind: 'finish' }; film.next(); caption([0, pts(xmas.score) + ' points', 'Merry Christmas']); filmUi(); audio.beep(880, .5, .12);
}
function collect() { // what has just been picked up: the sound, the number that floats up, and a word when you catch him
  for (const [what, n] of xmas.news) { if (what === 'got') { audio.chime(n); navigator.vibrate?.(n === 100 ? [20, 30, 40] : 14); } else if (!film.on) say('Ho ho ho! +50', 1.6); } xmas.news.length = 0;
  for (const [p, n] of xmas.pops) { if (film.on || state !== 'drive') continue; v1.set(p[0], p[1] + .6, p[2]).project(cam); const e = document.createElement('b'); e.className = 'pop' + (n === 100 ? ' gold' : ''); e.textContent = '+' + n; e.style.left = clamp((v1.x * .5 + .5) * innerWidth, 40, innerWidth - 90) + 'px'; e.style.top = clamp((.5 - v1.y * .5) * innerHeight, 80, innerHeight * .75) + 'px'; document.body.append(e); setTimeout(() => e.remove(), 1000); } xmas.pops.length = 0;
}
function wrongWay(dt) { if (pack.me.boom) return; const g = car.cg, hd = -car.m[2] * g.tx - car.m[8] * g.tz; race.wrong = hd < -.3 && car.speed > 4 ? (race.wrong || 0) + dt : 0; if (race.wrong > 1.2) { say('Wrong way', 1); race.wrong = .4; } }
function bothHome() { duo.end = 0; lap.done = true; lap.over = false; lap.fin = 0; lap.place = pack.me.pos; lap.fast = null; lap.rec = false; lap.key = ''; film.on = true; film.reset(); film.end = true; film.look = { kind: 'front' }; film.next(); filmUi(); }
function toGrid() { if (S.cam === 5) S.cam = 0; /* the drone is hard to race with, so every race starts from behind the car */ if (replay?.on) endReplay(); replay?.clear(); crash?.reset(); wild?.reset(); world?.trees?.stand(); world?.posts?.stand(); setRoute(); sky2.turn = (sky2.turn + 1) % 2; sky2.names = ''; sky2.p = 0; duo.stop(); party?.race(0); if (S.players === 'party' && party) { const n = Math.max(1, party.seal()); duo.set(n, party); } else duo.set(+S.players || 1); cast(); duo.end = 0; lap.over = false; man?.reset(); sky?.reset(); moments?.reset(); drama?.reset(); damage?.repair(); if (damage) damage.on = S.damage !== 'Off'; pack.laps = laps(); pack.level = S.level; pack.grid(); wetRoad(true); film.gridAt = { i: pack.order.reduce((a, e) => e.prog > a.prog ? e : a).car.cg.i }; Object.assign(lap, { t0: 0, n: 0, done: false, demo: false, self: false, selfT: 0, selfAll: 0, idle: 0, sp: [], mine: [], d: null, rest: 0, vs: null, kept: null }); glide = null; Object.assign(race, { phase: 'ready', t: 0, pos: 0, pt: 0, wrong: 0 }); slow = 0; film.on = film.grid = false; film.reset(); $('lights').hidden = true; if (world) world.setLamps(0); clearSkid(); snap = true; duo.grid(); xmas?.reset(); arms?.reset(BATTLE()); sting = 0; drifts?.reset(); }
// Leave the road and you drive back yourself. Only a car left on its roof is put back without asking; otherwise it is the reset button.
function rescue() { if (pack.me.boom) { if (pack.me.boom < 3) crash.back(pack.me); return; } if (lap.done || lap.over || race.phase !== 'go') return; const i = car.cg.i; pack.put(pack.me, i, clamp(car.cg.lat, -2, 2), 6); man.reset(); snap = duo.P[0].snap = true; clearSkid(); }
function recover(dt) { if (pack.me.boom) { recover.t = recover.s = 0; return; } const lost = race.phase === 'go' && !lap.done && (film.on || G.auto || lap.self) && (car.speed < 2.2 || Math.abs(car.cg.lat) > HALF + 5); recover.s = lost ? (recover.s || 0) + dt : 0; if (recover.s > 3) { rescue(); recover.s = 0; } if (car.m[4] < .25) { recover.t = (recover.t || 0) + dt; if (recover.t > 1.5) { rescue(); recover.t = 0; } } else recover.t = 0; if (!isFinite(car.p[0] + car.v[0] + car.o[1])) rescue(); }
const clearSkid = () => { if (fx) { fx.last = [[], [], [], []]; } };

// ---------------------------------------------------------------- cameras
const CAMS = ['Chase', 'Low chase', 'Bonnet', 'Cabin', 'Orbit', 'Drone']; let snap = true, shake = 0; const cs = { yaw: 0, p: V3(), l: V3(), d: 0, gy: 0 };
function nextCam() { S.cam = (S.cam + 1) % CAMS.length; store.set('set', S); snap = true; if (S.cam === 4) { orb.spin = true; } say(CAMS[S.cam], .9); }
// orbit view: circles the car by itself until you drag, then holds the angle you chose
const orb = { a: 1.15, e: .13, r: 4.7, h: 0, spin: true, pts: new Map(), gap: 0 };
const orbGap = () => { const [a, b] = [...orb.pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
$('c').addEventListener('pointerdown', e => { if (S.cam !== 4 || state !== 'drive') return; $('c').setPointerCapture(e.pointerId); orb.pts.set(e.pointerId, [e.clientX, e.clientY]); if (orb.pts.size === 2) orb.gap = orbGap(); });
$('c').addEventListener('pointermove', e => { const p = orb.pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (orb.pts.size === 1) { orb.spin = false; orb.a -= dx * .008; orb.e = clamp(orb.e + dy * .005, .02, 1.35); } else if (orb.pts.size === 2) { const g = orbGap(); orb.r = clamp(orb.r * orb.gap / Math.max(g, 1), 2.5, 10); orb.gap = g; } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('c').addEventListener(n, e => { orb.pts.delete(e.pointerId); });
$('c').addEventListener('wheel', e => { if (S.cam === 4) orb.r = clamp(orb.r * Math.exp(e.deltaY * .001), 2.5, 10); }, { passive: true });
let drone = null, flying = false; // flying: this frame is the drone's
function camera(dt, t) {
  view(dt, t); if (G.hold) { cam.position.set(...G.hold.p); cam.quaternion.copy(G.hold.q); cam.fov = G.hold.fov; cam.updateProjectionMatrix(); return; } if (!glide || G.free) return; glide.t -= dt; if (glide.t <= 0) { glide = null; return; } const k = clamp(glide.t / 1.7, 0, 1), w = k * k * (3 - 2 * k); cam.position.lerp(glide.p, w); cam.quaternion.slerp(glide.q, w); cam.fov = lerp(cam.fov, glide.f, w); cam.updateProjectionMatrix();
}
function view(dt, t) {
  if (G.free) { cam.position.set(...G.free[0]); cam.up.set(0, 1, 0); cam.lookAt(...G.free[1]); cam.fov = G.free[2]; cam.updateProjectionMatrix(); return; }
  const flew = flying; flying = false; if (flew && !film.on && S.cam !== 5) audio.far(0);
  if (pack.me.boom && !film.on && state === 'drive' && S.cam !== 5) { crash.view(cam, pack.me, dt); snap = true; return; }
  const near = S.cam === 3 && !film.on && state === 'drive' ? .06 : .2; if (cam.near !== near) { cam.near = near; cam.updateProjectionMatrix(); }
  if (film.on && state !== 'menu') { parts.interior.children.forEach(o => { if (/Stitch|UI/.test(o.name)) o.visible = false; }); mats['Windscreen glass'].opacity = worn.glass ??= mats['Windscreen glass'].opacity; mats['Windscreen glass'].envMapIntensity = 1.2; if (!flew) drone.stop(); film.shoot(cam, car, dt); flying = film.kind === 'drone'; if (state === 'end') caption.t = 0; cam.updateProjectionMatrix(); audio.far(film.dist); if (caption.t > 0 && (caption.t -= dt) <= 0) $('cap').classList.remove('on'); snap = true; return; }
  const tall = cam.aspect < 1, m = car.m, fwd = v1.set(-m[2], -m[5], -m[8]), sp = car.speed; let fov;
  const cabin = S.cam === 3 && state === 'drive'; parts.interior.children.forEach(o => { if (/Stitch|UI/.test(o.name)) o.visible = cabin || state === 'menu'; }); cluster.m.visible = true;
  mats['Windscreen glass'].opacity = cabin ? .05 : worn.glass ??= mats['Windscreen glass'].opacity; mats['Windscreen glass'].envMapIntensity = cabin ? .25 : 1.2;
  if (state === 'menu') { // slow walk round the parked car
    const a = 2.62 + Math.sin(t * .11) * .8, r = (tall ? 8.9 : 5.7) + (car.c.room || 0), y = 1.05 + .35 * Math.sin(t * .17); const h = Math.atan2(-m[2], -m[8]); cam.position.set(car.p[0] + Math.sin(h + a - 1.9) * r, car.p[1] + y, car.p[2] + Math.cos(h + a - 1.9) * r); cam.up.set(0, 1, 0); cam.lookAt(car.p[0], car.p[1] + (tall ? -1.75 : -.62), car.p[2]); fov = tall ? 52 : 42; snap = true;
  } else if (S.cam === 5) { // the drone has its own steadying, so knocks to the car don't shake it
    if (!flew) drone.stop(); if (drone.fly(cam, car, dt, { tall })) film.cut = true; flying = true; audio.far(drone.dist * .55); shake *= Math.exp(-dt * 5); snap = true; return;
  } else if (S.cam < 2) {
    const h = Math.atan2(fwd.x, fwd.z), vy = sp > 3 ? Math.atan2(car.v[0], car.v[2]) : h; let dv = ((vy - h + 9.42478) % 6.28319) - 3.14159; if (car.vf < -1 || inp.keys.KeyB) dv = 0; const tgt = h + clamp(dv, -1.1, 1.1) * .62; let e = ((tgt - cs.yaw + 9.42478) % 6.28319) - 3.14159; cs.yaw += snap ? e : e * (1 - Math.exp(-dt * 7.5));
    const low = S.cam === 1, back = (low ? 4.4 : 5.5) + (tall ? 1.9 : 0) + (car.c.room || 0), acc = snap ? 0 : clamp(-car.acc[2] * .055, -.55, .5); cs.d += (acc - cs.d) * (1 - Math.exp(-dt * 4)); const D = back + cs.d + sp * .008, yaw = cs.yaw + (inp.keys.KeyB ? Math.PI : 0), H = (low ? .82 : 1.55) + (tall ? .55 : 0) + car.c.eye[low ? 1 : 0], cx = car.p[0] - Math.sin(yaw) * D, cz = car.p[2] - Math.cos(yaw) * D;
    cs.g ??= { i: 0 }; if (snap) cs.g.i = car.cg.i; const g = trk.ground(cx, cz, cs.g), base = Math.max(car.p[1] - .47 + H, g.h + .45); cs.gy += snap ? base - cs.gy : (base - cs.gy) * (1 - Math.exp(-dt * 10));
    cam.position.set(cx, cs.gy, cz); if (sp > 25 && !G.still) { const k = (sp - 25) * .00022; cam.position.x += Math.sin(t * 47) * k; cam.position.y += Math.sin(t * 61) * k; } if (shake > .01) { cam.position.y += Math.sin(t * 80) * shake * .075; cam.position.x += Math.sin(t * 93) * shake * .075; }
    const la = tall ? 5 : 9; cam.up.set(0, 1, 0); cam.lookAt(car.p[0] + Math.sin(yaw) * la, car.p[1] + (low ? .48 : .55) + car.c.eye[2] + (tall ? -2.3 : 0) + (fwd.y * la) * .75, car.p[2] + Math.cos(yaw) * la); fov = lerp(tall ? 62 : 50, tall ? 74 : 66, clamp(sp / 75, 0, 1)); snap = false;
  } else if (S.cam === 4) {
    const h = Math.atan2(fwd.x, fwd.z), e = ((h - orb.h + 9.42478) % 6.28319) - 3.14159; orb.h += snap ? e : e * (1 - Math.exp(-dt * 9)); if (orb.spin) orb.a += dt * .3;
    const d = orb.r * (tall ? 1.8 : 1), a = orb.h + orb.a, ce = Math.cos(orb.e), x = car.p[0] + Math.sin(a) * d * ce, z = car.p[2] + Math.cos(a) * d * ce; cs.g ??= { i: 0 }; if (snap) cs.g.i = car.cg.i;
    const g = trk.ground(x, z, cs.g), wide = g.lat > g.wr + .2 || -g.lat > g.wl + .2, floor = wide ? Math.max(g.h, world.H(x, z)) + .5 : g.h + .28, y = Math.max(car.p[1] + .08 + Math.sin(orb.e) * d, floor); cs.gy = snap ? y : lerp(cs.gy, y, 1 - Math.exp(-dt * 14));
    cam.position.set(x, cs.gy, z); cam.up.set(0, 1, 0); cam.lookAt(car.p[0], car.p[1] + (tall ? -.95 : -.32), car.p[2]); fov = tall ? 58 : 46; snap = false;
  } else { // fixed to the body
    const p = cabin ? worn.r.cabin : worn.r.bonnet, w = car.toW(p[0] + (cabin ? clamp(-car.acc[0] * .004, -.04, .04) : 0), p[1], p[2] + (cabin ? clamp(car.acc[2] * -.003, -.03, .03) : 0)); cam.position.set(car.p[0] + w[0], car.p[1] + w[1] + (shake > .01 ? Math.sin(t * 80) * shake * .026 : 0), car.p[2] + w[2]);
    const a = car.toW(p[0] + (cabin ? .02 : 0) + clamp(car.steer * (cabin ? 2.4 : 0), -1.6, 1.6), p[1] - (cabin ? (tall ? 1.6 : .95) : .35), p[2] - 10); cam.up.set(m[1], m[4], m[7]); cam.lookAt(car.p[0] + a[0], car.p[1] + a[1], car.p[2] + a[2]); fov = lerp(tall ? 74 : cabin ? 58 : 56, tall ? 82 : 68, clamp(sp / 75, 0, 1)); snap = true;
  }
  if (shake > .02 && !G.still) { cam.rotateZ(Math.sin(t * 57) * shake * .009); cam.rotateX(Math.sin(t * 71) * shake * .006); }
  shake *= Math.exp(-dt * 5); if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------- pose the car
let brakeGlow = 0, blur = null;
// Spinning wheels: above about 25 km/h a screen can't show the spokes honestly (they appear to stand still or run backwards),
// so the turning rate on screen is capped and the spokes melt into a motion-blurred disc.
function spun(meshes, R0) { // a picture of a wheel turning too fast to see the spokes. meshes: [geometry, matrix, colours to paint it with]
  const N = 256, sc = new T.Scene(); for (const [geo, mat, m] of meshes) { const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; o.matrix.copy(mat); sc.add(o); }
  const c = new T.OrthographicCamera(-R0, R0, R0, -R0, .01, 4); c.position.z = 2; const rt = new T.WebGLRenderTarget(N, N, { samples: 4 }); const old = R.getClearAlpha(); R.setClearAlpha(0); R.setRenderTarget(rt); R.clear(); R.render(sc, c); const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearAlpha(old); rt.dispose();
  const out = new Uint8Array(N * N * 4), S1 = 25, arc = 36 * Math.PI / 180; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = x - N / 2 + .5, dy = y - N / 2 + .5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (r > N / 2) continue; const q = [0, 0, 0, 0]; for (let k = 0; k < S1; k++) { const t = a + (k / (S1 - 1) - .5) * arc, i = (clamp(Math.round(N / 2 + Math.sin(t) * r - .5), 0, N - 1) * N + clamp(Math.round(N / 2 + Math.cos(t) * r - .5), 0, N - 1)) * 4; for (let j = 0; j < 4; j++) q[j] += px[i + j]; } const w = (y * N + x) * 4, al = q[3] / 255 || 1; for (let j = 0; j < 3; j++) out[w + j] = Math.min(255, q[j] / al); out[w + 3] = q[3] / S1; }
  const tx = new T.DataTexture(out, N, N); tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
  return new T.MeshStandardMaterial({ map: tx, transparent: true, metalness: .55, roughness: .38, depthWrite: false, opacity: 0 });
}
function rivalDisc(g, r) { // the same for a rival's wheel, whose colours are kept in its corners, see cars.js
  const L = [], m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vColor.rgb*vColor.rgb;'); };
  g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && (o.name.includes('|') ? o.name : o.parent.name) === 'wheelFL|solid|0') L.push([o.geometry, o.matrixWorld, m]); });
  return { mat: spun(L, r.disc[0]), r: r.disc[0], z: r.disc[1] };
}
function makeWheelBlur() {
  const isSpoke = o => /Wheel dark|Machined|Crest/.test(o.material.name), src = parts.wheelRL.children.filter(isSpoke);
  const reach = k => { const b = new T.Box3(); for (const o of parts[k].children.filter(isSpoke)) { o.geometry.computeBoundingBox(); o.updateMatrix(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix)); } return b; };
  const b0 = reach('wheelRL'), R0 = b0.max.y, mat = spun(src.map(o => { o.updateMatrix(); return [o.geometry, o.matrix, new T.MeshBasicMaterial({ color: o.material.color, vertexColors: o.material.vertexColors, side: T.DoubleSide, toneMapped: false })]; }), R0);
  blur = { mat, r: R0, z: b0.max.z - .012, discs: [], ang: [0, 0, 0, 0], last: [0, 0, 0, 0], spokes: [] };
  for (const k of ['FL', 'FR', 'RL', 'RR']) { const n = parts['wheel' + k], b = reach('wheel' + k), left = k[1] === 'L', d = new T.Mesh(new T.CircleGeometry(b.max.y, 48), mat.clone()); d.position.z = left ? b.max.z - .012 : b.min.z + .012; if (!left) d.rotation.y = Math.PI; d.renderOrder = 1; n.add(d); blur.discs.push(d); const own = []; for (const o of n.children.filter(o => o !== d && isSpoke(o))) { o.material = o.material.clone(); own.push(o); } blur.spokes.push(own); }
}
function spinWheels() {
  car.wh.forEach((w, i) => { const d = w.ang - blur.last[i]; blur.last[i] = w.ang; blur.ang[i] = (blur.ang[i] + clamp(d, -.36, .36)) % 6.28319; const k = clamp((Math.abs(w.w * w.R) - 7) / 12, 0, 1), m = blur.discs[i]; m.visible = k > .01; m.material.opacity = k * .88; for (const o of blur.spokes[i]) { const f = 1 - k * .72; if (o.material.transparent !== f < 1) { o.material.transparent = f < 1; keep(o.material); o.material.needsUpdate = true; } o.material.opacity = f; } });
}
function pose(dt) {
  spinWheels(); if (worn.low) worn.low.visible = S.cam !== 3 || state !== 'drive' || film.on || !!duo?.live; if (parts.under) { const c = car.toB(cam.position.x - car.p[0], cam.position.y - car.p[1], cam.position.z - car.p[2]); parts.under.visible = c[1] + car.c.cg < .45; } // only drawn when the camera can see under the car
  rig.position.set(...car.p); rig.quaternion.set(...car.q); ['FL', 'FR', 'RL', 'RR'].forEach((k, i) => { const w = car.wh[i], y = car.c.cg - clamp(w.contact ? w.d : car.c.cg + worn.r.hang, ...worn.r.strut) + w.R, n = parts['wheel' + k], c = parts['caliper' + k]; n.position.y = y; n.rotation.set(0, -w.steer, blur.ang[i]); if (c) { c.position.y = y; c.rotation.set(0, -w.steer, 0); } });
  const s = parts.steer; q1.setFromAxisAngle(v2.set(...(worn.r.rake || [.9163, .4006, 0])), -car.steer * car.c.steer * .8); s.quaternion.copy(q1);
  man.near.visible = cam.position.distanceToSquared(rig.position) < 4900 && !pack.me.crashed; man.inside(S.cam === 3 && !pack.me.boom && state !== 'menu' && !film.on && !G.free); man.update(-car.steer * car.c.steer * .8, dt, { side: car.acc[0], fore: car.acc[2] }); // cornering leans the head outwards, braking tips it forwards
  const on = car.in.brake > .03 || state === 'menu' ? 1 : 0; brakeGlow = lerp(brakeGlow, on, .4); mats['Light bar red'].emissiveIntensity = 1.2 + brakeGlow * 5; mats['Reflector red'].emissive.setRGB(1, .02, .015); mats['Reflector red'].emissiveIntensity = .12 + brakeGlow * 1.3; mats['LED white'].emissiveIntensity = 2.2; if (mats['Lamp bowl']) mats['Lamp bowl'].emissiveIntensity = pack.me.crashed ? 0 : 2.2 * Math.min(1, LK.lamps); if (pack.me.crashed) mats['Light bar red'].emissiveIntensity = mats['Reflector red'].emissiveIntensity = mats['LED white'].emissiveIntensity = 0;
  const g = trk.ground(car.p[0], car.p[2], car.cg); const n = v1.set(g.nx, g.ny, g.nz), z = v2.set(car.m[2], car.m[5], car.m[8]); z.addScaledVector(n, -z.dot(n)).normalize(); v3.crossVectors(n, z); M1.makeBasis(v3, n, z); fx.blob.quaternion.setFromRotationMatrix(M1); const up = clamp(1 - (car.p[1] - g.h - (car.m[4] < 0 ? worn.r.over : worn.r.up)) * 2, 0, 1); fx.blob.material.opacity = .6 * up; fx.blob.position.set(car.p[0], g.h + .012, car.p[2]).addScaledVector(z, worn.r.shade);
}

// ---------------------------------------------------------------- dashboard
const dg = $('dial').getContext('2d'), mg = $('map').getContext('2d'); let mp, dscale = 0;
function sizeHud() { const d = Math.min(devicePixelRatio || 1, 2); dscale = d * $('dial').clientWidth / 168; $('dial').width = $('dial').height = 168 * dscale; const w = $('map').clientWidth, h = $('map').clientHeight; $('map').width = w * d; $('map').height = h * d; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < trk.n; i++) { x0 = Math.min(x0, trk.X[i]); x1 = Math.max(x1, trk.X[i]); z0 = Math.min(z0, trk.Z[i]); z1 = Math.max(z1, trk.Z[i]); } const k = Math.min((w - 16) / (x1 - x0), (h - 16) / (z1 - z0)), p = new Path2D(); const f = (x, z) => [w - 8 - (x1 - x) * k, 8 + (z - z0) * k]; for (let i = OPEN ? trk.s0 / trk.ds | 0 : 0; i < (OPEN ? trk.s1 / trk.ds : trk.n); i += 6) p.lineTo(...f(trk.X[i], trk.Z[i])); if (!OPEN) p.closePath(); mp = { d, w, h, p, f, s: [f(trk.X[trk.ix(trk.s0 / trk.ds | 0)], trk.Z[trk.ix(trk.s0 / trk.ds | 0)])] }; dash.k = ''; }
const tint = e => e === pack.me ? RIDES[S.car].dot || PAINTS[colour()][0] : PAINTS[e.paint][0], gapTo = (a, b) => (a.prog - b.prog) / Math.max(8, b.car.speed); // seconds from b up to a
function dash() {
  const g = dg, X = car.c.dial, c = 84, a0 = 140 * Math.PI / 180, sw = 260 * Math.PI / 180, ang = r => a0 + sw * r / X.max; g.setTransform(dscale, 0, 0, dscale, 0, 0); g.clearRect(0, 0, 168, 168); g.fillStyle = '#14171ab8'; g.beginPath(); g.arc(c, c, 82, 0, 7); g.fill();
  g.lineWidth = 7; g.strokeStyle = '#ffffff2e'; g.beginPath(); g.arc(c, c, 72, a0, ang(X.max)); g.stroke(); g.strokeStyle = '#e0202b'; g.beginPath(); g.arc(c, c, 72, ang(X.red), ang(X.max)); g.stroke(); g.strokeStyle = car.rpm > X.hot ? '#ff4a3d' : '#f6f5f1'; g.beginPath(); g.arc(c, c, 72, a0, ang(clamp(car.rpm, 0, X.max))); g.stroke();
  g.fillStyle = '#f6f5f1'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '500 13px Saira,Arial,sans-serif'; for (let i = 0; i <= X.max / 1000; i++) { const a = ang(i * 1000); g.fillText(i, c + Math.cos(a) * 57, c + Math.sin(a) * 57 + 4.5); }
  g.font = '700 46px Saira,Arial,sans-serif'; g.fillText(Math.round(Math.abs(car.vf) * 3.6), c, 98); g.font = '500 13px Saira,Arial,sans-serif'; g.fillText('km/h', c, 114); g.font = '700 27px Saira,Arial,sans-serif'; g.fillText(gearName(), c, 148);
  g.fillStyle = car.in.throttle > 0 ? '#f6f5f1' : '#0000'; const q = mg; q.setTransform(mp.d, 0, 0, mp.d, 0, 0); q.clearRect(0, 0, mp.w, mp.h); q.lineJoin = 'round'; q.strokeStyle = '#14171ab8'; q.lineWidth = 6; q.stroke(mp.p); q.strokeStyle = '#f6f5f1'; q.lineWidth = 2.6; q.stroke(mp.p); for (const e of [...pack.order].reverse()) { if (e === pack.me || e.out === 3) continue; const [x, y] = mp.f(e.car.p[0], e.car.p[2]); q.fillStyle = XMAS.on ? '#ffcf4a' : tint(e); q.strokeStyle = '#14171a'; q.lineWidth = 1; q.beginPath(); q.arc(x, y, XMAS.on ? 5 : 3.6, 0, 7); q.fill(); q.stroke(); } if (ghost?.on) { const [x, y] = mp.f(ghost.p[0], ghost.p[2]); q.strokeStyle = '#8fd8ff'; q.lineWidth = 2; q.beginPath(); q.arc(x, y, 4, 0, 7); q.stroke(); } const [x, y] = mp.f(car.p[0], car.p[2]); q.fillStyle = '#e0202b'; q.strokeStyle = '#fff'; q.lineWidth = 2; q.beginPath(); q.arc(x, y, 5, 0, 7); q.fill(); q.stroke();
  if (XMAS.on) { const g = pack.cars[0].prog - pack.me.prog, b = $('best'); $('pos').firstChild.textContent = pts(xmas.score); $('pos').lastElementChild.textContent = xmas.score === 1 ? ' point' : ' points'; $('lapn').textContent = 'Santa ' + Math.abs(Math.round(g)) + (g < 0 ? ' m behind' : ' m ahead'); $('time').textContent = (Math.max(0, pack.goal() - Math.max(0, pack.me.prog)) / 1000).toFixed(1) + ' km to go'; const w = (store.x ??= store.get('xmas2', {}))[S.route + own()]; b.hidden = !w; if (w) b.textContent = 'Best ' + pts(w); } else { $('time').textContent = fmt(pack.laps > 1 ? Math.max(0, pack.t - lap.t0) : pack.t); bestLine(); } $('aA').className = car.wh.some(w => w.absOn) ? 'on' : ''; $('aT').className = car.tcOn ? 'on' : ''; $('aE').className = car.escOn ? 'on' : '';
  if (!XMAS.on && (now - (dash.t || 0) > .2 || now < dash.t)) { dash.t = now; const me = pack.me, O = pack.order, n = dash.full ? 8 : innerWidth < 560 && innerHeight > innerWidth ? 3 : innerHeight < 560 ? 5 : 8, a = clamp(me.pos - 1 - (n >> 1), 0, 8 - n), L = O.slice(a, a + n); $('pos').firstChild.textContent = me.pos; $('lapn').textContent = lapText(me);
    const h = L.map(e => { const g = e === me ? '' : e.out > 1 ? 'Out' : race.phase !== 'go' ? '' : (e.prog > me.prog ? '−' : '+') + Math.abs(e.prog > me.prog ? gapTo(e, me) : gapTo(me, e)).toFixed(1); return `<li class="${e === me ? 'me' : ''}"><em>${e.pos}</em><i style="background:${tint(e)}"></i>${e.name}<u>${g}</u></li>`; }).join(''); if (h !== dash.k) $('tower').innerHTML = dash.k = h; }
  if (arms.on) { duo.arms($('arms'), pack.me, $('pedals')); $('sting').style.opacity = sting; sting = Math.max(0, sting - .05); }
  if (thumbs()) { $('knob').style.transform = `translateX(${(tch.steer !== null ? inp.sx : 0) * 62}px)`; $('gas').firstChild.style.height = inp.gas * 100 + '%'; $('brake').firstChild.style.height = inp.brake * 100 + '%'; }
}

// ---------------------------------------------------------------- menu
let state = 'menu', started = false;
function buildMenu() {
  const o = $('opts'), GROUP = { laps: 'Race', gearbox: 'Car', picture: 'Picture and sound' }, f = (name, html) => { const e = document.createElement('fieldset'), l = document.createElement('legend'); l.textContent = name; e.append(l, html); o.append(e); return e; };
  for (const k of ['laps', 'level', 'ghost', 'line', 'time', 'weather', 'animals', 'split', 'gearbox', 'aids', 'touch', 'damage', 'picture', 'sound']) { if (GROUP[k]) { const h = document.createElement('h3'); h.textContent = GROUP[k]; o.append(h); } const d = document.createElement('div'); d.className = 'seg'; for (const v of OPTS[k][1]) { const b = document.createElement('button'); b.textContent = v; b.dataset.k = k; b.dataset.v = v; d.append(b); } const e = f(OPTS[k][0], d); if (k === 'weather') { const n = document.createElement('small'); n.id = 'thaw'; n.style.cssText = 'flex-basis:100%;opacity:.75'; e.append(n); } }
  { const b = $('full'); b.style.background = '#ffffff14'; const e = f('Full screen', b); e.hidden = !document.fullscreenEnabled; }
  $('settings').addEventListener('click', e => { const b = e.target.closest('button'); if (!b?.dataset.k) return; S[b.dataset.k] = b.dataset.v; store.set('set', S); if (b.dataset.k === 'picture') setLook(); applyOpts(); });
}
function helpText() {
  $('help').textContent = controls(menus.pad, thumbs(), S.players !== '1', handheld, BATTLE());
}
const about = () => ($('fRace').textContent = XMAS.on ? 'Chase Santa' : BATTLE() ? 'Battle' : 'Race', XMAS.on) ? front.about(S.route, `${COURSES[S.route].km.toFixed(1)} km${oneWay() ? ' one way' : ', once round'}. Collect the presents Santa drops.`) : front.about(S.route, `${COURSES[S.route].km.toFixed(1)} km${oneWay() ? ' one way' : S.laps === '1' ? ', one lap' : ' a lap, ' + S.laps + ' laps'}. ${S.level} rivals.${BATTLE() ? ' Shoot them, bash them, and finish first.' : ''}`, S.players);
function applyOpts() { sound.on = S.sound !== 'Off'; document.body.classList.toggle('touch', thumbs()); if (started || wild) animals(); for (const f of $('opts').children) if (f.firstChild.textContent === OPTS.split[0]) f.hidden = S.players === '1' || matchMedia('(pointer:coarse)').matches; else if (f.firstChild.textContent === OPTS.touch[0]) f.hidden = handheld; helpText(); if (duo.live) duo.size(); if (state === 'menu' && regroup()) toGrid(); for (const b of $('settings').querySelectorAll('[data-k]')) b.setAttribute('aria-pressed', S[b.dataset.k] === b.dataset.v); const p = PAINTS[colour()] || PAINTS.Silver, m = mats.Paint; if (m) { m.color.set(p[0]); m.metalness = p[1]; m.roughness = p[2]; } $('shift').hidden = S.gearbox !== 'Manual'; $('thaw').hidden = state === 'menu' || !thaw(); $('thaw').textContent = GROUND.snow ? 'The snow clears for your next race.' : 'The snow arrives for your next race.'; audio.mute(S.sound === 'Off'); if (state === 'pause') { audio.pause(true); redraw = true; }
  if (rivals) for (const r of XMAS.on ? [] : rivals.list) { const e = r.e; e.paint0 ??= e.paint; e.paint = e.paint0 === colour() ? 'Silver' : e.paint0; rivals.colour(r); } // no rival shares your colour
  if (state === 'menu') for (const f of $('opts').children) if (f.firstChild.textContent === OPTS.laps[0]) f.hidden = oneWay(); trim();
  if (state === 'menu' || race.phase === 'ready') { pack.laps = laps(); pack.level = S.level; if (rivals && fileFor() === HERE && setRoute.k !== +(S.route === 'Hill climb')) toGrid(); if (damage) damage.on = S.damage !== 'Off'; if (state === 'menu') about(); } }
function start() { const fresh = race.phase === 'ready'; if (fresh && elsewhere('race')) return; state = 'drive'; front.close(); $('settings').hidden = $('menu').hidden = true; $('hud').hidden = false; padWait = true; for (const p of duo.P) p.wait = true; if (duo.party) duo.party.race(duo.n); if (fresh) { pack.laps = laps(); pack.level = S.level; race.phase = 'intro'; race.t = 0; film.on = film.grid = true; film.reset(); } filmUi(); steerHome(); sizeHud(); if (duo.live) { $('duo').hidden = false; duo.size(); } audio.start().then(() => audio.pause(state === 'pause')); audio.pause(false); last = 0; snap = true; document.activeElement?.blur?.(); started = true; }
const trim = () => { if (XMAS.on) for (const f of $('opts').children) for (const k of ['laps', 'time', 'weather', 'ghost', 'split']) if (f.firstChild.textContent === OPTS[k][0]) f.hidden = true; }; // settings that have no meaning in the Santa chase
function calm() { tch.ped.clear(); inp.gasT = inp.brakeT = inp.sx = inp.rocketT = 0; tch.steer = null; }
const setting = on => { for (const f of $('opts').children) if (/^(Laps|Rivals)$/.test(f.firstChild.textContent)) f.hidden = !on || oneWay() && f.firstChild.textContent === 'Laps'; trim(); };
const row = (...L) => { for (const b of $('row').children) b.hidden = !L.includes(b.id); };
const places = (end = '', word = 'finished') => { const s = duo.all().map((e, n) => [n + 1, e.pos]).sort((a, b) => word === 'is' ? 0 : a[1] - b[1]).map(([n, p], i) => i ? `player ${n} ${nth(p)}` : `Player ${n} ${word} ${nth(p)}`).join(', ') + end; return s; };
function pause() { if (state !== 'drive') return; state = 'pause'; duo.clear(); $('duo').hidden = true; $('hud').hidden = true; $('menu').hidden = false; $('end').hidden = $('laps').hidden = true; $('pads').hidden = true; $('ttl').textContent = 'Paused'; $('sub').textContent = duo.on && !lap.demo ? places(duo.n === 1 ? ' of 8' : '', 'is') : XMAS.on ? pts(xmas.score) + ' points so far' : (OPEN ? lapText(pack.me) : 'Lap ' + Math.min(pack.laps, lap.n + 1) + ' of ' + pack.laps) + ', ' + nth(pack.me.pos) + ' of 8'; $('sub').hidden = false; $('go').textContent = lap.demo ? 'Keep watching' : 'Resume'; $('watch').textContent = lap.demo ? 'Take the wheel' : 'Watch from here'; $('who').innerHTML = duo.on && !lap.demo ? duo.P.slice(0, duo.n).map((p, n) => p.pad ? `<p><b>Player ${n + 1}</b> ${[['hand', 'Handbrake'], ['reset', 'Back on road'], ['gas', 'Gas'], ['brake', 'Brake'], ['up', 'Shift up'], ['dn', 'Shift down'], ...(BATTLE() ? [['gun', 'Gun'], ['rocket', 'Rocket']] : [])].map(([k, t]) => `<span><b>${p.pad[k]}</b>${t}</span>`).join('')}</p>` : '').join('') : ''; row('go', ...(XMAS.on ? [] : ['watch']), 'again', 'shot', 'sets', 'quit'); $('take').hidden = $('setup').hidden = $('fly').hidden = true; setting(false); audio.pause(true); calm(); $('perf').textContent = report(); }
function setup() { state = 'menu'; $('hud').hidden = $('menu').hidden = true; setting(true); front.ready(); front.home(); applyOpts(); filmUi(); }
function podium() { const O = pack.order, one = i => { const e = O[i], d = document.createElement('div'), n = document.createElement('span'), c = document.createElement('i'), b = document.createElement('b'); d.className = 'p' + (i + 1) + ((e === pack.me || e.human) && !lap.demo ? ' me' : ''); c.style.background = tint(e); n.append(c, e.name); b.textContent = i + 1; d.append(n, b); return d; }; $('podium').replaceChildren(one(1), one(0), one(2)); }
function stats() { // your time, your best lap, and how you did against your ghost
  const L = [], S1 = (t, v, note = '', cls = '') => L.push([t, v, note, cls]), t2 = x => Math.abs(x).toFixed(2) + ' seconds';
  const fights = e => `${e.wrecks === 1 ? '1 wreck' : e.wrecks + ' wrecks'}, wrecked ${e.lost === 1 ? 'once' : e.lost === 2 ? 'twice' : e.lost ? e.lost + ' times' : 'never'}`;
  if (lap.demo) { /* nobody was driving */ } else if (BATTLE()) { if (duo.on) duo.all().forEach((e, n) => S1(`Player ${n + 1}`, fmt(e.done), fights(e))); else { const e = pack.me, top = Math.max(...pack.cars.map(o => o.wrecks)); S1('Race time', fmt(e.done)); S1('Cars you wrecked', e.wrecks, e.wrecks > top ? 'The most of anyone' : '', 'up'); S1('Times wrecked', e.lost, e.lost ? '' : 'Not a single time', 'up'); } } else if (duo.on) duo.all().forEach((e, n) => { const p = duo.P[n]; S1(`Player ${n + 1}`, fmt(e.done), p.laps.length > 1 ? 'Best lap ' + lapFmt(Math.min(...p.laps)) : ''); });
  else { const own = lap.mine.filter(x => x.own), top = own.length ? Math.min(...own.map(x => x.t)) : null, word = OPEN ? 'run' : 'lap', kept = Object.values(lap.kept || {});
    S1('Race time', fmt(pack.me.done), lap.rec ? 'Your best yet' : lap.best[lap.key] ? 'Your best is ' + fmt(lap.best[lap.key]) : '', lap.rec ? 'up' : '');
    if (top === null) S1('Best ' + word, 'Not counted', `Drive the whole ${word} yourself to set one`); else S1('Best ' + word, lapFmt(top), kept.includes(top) ? 'Your best yet' : '', 'up');
    if (top !== null) lap.vs == null ? S1('Ghost', 'Saved', 'Beat it next time') : lap.vs < 0 ? S1('Ghost', 'Beaten', 'By ' + t2(lap.vs), 'up') : S1('Ghost', 'Still ahead', 'By ' + t2(lap.vs), 'dn'); }
  $('stats').replaceChildren(...L.map(([t, v, note, cls]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t; b.textContent = v; if (note) { const s = document.createElement('small'); s.textContent = note; s.className = cls; b.append(s); } d.append(a, b); return d; }));
}
const ORDER = Object.keys(COURSES), after = () => ORDER[(ORDER.indexOf(S.route) + 1) % ORDER.length];
function results() { const O = pack.order, lead = O[0].done; $('res').innerHTML = O.map(e => `<tr class="${e === pack.me || e.human ? 'me' : ''}"><td>${e.pos}</td><td><i style="background:${tint(e)}"></i>${e.name}</td><td>${e.crashed && e.out ? 'Crashed out' : e.out ? 'Engine blew' : !e.done ? 'Still racing' : e === O[0] ? fmt(e.done) : '+' + (e.done - lead).toFixed(1)}</td></tr>`).join(''); }
function xmasEnd() {
  $('ttl').textContent = 'You scored ' + pts(xmas.score); $('sub').hidden = true; const L = [['Presents', pts(xmas.got), 'of ' + pts(xmas.thrown) + ' dropped', ''], ['Santa bumped', xmas.bumps === 1 ? 'Once' : xmas.bumps === 2 ? 'Twice' : xmas.bumps ? xmas.bumps + ' times' : 'Never', xmas.bumps ? '50 points each' : '50 points if you do', ''], ['Your best here', pts(Math.max(lap.was || 0, lap.rec ? xmas.score : 0)), lap.rec ? 'Just now' : lap.selfAll >= 4 ? 'Drive the whole way to set one' : '', lap.rec ? 'up' : '']]; store.x = null;
  $('stats').replaceChildren(...L.map(([t, v, note, cls]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t; b.textContent = v; if (note) { const s = document.createElement('small'); s.textContent = note; s.className = cls; b.append(s); } d.append(a, b); return d; })); }
function ending() { state = 'end'; duo.party?.race(0); /* places can change hands again */ $('who').innerHTML = ''; document.body.classList.remove('film'); $('take').hidden = $('setup').hidden = $('fly').hidden = true; $('cap').classList.remove('on'); $('hud').hidden = true; $('pads').hidden = true; $('menu').hidden = false; $('end').hidden = false; $('laps').hidden = true;
  $('ttl').textContent = lap.demo ? 'Race over' : duo.n > 1 ? duo.all().reduce((a, e) => e.done < a.done ? e : a).name + ' wins' : lap.place === 1 ? 'You won' : 'You finished ' + nth(lap.place); $('sub').textContent = duo.n > 1 && !lap.demo ? places() + (duo.n === 2 ? `, ${Math.abs(pack.me.done - duo.of(1).done).toFixed(1)} seconds apart` : '') : ''; $('sub').hidden = !$('sub').textContent;
  if (XMAS.on) xmasEnd(); else { results(); podium(); stats(); } lap.rest = 0; $('go').textContent = lap.demo ? 'Race' : XMAS.on ? 'Chase again' : 'Race again'; $('next').textContent = 'Next: ' + after(); row('go', 'next', ...(XMAS.on || replay.n < 20 ? [] : ['rep']), 'quit'); calm(); }
$('go').onclick = () => { if (lap.done) toGrid(); start(); }; $('next').onclick = () => { S.route = after(); front.route = S.route; store.set('set', S); if (elsewhere(S.players === 'party' ? 'party' : 'garage')) return; toGrid(); start(); }; $('sets').onclick = () => { $('settings').hidden = false; }; $('sBack').onclick = () => { $('settings').hidden = true; if (state === 'menu' && thaw()) again('garage'); }; $('watch').onclick = () => { if (state === 'pause' && lap.demo) { start(); takeOver(); } else watch(); }; $('bFilm').onclick = watch; $('bPause').onclick = pause; $('bCam').onclick = () => { if (duo.live) S.cam = S.cam ? 0 : 1; else nextCam(); }; $('bReset').onclick = rescue;
$('again').onclick = () => { const f = lap.demo; toGrid(); if (f) watch(); else start(); }; $('quit').onclick = $('setup').onclick = () => { toGrid(); setup(); }; $('rep').onclick = startReplay; $('tower').onclick = () => { dash.full = !dash.full; dash.t = 0; };
$('full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); if (!duo.on) await screen.orientation?.lock?.('landscape').catch(() => { }); } } catch { $('full').textContent = 'Not available here'; } };
for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { if (started && state !== 'pause') audio.start(); }, true); // sound can only begin with a tap
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (state === 'replay' && !replay.paused) $('rpP').click(); } });
// ---------------------------------------------------------------- the replay
function startReplay() { if (state !== 'end' || !replay.start()) return; state = 'replay'; $('menu').hidden = true; $('rp').hidden = false; $('rpS').max = replay.end; document.body.classList.add('film', 'replay'); sky.reset(); moments.reset(); clearSkid(); drifts?.reset(); man.reset(); wild?.reset(); film.on = true; film.grid = false; film.reset(); film.look = { kind: 'chase' }; sky2.cut = true; slow = 0; $('cap').classList.remove('on'); audio.pause(false); $('rep').blur(); bar(); }
function endReplay() { if (state !== 'replay' && !replay.on) return; replay.stop(); sky.reset(); moments.reset(); fire.clear(); clearSkid(); state = 'end'; $('rp').hidden = true; document.body.classList.remove('film', 'replay'); $('menu').hidden = false; film.reset(); film.end = true; lap.rest = -1e9; sky2.cut = true; audio.pause(false); }
function jump(t) { replay.seek(t); sky.reset(); moments.reset(); clearSkid(); drifts?.reset(); film.reset(); if (replay.t < 3) film.look = { kind: 'chase' }; /* from behind while the grid is packed: a roadside camera would be right against a car */ film.end = replay.t >= pack.me.done - .05; sky2.cut = true; bar(); }
function byDrone() { S.fly = !S.fly; store.set('set', S); film.next(); flown(); } // the whole film from the drone, in one take
function flown() { film.fly = !!S.fly; for (const k of ['rpD', 'fly']) $(k).setAttribute('aria-pressed', film.fly); }
function bar() { $('rpS').value = replay.t; $('rpT').textContent = fmt(replay.t) + ' / ' + fmt(replay.end); $('rpP').textContent = replay.paused ? 'Play' : 'Pause'; $('rpP').setAttribute('aria-pressed', replay.paused); $('rpM').setAttribute('aria-pressed', replay.speed < 1); }
function showReplay(dt) { if (!dt) return; const t0 = replay.t, over = replay.step(dt); world.trees.step(dt); world.posts.step(dt); wild?.step(dt, seenBy()); effects(dt); arms.step(dt, true, true); drifts?.step(dt); damage.wet = LK.wet; damage.step(dt); worn.flaps?.step(dt, car); rivals.swing(dt); drama.step(dt); sky.step(dt, trk, car, setRoute.k ? trk.wrap(car.cg.s - trk.s0) : -1); bigMoment(dt, car, replay.along()); let near = 1e9; for (const e of pack.cars) near = Math.min(near, Math.abs(trk.wrap(e.s - pack.me.s))); film.alone = near > 45;
  if (pack.me.done && t0 < pack.me.done && replay.t >= pack.me.done) { film.end = true; film.look = { kind: 'finish' }; film.next(); } if (now - (bar.t || 0) > .2) { bar.t = now; bar(); } if (over) endReplay(); }
$('rpP').onclick = () => { if (!replay.on) return; replay.paused = !replay.paused; audio.pause(replay.paused); bar(); $('rpP').blur(); }; $('rpM').onclick = () => { replay.speed = replay.speed < 1 ? 1 : .3; bar(); $('rpM').blur(); }; $('rpC').onclick = () => { if (S.fly) byDrone(); else film.next(); $('rpC').blur(); }; $('rpD').onclick = $('fly').onclick = e => { byDrone(); e.currentTarget.blur(); }; $('rpX').onclick = () => endReplay(); $('rpS').oninput = () => jump(+$('rpS').value);
addEventListener('resize', () => { fit(); if (!$('hud').hidden) sizeHud(); snap = redraw = true; for (const p of duo.P) p.snap = true; });

// ---------------------------------------------------------------- loop
let last = 0, now = 0, redraw = false;
function tick(dt) { // game time
  now += dt; readInput(dt); wetRoad();
  if (state === 'drive' || state === 'end') {
    drive(); car.step(dt); trk.ground(car.p[0], car.p[2], car.cg); pack.step(dt, race.phase === 'go' ? 0 : race.phase === 'lights' ? 2 : 1); timing(dt); trigger(dt); crash.step(dt, race.phase === 'go' && damage.on); jot(dt); world.trees.step(dt); world.posts.step(dt); wild?.step(dt, seenBy()); effects(dt); drifts?.step(dt); if (xmas) { xmas.step(dt, race.phase === 'go'); collect(); }
    const hit = Math.max(car.hit, car.knock || 0); if (hit > .8 && state === 'drive') { audio.hit(hit); if (!film.on) { shake = Math.min(1.8, shake + hit * .2); navigator.vibrate?.(Math.min(60, hit * 12)); } } if (pack.sparks) { for (const [p, v, u] of pack.sparks) fire.spark(p, u, Math.min(24, v * 4 | 0), 1.3); pack.sparks = null; }
    recover(dt); damage.wet = LK.wet; damage.step(dt); worn.flaps?.step(dt, car); rivals.swing(dt); drama.step(dt); { const h = sky.heli, was = h.mode; sky.step(dt, trk, car, setRoute.k && race.phase === 'go' && !XMAS.on ? pack.me.prog : -1); if (was !== h.mode && h.mode === 'rise' && film.on && !lap.done) { film.news = true; film.next(); } if (h.live && h.mode !== 'wreck' && !film.on) shake = Math.max(shake, .22 * clamp(1 - Math.hypot(h.p[0] - car.p[0], h.p[1] - car.p[1], h.p[2] - car.p[2]) / 34, 0, 1)); }
    { const e = duo.lead(); bigMoment(dt, e.car, race.phase === 'go' && (!XMAS.on || moments.fw) ? e.prog : -1); }
    let near = 1e9; for (const e of pack.cars) near = Math.min(near, Math.abs(trk.wrap(e.s - pack.me.s))); film.alone = near > 45;
    if (state === 'drive' && lap.done && (lap.fin -= dt / (slow > 0 ? .35 : 1)) <= 0) ending(); if (state === 'end' && pack.news && !XMAS.on) results(); if (state === 'end' && lap.demo && (lap.rest += dt) > 14) { toGrid(); watch(); } if (msgT > 0 && (msgT -= dt) <= 0) $('msg').classList.remove('on'); }
  else if (state === 'replay') showReplay(replay.paused ? 0 : dt * replay.speed);
  else if (state === 'menu') { car.in.throttle = 0; car.in.hand = 1; car.in.brake = 0; car.in.steer = .22; car.step(dt); xmas?.step(dt, false); }
}
function bigMoment(dt, c, prog) { // the bomber, the biplane or the fireworks, for whichever car is leading, with the film cameras turned to look
  const m = moments; m.step(dt, c, prog, pack.goal() - prog); if (m.live && !film.on) shake = Math.max(shake, .5 * clamp(1 - m.near / 90, 0, 1));
  if (m.cut) { m.cut = false; if (film.on && !film.end) { film.look = { kind: 'vista', o: { to: m.eye, r: 9, h: .7, up: .5, len: 8, hold: true } }; film.next(); } }
  if (m.sky && (m.mode !== 'fly' || film.end && m.t - m.end > .9)) { m.sky = null; if (m.mode === 'fly' && film.on) { if (state === 'drive' && !duo.on) lap.fin = 7; film.look = { kind: 'vista', o: { to: m.eye, r: 9, h: .7, up: .3, len: 7 } }; film.next(); } } // over the line: turn to the sky
}
const ear = p => { const from = c => { const x = p[0] - c.position.x, y = p[1] - c.position.y, z = p[2] - c.position.z, d = Math.hypot(x, y, z) || 1, e = c.matrixWorld.elements; return [d, (x * e[0] + y * e[1] + z * e[2]) / d]; }; return duo.live ? [Math.min(...duo.cams.slice(0, duo.n).map(c => from(c)[0])), 0] : from(cam); }; // how far off, and left or right. Everyone shares the speakers, so it stays in the middle
function hearMoment() { // the engines, with the note dropping as they go by, and the fizz of the nearest fountain
  const m = moments; if (m.fw) { let d = 1e9, pan = 0; for (const q of m.fw.live) if (q.kind === 5 && m.fw.t < q.stop) { const e = ear(q.at); if (e[0] < d) [d, pan] = e; } audio.fizz(d, pan); return; }
  if (!m.live) { audio.plane(1e9, 0, 0); return; } const [d, pan] = ear(m.p), c = duo.lead().car, w = [0, 1, 2].map(k => m.p[k] - c.p[k]), l = Math.hypot(...w) || 1; audio.plane(d, pan, w.reduce((a, x, k) => a + x * (m.v[k] - c.v[k]), 0) / l);
}
function drawDuo(dt) { // the same scene once from behind each player's car, with the shadows and the light set for each
  const W = R.domElement.width, H = R.domElement.height, near = Math.min(look.view, 1), who = duo.all(), cars = who.map(e => e.car), small = duo.n > 2 ? 0 : near; pose(dt); drama.draw(dt, look.view === 0); for (const f of world.update) f(now); let quiet = null; const close = cars.every(c => Math.hypot(c.p[0] - car.p[0], c.p[2] - car.p[2]) < 14), sun = world.sun.shadow, auto = sun.autoUpdate; // cars this close share one picture of the shadows, which saves drawing it again
  for (const [n, c] of cars.entries()) { const q = duo.pane(n, W, H), v = duo.cams[n]; v.aspect = q.w / q.h; duo.look(n, dt, now, S.cam === 1, !n && inp.keys.KeyB);
    rivals.pose(v.position, trk, n ? 0 : dt, VIEW[small][2]); if (!n) quiet = rivals.list.filter(r => !r.e.human && r.e.out < 2).sort((a, b) => a.d - b.d)[0]; const L = [[car, brakeGlow]]; for (const r of rivals.list) if (r.d < 420 && r.e.out < 2) L.push([r.e.car, r.br]); rivals.lamps(L, v.position, q.h * .5); fx.puff.material.uniforms.h.value = q.h * .5;
    ghost.rig.visible = false; fire.draw(v); arms.draw(v, who[n]); sky.heli.rig.visible = sky.heli.live; moments.draw(v, q.h, near > 0); drifts?.plume.draw(q.h * .5); if (wild) { v.updateMatrixWorld(); wild.draw(v); } drawLine(c, !!(n ? who[n].done : lap.over)); headlamps(v.position, c, n ? 0 : dt); world.weather.draw(v, n ? 0 : dt, pack.all, q.h); world.dome.position.copy(v.position); world.light(c.p[0], c.p[2], dt || .02, duo.P[n].eye); if (!close) sunAt(c); else if (!n) sunAt(car, cars); else sun.autoUpdate = false; world.cull(v.position, VIEW[small][0], VIEW[small][1]);
    lens.render(scene, v, c, { foc: 9, apt: 0, blur: 1, film: .35, ex: G.ex || LK.ex * (1 + ((world.eye || 1) - 1) * clamp((LK.sunI - 2) / 3, 0, 1)) }, dt || 1 / 60, q, cars.filter(o => o !== c), !dt); } sun.autoUpdate = auto;
  duo.hud(dt); audio.update(car, false); audio.rivals([...cars.slice(1).map((c, i) => [c, 5.5, duo.layout === 'side' ? .7 : duo.n > 2 && i !== 1 ? .7 : duo.n > 2 ? -.7 : 0, 0]), ...(quiet ? [[quiet.e.car, quiet.d, 0, 0]] : [])]); { const p = sky.heli.p; audio.heli(sky.heli.live && sky.heli.mode !== 'wreck' ? Math.hypot(p[0] - car.p[0], p[1] - car.p[1], p[2] - car.p[2]) : 1e9, 0, sky.heli.mode === 'spin' ? 1 : 0); } hearMoment();
}
const weatherNow = () => { if (GROUND.snow) return 'Snow'; if (S.weather !== 'Snow') weatherNow.was = S.weather; return weatherNow.was || 'Clear'; }; // Snow chosen or given up in the middle of a race waits for the next one
let storm = null; // the lightning and thunder
const sky2 = { p: 0, id: '', turn: 0, names: '' }; // where a changing race has got to
function weather(dt) { // one look for the whole race, or a slow turn from one to the next as the leading player covers the ground
  if (!world) return; const sort = weatherNow(); if (XMAS.on || S.time !== CHANGING && sort !== CHANGING) { const k = XMAS.on ? 'snow' : LOOKS[S.time]?.[sort] || 'film'; if (sky2.id !== k) { world.prep([k]); world.look(k, k, 0); sky2.id = k; } return; }
  const turn = turnsFor(S.time, sort)[sky2.turn], names = [...new Set(turn.map(t => t[1]))]; if (sky2.names !== names.join() || !sky2.id.includes('>')) { world.prep(names); sky2.names = names.join(); sky2.id = '>'; }
  const go = G.turn ?? (replay.on ? clamp(replay.t / (pack.me.done || replay.end), 0, 1) : clamp(duo.lead().prog / pack.goal(), 0, 1)); sky2.p = dt > .5 || sky2.cut || race.phase === 'ready' || G.turn >= 0 ? go : sky2.p + clamp(go - sky2.p, -dt * .05, dt * .05); sky2.cut = false; const [a, b, t] = at(turn, sky2.p), id = '>' + a + b + t.toFixed(3); if (id !== sky2.id) { world.look(a, b, t); sky2.id = id; }
}
function headlamps(c, own = car, dt = 0) { // the four nearest cars carry light: yours, and three more
  sky.search(duo.lead().car, c, dt); if (LK.lamps < .01) { world.aim(); return; } const L = pack.all.filter(e => (e.out < 2 || e.car === own) && !e.crashed).map(e => [e.car === own ? -1 : Math.hypot(e.car.p[0] - c.x, e.car.p[2] - c.z), e]).sort((a, b) => a[0] - b[0]).slice(0, 4);
  for (let k = 0; k < 4; k++) { const e = L[k]?.[1]; if (!e) { HL[k * 8 + 3] = HL[k * 8 + 7] = 1e-6; continue; }
    const c = e.car, m = c.m, [fl, fr, rl, rr] = [0, 1, 2, 3].map(i => c.broken?.[i] ? 0 : .5), w = c.toW((fr - fl) * 2 * c.c.lamps[1][0], ...c.c.beam), p = c.p, I = (950 + 350 * LK.rain) * LK.lamps * (c.c.glow || 1); // a smashed lamp gives no light, and with one left the beam comes from that side
    HL.set([p[0] + w[0], p[1] + w[1], p[2] + w[2], I * (fl + fr) || 1e-6, -m[2], -m[5] - .012, -m[8], I * (rl + rr) * (c.in.brake > .05 ? .0112 : .0022) || 1e-6], k * 8); }
  world.aim();
}
function sunAt(car, all = [car]) { v1.set(0, 0, 0); for (const c of all) v1.add(v2.set(c.p[0] - c.m[2] * 20, c.p[1], c.p[2] - c.m[8] * 20)); v1.divideScalar(all.length); world.sunTo(v1); }
function draw(dt) {
  weather(dt); storm?.step(dt, world, duo.live ? duo.cams.slice(0, duo.n) : [cam], state !== 'menu'); if (duo.live) return drawDuo(dt);
  pose(dt); camera(dt, now); rivals.pose(cam.position, trk, dt, VIEW[look.view][2]); { const L = [[car, brakeGlow]]; for (const r of rivals.list) if (r.d < 420 && r.e.out < 2) L.push([r.e.car, r.br]); rivals.lamps(L, cam.position, innerHeight * pr * .5); } drama.draw(dt, look.view === 0); arms.draw(cam, film.on || state !== 'drive' && state !== 'pause' ? null : pack.me); sky.heli.rig.visible = sky.heli.live && !(film.on && film.kind === 'heli' && state !== 'menu'); drawLine(); ghost.show(pack.t - lap.t0, !XMAS.on && !BATTLE() && S.ghost === 'On' && (state === 'drive' || state === 'pause') && race.phase === 'go' && !lap.done && !film.on && !duo.on, dt); for (const f of world.update) f(now); world.dome.position.copy(cam.position); world.light(car.p[0], car.p[2], dt || .02);
  headlamps(cam.position, car, dt); world.weather.draw(cam, dt, pack.all, innerHeight * pr); sunAt(car); moments.draw(cam, innerHeight * pr, look.view === 0); drifts?.plume.draw(innerHeight * pr * .5); world.yule?.see(cam.position, innerHeight * pr * .5, LK.fog); xmas?.draw(cam, innerHeight * pr * .5, S.cam === 3 && !film.on, [fx.blob, rivals.list[0].blob]); if (wild) { cam.updateMatrixWorld(); wild.draw(cam); } world.cull(cam.position, VIEW[look.view][0], VIEW[look.view][1]);
  if (S.cam === 3 || state === 'menu') { if (cluster.rev || now - cluster.t > .06) { cluster.t = now; drawCluster(); } }
  if (state === 'drive' && !film.on) dash(); audio.update(car, S.cam === 3 && !film.on); hear(); if (film.cut) { film.cut = false; lens.cut(); }
  const show = film.on || state === 'menu', d = Math.hypot(cam.position.x - car.p[0], cam.position.y - car.p[1], cam.position.z - car.p[2]);
  lens.render(scene, cam, car, { foc: show ? Math.max(1.2, d - (d < 9 ? 1.1 : 0)) : 9, apt: (show || G.free) && film.kind !== 'swoop' && !flying ? (S.cam === 9 ? 0 : .0032) : 0, blur: state !== 'menu' && (S.cam !== 3 || film.on) ? flying ? 1.35 : 1 : 0, film: flying ? .15 : show ? 1 : .35, dig: flying ? 1 : 0, ex: G.ex || (flying ? drone.ex : 1) * LK.ex * (1 + ((world.eye || 1) - 1) * clamp((LK.sunI - 2) / 3, 0, 1)) }, dt || 1 / 60, null, null, !dt);
}
function hear() { // the two nearest rivals, placed left or right of the camera
  if (xmas) { const [d, pan] = ear(pack.cars[0].car.p); audio.carol(d, pan, state === 'drive'); } const e = cam.matrixWorld.elements, L = rivals.list.filter(r => r.e.out < 2).map(r => [r.e.car, r.d]).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([c, d]) => { const x = c.p[0] - cam.position.x, y = c.p[1] - cam.position.y, z = c.p[2] - cam.position.z; return [c, d, (x * e[0] + y * e[1] + z * e[2]) / Math.max(4, d), -((c.v[0] - (film.on ? 0 : car.v[0])) * x + (c.v[2] - (film.on ? 0 : car.v[2])) * z) / Math.max(4, d)]; }); audio.rivals(L); { const p = sky.heli.p, x = p[0] - cam.position.x, y = p[1] - cam.position.y, z = p[2] - cam.position.z, d = Math.hypot(x, y, z) || 1; audio.heli(sky.heli.live && sky.heli.mode !== 'wreck' ? d : 1e9, (x * e[0] + y * e[1] + z * e[2]) / d, sky.heli.mode === 'spin' ? 1 : 0); } hearMoment();
}
const fps = { t: 0, n: 0, v: 0 };
const meter = (() => { // how long the graphics card itself takes, where the browser can say
  const gl = R.getContext(), X = gl.getExtension('EXT_disjoint_timer_query_webgl2'), M = { gpu: 0, open() { }, close() { } }; if (!X) return M; let q = null, wait = false, on = false, n = 0;
  M.open = () => { if (wait) { if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(X.GPU_DISJOINT_EXT)) { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; if (v > .05 && v < 1000) M.gpu = M.gpu ? lerp(M.gpu, v, .3) : v; } wait = false; } return; } if (++n % 6) return; q ||= gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, q); on = true; };
  M.close = () => { if (on) { gl.endQuery(X.TIME_ELAPSED_EXT); on = false; wait = true; } }; return M; })();
const runs = { f: [], j: 0, t: 0, ms: 0, js: 0, best: 16.7, even: 0, tried: false };
{ let was = 0; const gaps = [], tap = t => { if (was) gaps.push(t - was); was = t; if (gaps.length > 5) { const s = [...gaps].sort((a, b) => a - b)[2]; if (s > 7) runs.best = Math.min(runs.best, s); } if (!document.body.dataset.ready && gaps.length < 400) requestAnimationFrame(tap); }; requestAnimationFrame(tap); } // while the files arrive nothing is being drawn, so the screen's own pace shows
// Auto picture aims for 90 frames a second on a screen that can show them, and 60 on one that cannot. A screen only ever shows whole refreshes, so the quickest frames give away how fast it can go even while most of them are late.
function pace(raw, js) {
  if (raw > 1) { runs.f.length = 0; runs.t = 0; return; } runs.f.push(raw * 1000); runs.js = lerp(runs.js || js, js, .05); runs.t += raw; if (runs.t < 1.6 || runs.f.length < 8) return;
  const f = runs.f.sort((a, b) => a - b), n = f.length, keep = Math.ceil(n * .94), g = meter.gpu; let ms = 0; for (let i = 0; i < keep; i++) ms += f[i] / keep; // the few longest are left out, so one hitch while something loads cannot lower the picture
  runs.ms = ms; if (n > 40) runs.best = Math.min(runs.best, Math.max(8.3, f[n * .1 | 0])); runs.f.length = 0; runs.t = 0; if (!look.auto) return;
  if (look.trial) { const [px, aa] = look.trial; look.trial = null; look.px = px; look.msaa = aa; lens.msaa(aa); fit(); return; }
  if (touch && runs.best > 13.5 && ms > 15.5 && ms < 18.5 && !runs.tried && document.body.dataset.ready && ++runs.even > 2) { runs.tried = true; look.trial = [look.px, look.msaa]; look.px = Math.min(look.px, .62e6); look.msaa = 2; lens.msaa(2); fit(); return; } // a fast phone held to every second refresh looks just like a slow screen, so lighten the picture once for a moment and see if it speeds up
  const many = duo.live, goal = runs.best < 13.5 && !many ? 11.1 : 16.7, slow = ms > goal * (goal < 12 || many ? 1.1 : 1.22), cardFree = g > 0 && g < ms * .55;
  if (slow) { look.calm = 0; if (look.rose) { look.max = look.px / 1.15; look.rose = false; }
    if (cardFree && look.view > 0) view(Math.min(look.view, many ? 1 : 9) - 1); // the card is waiting for the rest of the computer, so fewer things to draw helps and fewer pixels would not
    else if (cardFree) return;
    else if (look.px > .95e6) { look.px = Math.max(.95e6, Math.min(look.px, shown()) * (ms > goal * 1.9 ? .62 : .8)); fit(); }
    else if (look.msaa > 2) { look.msaa = 2; lens.msaa(2); }
    else if (look.px > .74e6) { look.px = .74e6; fit(); } else if (lens.q > 1) lens.q = 1; else if (look.view > 0) view(Math.min(look.view, many ? 1 : 9) - 1); else if (lens.q > 0) lens.q = 0; else if (look.px > look.min) { look.px = Math.max(look.min, look.px * .8); fit(); } }
  else { look.rose = false; if (ms < goal * 1.05 && (!g || g < goal * .62) && ++look.calm >= (g ? 3 : 8)) { look.calm = 0; if (lens.q < 2 && look.px >= .7e6) { if (look.tries < 2) { look.tries++; lens.q++; } } else if (look.px < look.max * .97 && shown() >= look.px * .97) { look.px = Math.min(look.max, look.px * 1.15); look.rose = true; fit(); } else if (look.view < look.top && look.grew < 2) { look.grew++; view(look.view + 1); } } }
  function view(v) { look.view = v; world.lean = v === 0; }
  function shown() { const [w, h] = lens.size(); return w * h * (!duo.live ? 1 : duo.n > 2 ? 4 : duo.n); } // a small screen can be drawing fewer pixels than it is allowed
}
const report = () => { const [w, h] = lens.size(); return runs.ms ? `Last measured: ${Math.round(1000 / runs.ms)} frames a second, drawing ${w} × ${h}` + (meter.gpu ? `, graphics card ${meter.gpu.toFixed(1)} ms, game ${runs.js.toFixed(1)} ms.` : `, game ${runs.js.toFixed(1)} ms.`) : ''; };
function frame(t) {
  requestAnimationFrame(frame); if (G.stop || !world || !document.body.dataset.ready) return; if (front.on) { last = 0; return; } const raw = last ? (t - last) / 1000 : 1 / 60; last = t; fps.n++; if (t - fps.t > 500) { const v = Math.round(fps.n * 1000 / (t - fps.t)); if (v !== fps.v && fps.t) $('fps').textContent = (fps.v = v) + ' fps'; fps.t = t; fps.n = 0; } if (state === 'pause') { if (redraw) { redraw = false; draw(0); shot.grab(); } return; } if (G.hold) { draw(0); shot.grab(); last = 0; return; } const dt = Math.min(raw, 1 / 20); if (slow > 0) slow -= dt; const sd = slow > 0 ? dt * .35 : dt; const t0 = performance.now(); tick(sd); meter.open(); draw(sd); meter.close(); shot.grab(); pace(raw, performance.now() - t0);
}
menus.two = () => !!duo?.on && !duo.party; menus.driving = () => state === 'drive' && !front.at; menus.onKind = helpText;
const G = window.__g = { xmas: () => xmas, wear, worn: () => worn, blur: () => blur, menus, duo: () => duo, party: () => party, look, meter, runs, pacer: pace, setLook, report, car, trk, S, cam, R, scene, tick, draw, start, toGrid, inp, lap, applyOpts, stop: false, auto: false, state: () => state, say, nextCam, pack, race, rivals: () => rivals, lights, ending, pause, world: () => world, orb, audio, damage: () => damage, man: () => man, sky: () => sky, storm: () => storm, moments: () => moments, wild: () => wild, arms: () => arms, fire: () => fire, drama: () => drama, recover, rescue, crash: () => crash, replay: () => replay, ghost: () => ghost, startReplay, endReplay, front, show: () => show, jump, film, lens, drone: () => drone, byDrone, watch, takeOver, snap: () => { snap = true; } };
let shot; const near = { herd: animals, weatherNow, car, trk, cam, S, R, pack, race, look, lens, film, lap, sky2, front, toGrid, start, lights, filmUi, pause, fit, get state() { return state; }, get now() { return now; }, set now(v) { now = v; }, get fps() { return fps.v; }, get sky() { return sky; }, get moments() { return moments; }, get duo() { return duo; }, redraw: () => { redraw = true; }, hold: h => { G.hold = h; snap = true; }, turn: p => { G.turn = p; } }; // what the screenshot button needs to see
duo = makeDuo({ crash: () => crash, pack, trk, race, S, thumbs, tint, fmt, nth, self1: () => lap.self, rescue1: () => rescue(), inp, tch, arms: () => arms }); G.shot = shot = makeSnap(near); buildMenu(); setLook(); flown(); load().then(() => requestAnimationFrame(frame)).catch(e => { console.error(e); front.fail(); });
