// Telescope panel: the view through the keeper's brass telescope.
// Real J2000 star positions, gnomonic projection, drag to pan, wheel/pinch to zoom.

const DEG = Math.PI / 180;
const HR = 15 * DEG;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (e0, e1, x) => {
  const k = clamp((x - e0) / (e1 - e0), 0, 1);
  return k * k * (3 - 2 * k);
};

// Star colour by rough spectral class.
const TINT = {
  O: [170, 196, 255],
  B: [192, 210, 255],
  A: [228, 236, 255],
  F: [255, 247, 234],
  G: [255, 238, 205],
  K: [255, 210, 156],
  R: [255, 182, 128], // K5 / orange-red
  M: [255, 160, 110],
};

// key: [RA hours, Dec degrees, magnitude, class, label]
const STARS = {
  // Orion
  betelgeuse: [5.919, 7.407, 0.5, 'M', 'Betelgeuse'],
  rigel: [5.242, -8.202, 0.13, 'B', 'Rigel'],
  bellatrix: [5.419, 6.35, 1.64, 'B', 'Bellatrix'],
  mintaka: [5.533, -0.299, 2.23, 'B'],
  alnilam: [5.604, -1.202, 1.69, 'B'],
  alnitak: [5.679, -1.943, 1.77, 'O'],
  saiph: [5.796, -9.67, 2.06, 'B', 'Saiph'],
  meissa: [5.586, 9.934, 3.39, 'O'],
  pi1Ori: [4.915, 10.151, 4.65, 'A'],
  pi2Ori: [4.843, 8.9, 4.35, 'A'],
  pi3Ori: [4.83, 6.961, 3.19, 'F'],
  pi4Ori: [4.853, 5.605, 3.68, 'B'],
  pi5Ori: [4.904, 2.441, 3.71, 'B'],
  pi6Ori: [4.976, 1.714, 4.47, 'K'],
  muOri: [6.04, 9.648, 4.12, 'A'],
  xiOri: [6.198, 14.209, 4.48, 'B'],
  nuOri: [6.126, 14.768, 4.42, 'B'],
  chi1Ori: [5.906, 20.276, 4.39, 'G'],
  chi2Ori: [6.065, 20.138, 4.63, 'B'],
  iotaOri: [5.59, -5.91, 2.77, 'O'],
  // Big Dipper
  dubhe: [11.062, 61.751, 1.79, 'K', 'Dubhe'],
  merak: [11.031, 56.382, 2.37, 'A', 'Merak'],
  phecda: [11.897, 53.695, 2.44, 'A'],
  megrez: [12.257, 57.033, 3.31, 'A'],
  alioth: [12.9, 55.96, 1.77, 'A', 'Alioth'],
  mizar: [13.399, 54.925, 2.27, 'A', 'Mizar'],
  alcor: [13.42, 54.988, 4.01, 'A'],
  alkaid: [13.792, 49.313, 1.86, 'B', 'Alkaid'],
  // Little Dipper
  polaris: [2.53, 89.264, 1.98, 'F', 'Polaris'],
  yildun: [17.537, 86.586, 4.36, 'A'],
  epsUMi: [16.766, 82.037, 4.21, 'G'],
  zetaUMi: [15.734, 77.795, 4.32, 'A'],
  kochab: [14.845, 74.156, 2.08, 'K', 'Kochab'],
  pherkad: [15.346, 71.834, 3.05, 'A'],
  etaUMi: [16.292, 75.755, 4.95, 'F'],
  // Cassiopeia
  caph: [0.153, 59.15, 2.27, 'F', 'Caph'],
  schedar: [0.675, 56.537, 2.24, 'K', 'Schedar'],
  navi: [0.945, 60.717, 2.15, 'B'],
  ruchbah: [1.43, 60.235, 2.68, 'A'],
  segin: [1.907, 63.67, 3.37, 'B'],
  // Cygnus
  deneb: [20.691, 45.28, 1.25, 'A', 'Deneb'],
  sadr: [20.37, 40.257, 2.23, 'F', 'Sadr'],
  albireo: [19.512, 27.96, 3.05, 'K', 'Albireo'],
  gienah: [20.77, 33.97, 2.48, 'K'],
  deltaCyg: [19.75, 45.131, 2.87, 'B'],
  // Lyra
  vega: [18.616, 38.784, 0.03, 'A', 'Vega'],
  epsLyr: [18.739, 39.67, 4.7, 'A'],
  zetaLyr: [18.746, 37.605, 4.3, 'A'],
  delta2Lyr: [18.908, 36.899, 4.3, 'M'],
  sulafat: [18.983, 32.69, 3.25, 'B'],
  sheliak: [18.835, 33.363, 3.52, 'B'],
  // Scorpius
  antares: [16.49, -26.432, 1.06, 'M', 'Antares'],
  graffias: [16.091, -19.806, 2.62, 'B'],
  dschubba: [16.006, -22.622, 2.29, 'B'],
  piSco: [15.981, -26.114, 2.89, 'B'],
  sigmaSco: [16.353, -25.593, 2.89, 'B'],
  tauSco: [16.598, -28.216, 2.82, 'B'],
  epsSco: [16.836, -34.293, 2.29, 'K'],
  mu1Sco: [16.864, -38.047, 3.0, 'B'],
  zeta2Sco: [16.91, -42.362, 3.6, 'K'],
  etaSco: [17.203, -43.239, 3.33, 'F'],
  sargas: [17.622, -42.998, 1.86, 'F'],
  iota1Sco: [17.793, -40.127, 3.0, 'F'],
  kappaSco: [17.708, -39.03, 2.39, 'B'],
  shaula: [17.56, -37.104, 1.62, 'B', 'Shaula'],
  lesath: [17.513, -37.296, 2.7, 'B'],
  // Pleiades
  alcyone: [3.791, 24.105, 2.87, 'B'],
  atlas: [3.819, 24.053, 3.62, 'B'],
  electra: [3.748, 24.113, 3.7, 'B'],
  maia: [3.763, 24.368, 3.87, 'B'],
  merope: [3.772, 23.948, 4.14, 'B'],
  taygeta: [3.754, 24.467, 4.3, 'B'],
  pleione: [3.819, 24.137, 5.05, 'B'],
  celaeno: [3.746, 24.289, 5.45, 'B'],
  // Named bright stars
  sirius: [6.752, -16.716, -1.46, 'A', 'Sirius'],
  aldebaran: [4.599, 16.509, 0.85, 'R', 'Aldebaran'],
  capella: [5.278, 45.998, 0.08, 'G', 'Capella'],
  arcturus: [14.261, 19.182, -0.05, 'K', 'Arcturus'],
  altair: [19.846, 8.868, 0.76, 'A', 'Altair'],
  procyon: [7.655, 5.225, 0.34, 'F', 'Procyon'],
  spica: [13.42, -11.161, 0.97, 'B', 'Spica'],
  regulus: [10.139, 11.967, 1.35, 'B', 'Regulus'],
  // Supporting cast so neighbouring sky looks right (no lines)
  elnath: [5.438, 28.608, 1.65, 'B'],
  zetaTau: [5.627, 21.143, 3.0, 'B'],
  gammaTau: [4.33, 15.628, 3.65, 'K'],
  delta1Tau: [4.382, 17.543, 3.76, 'K'],
  epsTau: [4.477, 19.18, 3.53, 'K'],
  theta2Tau: [4.478, 15.871, 3.4, 'A'],
  castor: [7.577, 31.888, 1.58, 'A'],
  pollux: [7.755, 28.026, 1.14, 'K'],
  alhena: [6.629, 16.399, 1.93, 'A'],
  mebsuta: [6.732, 25.131, 3.06, 'G'],
  tejat: [6.383, 22.514, 2.87, 'M'],
  wasat: [7.335, 21.982, 3.53, 'F'],
  mirzam: [6.378, -17.956, 1.98, 'B'],
  wezen: [7.14, -26.393, 1.83, 'F'],
  adhara: [6.977, -28.972, 1.5, 'B'],
  aludra: [7.402, -29.303, 2.45, 'B'],
  arneb: [5.546, -17.822, 2.58, 'F'],
  nihal: [5.471, -20.759, 2.84, 'G'],
  cursa: [5.131, -5.086, 2.78, 'A'],
  mirfak: [3.405, 49.861, 1.79, 'F'],
  algol: [3.136, 40.956, 2.1, 'B'],
  alpheratz: [0.14, 29.09, 2.06, 'B'],
  mirach: [1.162, 35.621, 2.05, 'M'],
  almach: [2.065, 42.33, 2.1, 'K'],
  hamal: [2.12, 23.462, 2.0, 'K'],
  menkalinan: [5.992, 44.947, 1.9, 'A'],
  denebola: [11.818, 14.572, 2.13, 'A'],
  algieba: [10.333, 19.842, 2.08, 'K'],
  zosma: [11.235, 20.524, 2.56, 'A'],
  izar: [14.75, 27.074, 2.35, 'K'],
  alphecca: [15.578, 26.715, 2.22, 'A'],
  eltanin: [17.943, 51.489, 2.23, 'K'],
  rastaban: [17.507, 52.301, 2.79, 'G'],
  thuban: [14.073, 64.376, 3.65, 'A'],
  alderamin: [21.31, 62.585, 2.45, 'A'],
  tarazed: [19.771, 10.613, 2.72, 'K'],
  rasalhague: [17.582, 12.56, 2.08, 'A'],
  sabik: [17.173, -15.725, 2.43, 'A'],
  kausAus: [18.403, -34.385, 1.85, 'B'],
  nunki: [18.921, -26.297, 2.05, 'B'],
  ascella: [19.044, -29.88, 2.6, 'A'],
  kausMed: [18.35, -29.828, 2.7, 'K'],
  kausBor: [18.466, -25.421, 2.81, 'K'],
  alnasl: [18.097, -30.424, 2.98, 'K'],
  alphaLup: [14.699, -47.388, 2.3, 'B'],
  rigilKent: [14.66, -60.835, -0.27, 'G'],
  hadar: [14.064, -60.373, 0.61, 'B'],
  enif: [21.736, 9.875, 2.39, 'K'],
  scheat: [23.063, 28.083, 2.42, 'M'],
  markab: [23.079, 15.205, 2.49, 'B'],
  algenib: [0.221, 15.184, 2.83, 'B'],
  porrima: [12.694, -1.449, 2.74, 'F'],
  vindemiatrix: [13.036, 10.959, 2.85, 'G'],
  gienahCrv: [12.263, -17.542, 2.58, 'B'],
  kraz: [12.573, -23.397, 2.65, 'G'],
  alphard: [9.46, -8.659, 1.98, 'K'],
  canopus: [6.4, -52.696, -0.74, 'F'],
  achernar: [1.629, -57.237, 0.46, 'B'],
  fomalhaut: [22.961, -29.622, 1.16, 'A'],
};

const CONSTELLATIONS = [
  {
    id: 'orion', name: 'Orion', sub: 'The hunter', fov: 46,
    stars: ['betelgeuse', 'rigel', 'bellatrix', 'mintaka', 'alnilam', 'alnitak', 'saiph', 'meissa'],
    lines: [
      ['meissa', 'betelgeuse'], ['meissa', 'bellatrix'], ['betelgeuse', 'alnitak'], ['bellatrix', 'mintaka'],
      ['mintaka', 'alnilam'], ['alnilam', 'alnitak'], ['alnitak', 'saiph'], ['mintaka', 'rigel'],
      ['bellatrix', 'pi3Ori'], ['pi1Ori', 'pi2Ori'], ['pi2Ori', 'pi3Ori'], ['pi3Ori', 'pi4Ori'],
      ['pi4Ori', 'pi5Ori'], ['pi5Ori', 'pi6Ori'],
      ['betelgeuse', 'muOri'], ['muOri', 'xiOri'], ['xiOri', 'nuOri'], ['xiOri', 'chi2Ori'], ['chi2Ori', 'chi1Ori'],
    ],
    note: 'Betelgeuse, his red shoulder, is so big that if it sat where the Sun is, it would swallow Mars.',
  },
  {
    id: 'bigdipper', name: 'Big Dipper', sub: 'Seven stars of Ursa Major, the great bear', fov: 46,
    stars: ['dubhe', 'merak', 'phecda', 'megrez', 'alioth', 'mizar', 'alkaid'],
    lines: [
      ['dubhe', 'merak'], ['merak', 'phecda'], ['phecda', 'megrez'], ['megrez', 'dubhe'],
      ['megrez', 'alioth'], ['alioth', 'mizar'], ['mizar', 'alkaid'],
    ],
    note: 'Run a line from Merak through Dubhe and keep going. You hit Polaris. Sailors have leaned on that trick for centuries.',
  },
  {
    id: 'littledipper', name: 'Little Dipper', sub: 'Ursa Minor, the little bear', fov: 50,
    stars: ['polaris', 'yildun', 'epsUMi', 'zetaUMi', 'kochab', 'pherkad', 'etaUMi'],
    lines: [
      ['polaris', 'yildun'], ['yildun', 'epsUMi'], ['epsUMi', 'zetaUMi'], ['zetaUMi', 'kochab'],
      ['kochab', 'pherkad'], ['pherkad', 'etaUMi'], ['etaUMi', 'zetaUMi'],
    ],
    note: 'Polaris barely moves all night while everything wheels around it. Its height above the horizon is roughly your latitude.',
  },
  {
    id: 'cassiopeia', name: 'Cassiopeia', sub: 'The queen on her throne', fov: 46,
    stars: ['caph', 'schedar', 'navi', 'ruchbah', 'segin'],
    lines: [['caph', 'schedar'], ['schedar', 'navi'], ['navi', 'ruchbah'], ['ruchbah', 'segin']],
    note: 'The W. She sits across the pole from the Dipper, so when one is low the other is high.',
  },
  {
    id: 'cygnus', name: 'Cygnus', sub: 'The swan, also the Northern Cross', fov: 48,
    stars: ['deneb', 'sadr', 'albireo', 'gienah', 'deltaCyg'],
    lines: [['deneb', 'sadr'], ['sadr', 'albireo'], ['gienah', 'sadr'], ['sadr', 'deltaCyg']],
    note: 'The swan flying down the Milky Way. Albireo, the beak, splits into gold and blue in a small telescope.',
  },
  {
    id: 'lyra', name: 'Lyra', sub: 'The lyre', fov: 34,
    stars: ['vega', 'epsLyr', 'zetaLyr', 'delta2Lyr', 'sulafat', 'sheliak'],
    lines: [
      ['vega', 'epsLyr'], ['vega', 'zetaLyr'], ['epsLyr', 'zetaLyr'], ['zetaLyr', 'delta2Lyr'],
      ['delta2Lyr', 'sulafat'], ['sulafat', 'sheliak'], ['sheliak', 'zetaLyr'],
    ],
    note: 'Vega was the pole star around 12,000 BC and gets the job back around the year 13,700.',
  },
  {
    id: 'scorpius', name: 'Scorpius', sub: 'The scorpion', fov: 50,
    stars: ['antares', 'graffias', 'dschubba', 'piSco', 'sigmaSco', 'tauSco', 'epsSco', 'mu1Sco', 'zeta2Sco',
      'etaSco', 'sargas', 'iota1Sco', 'kappaSco', 'shaula', 'lesath'],
    lines: [
      ['graffias', 'dschubba'], ['dschubba', 'piSco'], ['dschubba', 'sigmaSco'], ['sigmaSco', 'antares'],
      ['antares', 'tauSco'], ['tauSco', 'epsSco'], ['epsSco', 'mu1Sco'], ['mu1Sco', 'zeta2Sco'],
      ['zeta2Sco', 'etaSco'], ['etaSco', 'sargas'], ['sargas', 'iota1Sco'], ['iota1Sco', 'kappaSco'],
      ['kappaSco', 'shaula'], ['shaula', 'lesath'],
    ],
    note: 'Antares means rival of Mars, because it is just as red. Low in the south for northern sailors.',
  },
  {
    id: 'pleiades', name: 'Pleiades', sub: 'M45, the Seven Sisters', fov: 12,
    stars: ['alcyone', 'atlas', 'electra', 'maia', 'merope', 'taygeta', 'pleione', 'celaeno'],
    lines: [],
    note: 'The Seven Sisters. Most people count six. About a hundred million years old, which is young for stars.',
  },
];

const STAR_NOTES = {
  sirius: 'The brightest star in the night sky, and one of the closest. Its light left about 8.6 years ago.',
  aldebaran: 'The bull\'s red eye. It looks like part of the Hyades cluster but sits well in front of it.',
  capella: 'Looks like one yellow star. It is really two giant stars in a tight orbit, with a faint pair further out.',
  arcturus: 'Follow the curve of the Dipper\'s handle and you arc to Arcturus. Orange, close by, and moving fast.',
  altair: 'Spins so fast it is visibly squashed, wider at the equator than at the poles.',
  procyon: 'Procyon means before the dog. It rises just ahead of Sirius, the dog star.',
  spica: 'Arc to Arcturus, then speed on to Spica. The second half of the Dipper trick.',
  regulus: 'The heart of Leo. It sits almost on the Sun\'s path, so the Moon passes in front of it now and then.',
};
const NAMED = ['sirius', 'aldebaran', 'capella', 'arcturus', 'altair', 'procyon', 'spica', 'regulus'];

const IDLE = {
  name: 'Open sky', sub: 'Nothing in particular',
  note: 'Drag to look around. Pick a constellation and the glass will find it.',
};

// Equatorial -> galactic rotation (J2000). gal = M * eq, eq = M^T * gal.
const GAL = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];

function radec(raH, decD) {
  const a = raH * HR, d = decD * DEG, c = Math.cos(d);
  return [c * Math.cos(a), c * Math.sin(a), Math.sin(d)];
}

function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rnd) {
  let u = 0, v = 0;
  while (u === 0) u = rnd();
  while (v === 0) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function makeSprite(rgb, size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, a, white] of stops) {
    const col = white ? [255, 255, 255] : rgb;
    gr.addColorStop(o, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}

const ENGRAVING = 'KEEPER’S GLASS · NO. 1907 · 75 MM OBJECTIVE · DO NOT POINT AT THE SUN · ';

export const css = `
.panel.panel-telescope{background:radial-gradient(120% 95% at 50% 46%,rgba(6,10,16,.97) 0%,rgba(1,2,4,.985) 58%,#000 100%);backdrop-filter:none;-webkit-backdrop-filter:none}
.panel-telescope .tel{--d:min(88vw,82vh);--t:calc(var(--d)*.046);position:relative;box-sizing:border-box;width:100%;height:100%;display:grid;
  grid-template-columns:minmax(0,1fr) var(--d) minmax(0,1fr);grid-template-rows:1fr auto auto 1fr;
  grid-template-areas:". eye ." "head eye card" "chips eye card" ". eye .";column-gap:clamp(24px,3.4vw,56px);row-gap:22px;
  padding:24px clamp(20px,3vw,48px);align-items:center;color:var(--ink,#e9eef2);font-family:var(--f-body,system-ui,sans-serif)}
.panel-telescope .panel-close{z-index:5;border-color:rgba(184,145,79,.45)}
.tel-head{grid-area:head;align-self:end;justify-self:end;text-align:right;max-width:300px}
.tel-kicker{font-family:var(--f-mono,ui-monospace,monospace);font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:var(--brass,#b8914f);margin:0 0 10px}
.tel-title{font-family:var(--f-display,Impact,"Arial Narrow",sans-serif);font-weight:800;font-size:clamp(40px,4.2vw,64px);line-height:.9;letter-spacing:.01em;margin:0 0 14px;color:var(--ink,#e9eef2)}
.tel-help{font-size:14px;line-height:1.5;color:var(--dim,#93a4b0);margin:0}
.tel-chips{grid-area:chips;position:relative;align-self:start;justify-self:end;display:flex;flex-direction:column;align-items:flex-end;gap:6px;margin:0;padding:0;list-style:none}
.tel-chip{appearance:none;-webkit-appearance:none;min-height:44px;padding:0 16px 0 18px;border-radius:999px;border:1px solid rgba(184,145,79,.28);background:rgba(184,145,79,.05);
  color:var(--dim,#93a4b0);font:500 14px/1 var(--f-body,system-ui,sans-serif);letter-spacing:.01em;cursor:pointer;display:inline-flex;align-items:center;gap:10px;white-space:nowrap;
  transition:color .25s,background .25s,border-color .25s,box-shadow .25s;-webkit-tap-highlight-color:transparent}
.tel-chip::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.45;transition:opacity .25s,box-shadow .25s}
.tel-chip:hover{color:var(--ink,#e9eef2);border-color:rgba(184,145,79,.6)}
.tel-chip:focus-visible{outline:2px solid var(--lamp,#ffd9a0);outline-offset:2px}
.tel-chip[aria-pressed="true"]{color:var(--lamp,#ffd9a0);border-color:rgba(255,217,160,.65);background:rgba(255,183,96,.1);box-shadow:0 0 24px rgba(255,183,96,.12)}
.tel-chip[aria-pressed="true"]::before{opacity:1;box-shadow:0 0 8px var(--lampHot,#ffb760)}
.tel-eye{grid-area:eye;position:relative;width:var(--d);height:var(--d);border-radius:50%;justify-self:center;
  background:conic-gradient(from 210deg,#20160a,#5a4326 9%,#9c7a42 15%,#4a361c 23%,#1a1208 36%,#3c2c18 48%,#745a33 57%,#2e2111 66%,#140e06 78%,#55402a 90%,#20160a);
  box-shadow:0 0 0 1px rgba(255,220,160,.14),0 40px 120px rgba(0,0,0,.9),0 0 90px rgba(255,183,96,.05)}
.tel-eye::before{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;
  background:repeating-conic-gradient(rgba(0,0,0,.34) 0 .9deg,rgba(255,230,180,.06) .9deg 1.8deg);
  -webkit-mask:radial-gradient(circle,transparent calc(50% - var(--t)*.42),#000 calc(50% - var(--t)*.38),#000 calc(50% - 1px),transparent 50%);
  mask:radial-gradient(circle,transparent calc(50% - var(--t)*.42),#000 calc(50% - var(--t)*.38),#000 calc(50% - 1px),transparent 50%)}
.tel-eye::after{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;
  box-shadow:inset 0 2px 2px rgba(255,235,200,.22),inset 0 -3px 6px rgba(0,0,0,.6)}
.tel-engrave{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.tel-engrave text{font-family:var(--f-mono,ui-monospace,monospace);font-size:2.05px;letter-spacing:.42px;fill:rgba(255,228,180,.30)}
.tel-engrave .sh{fill:rgba(0,0,0,.55)}
.tel-glass{position:absolute;inset:var(--t);border-radius:50%;overflow:hidden;background:radial-gradient(circle at 50% 50%,#070d18 0%,#03060c 62%,#010203 100%);
  box-shadow:0 0 0 2px #0b0804,0 0 0 3px rgba(255,220,160,.12)}
.tel-glass canvas{position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:50%}
.tel-sky{touch-action:none;cursor:grab;outline:none}
.tel-sky.drag{cursor:grabbing}
.tel-sky:focus-visible + .tel-over{box-shadow:inset 0 0 0 2px rgba(255,217,160,.5)}
.tel-over{pointer-events:none}
.tel-glint{position:absolute;inset:0;border-radius:50%;pointer-events:none;
  background:radial-gradient(60% 40% at 30% 18%,rgba(190,215,255,.055),transparent 70%),radial-gradient(40% 30% at 74% 86%,rgba(255,220,170,.025),transparent 70%)}
.tel-read{position:absolute;left:50%;bottom:calc(var(--t)*-.05 - 30px);transform:translateX(-50%);white-space:nowrap;
  font-family:var(--f-mono,ui-monospace,monospace);font-size:11px;letter-spacing:.14em;color:rgba(147,164,176,.75)}
.tel-card{grid-area:card;align-self:center;justify-self:start;max-width:320px;position:relative;padding:4px 0 4px 22px;border-left:1px solid rgba(184,145,79,.35)}
.tel-card-in{transition:opacity .35s ease,transform .35s ease}
.tel-card.swap .tel-card-in{opacity:0;transform:translateY(6px)}
.tel-card-name{font-family:var(--f-display,Impact,"Arial Narrow",sans-serif);font-weight:700;font-size:clamp(30px,2.8vw,42px);line-height:1;margin:0 0 6px;color:var(--lamp,#ffd9a0);letter-spacing:.01em}
.tel-card-sub{font-size:13px;color:var(--dim,#93a4b0);margin:0 0 16px}
.tel-card-note{font-family:var(--f-hand,"Caveat","Segoe Print",cursive);font-size:24px;line-height:1.22;color:var(--ink,#e9eef2);margin:0}
.tel-card-sig{display:block;margin-top:10px;font-family:var(--f-mono,ui-monospace,monospace);font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:rgba(184,145,79,.8)}
@media (max-width:899px),(max-aspect-ratio:5/4){
  .panel-telescope .tel{--d:min(92vw,calc(100vh - 300px),66vh);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;
    padding:max(64px,env(safe-area-inset-top)) 0 max(14px,env(safe-area-inset-bottom));overflow:hidden}
  @supports (height:100dvh){.panel-telescope .tel{--d:min(92vw,calc(100dvh - 300px),66dvh)}}
  .tel-head{position:absolute;top:max(14px,env(safe-area-inset-top));left:18px;text-align:left;max-width:none}
  .tel-kicker{margin:0;font-size:10px;letter-spacing:.14em;line-height:44px}
  .tel-title,.tel-help{display:none}
  .tel-eye{flex:none;margin-bottom:22px}
  .tel-read{font-size:10px;letter-spacing:.1em;bottom:-26px}
  .tel-card{align-self:stretch;max-width:none;margin:0 18px;padding:2px 0 2px 14px;min-height:100px}
  .tel-card-name{font-size:28px;margin:0 0 2px;display:inline-block}
  .tel-card-sub{display:inline;margin:0 0 0 8px;font-size:12px}
  .tel-card-note{font-size:21px;margin-top:6px}
  .tel-card-sig{display:none}
  .tel-chips{flex-direction:row;align-items:center;align-self:stretch;overflow-x:auto;overflow-y:hidden;padding:2px 18px;gap:8px;scroll-snap-type:x proximity;
    scrollbar-width:none;-webkit-mask:linear-gradient(90deg,transparent,#000 18px,#000 calc(100% - 18px),transparent);mask:linear-gradient(90deg,transparent,#000 18px,#000 calc(100% - 18px),transparent)}
  .tel-chips::-webkit-scrollbar{display:none}
  .tel-chips li{flex:none;scroll-snap-align:center}
}
@media (max-width:899px) and (max-height:600px) and (orientation:landscape){
  .panel-telescope .tel{--d:min(70vh,60vw)}
}
@media (prefers-reduced-motion:reduce){.tel-card-in{transition:none}}
`;

export function createTelescopePanel({ sound, onClose } = {}) {
  // ---------- DOM ----------
  const el = document.createElement('div');
  el.className = 'panel panel-telescope';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Telescope: the night sky');
  el.innerHTML = `
    <button class="panel-close" type="button">Back to the room</button>
    <div class="tel">
      <header class="tel-head">
        <p class="tel-kicker">The keeper's telescope</p>
        <h2 class="tel-title">Tonight's sky</h2>
        <p class="tel-help">Real stars, where they really are. Drag to look around, scroll or pinch to zoom.</p>
      </header>
      <div class="tel-eye">
        <svg class="tel-engrave" viewBox="0 0 100 100" aria-hidden="true">
          <defs><path id="tel-ring-path" d="M50,50 m-47.75,0 a47.75,47.75 0 1,1 95.5,0 a47.75,47.75 0 1,1 -95.5,0"/></defs>
          <text class="sh" dy=".22"><textPath href="#tel-ring-path" startOffset="0">${ENGRAVING}${ENGRAVING}</textPath></text>
          <text><textPath href="#tel-ring-path" startOffset="0">${ENGRAVING}${ENGRAVING}</textPath></text>
        </svg>
        <div class="tel-glass">
          <canvas class="tel-sky" tabindex="0" aria-label="Star field. Drag or use arrow keys to look around."></canvas>
          <canvas class="tel-over" aria-hidden="true"></canvas>
          <div class="tel-glint" aria-hidden="true"></div>
        </div>
        <div class="tel-read" aria-hidden="true"></div>
      </div>
      <section class="tel-card" aria-live="polite">
        <div class="tel-card-in">
          <h3 class="tel-card-name"></h3>
          <p class="tel-card-sub"></p>
          <p class="tel-card-note"></p>
          <span class="tel-card-sig">From the keeper's notes</span>
        </div>
      </section>
      <ul class="tel-chips" aria-label="Find a constellation"></ul>
    </div>`;

  const $ = (s) => el.querySelector(s);
  const closeBtn = $('.panel-close');
  const eye = $('.tel-eye');
  const glass = $('.tel-glass');
  const cv = $('.tel-sky');
  const ov = $('.tel-over');
  const readEl = $('.tel-read');
  const card = $('.tel-card');
  const cName = $('.tel-card-name');
  const cSub = $('.tel-card-sub');
  const cNote = $('.tel-card-note');
  const chipList = $('.tel-chips');
  const ctx = cv.getContext('2d');
  const octx = ov.getContext('2d');

  // The engraving id must be unique if several panels ever exist.
  const uid = 'tel-ring-' + Math.random().toString(36).slice(2, 8);
  el.querySelector('#tel-ring-path').id = uid;
  el.querySelectorAll('textPath').forEach((tp) => tp.setAttribute('href', '#' + uid));

  closeBtn.addEventListener('click', () => {
    safeUi('click');
    if (onClose) onClose();
  });

  function safeUi(kind) {
    try {
      if (sound && sound.ctx && sound.on !== false) sound.ui(kind);
    } catch (e) { /* audio is optional */ }
  }

  // ---------- data prep ----------
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmall = Math.min(window.innerWidth, window.innerHeight) < 600;

  const starKeys = Object.keys(STARS);
  const bright = starKeys.map((k) => {
    const [ra, dec, mag, cls, label] = STARS[k];
    return { key: k, ra, dec, mag, rgb: TINT[cls] || TINT.F, label, v: radec(ra, dec), phase: Math.random() * 7, sx: 0, sy: 0, vis: false, r: 0 };
  });
  const byKey = {};
  bright.forEach((s) => (byKey[s.key] = s));
  bright.sort((a, b) => b.mag - a.mag); // faint first so bright ones paint on top

  CONSTELLATIONS.forEach((c) => {
    let x = 0, y = 0, z = 0;
    c.stars.forEach((k) => { const v = byKey[k].v; x += v[0]; y += v[1]; z += v[2]; });
    const n = Math.hypot(x, y, z);
    c.v = [x / n, y / n, z / n];
    c.ra = (((Math.atan2(c.v[1], c.v[0]) / HR) % 24) + 24) % 24;
    c.dec = Math.asin(c.v[2]) / DEG;
    c.alpha = 0;
    c.labels = c.stars.filter((k) => byKey[k].label);
  });

  const rnd = mulberry(1907);
  // Background stars uniform on the sphere, magnitude ~ 10^(0.5 m) counts.
  const NBG = isSmall ? 1200 : 1500;
  const bg = new Float32Array(NBG * 3);
  const bgMag = new Float32Array(NBG);
  const bgTint = new Uint8Array(NBG);
  const lo = Math.pow(10, 0.5 * 3.5), hi = Math.pow(10, 0.5 * 6.3);
  for (let i = 0; i < NBG; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    bg[i * 3] = r * Math.cos(a); bg[i * 3 + 1] = r * Math.sin(a); bg[i * 3 + 2] = z;
    bgMag[i] = Math.log10(lo + rnd() * (hi - lo)) / 0.5;
    const t = rnd();
    bgTint[i] = t < 0.18 ? 0 : t < 0.78 ? 1 : t < 0.93 ? 2 : 3;
  }
  // Group background stars into magnitude buckets for cheap drawing.
  const BG_COL = ['200,214,255', '236,240,255', '255,240,214', '255,212,170'];

  // Milky Way particles along the galactic plane.
  const NMW = isSmall ? 5200 : 8000;
  const mw = new Float32Array(NMW * 3);
  const mwB = new Uint8Array(NMW); // brightness bucket
  const NBLOB = isSmall ? 360 : 560;
  const blob = new Float32Array(NBLOB * 3);
  const blobS = new Float32Array(NBLOB * 2); // size (rad), alpha
  function galToEq(l, b, out, o) {
    const cb = Math.cos(b);
    const g0 = cb * Math.cos(l), g1 = cb * Math.sin(l), g2 = Math.sin(b);
    out[o] = GAL[0][0] * g0 + GAL[1][0] * g1 + GAL[2][0] * g2;
    out[o + 1] = GAL[0][1] * g0 + GAL[1][1] * g1 + GAL[2][1] * g2;
    out[o + 2] = GAL[0][2] * g0 + GAL[1][2] * g1 + GAL[2][2] * g2;
  }
  function sampleL() {
    for (;;) {
      const l = rnd() * Math.PI * 2;
      const dl = Math.atan2(Math.sin(l), Math.cos(l));
      const w = 0.3 + 0.7 * Math.exp(-Math.pow(dl / (65 * DEG), 2));
      if (rnd() < w) return l;
    }
  }
  for (let i = 0; i < NMW; ) {
    const l = sampleL();
    const dl = Math.atan2(Math.sin(l), Math.cos(l));
    const sig = 6 * DEG * (1 + 0.7 * Math.exp(-Math.pow(dl / (25 * DEG), 2)));
    const b = gauss(rnd) * sig;
    // Great Rift: dust lane from Cygnus to Sagittarius thins the band.
    const ldeg = l / DEG;
    if (ldeg > 8 && ldeg < 80 && Math.abs(b / DEG - 1.5 + (ldeg - 40) * 0.02) < 2.6 && rnd() < 0.72) continue;
    galToEq(l, b, mw, i * 3);
    mwB[i] = Math.abs(b) < 4 * DEG && rnd() < 0.5 ? 1 : 0;
    i++;
  }
  for (let i = 0; i < NBLOB; i++) {
    const l = sampleL();
    const dl = Math.atan2(Math.sin(l), Math.cos(l));
    const sig = 4.5 * DEG * (1 + 0.8 * Math.exp(-Math.pow(dl / (25 * DEG), 2)));
    galToEq(l, gauss(rnd) * sig, blob, i * 3);
    const central = Math.exp(-Math.pow(dl / (60 * DEG), 2));
    blobS[i * 2] = (3.2 + rnd() * 4.5) * DEG * (1 + central * 0.5);
    blobS[i * 2 + 1] = (0.03 + rnd() * 0.03) * (0.5 + central * 0.8);
  }

  const DSO = [
    { v: radec(5.588, -5.39), size: 1.1, rgb: [255, 170, 200], a: 0.5, stretch: 1, pa: 0 }, // M42
    { v: radec(0.712, 41.269), size: 3.2, rgb: [255, 236, 214], a: 0.32, stretch: 0.32, pa: 38, ra: 0.712, dec: 41.269 }, // M31
    { v: radec(3.79, 24.15), size: 1.6, rgb: [150, 185, 255], a: 0.16, stretch: 1, pa: 0 }, // Pleiades haze
  ];

  // Sprites
  const spriteCache = {};
  function haloSprite(rgb) {
    const k = rgb.join(',');
    if (!spriteCache[k]) {
      spriteCache[k] = makeSprite(rgb, 64, [
        [0, 1, true], [0.08, 0.85, true], [0.16, 0.5, false], [0.32, 0.14, false], [0.6, 0.03, false], [1, 0, false],
      ]);
    }
    return spriteCache[k];
  }
  const blobSprite = makeSprite([200, 210, 235], 64, [[0, 1, false], [0.35, 0.55, false], [0.7, 0.14, false], [1, 0, false]]);
  const blobWarm = makeSprite([255, 226, 196], 64, [[0, 1, false], [0.35, 0.55, false], [0.7, 0.14, false], [1, 0, false]]);
  const dsoSprites = DSO.map((d) => makeSprite(d.rgb, 64, [[0, 1, false], [0.25, 0.5, false], [0.6, 0.12, false], [1, 0, false]]));

  // ---------- chips ----------
  const chips = {};
  CONSTELLATIONS.forEach((c) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tel-chip';
    b.textContent = c.name;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      safeUi('click');
      slewTo(c.ra, c.dec, c.fov);
    });
    li.appendChild(b);
    chipList.appendChild(li);
    chips[c.id] = b;
  });

  // ---------- view state ----------
  const orion = CONSTELLATIONS[0];
  const view = { ra: orion.ra * HR, dec: orion.dec * DEG, fov: orion.fov * DEG };
  let vx = 0, vy = 0; // inertia, css px/s
  let slew = null;
  let isOpen = false;
  let locked = null; // constellation or star key object
  let lastInteract = -10;
  let clock = 0;

  // ---------- sizing ----------
  let W = 0, D = 0, R = 0, dpr = 1, cssSize = 0;
  function resize() {
    const rect = glass.getBoundingClientRect();
    const s = Math.round(rect.width);
    if (!s) return;
    const nd = Math.min(window.devicePixelRatio || 1, isSmall ? 2 : 2);
    const nW = Math.round(s * nd);
    if (nW === W && nd === dpr) return;
    cssSize = s; dpr = nd; W = nW; D = W; R = W / 2;
    cv.width = cv.height = W;
    ov.width = ov.height = W;
    drawOverlay();
  }

  function drawOverlay() {
    const g = octx;
    g.clearRect(0, 0, W, W);
    const c = R;
    // vignette
    let gr = g.createRadialGradient(c, c, R * 0.45, c, c, R);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.62, 'rgba(0,0,0,0.18)');
    gr.addColorStop(0.88, 'rgba(0,0,0,0.62)');
    gr.addColorStop(1, 'rgba(0,0,0,0.96)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, W);
    // chromatic rim: soft fringe, blue inside, warm outside
    gr = g.createRadialGradient(c, c, R * 0.9, c, c, R);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.55, 'rgba(70,120,255,0.07)');
    gr.addColorStop(0.8, 'rgba(255,110,70,0.08)');
    gr.addColorStop(0.93, 'rgba(255,180,120,0.05)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = gr;
    g.fillRect(0, 0, W, W);
    g.restore();
    // reticle
    const u = dpr;
    g.strokeStyle = 'rgba(255,224,180,0.16)';
    g.lineWidth = Math.max(1, 0.8 * u);
    const gap = R * 0.06, len = R * 0.9;
    g.beginPath();
    g.moveTo(c - len, c); g.lineTo(c - gap, c);
    g.moveTo(c + gap, c); g.lineTo(c + len, c);
    g.moveTo(c, c - len); g.lineTo(c, c - gap);
    g.moveTo(c, c + gap); g.lineTo(c, c + len);
    g.stroke();
    g.strokeStyle = 'rgba(255,224,180,0.10)';
    g.beginPath(); g.arc(c, c, R * 0.33, 0, Math.PI * 2); g.stroke();
    // ticks along crosshair
    g.strokeStyle = 'rgba(255,224,180,0.14)';
    g.beginPath();
    for (let i = 1; i <= 8; i++) {
      const d = gap + (len - gap) * (i / 8);
      const tl = (i % 2 ? 0.012 : 0.024) * R;
      g.moveTo(c - d, c - tl); g.lineTo(c - d, c + tl);
      g.moveTo(c + d, c - tl); g.lineTo(c + d, c + tl);
      g.moveTo(c - tl, c - d); g.lineTo(c + tl, c - d);
      g.moveTo(c - tl, c + d); g.lineTo(c + tl, c + d);
    }
    g.stroke();
    // centre dot
    g.fillStyle = 'rgba(255,200,140,0.35)';
    g.beginPath(); g.arc(c, c, 1.3 * u, 0, Math.PI * 2); g.fill();
    // compass letters
    g.font = `${Math.round(Math.max(9, R * 0.03) )}px "IBM Plex Mono", ui-monospace, monospace`;
    g.fillStyle = 'rgba(255,224,180,0.28)';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', c, c - R * 0.93);
    g.fillText('E', c - R * 0.93, c);
  }

  // ---------- projection ----------
  let fx, fy, fz, ex, ey, nx, ny, nz, scale, cosLim;
  function setupProjection() {
    const ca = Math.cos(view.ra), sa = Math.sin(view.ra), cd = Math.cos(view.dec), sd = Math.sin(view.dec);
    fx = cd * ca; fy = cd * sa; fz = sd;
    ex = -sa; ey = ca;
    nx = -sd * ca; ny = -sd * sa; nz = cd;
    scale = R / Math.tan(view.fov / 2);
    cosLim = Math.cos(Math.min(80 * DEG, view.fov * 0.5 * 1.45));
  }

  // ---------- interaction ----------
  const pointers = new Map();
  let pinch = null;
  let lastMove = 0;
  function panBy(dxCss, dyCss) {
    const k = (dpr / scale) || 0.001;
    const cd = Math.max(Math.cos(view.dec), 0.18);
    view.ra += (dxCss * k) / cd;
    view.dec = clamp(view.dec + dyCss * k, -89.4 * DEG, 89.4 * DEG);
  }
  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    slew = null; vx = vy = 0;
    cv.classList.add('drag');
    lastInteract = clock;
    lastMove = performance.now();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, fov: view.fov };
    }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    lastInteract = clock;
    if (pointers.size >= 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      view.fov = clamp(pinch.fov * (pinch.d / d), Math.min(30 * DEG, view.fov), 70 * DEG);
      panBy(dx / 2, dy / 2);
      return;
    }
    panBy(dx, dy);
    const now = performance.now();
    const dt = Math.max(1, now - lastMove) / 1000;
    lastMove = now;
    vx = lerp(vx, dx / dt, 0.35);
    vy = lerp(vy, dy / dt, 0.35);
  });
  const endPtr = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      cv.classList.remove('drag');
      if (performance.now() - lastMove > 90) vx = vy = 0;
      vx *= 0.6; vy *= 0.6;
      const sp = Math.hypot(vx, vy), max = 1600;
      if (sp > max) { vx *= max / sp; vy *= max / sp; }
    }
  };
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('lostpointercapture', endPtr);
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    slew = null;
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    view.fov = clamp(view.fov * Math.exp(dy * 0.0012), Math.min(30 * DEG, view.fov), 70 * DEG);
    lastInteract = clock;
  }, { passive: false });
  cv.addEventListener('keydown', (e) => {
    const step = cssSize * 0.06;
    const m = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (m) { e.preventDefault(); slew = null; vx = m[0] * 4; vy = m[1] * 4; lastInteract = clock; }
    else if (e.key === '+' || e.key === '=') view.fov = clamp(view.fov * 0.9, Math.min(30 * DEG, view.fov), 70 * DEG);
    else if (e.key === '-') view.fov = clamp(view.fov / 0.9, Math.min(30 * DEG, view.fov), 70 * DEG);
  });

  function slewTo(raH, decD, fovD) {
    const tr = raH * HR;
    let dra = tr - view.ra;
    dra = Math.atan2(Math.sin(dra), Math.cos(dra));
    const a = [Math.cos(view.dec) * Math.cos(view.ra), Math.cos(view.dec) * Math.sin(view.ra), Math.sin(view.dec)];
    const b = radec(raH, decD);
    const sep = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / DEG;
    vx = vy = 0;
    slew = {
      ra0: view.ra, dra, dec0: view.dec, dec1: decD * DEG, fov0: view.fov, fov1: (fovD || 50) * DEG,
      t: 0, dur: reduceMotion ? 0.01 : clamp(0.9 + sep / 70, 1.0, 2.6),
    };
  }

  // ---------- lock / card ----------
  function setCard(info, sig) {
    card.classList.add('swap');
    clearTimeout(setCard.tm);
    setCard.tm = setTimeout(() => {
      cName.textContent = info.name;
      cSub.textContent = info.sub;
      cNote.textContent = info.note;
      $('.tel-card-sig').style.visibility = sig ? 'visible' : 'hidden';
      card.classList.remove('swap');
    }, cssSize ? 220 : 0);
  }
  function angTo(v) {
    return Math.acos(clamp(v[0] * fx + v[1] * fy + v[2] * fz, -1, 1)) / DEG;
  }
  function evalLock(silent) {
    let best = null, bestD = 1e9;
    for (const c of CONSTELLATIONS) {
      const d = angTo(c.v);
      const lim = locked === c ? 16 : 14;
      if (d < lim && d < bestD) { best = c; bestD = d; }
    }
    let target = best;
    if (!target) {
      for (const k of NAMED) {
        const d = angTo(byKey[k].v);
        const lim = locked && locked.key === k ? 8 : 6;
        if (d < lim && d < bestD) { target = { key: k, star: byKey[k] }; bestD = d; }
      }
    }
    const id = target ? target.id || target.key : null;
    const cur = locked ? locked.id || locked.key : null;
    if (id === cur) return;
    locked = target;
    for (const c of CONSTELLATIONS) chips[c.id].setAttribute('aria-pressed', String(c.id === id));
    if (id && chips[id] && chipList.scrollWidth > chipList.clientWidth + 4) {
      const ch = chips[id].parentNode;
      const left = ch.offsetLeft - (chipList.clientWidth - ch.offsetWidth) / 2;
      try { chipList.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (e) { chipList.scrollLeft = left; }
    }
    if (!target) setCard(IDLE, false);
    else if (target.id) setCard(target, true);
    else setCard({ name: target.star.label, sub: 'Bright star, magnitude ' + target.star.mag.toFixed(2), note: STAR_NOTES[target.key] }, true);
    if (target && !silent) safeUi('blip');
  }

  // ---------- render ----------
  const FONT = '"IBM Plex Mono", ui-monospace, monospace';
  function project(v, out) {
    const c = v[0] * fx + v[1] * fy + v[2] * fz;
    if (c < cosLim) return false;
    const x = (v[0] * ex + v[1] * ey) / c;
    const y = (v[0] * nx + v[1] * ny + v[2] * nz) / c;
    out.sx = R - x * scale;
    out.sy = R - y * scale;
    return true;
  }
  const tmp = { sx: 0, sy: 0 };

  function render(t) {
    if (!W) return;
    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, W);
    const zoom = Math.sqrt((50 * DEG) / view.fov);
    const sz = Math.max(0.7, Math.min(1.15, cssSize / 640)) * dpr * zoom;
    const R2 = (R + 6) * (R + 6);

    // Milky Way: diffuse blobs
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < NBLOB; i++) {
      const o = i * 3;
      const c = blob[o] * fx + blob[o + 1] * fy + blob[o + 2] * fz;
      if (c < cosLim - 0.12) continue;
      if (c < 0.2) continue;
      const x = (blob[o] * ex + blob[o + 1] * ey) / c;
      const y = (blob[o] * nx + blob[o + 1] * ny + blob[o + 2] * nz) / c;
      const sx = R - x * scale, sy = R - y * scale;
      const s = blobS[i * 2] * scale;
      if (sx + s < 0 || sx - s > W || sy + s < 0 || sy - s > W) continue;
      g.globalAlpha = blobS[i * 2 + 1];
      g.drawImage(i % 3 ? blobSprite : blobWarm, sx - s, sy - s, s * 2, s * 2);
    }
    // Milky Way: grain
    const px = Math.max(1, Math.round(dpr * 0.9));
    for (let pass = 0; pass < 2; pass++) {
      g.globalAlpha = 1;
      g.fillStyle = pass ? 'rgba(235,232,255,0.55)' : 'rgba(205,214,245,0.3)';
      for (let i = 0; i < NMW; i++) {
        if (mwB[i] !== pass) continue;
        const o = i * 3;
        const c = mw[o] * fx + mw[o + 1] * fy + mw[o + 2] * fz;
        if (c < cosLim) continue;
        const x = (mw[o] * ex + mw[o + 1] * ey) / c;
        const y = (mw[o] * nx + mw[o + 1] * ny + mw[o + 2] * nz) / c;
        const sx = R - x * scale, sy = R - y * scale;
        const dx = sx - R, dy = sy - R;
        if (dx * dx + dy * dy > R2) continue;
        g.fillRect(sx, sy, px, px);
      }
    }

    // Deep sky fuzzies
    for (let i = 0; i < DSO.length; i++) {
      const d = DSO[i];
      if (!project(d.v, tmp)) continue;
      const s = d.size * DEG * scale;
      let ang = 0;
      if (d.stretch !== 1) {
        const pa = d.pa * DEG, cdc = Math.cos(d.dec * DEG);
        const v2 = radec(d.ra + (Math.sin(pa) / Math.max(cdc, 0.1)) / 15, d.dec + Math.cos(pa));
        const t2 = { sx: 0, sy: 0 };
        if (project(v2, t2)) ang = Math.atan2(t2.sy - tmp.sy, t2.sx - tmp.sx) - Math.PI / 2;
      }
      g.save();
      g.globalAlpha = d.a;
      g.translate(tmp.sx, tmp.sy);
      g.rotate(ang);
      g.scale(d.stretch, 1);
      g.drawImage(dsoSprites[i], -s, -s, s * 2, s * 2);
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';

    // Faint background stars
    for (let i = 0; i < NBG; i++) {
      const o = i * 3;
      const c = bg[o] * fx + bg[o + 1] * fy + bg[o + 2] * fz;
      if (c < cosLim) continue;
      const x = (bg[o] * ex + bg[o + 1] * ey) / c;
      const y = (bg[o] * nx + bg[o + 1] * ny + bg[o + 2] * nz) / c;
      const sx = R - x * scale, sy = R - y * scale;
      const dx = sx - R, dy = sy - R;
      if (dx * dx + dy * dy > R2) continue;
      const m = bgMag[i];
      const a = clamp(1.15 - (m - 3.5) / 3.6, 0.26, 1);
      const s = Math.max(1, (0.55 + 0.42 * (6.6 - m)) * sz * 0.95);
      g.fillStyle = `rgba(${BG_COL[bgTint[i]]},${a.toFixed(3)})`;
      g.fillRect(sx - s / 2, sy - s / 2, s, s);
    }

    // Constellation lines
    for (const c of CONSTELLATIONS) {
      if (c.alpha < 0.01 || !c.lines.length) continue;
      const lw = Math.max(1, 1.1 * dpr);
      for (let pass = 0; pass < 2; pass++) {
        g.lineWidth = pass ? lw : lw * 4;
        g.strokeStyle = pass ? `rgba(255,232,196,${(0.62 * c.alpha).toFixed(3)})` : `rgba(255,190,120,${(0.07 * c.alpha).toFixed(3)})`;
        g.lineCap = 'round';
        g.beginPath();
        for (const [ka, kb] of c.lines) {
          const A = byKey[ka], B = byKey[kb];
          const pa = { sx: 0, sy: 0 }, pb = { sx: 0, sy: 0 };
          if (!project(A.v, pa) || !project(B.v, pb)) continue;
          const dx = pb.sx - pa.sx, dy = pb.sy - pa.sy, L = Math.hypot(dx, dy);
          const ga = (0.55 + 0.42 * (6.6 - A.mag)) * sz * 1.3 + 3 * dpr;
          const gb = (0.55 + 0.42 * (6.6 - B.mag)) * sz * 1.3 + 3 * dpr;
          if (L < ga + gb + 2) continue;
          // Ease the line in from its first star.
          const grow = smooth(0, 1, c.alpha * 1.25);
          const ux = dx / L, uy = dy / L;
          const x0 = pa.sx + ux * ga, y0 = pa.sy + uy * ga;
          const len = (L - ga - gb) * grow;
          g.moveTo(x0, y0);
          g.lineTo(x0 + ux * len, y0 + uy * len);
        }
        g.stroke();
      }
    }

    // Bright (catalogued) stars
    g.globalCompositeOperation = 'lighter';
    for (const s of bright) {
      s.vis = project(s.v, s);
      if (!s.vis) continue;
      const dx = s.sx - R, dy = s.sy - R;
      if (dx * dx + dy * dy > R2 * 1.1) { s.vis = false; continue; }
      const m = s.mag;
      let a = clamp(1.15 - (m - 1) / 6, 0.22, 1);
      if (m < 2.8 && !reduceMotion) {
        a *= 1 + 0.13 * Math.sin(t * (2.3 + s.phase * 0.7) + s.phase * 9) * Math.sin(t * 1.3 + s.phase * 4);
      }
      const r = (0.55 + 0.42 * (6.6 - m)) * sz;
      s.r = r;
      const rgb = s.rgb;
      if (m > 4.3) {
        g.globalAlpha = 1;
        g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(a * 0.9).toFixed(3)})`;
        const q = Math.max(1, r * 1.1);
        g.fillRect(s.sx - q / 2, s.sy - q / 2, q, q);
        continue;
      }
      const hs = r * (m < 1.5 ? 9 : 7);
      g.globalAlpha = clamp(a, 0, 1);
      g.drawImage(haloSprite(rgb), s.sx - hs, s.sy - hs, hs * 2, hs * 2);
      if (m < 1.2) {
        // wide soft bloom for the showpieces
        const bs = r * 20;
        g.globalAlpha = 0.16 * a;
        g.drawImage(haloSprite(rgb), s.sx - bs, s.sy - bs, bs * 2, bs * 2);
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;

    // Labels
    const fs = Math.round(Math.max(9.5, Math.min(12, cssSize / 52)) * dpr);
    g.font = `${fs}px ${FONT}`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const lab = [];
    NAMED.forEach((k) => lab.push([byKey[k], 1]));
    for (const c of CONSTELLATIONS) if (c.alpha > 0.02) c.labels.forEach((k) => lab.push([byKey[k], c.alpha]));
    const seen = new Set();
    const boxes = [];
    lab.sort((a, b) => a[0].mag - b[0].mag);
    for (const [s, w] of lab) {
      if (!s.vis || seen.has(s.key)) continue;
      seen.add(s.key);
      const dx = s.sx - R, dy = s.sy - R;
      const rr = Math.sqrt(dx * dx + dy * dy) / R;
      const a = smooth(0.78, 0.45, rr) * w * 0.8;
      if (a < 0.02) continue;
      const tw = g.measureText(s.label).width;
      let lx = s.sx + s.r * 1.3 + 5 * dpr, ly = s.sy + fs * 0.8;
      const hit = (x, y) => boxes.some((b) => x < b[2] && x + tw > b[0] && y - fs * 0.6 < b[3] && y + fs * 0.6 > b[1]);
      if (hit(lx, ly)) { ly = s.sy - fs * 0.9; }
      if (hit(lx, ly)) { lx = s.sx - s.r * 1.3 - 5 * dpr - tw; ly = s.sy + fs * 0.8; }
      if (hit(lx, ly)) continue;
      boxes.push([lx, ly - fs * 0.6, lx + tw, ly + fs * 0.6]);
      g.fillStyle = `rgba(255,217,160,${a.toFixed(3)})`;
      g.fillText(s.label, lx, ly);
    }
  }

  // ---------- frame ----------
  let readTm = 0;
  function update(dt, t) {
    if (!isOpen) return;
    dt = Math.min(dt || 0.016, 0.1);
    clock = t != null ? t : clock + dt;
    if (!W) resize();
    if (slew) {
      slew.t += dt;
      const k = clamp(slew.t / slew.dur, 0, 1);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      view.ra = slew.ra0 + slew.dra * e;
      view.dec = lerp(slew.dec0, slew.dec1, e);
      view.fov = lerp(slew.fov0, slew.fov1, e);
      if (k >= 1) slew = null;
    } else if (!pointers.size) {
      if (vx || vy) {
        panBy(vx * dt, vy * dt);
        const f = Math.exp(-dt * 3.2);
        vx *= f; vy *= f;
        if (Math.abs(vx) < 2 && Math.abs(vy) < 2) vx = vy = 0;
      }
      // slow sidereal drift: the sky slides west (to the right)
      if (!reduceMotion) view.ra += 0.035 * DEG * dt;
    }
    view.ra = ((view.ra % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    setupProjection();
    evalLock(false);
    for (const c of CONSTELLATIONS) {
      const d = angTo(c.v);
      const target = locked === c ? smooth(16, 9, d) : 0;
      c.alpha = lerp(c.alpha, target, 1 - Math.exp(-dt * (target > c.alpha ? 2.4 : 4)));
    }
    render(clock);
    readTm -= dt;
    if (readTm <= 0) {
      readTm = 0.15;
      const raH = view.ra / HR;
      const h = Math.floor(raH), m = Math.floor((raH - h) * 60);
      const dd = view.dec / DEG, ad = Math.abs(dd);
      const dg = Math.floor(ad), dm = Math.floor((ad - dg) * 60);
      readEl.textContent = `RA ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m   DEC ${dd < 0 ? '−' : '+'}${String(dg).padStart(2, '0')}° ${String(dm).padStart(2, '0')}′   FIELD ${Math.round(view.fov / DEG)}°`;
    }
  }

  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => { W = 0; resize(); if (isOpen) { setupProjection(); render(clock); } }).observe(glass);
  }
  window.addEventListener('resize', () => { W = 0; resize(); });

  function open() {
    if (isOpen) return;
    isOpen = true;
    el.classList.add('open');
    W = 0;
    resize();
    setupProjection();
    evalLock(true);
    if (!locked && !cName.textContent) setCard(IDLE, false);
    render(clock);
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    el.classList.remove('open');
    pointers.clear();
    pinch = null;
    cv.classList.remove('drag');
  }

  // initial card text (no animation)
  cName.textContent = '';

  return {
    el,
    open,
    close,
    update,
    get isOpen() { return isOpen; },
    // handy for tests/debug
    _slewTo: (id) => { const c = CONSTELLATIONS.find((x) => x.id === id); if (c) slewTo(c.ra, c.dec, c.fov); },
  };
}
