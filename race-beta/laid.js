// Courses laid on the one map. road: stretches of the network in roads.bin, by sample number, in driving order.
const LOOP = { road: [[14464, 16386], [16390, 16469], [655, 1384], [10671, 12038], [14398, 14463]], from: [-3345.07, 1126.06], start: 70, end: 8080, ease: 5, round: [[-3269.4, 1033.4, 13.1]], 
  course: { thick: true, fork: 8065, low: 3612, arch: 'PEAK DRIFT', paint: [-6500, 200, 1.15, 3584, 3072, 1792, 1536], bunting: [3664, 3916], bales: [[8155, 8281, 1, 2.6], [8121, 8195, -1, 1.7], [3982, 4054, 1, 1.4], [5448, 5498, 1, 1.4]], steel: [[2412, 2522, -1]] } }; // driven both ways round, from two starts
export const LAID = {
  'Hill climb': LOOP, 'Moor start': LOOP,
  'Moor crossing': { road: [[14099, 13897], [16476, 17477], [4780, 6367], [2969, 2907], [2905, 1386], [10670, 10670], [1385, 736], [734, 652], [650, 466], [464, 430], [428, 240]], start: 512, end: 10399, ease: 5, round: [[-17.3, 17.4, 13.3]],
    course: { open: true, arch: 'MOOR CROSSING', paint: [-6800, -300, 1.6, 4608, 2720, 2304, 1360], bunting: [10269, 10519], inn: true, far: { x: -6800, z: -300, w: 7372.8, h: 4352, W: 1920, H: 1136 } } },
  'Escape': { road: [[14099, 13897], [13895, 13864], [13864, 12068], [14368, 16386], [16390, 16469], [650, 466], [464, 430], [428, 240]], start: 360, end: 8610, ease: 5, round: [],
    course: { open: true, plain: true, bare: true, arch: '', fin: 'YOU MADE IT', bunting: [0, 0], inn: true } }, // mission 1. bare: no arch, lights or flags at the start
  // the blockout of the new story: the same road, but from 2 km before the inn. lead: the part that the survey does not have
  'Lights out': { road: [[14367, 13897], [13895, 13864], [13864, 12068], [14368, 16386], [16390, 16469], [650, 466], [464, 430], [428, 240]], lead: { to: 14367, by: [[2110, -150], [1830, -152], [1540, -190], [1230, -150]], wide: 1400 }, start: 50, end: 10700, ease: 5, round: [],
    course: { open: true, plain: true, bare: true, arch: '', fin: '', bunting: [0, 0], inn: true } },
  'Grand loop': { road: [[13895, 13864], [13864, 12068], [12068, 10670], [1385, 2906], [2906, 2971], [6368, 5819], [5819, 5005], [5005, 4779], [17479, 16848], [16848, 16474]],
    from: [-10.28, 10.25], round: [[-4849, 3051, 13.3], [-17.3, 17.4, 13.3]],
    course: { arch: 'GRAND LOOP', paint: [-5400, -450, 1.4, 4096, 3328, 2048, 1664], bunting: [14600, 14705], inn: true, far: { x: -5400, z: -450, w: 5734.4, h: 4659.2, W: 1536, H: 1248 } } },
  'Moor triangle': { from: [-2250.6,4170.1], road: [[2971,3369],[7067,6369],[5819,6368]],
    course: {"arch":"MOOR TRIANGLE","plain":true,"bunting":[0,0]} },
  'Farm lanes': { from: [-1428.8,-998.5], road: [[22617,22644],[22644,22820],[22820,23632],[26817,26463],[26463,26197],[24305,24148],[24148,23914],[30992,30954],[30954,30649]],
    course: {"arch":"FARM LANES","plain":true,"bunting":[0,0]} },
  'Valley loop': { from: [-4720,658.3], road: [[20692,21778],[21778,22198],[15168,16262],[16262,16288],[16288,16389],[16389,16473],[651,465],[465,429],[33665,33756],[33756,33833],[30261,30227],[30227,30214],[30214,30119],[30119,30082],[30082,29840]],
    course: {"arch":"VALLEY LOOP","plain":true,"bunting":[0,0]} },
};
LAID['Lights out 2'] = LAID['Lights out'];
