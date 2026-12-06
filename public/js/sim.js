/* 多培养皿、多细胞系与跨界合成生物学仿真引擎 */
import {
  TAU, clamp, lerp, rnd, WORLD, MAX_CELLS, INITIAL_CELLS,
  HOURS_PER_SEC, PHASES, PHASE_FRAC, FG, FIELD_SPECS,
  KINGDOM_META, LINE_PALETTE, CELL_TYPES, PROMOTERS, GENES, REPORTERS,
  DEFAULT_AGRO_PLASMIDS, isCompatibleWithHost
} from './data.js';

let constructSeq = 0;
let dishSeq = 0;
let lineSeq = 0;

export function normalizeConstruct(c) {
  const genes = Array.isArray(c.genes) && c.genes.length
    ? c.genes.filter((g) => GENES[g]).slice(0, 4)
    : (c.gene && GENES[c.gene] ? [c.gene] : []);
  const promoter = PROMOTERS[c.promoter] ? c.promoter : 'CMV';
  const linker = ['P2A', 'IRES', 'RBS'].includes(c.linker) ? c.linker : 'P2A';
  return {
    id: c.id || ('c' + (++constructSeq)),
    promoter,
    genes: genes.length ? genes : ['EGFP'],
    linker,
    copies: clamp(Number(c.copies) || 2, 1, 8)
  };
}

export function newConstruct(promoter, genes, copies = 2, linker = 'P2A') {
  const arr = Array.isArray(genes) ? genes : [genes];
  return normalizeConstruct({ promoter, genes: arr, copies, linker });
}

export function formatConstructText(c) {
  const p = PROMOTERS[c.promoter]?.name || c.promoter;
  const gText = (c.genes || []).map((g) => GENES[g]?.name || g).join(`-${c.linker || 'P2A'}-`);
  return `${p}→${gText}`;
}

export function defaultEdits(typeId) {
  return { ...(CELL_TYPES[typeId]?.defaultEdits || {}) };
}

export function calcOsmolarity(env) {
  // Approximate osmotic pressure (mOsm/kg) from NaCl + glucose/sucrose + buffer base
  return Math.round(env.salt * 1.85 + env.glucose * 1.1 + 25);
}

export function freshEnv(kingdom = 'animal', plantForm = null) {
  const km = KINGDOM_META[kingdom] || KINGDOM_META.animal;
  const salt = kingdom === 'plant' && plantForm === 'protoplast' ? 160 : km.defaultSalt;
  return {
    temp: km.defaultTemp,
    o2: 21,
    o2Set: 21,
    glucose: kingdom === 'plant' ? 28 : 25,
    lactate: 0.8,
    ph: kingdom === 'plant' ? 5.80 : kingdom === 'prokaryote' ? 7.05 : 7.35,
    serum: 10,
    salt,
    // Selection & lethal agents
    puro: 0, g418: 0, hygro: 0, kan: 0, amp: 0, cm: 0, basta: 0,
    azide: 0, rotenone: 0,
    stauro: 0, noco: 0,
    // Nutrients & inducers
    trp: 0,
    gln: kingdom === 'animal' ? 4 : 0,
    thy: 0,
    dap: 0,
    ara: 0,
    iptg: 0,
    dox: 0,
    as: 0,
    // Hormones & factors
    auxin: kingdom === 'plant' ? 2 : 0,
    cyto: kingdom === 'plant' ? 1 : 0,
    aba: 0,
    ga3: 0,
    tnf: 0,
    egf: 0,
    // Physical
    light: false,
    uv: 0,
    // Timers
    puroT: 0,
    nocoT: 0
  };
}

export function makeFields() {
  const fields = {};
  const fieldTmp = {};
  for (const name of Object.keys(FIELD_SPECS)) {
    fields[name] = new Float32Array(FG.n * FG.m);
    fieldTmp[name] = new Float32Array(FG.n * FG.m);
  }
  return { fields, fieldTmp };
}

export function createDish(name = null) {
  dishSeq++;
  const label = name || `培养皿 ${String.fromCharCode(64 + ((dishSeq - 1) % 26) + 1)}${Math.ceil(dishSeq / 26)}`;
  const { fields, fieldTmp } = makeFields();
  return {
    id: 'dish_' + dishSeq,
    name: label,
    timeH: 0,
    lastHist: -1,
    lastDensityH: -1,
    lastDeathLogH: -99,
    nextId: 1,
    totalDivisions: 0,
    deaths: 0,
    selectedId: null,
    hoveredId: null,
    pendingSelect: undefined,
    lines: [],
    cells: [],
    env: freshEnv('animal'),
    camera: { zoom: 1, panX: 0, panY: 0 },
    flags: {},
    history: [],
    events: [],
    fields,
    fieldTmp,
    fieldAccum: 0,
    ripples: [],
    bridges: [],
    agroBursts: [],
    uvFlash: 0
  };
}

export function makeLine(opts) {
  lineSeq++;
  const base = CELL_TYPES[opts.baseId] || CELL_TYPES.hela;
  const kingdom = base.kingdom;
  const plantForm = kingdom === 'plant' && base.plantTier === 'higher'
    ? (opts.plantForm === 'callus' ? 'callus' : 'protoplast')
    : null;
  const mode = opts.mode || (kingdom === 'plant' ? 'direct' : 'stable');
  const constructs = (opts.constructs || []).map(normalizeConstruct);
  const tagColor = opts.tagColor || LINE_PALETTE[(lineSeq - 1) % LINE_PALETTE.length];
  const formTag = plantForm === 'callus' ? '愈伤' : plantForm === 'protoplast' ? '原生质体' : '';
  const defaultName = formTag ? `${base.name}(${formTag})` : base.name;
  return {
    lineId: 'line_' + lineSeq,
    name: opts.name || defaultName,
    baseId: base.id,
    kingdom,
    plantForm,
    mode,
    edits: { ...defaultEdits(base.id), ...(opts.edits || {}) },
    constructs,
    tagColor,
    agroPlasmidName: opts.agroPlasmidName || null,
    createdAtH: opts.createdAtH || 0
  };
}

export const state = {
  playing: true,
  speed: 1,
  view: 'merge',
  showSignals: true,
  showGrid: false,
  theme: 'standard-light',
  dishes: [],
  activeDishId: null,
  builder: {
    kingdom: 'animal',
    baseId: 'hela',
    plantForm: 'protoplast',
    mode: 'stable',
    agroPlasmidId: 'ti_default_gfp',
    constructs: [],
    edits: {}
  },
  customPresets: [],
  agroPlasmids: [...DEFAULT_AGRO_PLASMIDS],
  onEvent: null
};

export function activeDish() {
  return state.dishes.find((d) => d.id === state.activeDishId) || state.dishes[0] || null;
}

export function getCellLine(dish, cell) {
  if (!dish || !cell) return null;
  return dish.lines.find((l) => l.lineId === cell.lineId) || dish.lines[0] || null;
}

export function addDishEvent(dish, text, kind = 'info') {
  if (!dish) return;
  dish.events.unshift({ t: dish.timeH, text, kind });
  if (dish.events.length > 80) dish.events.pop();
  if (dish.id === state.activeDishId && typeof state.onEvent === 'function') state.onEvent();
}

export function addEvent(text, kind = 'info') {
  addDishEvent(activeDish(), text, kind);
}

/* ── 混养规则校验（动植物不可混养；愈伤组织只能单独培养） ───────── */
export function canInoculateIntoDish(dish, baseId, plantForm = null) {
  const base = CELL_TYPES[baseId];
  if (!base) return { ok: false, reason: '未知细胞系' };
  const resolvedForm = base.kingdom === 'plant' && base.plantTier === 'higher'
    ? (plantForm === 'callus' ? 'callus' : 'protoplast')
    : null;

  if (!dish || !dish.lines.length) return { ok: true };

  // Rule 1: 愈伤组织只能自己单独培养
  const dishHasCallus = dish.lines.some((l) => l.plantForm === 'callus');
  if (dishHasCallus) {
    return {
      ok: false,
      reason: '当前培养皿正在培养愈伤组织：愈伤组织细胞只能单独培养，不可与其他细胞系混养。请新建培养皿或重置当前培养皿。'
    };
  }
  if (resolvedForm === 'callus') {
    return {
      ok: false,
      reason: '愈伤组织细胞只能单独培养，无法加入已有细胞系的培养皿。请新建培养皿或重置当前培养皿。'
    };
  }

  // Rule 2: 动植物细胞不能混养
  const dishHasAnimal = dish.lines.some((l) => l.kingdom === 'animal');
  const dishHasPlant = dish.lines.some((l) => l.kingdom === 'plant');
  if (base.kingdom === 'animal' && dishHasPlant) {
    return {
      ok: false,
      reason: '同一培养皿中不能混养动物细胞与植物细胞。请切换至动物培养皿或新建培养皿。'
    };
  }
  if (base.kingdom === 'plant' && dishHasAnimal) {
    return {
      ok: false,
      reason: '同一培养皿中不能混养植物细胞与动物细胞。请切换至植物培养皿或新建培养皿。'
    };
  }

  if (dish.lines.length >= 6) {
    return { ok: false, reason: '单个培养皿最多同时共培养 6 个细胞系。' };
  }

  return { ok: true };
}

export function dishPrimaryKingdom(dish) {
  if (!dish || !dish.lines.length) return 'animal';
  if (dish.lines.some((l) => l.kingdom === 'plant')) return 'plant';
  if (dish.lines.some((l) => l.kingdom === 'animal')) return 'animal';
  return 'prokaryote';
}

export function dishHasGene(dish, key) {
  return !!(dish && dish.lines.some((l) => l.constructs.some((c) => c.genes.includes(key))));
}

export function dishHasPromoter(dish, key) {
  return !!(dish && dish.lines.some((l) => l.constructs.some((c) => c.promoter === key)));
}

export function phaseDur(cell, phase) {
  const base = CELL_TYPES[cell.typeId];
  return base.doubling * cell.cycleScale * PHASE_FRAC[phase];
}

/* ── 反应-扩散场（按培养皿独立维护） ───────────────────────────── */
export function resetDishFields(dish) {
  const { fields, fieldTmp } = makeFields();
  dish.fields = fields;
  dish.fieldTmp = fieldTmp;
  dish.fieldAccum = 0;
}

function worldToGrid(x, y) {
  return {
    gx: clamp((x / WORLD.w) * (FG.n - 1), 0, FG.n - 1),
    gy: clamp((y / WORLD.h) * (FG.m - 1), 0, FG.m - 1)
  };
}

export function splatField(dish, name, x, y, amount) {
  const f = dish.fields?.[name];
  if (!f || !Number.isFinite(amount) || amount === 0) return;
  const { gx, gy } = worldToGrid(x, y);
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const x1 = Math.min(FG.n - 1, x0 + 1), y1 = Math.min(FG.m - 1, y0 + 1);
  f[y0 * FG.n + x0] += amount * (1 - fx) * (1 - fy);
  f[y0 * FG.n + x1] += amount * fx * (1 - fy);
  f[y1 * FG.n + x0] += amount * (1 - fx) * fy;
  f[y1 * FG.n + x1] += amount * fx * fy;
}

export function sampleField(dish, name, x, y) {
  const f = dish.fields?.[name];
  if (!f) return 0;
  const { gx, gy } = worldToGrid(x, y);
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const x1 = Math.min(FG.n - 1, x0 + 1), y1 = Math.min(FG.m - 1, y0 + 1);
  const v00 = f[y0 * FG.n + x0], v10 = f[y0 * FG.n + x1];
  const v01 = f[y1 * FG.n + x0], v11 = f[y1 * FG.n + x1];
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

export function maxField(dish, name) {
  const f = dish?.fields?.[name];
  if (!f) return 0;
  let m = 0;
  for (let i = 0; i < f.length; i++) if (f[i] > m) m = f[i];
  return m;
}

function fieldStep(dish, dtH) {
  for (const cell of dish.cells) {
    if (cell.state !== 'alive') continue;
    if (cell.il6Sec > 0.01) splatField(dish, 'il6', cell.x, cell.y, cell.il6Sec * 4.2 * dtH);
    if (cell.wntSec > 0.01) splatField(dish, 'wnt', cell.x, cell.y, cell.wntSec * 3.4 * dtH);
    if (cell.luxI > 0.01) splatField(dish, 'ahl', cell.x, cell.y, cell.luxI * 5.2 * dtH);
  }
  const dx = WORLD.w / (FG.n - 1), dy = WORLD.h / (FG.m - 1);
  const area = dx * dy;
  for (const name of Object.keys(FIELD_SPECS)) {
    const spec = FIELD_SPECS[name];
    let remaining = dtH;
    let guard = 0;
    while (remaining > 1e-6 && guard++ < 8) {
      const stable = (0.18 * area) / spec.D;
      const h = Math.min(remaining, stable);
      remaining -= h;
      const src = dish.fields[name], dst = dish.fieldTmp[name];
      for (let y = 0; y < FG.m; y++) {
        const row = y * FG.n;
        const up = y > 0 ? row - FG.n : row;
        const dn = y < FG.m - 1 ? row + FG.n : row;
        for (let x = 0; x < FG.n; x++) {
          const i = row + x;
          const c = src[i];
          const l = x > 0 ? src[i - 1] : c;
          const r = x < FG.n - 1 ? src[i + 1] : c;
          const u = src[up + x];
          const d = src[dn + x];
          const v = c + (spec.D * h * (l + r + u + d - 4 * c)) / area - spec.decay * h * c;
          dst[i] = v > 0 ? v : 0;
        }
      }
      dish.fieldTmp[name] = src;
      dish.fields[name] = dst;
    }
  }
}

function updateFields(dish, dtH) {
  dish.fieldAccum += dtH;
  let guard = 0;
  while (dish.fieldAccum >= 0.02 && guard++ < 8) {
    fieldStep(dish, 0.02);
    dish.fieldAccum -= 0.02;
  }
}

/* ── 传感与串联基因表达 ────────────────────────────────────────── */
function promoterActivity(dish, cell, construct) {
  const p = PROMOTERS[construct.promoter];
  if (!p) return 0;
  const base = CELL_TYPES[cell.typeId];
  const env = dish.env;

  // Cross-kingdom compatibility attenuation (e.g. plant promoter inside Agrobacterium has very low activity until transferred!)
  const compatMul = isCompatibleWithHost(p, base.kingdom) ? 1.0 : 0.06;

  let a;
  switch (p.sensor) {
    case 'heat': {
      // Activates when temp exceeds host optimal temp by >= 3°C
      const delta = env.temp - base.optTemp;
      const sig = clamp((delta - 2.0) / 3.5, 0, 1);
      a = 0.02 + 1.32 * sig * sig * (3 - 2 * sig);
      break;
    }
    case 'cold': {
      // Activates when temp drops below host optimal temp by >= 4.5°C
      const delta = base.optTemp - env.temp;
      const sig = clamp((delta - 3.5) / 4.5, 0, 1);
      a = 0.02 + 1.28 * sig * sig * (3 - 2 * sig);
      break;
    }
    case 'osmo': {
      const excess = env.salt - base.optSalt;
      const sig = clamp((excess - 35) / 140, 0, 1);
      a = 0.03 + 1.25 * sig;
      break;
    }
    case 'dox':
      a = 0.02 + 1.20 * (env.dox / (env.dox + 45)) * (cell.hasRtta ? 1 : 0.02);
      break;
    case 'nfkb':
      a = 0.03 + 1.22 * clamp(cell.inflammation, 0, 1.25);
      break;
    case 'stat3':
      a = 0.03 + 1.18 * clamp(cell.stat3, 0, 1.2);
      break;
    case 'wnt':
      a = 0.03 + 1.18 * clamp(cell.wntLocal * 2.4, 0, 1.2);
      break;
    case 'notch':
      a = 0.03 + 1.18 * clamp(cell.notch, 0, 1.2);
      break;
    case 'hre':
      a = 0.03 + 1.30 * clamp(cell.hypoxia, 0, 1.2);
      break;
    case 'p53':
      a = 0.03 + 1.28 * clamp(cell.damage, 0, 1.2) * (cell.p53Functional ? 1 : 0.10);
      break;
    case 'light':
      a = 0.03 + 1.22 * clamp(cell.lightSig, 0, 1);
      break;
    case 'light_plant':
      a = 0.12 + 1.16 * clamp(cell.lightSig, 0, 1);
      break;
    case 'lux':
      a = 0.005 + 1.25 * (cell.ahl / (cell.ahl + 0.16)) * (cell.hasLuxR ? 1 : 0.03);
      break;
    case 'auxin':
      a = 0.03 + 1.24 * clamp(env.auxin / (env.auxin + 1.0), 0, 1.1);
      break;
    case 'cytokinin':
      a = 0.03 + 1.24 * clamp(env.cyto / (env.cyto + 0.6), 0, 1.1);
      break;
    case 'aba_salt': {
      const abaPart = env.aba / (env.aba + 4);
      const saltPart = clamp((env.salt - base.optSalt - 40) / 140, 0, 1);
      const abiBoost = cell.lineEdits?.abi1 ? 1.25 : 1.0;
      a = 0.03 + 1.25 * clamp(Math.max(abaPart, saltPart) * abiBoost, 0, 1.25);
      break;
    }
    case 'iptg':
      a = 0.02 + 1.26 * (env.iptg / (env.iptg + 0.12));
      break;
    case 'ara':
      a = 0.01 + 1.28 * (env.ara / (env.ara + 2.5));
      break;
    case 'acetosyringone':
      a = 0.04 + 1.22 * (env.as / (env.as + 30));
      break;
    default:
      a = p.base;
  }
  a *= compatMul * (0.56 + 0.44 * clamp(cell.health, 0, 1));
  return clamp(a, 0, 1.65);
}

export function aggregateCell(dish, cell) {
  const line = getCellLine(dish, cell);
  if (!line) return;
  const lv = {};
  for (let ci = 0; ci < line.constructs.length; ci++) {
    const c = line.constructs[ci];
    const slots = cell.geneState[ci] || [];
    for (let gi = 0; gi < c.genes.length; gi++) {
      const gKey = c.genes[gi];
      const gs = slots[gi];
      if (!gs) continue;
      const level = clamp(gs.protein / 12, 0, 2.4);
      lv[gKey] = (lv[gKey] || 0) + level;
    }
  }
  cell.lv = lv;
  cell.lineEdits = line.edits;

  // Regulators & signals
  cell.hasRtta = (lv.RTTA || 0) > 0.12;
  cell.hasLuxR = (lv.LUXR || 0) > 0.12;
  cell.il6Sec = lv.IL6 || 0;
  cell.wntSec = lv.WNT3A || 0;
  cell.dll1 = lv.DLL1 || 0;
  cell.luxI = lv.LUXI || 0;

  // Resistance flags
  cell.puroRes  = (lv.PURO || 0) > 0.12;
  cell.neoRes   = (lv.NEO || 0) > 0.12;
  cell.hygroRes = (lv.HYGRO || 0) > 0.12;
  cell.kanRes   = (lv.KANR || 0) > 0.12;
  cell.ampRes   = (lv.AMPR || 0) > 0.12;
  cell.cmRes    = (lv.CMR || 0) > 0.12;
  cell.barRes   = (lv.BAR || 0) > 0.12;
  cell.azideRes = (lv.AZIDE_R || 0) > 0.12;
  cell.osmoProt = (lv.PRO_OSMO || 0) + (lv.SOS1 || 0) * 1.45;
  cell.sodCat   = lv.SOD_CAT || 0;

  // Dependence modules
  cell.depTrp   = (lv.TRP_DEP || 0) > 0.10;
  cell.depGln   = (lv.GLN_DEP || 0) > 0.10;
  cell.depThy   = (lv.THY_DEP || 0) > 0.10;
  cell.depAux   = (lv.AUX_DEP || 0) > 0.10;
  cell.depCyto  = (lv.CYTO_DEP || 0) > 0.10;
  cell.depDap   = (lv.DAP_DEP || 0) > 0.10;
  cell.depAra   = (lv.ARA_DEP || 0) > 0.10;

  // Cycle, survival & death
  cell.cyc = (lv.CYCLIND1 || 0) + (lv.WUS || 0) * 0.85 + (lv.FTSZ_OE || 0) * 0.75;
  cell.myc = lv.MYC || 0;
  cell.p21 = lv.P21 || 0;
  cell.bcl2 = (lv.BCL2 || 0) + (lv.IPT || 0) * 0.7 + (lv.SOD_CAT || 0) * 0.55;
  cell.bax = lv.BAX || 0;
  cell.casp3 = (lv.CASP3 || 0) + (lv.KILL_TOX || 0) * 1.25;
  cell.oct4 = lv.OCT4 || 0;
  cell.chr2 = lv.CHR2 || 0;
  cell.chlpSyn = lv.CHLP_SYN || 0;
  cell.phbSyn = lv.PHB_SYN || 0;

  cell.p53Functional = !line.edits.p53 || (lv.P53 || 0) > 0.12;
  cell.ptenLoss = !!line.edits.pten;
  cell.htert = !!line.edits.htert;

  let rep = 0;
  for (const g of REPORTERS) rep += lv[g] || 0;
  cell.reporterSum = rep;
}

function updateSensors(dish, cell, dtH) {
  const env = dish.env;
  const line = getCellLine(dish, cell);
  const base = CELL_TYPES[cell.typeId];

  const il6 = sampleField(dish, 'il6', cell.x, cell.y);
  const ahl = sampleField(dish, 'ahl', cell.x, cell.y);
  const wnt = sampleField(dish, 'wnt', cell.x, cell.y);
  cell.il6Local += (il6 - cell.il6Local) * Math.min(1, 5 * dtH);
  cell.ahlRaw = ahl;
  cell.ahl += (ahl - cell.ahl) * Math.min(1, 3.5 * dtH);
  cell.wntLocal += (wnt - cell.wntLocal) * Math.min(1, 4 * dtH);

  const statTarget = clamp(cell.il6Local / (cell.il6Local + 0.20), 0, 1);
  cell.stat3 += (statTarget - cell.stat3) * Math.min(1, 1.5 * dtH);

  const tnfN = clamp(env.tnf / 16, 0, 1.25);
  const inflamTarget = clamp(tnfN + cell.il6Local * 0.14 + (cell.damage > 0.55 ? 0.16 : 0), 0, 1.3);
  cell.inflammation += (inflamTarget - cell.inflammation) * Math.min(1, 1.8 * dtH);

  const hypTarget = clamp((8 - env.o2) / 8, 0, 1);
  cell.hypoxia += (hypTarget - cell.hypoxia) * Math.min(1, 1.25 * dtH);
  cell.lightSig += ((env.light ? 1 : 0) - cell.lightSig) * Math.min(1, 3.2 * dtH);

  const caTarget = (cell.chr2 > 0.12 && env.light) ? 0.65 + 0.3 * clamp(cell.chr2, 0, 1) : 0.06 + cell.damage * 0.18;
  cell.ca += (caTarget - cell.ca) * Math.min(1, 2.4 * dtH);
  cell.membrane = -70 + (env.light ? 17 * clamp(cell.chr2, 0, 1) : 0) + cell.damage * 6;

  cell.notch += ((cell.notchTarget || 0) - cell.notch) * Math.min(1, 1.6 * dtH);

  // Osmotic state (hypertonic shrinkage / hypotonic swelling)
  const idealSalt = cell.plantForm === 'protoplast' ? 160 : base.optSalt;
  const saltDiff = env.salt - idealSalt;
  const protFactor = 1 / (1 + cell.osmoProt * 1.6);
  const targetOsmoScale = saltDiff > 40
    ? clamp(1 - ((saltDiff - 40) / 520) * protFactor, 0.72, 1.0)
    : (saltDiff < -50 && !cell.hasCellWall)
      ? clamp(1 + ((-50 - saltDiff) / 360), 1.0, 1.22)
      : 1.0;
  cell.osmoScale = lerp(cell.osmoScale || 1, targetOsmoScale, Math.min(1, 2.2 * dtH));

  let dmg = env.uv * 0.62 * (1 / (1 + cell.sodCat * 1.1));
  if (env.rotenone > 0) dmg += (base.kingdom === 'prokaryote' ? 0.08 : 0.24) * env.rotenone * (1 / (1 + cell.sodCat * 1.3));
  if (env.temp > base.optTemp + 6) dmg += (env.temp - (base.optTemp + 6)) * 0.022;
  if (cell.chr2 > 0.2 && env.light) dmg += 0.003;
  const repair = (line?.edits?.p53 ? 0.017 : 0.025) + cell.sodCat * 0.018;
  cell.damage = clamp(cell.damage + (dmg - repair) * dtH, 0, 1.35);
}

function updateExpression(dish, cell, dtH) {
  const line = getCellLine(dish, cell);
  if (!line) return;
  const noise = cell.expressionNoise * (cell.transientFactor || 1);
  const lonProtect = line.edits?.lon ? 0.72 : 1.0;
  for (let ci = 0; ci < line.constructs.length; ci++) {
    const c = line.constructs[ci];
    const act = promoterActivity(dish, cell, c);
    const copyFactor = Math.sqrt(c.copies);
    const attBase = c.linker === 'IRES' ? 0.72 : c.linker === 'RBS' ? 0.90 : 0.95;
    if (!cell.geneState[ci]) cell.geneState[ci] = [];
    for (let gi = 0; gi < c.genes.length; gi++) {
      let gs = cell.geneState[ci][gi];
      if (!gs) {
        gs = { mrna: 0.2, protein: 0.2, mature: 0.1, activity: 0 };
        cell.geneState[ci][gi] = gs;
      }
      const att = Math.pow(attBase, gi);
      gs.activity = act;
      const tx = act * copyFactor * att * 1.72 * noise;
      gs.mrna = clamp(gs.mrna + (tx * 2.25 - gs.mrna * 2.40) * dtH, 0, 75);
      const pDeg = (0.30 + (line.mode === 'transient' ? 0.08 : 0)) * lonProtect;
      gs.protein = clamp(gs.protein + (gs.mrna * 2.85 - gs.protein * pDeg) * dtH, 0, 95);
      gs.mature = clamp(gs.mature + (gs.protein - gs.mature) * 2.30 * dtH, 0, 95);
    }
  }
  if (line.mode === 'transient') {
    cell.transientFactor *= Math.exp(-0.0045 * dtH);
  }
}

function missingDependence(dish, cell) {
  const env = dish.env;
  if (cell.depTrp && env.trp <= 0.1) return 'L-色氨酸';
  if (cell.depGln && env.gln <= 0.1) return 'L-谷氨酰胺';
  if (cell.depThy && env.thy <= 0.1) return '胸苷/HT';
  if (cell.depAux && env.auxin <= 0.1) return '生长素 2,4-D';
  if (cell.depCyto && env.cyto <= 0.1) return '分裂素 6-BA';
  if (cell.depDap && env.dap <= 0.1) return '二氨基庚二酸 (DAP)';
  if (cell.depAra && env.ara <= 0.1) return 'L-阿拉伯糖';
  return '';
}

function lethalSelectionReason(dish, cell) {
  const env = dish.env;
  const k = cell.kingdom;
  if (env.azide > 0 && !cell.azideRes) return '叠氮化物呼吸链阻断';
  if (k === 'animal') {
    if (env.puro > 0 && !cell.puroRes) return '嘌呤霉素筛选';
    if (env.g418 > 0 && !cell.neoRes) return 'G418 遗传霉素筛选';
    if (env.hygro > 0 && !cell.hygroRes) return '潮霉素 B 筛选';
  } else if (k === 'plant') {
    if (env.hygro > 0 && !cell.hygroRes) return '潮霉素 B 筛选';
    if (env.kan > 0 && !cell.kanRes) return '卡那霉素筛选';
    if (env.basta > 0 && !cell.barRes) return '草铵膦 (Basta) 筛选';
  } else if (k === 'prokaryote') {
    if (env.amp > 0 && !cell.ampRes) return '氨苄青霉素筛选';
    if (env.kan > 0 && !cell.kanRes) return '卡那霉素筛选';
    if (env.cm > 0 && !cell.cmRes) return '氯霉素筛选';
  }
  return '';
}

function updatePhysiology(dish, cell, dtH) {
  const env = dish.env;
  const base = CELL_TYPES[cell.typeId];
  const line = getCellLine(dish, cell);

  const ox = clamp(env.o2 / 7, 0, 1);
  let glu = clamp(env.glucose / 3, 0, 1);
  // Photosynthetic organisms & PHB reserve buffer low glucose
  if (base.photosynthetic && env.light) {
    glu = Math.max(glu, 0.72 + clamp(cell.chlpSyn * 0.25, 0, 0.25));
  }
  if (cell.phbSyn > 0.15) glu = Math.max(glu, 0.55);

  const idealPh = base.kingdom === 'plant' ? 5.8 : base.kingdom === 'prokaryote' ? 7.0 : 7.35;
  const phDiff = Math.abs(env.ph - idealPh);
  const phF = clamp(1 - Math.max(0, phDiff - 0.55) / 1.1, 0.15, 1);

  const tempDelta = env.temp - base.optTemp;
  const tempF = clamp(Math.pow(2, tempDelta / 10), 0.25, 1.55);

  let atpTarget = 0.30 + 0.67 * Math.min(ox, glu, phF);
  atpTarget *= clamp(0.55 + 0.58 * tempF, 0.4, 1.22);
  if (env.azide > 0 && !cell.azideRes) atpTarget *= 0.28;
  if (env.rotenone > 0) atpTarget *= base.kingdom === 'prokaryote' ? 0.72 : 0.36;
  if (env.stauro > 0) atpTarget -= 0.08;
  if (cell.state !== 'alive') atpTarget *= 0.35;
  cell.atp += (clamp(atpTarget, 0, 1.0) - cell.atp) * Math.min(1, 1.9 * dtH);
  cell.atp = clamp(cell.atp, 0, 1.0);

  // Osmotic stress
  const idealSalt = cell.plantForm === 'protoplast' ? 160 : base.optSalt;
  const protMul = 1 / (1 + cell.osmoProt * 1.8);
  let osmoStress = 0;
  if (env.salt > idealSalt + 70) {
    osmoStress = ((env.salt - (idealSalt + 70)) / 260) * protMul;
  } else if (env.salt < 45 && !cell.hasCellWall && cell.kingdom === 'plant') {
    osmoStress = ((45 - env.salt) / 45) * 0.65;
  }

  const totalGenes = line ? line.constructs.reduce((s, c) => s + c.genes.length, 0) : 0;
  const selReason = lethalSelectionReason(dish, cell);
  const depMiss = missingDependence(dish, cell);

  const stressT = clamp((0.40 - cell.atp) * 1.65, 0, 0.6)
    + cell.damage * 0.30
    + (tempDelta > 5 ? (tempDelta - 5) * 0.14 : 0)
    + (tempDelta < -12 ? (-12 - tempDelta) * 0.06 : 0)
    + (phDiff > 0.9 ? (phDiff - 0.9) * 0.7 : 0)
    + osmoStress * 0.65
    + (selReason ? 0.42 : 0)
    + (depMiss ? 0.34 : 0)
    + (env.rotenone > 0 ? (base.kingdom === 'prokaryote' ? 0.18 : 0.44) : 0)
    + (env.stauro > 0 ? 0.25 : 0)
    + Math.max(0, totalGenes - 5) * 0.035;

  const antiox = 1 / (1 + cell.sodCat * 0.7);
  cell.stress += (clamp(stressT * antiox, 0, 1.15) - cell.stress) * Math.min(1, 1.2 * dtH);
  cell.health = clamp(1 - cell.stress * 0.56 - cell.damage * 0.18 - (cell.state !== 'alive' ? 0.35 : 0), 0.06, 1);

  if (cell.state !== 'alive') return;
  if (cell.atp < 0.11) {
    cell.lowAtp += dtH;
    if (cell.lowAtp > 0.65) triggerNecrosis(dish, cell, 'ATP 耗竭');
  } else {
    cell.lowAtp = Math.max(0, cell.lowAtp - dtH * 0.6);
  }
}

/* ── 细胞周期与命运 ────────────────────────────────────────────── */
export function cycleRate(dish, cell) {
  const base = CELL_TYPES[cell.typeId];
  const env = dish.env;
  const line = getCellLine(dish, cell);

  const rbFactor = line?.edits?.rb ? 0.28 : 1;
  const contactFactor = cell.plantForm === 'callus'
    ? clamp(1 - cell.contact * 0.28, 0.22, 1)
    : clamp(1 - cell.contact * base.contact * 1.05 * rbFactor, 0.05, 1);

  const serumFactor = base.kingdom === 'animal'
    ? clamp(env.serum / 8, 0.14, 1.18)
    : clamp(0.45 + env.serum / 14, 0.35, 1.2);

  let gluFactor = clamp(env.glucose / 3, 0.08, 1.1);
  if (base.photosynthetic && env.light) gluFactor = Math.max(gluFactor, 0.95);
  const nutrient = clamp(Math.min(gluFactor, env.o2 / 5.5), 0.06, 1.15);

  const tempDelta = env.temp - base.optTemp;
  let tempF = clamp(Math.pow(2, tempDelta / 10), 0.14, 2.0);
  if (tempDelta > 4.5) tempF *= clamp(1 - (tempDelta - 4.5) * 0.24, 0.08, 1);

  let hormoneDrive = 0;
  if (base.kingdom === 'plant') {
    hormoneDrive += clamp(env.auxin * 0.14, 0, 0.35);
    hormoneDrive += clamp(env.cyto * 0.18, 0, 0.30);
    hormoneDrive += clamp(env.ga3 * 0.06, 0, 0.28);
    hormoneDrive -= clamp(env.aba * 0.055, 0, 0.55);
    if (line?.edits?.wox5) hormoneDrive += 0.24;
  } else if (base.kingdom === 'animal') {
    hormoneDrive += clamp(env.egf * 0.015, 0, 0.32);
  }

  let drive = 1
    + cell.cyc * 0.52
    + cell.myc * 0.26
    + clamp(cell.wntLocal * 2.4, 0, 1) * 0.18
    + cell.stat3 * 0.12
    + cell.oct4 * 0.05
    + hormoneDrive
    + (cell.ptenLoss ? 0.10 : 0)
    - cell.p21 * 0.82
    - cell.notch * 0.34
    - (cell.p53Functional && cell.damage > 0.45 ? 0.48 : 0);

  drive = clamp(drive, 0.05, 2.35);
  let rate = tempF * nutrient * serumFactor * contactFactor * drive * cell.cycleScale;
  if (cell.health < 0.5) rate *= 0.58 + cell.health * 0.42;
  return clamp(rate, 0.02, 2.8);
}

function checkpoint(dish, cell, phase, dtH = 0) {
  const base = CELL_TYPES[cell.typeId];
  const env = dish.env;
  const line = getCellLine(dish, cell);

  const fail = (reason) => {
    cell.arrest = reason;
    if (phase === 'M') cell.mitoArrest += dtH;
    return false;
  };
  if (cell.atp < 0.20) return fail('能量不足');
  if (env.glucose < 0.35 && !(base.photosynthetic && env.light)) return fail('碳源耗尽');

  const depMiss = missingDependence(dish, cell);
  if (depMiss) {
    if (phase === 'G1' || (depMiss.includes('胸苷') && phase === 'S')) {
      return fail(`缺乏依赖物质：${depMiss}`);
    }
  }

  if (phase === 'G1') {
    if (base.kingdom === 'animal' && !line?.edits?.rb && base.contact > 0.45 && cell.contact > 0.66) return fail('接触抑制');
    if (base.kingdom === 'animal' && env.serum < 0.9) return fail('血清饥饿');
    if (cell.p21 > 0.55) return fail('p21 阻断 CDK');
    if (base.kingdom === 'animal' && cell.p53Functional && cell.damage > 0.48) return fail('DNA 损伤 · G1/S');
  }
  if (phase === 'S' && base.kingdom === 'animal' && cell.p53Functional && cell.damage > 0.72) return fail('S 期内检查点');
  if (phase === 'G2' && base.kingdom === 'animal' && cell.p53Functional && cell.damage > 0.55) return fail('DNA 损伤 · G2/M');
  if (phase === 'M' && env.noco > 0 && base.kingdom !== 'prokaryote') return fail('M 期阻滞 · 诺考达唑');
  cell.arrest = '';
  return true;
}

function updateCycle(dish, cell, dtH) {
  if (cell.state !== 'alive' || cell.pendingDivide) return;
  if (cell.senescent) { cell.arrest = '复制性衰老'; return; }
  const base = CELL_TYPES[cell.typeId];
  if (!cell.htert && cell.divisions >= base.maxDiv) {
    cell.senescent = true;
    cell.arrest = '复制性衰老';
    if (!dish.flags.senescence) {
      dish.flags.senescence = true;
      addDishEvent(dish, `${base.short} #${cell.id} 进入复制性衰老 · 端粒缩短`, 'warn');
    }
    return;
  }
  const dur = phaseDur(cell, cell.phase);
  const rate = cycleRate(dish, cell);
  cell.phaseT += dtH * rate;
  if (cell.phase !== 'M') cell.mitoArrest = 0;
  if (cell.phaseT < dur) { if (!cell.arrest) cell.arrest = ''; return; }
  if (!checkpoint(dish, cell, cell.phase, dtH)) {
    cell.phaseT = dur - 0.0001;
    return;
  }
  if (cell.phase === 'M') {
    cell.pendingDivide = true;
    cell.phaseT = 0;
    return;
  }
  const idx = PHASES.indexOf(cell.phase);
  cell.phase = PHASES[(idx + 1) % 4];
  cell.phaseT = 0;
  if (cell.phase === 'G2') cell.arrest = '';
  if (cell.phase === 'M') cell.divAngle = cell.polarity + rnd(-0.25, 0.25);
}

function triggerApoptosis(dish, cell, reason) {
  if (cell.state !== 'alive') return;
  cell.state = 'apoptotic';
  cell.apoptosisReason = reason || '凋亡信号';
  cell.deathT = 0;
  cell.phase = '—';
  cell.phaseT = 0;
  cell.arrest = '';
  cell.pendingDivide = false;
  dish.deaths++;
  if (dish.timeH - dish.lastDeathLogH > 0.40) {
    addDishEvent(dish, `${CELL_TYPES[cell.typeId].short} #${cell.id} 死亡 · ${cell.apoptosisReason}`, 'danger');
    dish.lastDeathLogH = dish.timeH;
  }
}

function triggerNecrosis(dish, cell, reason) {
  if (cell.state !== 'alive') return;
  cell.state = 'necrotic';
  cell.apoptosisReason = reason || '代谢衰竭';
  cell.deathT = 0;
  cell.released = false;
  cell.phase = '—';
  cell.pendingDivide = false;
  dish.deaths++;
  addDishEvent(dish, `${CELL_TYPES[cell.typeId].short} #${cell.id} 裂解 · ${cell.apoptosisReason}`, 'danger');
}

function checkDeath(dish, cell, dtH) {
  if (cell.state !== 'alive') return;
  const base = CELL_TYPES[cell.typeId];
  const env = dish.env;
  const line = getCellLine(dish, cell);

  let risk = 0;
  const selReason = lethalSelectionReason(dish, cell);
  const depMiss = missingDependence(dish, cell);

  if (env.stauro > 0) risk += 0.60 * env.stauro * base.apoptosis;
  if (env.rotenone > 0) risk += (base.kingdom === 'prokaryote' ? 0.22 : 0.85) * env.rotenone * (1 / (1 + cell.sodCat * 0.9));
  if (selReason) risk += 2.6;
  if (depMiss) risk += 0.52;
  if (cell.casp3 > 0.08) risk += 2.2 * cell.casp3;
  if (cell.bax > 0.10) risk += 0.28 * cell.bax / (1 + cell.bcl2 * 1.4);
  if (cell.damage > 0.55) risk += (cell.damage - 0.55) * (cell.p53Functional ? 1.25 : 0.52);
  if (env.tnf > 0 && base.kingdom === 'animal') risk += env.tnf * 0.002;
  if (env.temp > base.optTemp + 6.5) risk += (env.temp - (base.optTemp + 6.5)) * 0.28;
  if (env.noco > 0 && cell.mitoArrest > 1.5) risk += (cell.mitoArrest - 1.5) * 0.15;

  // Osmotic lysis / severe hypertonic death
  const idealSalt = cell.plantForm === 'protoplast' ? 160 : base.optSalt;
  const protMul = 1 / (1 + cell.osmoProt * 2.1);
  if (env.salt > idealSalt + 170) {
    risk += ((env.salt - (idealSalt + 170)) / 180) * 0.85 * protMul;
  }
  if (env.salt < 30 && !cell.hasCellWall && cell.kingdom === 'plant') {
    risk += ((30 - env.salt) / 30) * 1.1;
  }

  risk *= base.apoptosis;
  risk *= 1 - (0.55 * cell.bcl2) / (1 + cell.bcl2);
  if (cell.ptenLoss) risk *= 0.84;
  if (line?.edits?.bax) risk *= 0.42;
  if (line?.edits?.ein2 && base.kingdom === 'plant') risk *= 0.72;

  if (risk > 0 && Math.random() < risk * dtH) {
    let reason = '应激凋亡';
    if (selReason) reason = selReason;
    else if (depMiss) reason = `缺乏依赖物质：${depMiss}`;
    else if (env.rotenone > 0) reason = '鱼藤酮抑制复合物 I';
    else if (env.salt < 30 && !cell.hasCellWall && cell.kingdom === 'plant') reason = '低渗涨破（无细胞壁）';
    else if (env.salt > idealSalt + 170) reason = '高盐渗透失水';
    else if (env.stauro > 0) reason = '星形孢菌素';
    else if (env.noco > 0 && cell.mitoArrest > 1.5) reason = '有丝分裂阻滞';
    else if (cell.damage > 0.55) reason = 'DNA 损伤';
    else if (cell.casp3 > 0.15) reason = '安全自毁开关';
    if (reason.includes('涨破') || reason.includes('DAP')) triggerNecrosis(dish, cell, reason);
    else triggerApoptosis(dish, cell, reason);
  }
}

function updateDying(dish, cell, dtH) {
  if (cell.state !== 'apoptotic' && cell.state !== 'necrotic') return;
  cell.deathT += dtH;
  const base = CELL_TYPES[cell.typeId];
  if (cell.state === 'apoptotic') {
    const target = base.radius * (0.70 - Math.min(0.24, cell.deathT * 0.09));
    cell.r += (target - cell.r) * Math.min(1, 0.8 * dtH);
    if (cell.deathT > 2.2) cell.remove = true;
  } else {
    cell.r += (base.radius * 1.18 - cell.r) * Math.min(1, 0.5 * dtH);
    if (!cell.released) {
      cell.released = true;
      if (cell.kingdom === 'animal') splatField(dish, 'il6', cell.x, cell.y, 0.5);
    }
    if (cell.deathT > 1.2) cell.remove = true;
  }
}

/* ── 迁移、愈伤组织团聚与碰撞 ──────────────────────────────────── */
function constrainToWell(cell) {
  const dx = cell.x - WORLD.cx, dy = cell.y - WORLD.cy;
  const d = Math.hypot(dx, dy);
  const maxD = WORLD.R - cell.r - 3;
  if (d > maxD && d > 0.001) {
    cell.x = WORLD.cx + (dx / d) * maxD;
    cell.y = WORLD.cy + (dy / d) * maxD;
    cell.moveAngle = Math.atan2(dy, dx) + Math.PI * rnd(0.3, 0.8);
  }
}

function moveCells(dish, dtH) {
  const env = dish.env;
  for (const cell of dish.cells) {
    if (cell.state !== 'alive') continue;
    const base = CELL_TYPES[cell.typeId];
    const tempF = clamp(Math.pow(2, (env.temp - base.optTemp) / 10), 0.25, 1.8);

    // Callus forms a tight cohesive mass near center/cluster with minimal drift
    if (cell.plantForm === 'callus') {
      const dx = WORLD.cx - cell.x, dy = WORLD.cy - cell.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pull = dist > 22 ? 1.8 : 0.4;
      cell.x += (dx / dist) * pull * dtH + rnd(-0.6, 0.6) * dtH;
      cell.y += (dy / dist) * pull * dtH + rnd(-0.6, 0.6) * dtH;
      constrainToWell(cell);
      continue;
    }

    let speed;
    if (base.kingdom === 'prokaryote') speed = 15.5 * tempF;
    else if (base.flagellated) speed = 17.0 * tempF;
    else if (cell.plantForm === 'protoplast') speed = 7.2 * tempF;
    else speed = (base.adherent ? 4.6 : 10.2) * tempF;

    if (cell.chr2 > 0.15 && env.light) speed *= 1.65;
    if (cell.contact > 0.8 && base.kingdom === 'animal') speed *= 0.35;

    cell.moveAngle += rnd(-0.38, 0.38) * Math.min(1, dtH * 12);
    cell.polarity += Math.sin(cell.moveAngle - cell.polarity) * 0.4 * dtH;
    cell.x += Math.cos(cell.moveAngle) * speed * dtH + rnd(-1, 1) * speed * dtH * 0.18;
    cell.y += Math.sin(cell.moveAngle) * speed * dtH + rnd(-1, 1) * speed * dtH * 0.18;
    constrainToWell(cell);
  }
}

function resolveCollisions(dish) {
  const cells = dish.cells;
  const n = cells.length;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < n; i++) {
      const a = cells[i];
      if (!a) continue;
      for (let j = i + 1; j < n; j++) {
        const b = cells[j];
        if (!b) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const bothCallus = a.plantForm === 'callus' && b.plantForm === 'callus';
        const minFactor = bothCallus ? 0.88 : (CELL_TYPES[a.typeId].adherent && CELL_TYPES[b.typeId].adherent ? 0.84 : 0.94);
        const min = (a.r + b.r) * minFactor;
        if (d2 < min * min) {
          let d = Math.sqrt(d2);
          if (d < 0.01) { dx = rnd(-1, 1); dy = rnd(-1, 1); d = Math.hypot(dx, dy) || 1; }
          const overlap = (min - d) * 0.46;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
        } else if (bothCallus && d2 < (min * 1.95) * (min * 1.95)) {
          // Gentle cohesive adhesion between callus tissue cells
          const d = Math.sqrt(d2) || 1;
          const pull = (d - min) * 0.025;
          const nx = dx / d, ny = dy / d;
          a.x += nx * pull; a.y += ny * pull;
          b.x -= nx * pull; b.y -= ny * pull;
        }
      }
    }
    for (const c of cells) constrainToWell(c);
  }
}

function updateDensity(dish) {
  const cells = dish.cells;
  for (const c of cells) {
    c.contact = 0;
    c.notchNeighbors = 0;
  }
  for (let i = 0; i < cells.length; i++) {
    const a = cells[i];
    if (a.state !== 'alive') continue;
    for (let j = i + 1; j < cells.length; j++) {
      const b = cells[j];
      if (b.state !== 'alive') continue;
      const reach = (a.r + b.r) * 2.05;
      const dx = b.x - a.x, dy = b.y - a.y;
      if (dx * dx + dy * dy < reach * reach) {
        a.contact += 1; b.contact += 1;
        if (b.dll1 > 0.08) a.notchNeighbors += 1;
        if (a.dll1 > 0.08) b.notchNeighbors += 1;
      }
    }
  }
  for (const c of cells) {
    if (c.state !== 'alive') { c.contact = 0; c.notchTarget = 0; continue; }
    c.contact = clamp(c.contact / 5.4, 0, 1.2);
    c.notchTarget = clamp(c.notchNeighbors / 2.4, 0, 1);
  }
}

/* ── 生成、接种与分裂 ──────────────────────────────────────────── */
function initialProtein(construct, kingdom) {
  const p = PROMOTERS[construct.promoter];
  if (!p) return 0.1;
  const compat = isCompatibleWithHost(p, kingdom) ? 1 : 0.05;
  const act = p.sensor ? 0.01 : p.base * compat;
  return 1.6 * act * Math.sqrt(construct.copies) * rnd(0.35, 0.65);
}

function makeCellShape(typeId, plantForm = null, n = 36) {
  const base = CELL_TYPES[typeId];
  // Callus cells: slightly faceted polygonal plant cell wall
  if (plantForm === 'callus') {
    const sides = Math.random() < 0.5 ? 5 : 6;
    const rot = rnd(0, TAU);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      return 1 + 0.055 * Math.cos(sides * (a + rot)) + rnd(-0.008, 0.008);
    });
  }
  // Protoplasts, prokaryotes, suspension cells: clean round/smooth contour
  if (plantForm === 'protoplast' || !base.adherent || base.kingdom === 'prokaryote') {
    const p1 = rnd(0, TAU);
    return Array.from({ length: n }, (_, i) => 1 + 0.015 * Math.sin((2 * i * TAU) / n + p1));
  }
  const p1 = rnd(0, TAU), p2 = rnd(0, TAU), p3 = rnd(0, TAU), p4 = rnd(0, TAU);
  const lobes = typeId === 'fibro' ? 2 : typeId === 'ipsc' ? 4 : 3;
  const ampMain = typeId === 'fibro' ? 0.14 : typeId === 'ipsc' ? 0.045 : 0.080;
  const ampRuffle = typeId === 'ipsc' ? 0.015 : 0.026;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out.push(
      1
      + ampMain * Math.cos(lobes * a + p1)
      + 0.042 * Math.sin(3 * a + p2)
      + ampRuffle * Math.sin(6 * a + p3)
      + 0.020 * Math.cos(a - p4)
      + rnd(-0.006, 0.006)
    );
  }
  return out;
}

export function spawnCell(dish, line, x, y, opts = {}) {
  const base = CELL_TYPES[line.baseId];
  const id = dish.nextId++;
  const phase = opts.phase || 'G1';
  const cycleScale = opts.cycleScale || rnd(0.89, 1.11);
  const hasCellWall = base.kingdom === 'prokaryote'
    || (base.kingdom === 'plant' && (line.plantForm === 'callus' || base.plantTier === 'lower'));

  const cell = {
    id,
    lineId: line.lineId,
    typeId: line.baseId,
    kingdom: base.kingdom,
    plantForm: line.plantForm,
    hasCellWall,
    x, y,
    r: base.radius * 0.84, targetR: base.radius * 0.88, baseRadius: base.radius,
    osmoScale: 1,
    seed: Math.random() * 1e9,
    moveAngle: rnd(0, TAU),
    polarity: rnd(0, TAU),
    polarityStrength: (!base.adherent || line.plantForm === 'protoplast' || line.plantForm === 'callus' || base.kingdom === 'prokaryote')
      ? 0.01
      : line.baseId === 'fibro' ? rnd(0.22, 0.34) : line.baseId === 'ipsc' ? rnd(0.03, 0.07) : rnd(0.08, 0.16),
    divAngle: opts.divAngle ?? rnd(0, TAU),
    justBorn: opts.justBorn || 0,
    phase,
    phaseT: opts.phaseT ?? rnd(0.15, 0.8) * (base.doubling * cycleScale * PHASE_FRAC[phase]),
    cycleScale,
    age: opts.age || 0,
    generation: opts.generation || 0,
    divisions: opts.divisions || 0,
    parentId: opts.parentId ?? null,
    children: opts.children || 0,
    state: 'alive',
    deathT: 0,
    apoptosisReason: '',
    atp: opts.atp ?? rnd(0.86, 0.98),
    health: 1,
    stress: 0.04,
    damage: opts.damage ?? rnd(0, 0.025),
    lowAtp: 0,
    mitoArrest: 0,
    arrest: '',
    senescent: false,
    contact: 0,
    notchTarget: 0,
    notch: 0,
    inflammation: 0,
    stat3: 0,
    hypoxia: 0,
    lightSig: 0,
    il6Local: 0,
    wntLocal: 0,
    ahlRaw: 0,
    ahl: 0,
    ca: 0.06,
    membrane: -70,
    lv: {},
    lineEdits: line.edits,
    expressionNoise: line.mode === 'transient' ? 1 : rnd(0.75, 1.25),
    transientFactor: line.mode === 'transient' ? rnd(0.82, 1.1) : 1,
    geneState: line.constructs.map((c) => c.genes.map((_, gi) => {
      const p = initialProtein(c, base.kingdom) * Math.pow(0.92, gi);
      return { mrna: rnd(0.5, 1.4), protein: p, mature: p * 0.72, activity: 0 };
    })),
    shape: makeCellShape(line.baseId, line.plantForm, 36),
    shapePhase: rnd(0, TAU),
    organelles: Array.from({ length: base.kingdom === 'prokaryote' ? 3 : 8 }, () => ({
      a: rnd(0, TAU),
      d: rnd(0.28, 0.72),
      s: rnd(0.6, 1.3),
      kind: base.photosynthetic && Math.random() < 0.55 ? 'chloroplast' : Math.random() < 0.35 ? 'vesicle' : 'mito'
    })),
    chromatin: Array.from({ length: 6 }, () => ({ a: rnd(0, TAU), d: rnd(0.12, 0.65), s: rnd(0.5, 1.2) }))
  };
  cell.targetR = cell.r;
  aggregateCell(dish, cell);
  return cell;
}

function seedLineCells(dish, line, count = INITIAL_CELLS) {
  const base = CELL_TYPES[line.baseId];
  const phases = ['G1', 'S', 'G2', 'G1', 'S', 'G1'];
  const fracs = [0.62, 0.58, 0.86, 0.34, 0.76, 0.46];
  const created = [];

  // Callus seeds in a tight central cluster; protoplasts/prokaryotes disperse across well
  const maxSpread = line.plantForm === 'callus' ? 28 : (base.adherent && line.plantForm !== 'protoplast' ? 68 : 106);

  for (let i = 0; i < count; i++) {
    let x = WORLD.cx + rnd(-30, 30), y = WORLD.cy + rnd(-30, 30);
    for (let t = 0; t < 90; t++) {
      const rad = Math.sqrt(Math.random()) * maxSpread;
      const a = rnd(0, TAU);
      x = WORLD.cx + Math.cos(a) * rad;
      y = WORLD.cy + Math.sin(a) * rad;
      if (Math.hypot(x - WORLD.cx, y - WORLD.cy) > WORLD.R - base.radius - 8) continue;
      if (dish.cells.every((c) => Math.hypot(c.x - x, c.y - y) > (c.r + base.radius) * 0.90)) break;
    }
    const phase = phases[i % phases.length];
    const c = spawnCell(dish, line, x, y, {
      phase,
      phaseT: fracs[i % fracs.length] * (base.doubling * PHASE_FRAC[phase]),
      generation: 0
    });
    dish.cells.push(c);
    created.push(c);
  }
  return created;
}

function divideCell(dish, mother) {
  if (aliveCells(dish).length >= MAX_CELLS) {
    mother.pendingDivide = false;
    mother.phase = 'G1';
    mother.phaseT = 0;
    mother.arrest = '空间限制';
    return null;
  }
  const line = getCellLine(dish, mother);
  if (!line) return null;

  const angle = mother.divAngle ?? rnd(0, TAU);
  const sep = Math.max(2.6, mother.r * 0.68);
  const positions = [
    { x: mother.x + Math.cos(angle) * sep, y: mother.y + Math.sin(angle) * sep, pol: angle },
    { x: mother.x - Math.cos(angle) * sep, y: mother.y - Math.sin(angle) * sep, pol: angle + Math.PI }
  ];
  const daughters = positions.map((pos) => {
    const cell = spawnCell(dish, line, pos.x, pos.y, {
      phase: 'G1',
      phaseT: rnd(0, 0.05) * phaseDur({ typeId: mother.typeId, cycleScale: mother.cycleScale }, 'G1'),
      generation: mother.generation + 1,
      divisions: mother.divisions + 1,
      parentId: mother.id,
      justBorn: 1.0,
      atp: mother.atp * rnd(0.88, 0.98),
      damage: clamp(mother.damage + rnd(-0.02, 0.03), 0, 1.35)
    });
    cell.polarity = pos.pol;
    cell.moveAngle = pos.pol + rnd(-0.22, 0.22);
    cell.r = mother.r * 0.70;
    cell.targetR = cell.r;
    cell.transientFactor = line.mode === 'transient' ? mother.transientFactor * rnd(0.55, 0.7) : 1;
    cell.expressionNoise = line.mode === 'transient'
      ? mother.expressionNoise
      : clamp(mother.expressionNoise * rnd(0.93, 1.07), 0.45, 1.7);
    cell.geneState = mother.geneState.map((slots) => slots.map((gs) => ({
      mrna: gs.mrna * rnd(0.78, 1.05),
      protein: gs.protein * rnd(0.78, 1.05),
      mature: gs.mature * rnd(0.78, 1.05),
      activity: 0
    })));
    aggregateCell(dish, cell);
    constrainToWell(cell);
    return cell;
  });

  dish.totalDivisions++;
  const now = performance.now();
  dish.ripples.push({ x: mother.x, y: mother.y, r: mother.r, angle, birth: now });
  if (dish.ripples.length > 28) dish.ripples.shift();
  dish.bridges.push({ aId: daughters[0].id, bId: daughters[1].id, birth: now });
  if (dish.bridges.length > 28) dish.bridges.shift();

  mother.children = (mother.children || 0) + 2;
  mother.remove = true;
  if (dish.selectedId === mother.id) dish.pendingSelect = daughters[0].id;
  if (!dish.flags.firstDivision) {
    addDishEvent(dish, `${line.name} #${mother.id} 完成分裂 · 生成 2 个子细胞`, 'good');
  }
  return daughters;
}

/* ── 培养基演化与统计 ──────────────────────────────────────────── */
function updateEnvironment(dish, dtH, use) {
  const env = dish.env;
  const k = dishPrimaryKingdom(dish);
  const prevGlucose = env.glucose;
  env.glucose = clamp(env.glucose - use.glucose, 0, 45);
  env.lactate = clamp(env.lactate + use.lactate, 0, 55);
  const acidRate = dtH > 0 ? use.lactate / dtH : 0;
  const basePh = k === 'plant' ? 5.80 : k === 'prokaryote' ? 7.05 : 7.35;
  const phTarget = basePh - clamp(acidRate * 0.36, 0, 0.85) - clamp((24 - env.glucose) * 0.005, 0, 0.12);
  env.ph = clamp(env.ph + (phTarget - env.ph) * clamp(0.5 * dtH, 0, 1), 4.9, 7.85);
  env.o2 = clamp(env.o2 + (env.o2Set - env.o2) * clamp(0.9 * dtH, 0, 1) - use.o2, 0, 21);
  if (env.tnf > 0) env.tnf = Math.max(0, env.tnf * Math.exp(-0.20 * dtH));
  if (env.uv > 0) env.uv *= Math.exp(-1.45 * dtH);
  if (env.puro > 0) env.puroT += dtH; else env.puroT = 0;
  if (env.noco > 0) env.nocoT += dtH; else env.nocoT = 0;
  if (prevGlucose > 0.5 && env.glucose <= 0.5) {
    addDishEvent(dish, '培养基碳源接近耗尽 · 细胞进入能量应激', 'warn');
  }
}

export function aliveCells(dish = activeDish()) {
  if (!dish) return [];
  return dish.cells.filter((c) => c.state === 'alive');
}

export function confluence(dish = activeDish()) {
  if (!dish) return 0;
  let area = 0;
  for (const c of dish.cells) {
    if (c.state === 'alive') area += Math.PI * c.r * c.r;
    else if (c.state === 'apoptotic') area += Math.PI * c.r * c.r * 0.6;
  }
  return clamp((area / (Math.PI * WORLD.R * WORLD.R)) * 100, 0, 100);
}

export function computeStats(dish = activeDish()) {
  if (!dish) {
    return { alive: 0, total: 0, conf: 0, viability: 100, meanAtp: 0, meanRep: 0, pctRep: 0, phases: { G1: 0, S: 0, G2: 0, M: 0 } };
  }
  const alive = aliveCells(dish);
  const total = dish.cells.length;
  const conf = confluence(dish);
  const viability = total ? (alive.length / total) * 100 : (dish.deaths > 0 ? 0 : 100);
  const meanAtp = alive.length ? alive.reduce((s, c) => s + c.atp, 0) / alive.length : 0;
  let repSum = 0, positive = 0;
  const phases = { G1: 0, S: 0, G2: 0, M: 0 };
  for (const c of alive) {
    repSum += c.reporterSum;
    if (c.reporterSum > 0.08) positive++;
    if (phases[c.phase] !== undefined) phases[c.phase]++;
  }
  const meanRep = alive.length ? repSum / alive.length : 0;
  const pctRep = alive.length ? (positive / alive.length) * 100 : 0;
  return { alive: alive.length, total, conf, viability, meanAtp, meanRep, pctRep, phases };
}

export function recordHistory(dish, force = false) {
  if (!dish) return;
  if (!force && dish.timeH - dish.lastHist < 0.20) return;
  dish.lastHist = dish.timeH;
  const s = computeStats(dish);
  dish.history.push({
    t: dish.timeH,
    alive: s.alive,
    total: s.total,
    conf: s.conf,
    viability: s.viability,
    atp: s.meanAtp,
    rep: s.meanRep,
    pctRep: s.pctRep,
    glucose: dish.env.glucose,
    lactate: dish.env.lactate,
    ph: dish.env.ph,
    o2: dish.env.o2,
    serum: dish.env.serum,
    salt: dish.env.salt,
    divisions: dish.totalDivisions,
    deaths: dish.deaths
  });
  if (dish.history.length > 1500) dish.history.shift();
}

function checkMilestones(dish) {
  const s = computeStats(dish);
  const flags = dish.flags;
  if (!flags.firstDivision && dish.totalDivisions >= 1) {
    flags.firstDivision = true;
    addDishEvent(dish, `首次分裂完成 · 当前活细胞数 ${s.alive}`, 'good');
  }
  if (!flags.conf30 && s.conf >= 30) { flags.conf30 = true; addDishEvent(dish, '汇合度达到 30% · 细胞进入指数生长期', 'info'); }
  if (!flags.conf65 && s.conf >= 65) { flags.conf65 = true; addDishEvent(dish, '汇合度达到 65% · 营养与空间竞争加剧', 'warn'); }
  if (!flags.heatOn && dishHasPromoter(dish, 'HSP70') && dish.cells.some((c) => c.state === 'alive' && c.geneState.some((sl) => sl.some((g) => g.activity > 0.6)) && dish.env.temp > CELL_TYPES[c.typeId].optTemp + 3)) {
    flags.heatOn = true;
    addDishEvent(dish, '热激启动子 HSP70 激活 · 下游表达盒快速上调', 'signal');
  }
  if (!flags.coldOn && dishHasPromoter(dish, 'CSPA') && dish.cells.some((c) => c.state === 'alive' && c.geneState.some((sl) => sl.some((g) => g.activity > 0.6)) && dish.env.temp < CELL_TYPES[c.typeId].optTemp - 4.5)) {
    flags.coldOn = true;
    addDishEvent(dish, '冷激启动子 CspA 激活 · 低温诱导表达启动', 'signal');
  }
  if (!flags.stat3 && dishHasPromoter(dish, 'STAT3') && dish.cells.some((c) => c.state === 'alive' && c.stat3 > 0.52)) {
    flags.stat3 = true;
    addDishEvent(dish, '旁分泌 IL-6 激活邻近细胞的 STAT3 报告基因', 'signal');
  }
  if (!flags.quorum && dishHasPromoter(dish, 'LUX') && maxField(dish, 'ahl') > 0.45) {
    flags.quorum = true;
    addDishEvent(dish, 'AHL 达到群体感应阈值 · pLux 回路启动正反馈', 'signal');
  }
}

function simulateDishStep(dish, dtH) {
  if (!dish.lines.length) return;
  dish.timeH += dtH;
  updateFields(dish, dtH);
  const use = { glucose: 0, lactate: 0, o2: 0 };

  for (const cell of dish.cells) {
    if (cell.state === 'alive') {
      cell.age += dtH;
      updateSensors(dish, cell, dtH);
      updateExpression(dish, cell, dtH);
      aggregateCell(dish, cell);
      updatePhysiology(dish, cell, dtH);
      if (cell.state !== 'alive') continue;
      updateCycle(dish, cell, dtH);
      checkDeath(dish, cell, dtH);
      if (cell.state !== 'alive') continue;

      const base = CELL_TYPES[cell.typeId];
      const tempF = clamp(Math.pow(2, (dish.env.temp - base.optTemp) / 10), 0.3, 1.5);
      const met = base.metabolism * (0.45 + 0.65 * cell.atp) * (0.8 + 0.2 * tempF);
      const photoSave = (base.photosynthetic && dish.env.light) ? 0.35 : 1;
      use.glucose += 0.0019 * met * photoSave * dtH;
      use.lactate += 0.0019 * met * base.glycolysis * 0.9 * dtH;
      use.o2 += 0.00048 * met * photoSave * dtH;

      const growthFactor = 0.82 + 0.08 * (PHASES.indexOf(cell.phase) + clamp(cell.phaseT / phaseDur(cell, cell.phase), 0, 1));
      const target = base.radius * growthFactor * (cell.osmoScale || 1);
      cell.targetR = target;
      cell.r += (cell.targetR - cell.r) * Math.min(1, 2.0 * dtH);
      if (cell.justBorn > 0) cell.justBorn = Math.max(0, cell.justBorn - dtH * 1.4);
    } else {
      updateDying(dish, cell, dtH);
    }
  }

  updateEnvironment(dish, dtH, use);

  if (dish.timeH - dish.lastDensityH >= 0.07) {
    updateDensity(dish);
    dish.lastDensityH = dish.timeH;
  }

  moveCells(dish, dtH);
  resolveCollisions(dish);

  const spawn = [];
  const survivors = [];
  for (const cell of dish.cells) {
    if (cell.pendingDivide) {
      const daughters = divideCell(dish, cell);
      if (daughters) spawn.push(...daughters);
      else survivors.push(cell);
    } else if (!cell.remove) {
      survivors.push(cell);
    }
  }
  dish.cells = survivors.concat(spawn);

  if (dish.pendingSelect !== undefined) {
    dish.selectedId = dish.pendingSelect;
    dish.pendingSelect = undefined;
  }
  if (dish.selectedId !== null && !dish.cells.some((c) => c.id === dish.selectedId)) {
    dish.selectedId = null;
  }

  checkMilestones(dish);
  recordHistory(dish);
  dish.lastDensityH = Math.min(dish.lastDensityH, dish.timeH);
}

export function simulate(dtReal) {
  if (!state.playing) return;
  let dtH = Math.min(dtReal, 0.12) * HOURS_PER_SEC * state.speed;
  if (dtH <= 0) return;
  dtH = Math.min(dtH, 0.28);
  const steps = Math.max(1, Math.ceil(dtH / 0.02));
  const step = dtH / steps;
  for (const dish of state.dishes) {
    if (!dish.lines.length) continue;
    for (let i = 0; i < steps; i++) simulateDishStep(dish, step);
  }
}

/* ── 培养皿高层操作 API ────────────────────────────────────────── */
export function washMedium(dish = activeDish()) {
  if (!dish) return;
  const temp = dish.env.temp;
  const k = dishPrimaryKingdom(dish);
  const hasProto = dish.lines.some((l) => l.plantForm === 'protoplast');
  dish.env = freshEnv(k, hasProto ? 'protoplast' : null);
  dish.env.temp = temp;
  resetDishFields(dish);
  addDishEvent(dish, '更换新鲜培养基 · 清除所有药物、盐胁迫与旁分泌信号', 'good');
}

function resolveBuilderConstructs() {
  const b = state.builder;
  const base = CELL_TYPES[b.baseId];
  if (base.kingdom === 'plant' && b.mode === 'agro') {
    const plasmid = state.agroPlasmids.find((p) => p.id === b.agroPlasmidId) || state.agroPlasmids[0];
    if (!plasmid) return { constructs: [], agroPlasmidName: null };
    return {
      constructs: plasmid.constructs.map(normalizeConstruct),
      agroPlasmidName: plasmid.name
    };
  }
  return {
    constructs: b.constructs.map(normalizeConstruct),
    agroPlasmidName: null
  };
}

export function inoculateIntoDish(dish, { reset = false, customLineOpts = null } = {}) {
  if (!dish) return { ok: false, reason: '无有效培养皿' };
  const b = state.builder;
  let lineOpts;
  if (customLineOpts) {
    lineOpts = customLineOpts;
  } else {
    const { constructs, agroPlasmidName } = resolveBuilderConstructs();
    if (!constructs.length) {
      return { ok: false, reason: '请先组装至少 1 个表达盒（或选择农杆菌质粒）' };
    }
    lineOpts = {
      baseId: b.baseId,
      plantForm: b.plantForm,
      mode: b.mode,
      edits: b.edits,
      constructs,
      agroPlasmidName
    };
  }

  if (!reset) {
    const check = canInoculateIntoDish(dish, lineOpts.baseId, lineOpts.plantForm);
    if (!check.ok) return check;
  }

  const base = CELL_TYPES[lineOpts.baseId];
  const isFirst = reset || dish.lines.length === 0;

  if (reset) {
    dish.timeH = 0;
    dish.lastHist = -1;
    dish.lastDensityH = -1;
    dish.lastDeathLogH = -99;
    dish.nextId = 1;
    dish.totalDivisions = 0;
    dish.deaths = 0;
    dish.selectedId = null;
    dish.hoveredId = null;
    dish.lines = [];
    dish.cells = [];
    dish.flags = {};
    dish.history = [];
    dish.events = [];
    dish.ripples = [];
    dish.bridges = [];
    dish.agroBursts = [];
    dish.camera = { zoom: 1, panX: 0, panY: 0 };
    resetDishFields(dish);
  }

  const line = makeLine({ ...lineOpts, createdAtH: dish.timeH });
  if (isFirst) {
    dish.env = freshEnv(line.kingdom, line.plantForm);
  }
  dish.lines.push(line);
  const seedCount = line.kingdom === 'prokaryote' ? 14 : (line.plantForm === 'callus' ? 12 : INITIAL_CELLS);
  const created = seedLineCells(dish, line, seedCount);
  if (dish.selectedId === null && created.length) dish.selectedId = created[0].id;
  recordHistory(dish, true);

  const summary = line.constructs.map(formatConstructText).join(' ; ');
  const modeTxt = line.mode === 'agro'
    ? `农杆菌质粒转染 (${line.agroPlasmidName || 'Ti'})`
    : line.mode === 'transient' ? '瞬时转染'
    : line.mode === 'direct' ? '直接遗传编辑' : '稳定整合';
  addDishEvent(
    dish,
    `${reset ? '重置并接种' : '混养接种'} ${seedCount} 个 ${line.name} · ${summary} · ${modeTxt}`,
    'good'
  );
  return { ok: true, line };
}

/* ── 农杆菌原位浸染转化当前培养皿中的植物细胞 ───────────────────── */
export function transfectPlantDishWithAgro(dish, plasmid) {
  if (!dish || !plasmid) return { ok: false, reason: '缺少培养皿或农杆菌质粒' };
  const plantCells = dish.cells.filter((c) => c.state === 'alive' && c.kingdom === 'plant');
  if (!plantCells.length) {
    return { ok: false, reason: '当前培养皿中没有存活的植物细胞可供农杆菌转化' };
  }

  const targetLine = dish.lines.find((l) => l.kingdom === 'plant');
  const effBoost = (targetLine?.edits?.chit ? 0.14 : 0) + (dish.env.as > 10 ? 0.12 : 0);
  const efficiency = clamp((plasmid.efficiency || 0.72) + effBoost, 0.25, 0.96);

  // Merge T-DNA constructs onto target plant line (or create a transformed subline if non-callus!)
  const newConstructs = plasmid.constructs.map(normalizeConstruct);
  let transformedCount = 0;

  // For callus (single-line strict rule) or direct upgrade, create/attach transformed constructs to cells
  if (targetLine.plantForm === 'callus') {
    // Merge new T-DNA constructs directly into the callus line (avoid exceeding 6 cassettes)
    const startIdx = targetLine.constructs.length;
    for (const nc of newConstructs) {
      if (targetLine.constructs.length < 6) targetLine.constructs.push(nc);
    }
    const added = targetLine.constructs.length - startIdx;
    for (const cell of plantCells) {
      const hit = Math.random() < efficiency;
      if (hit) transformedCount++;
      for (let k = 0; k < added; k++) {
        const c = targetLine.constructs[startIdx + k];
        cell.geneState.push(c.genes.map(() => ({
          mrna: hit ? 1.5 : 0,
          protein: hit ? 4.5 : 0,
          mature: hit ? 3.0 : 0,
          activity: 0
        })));
      }
      aggregateCell(dish, cell);
    }
    targetLine.mode = 'agro';
    targetLine.agroPlasmidName = plasmid.name;
  } else {
    // Create a distinct transformed plant subline so user can screen & save it independently!
    const combinedConstructs = [
      ...targetLine.constructs.map((c) => ({ ...c, genes: [...c.genes] })),
      ...newConstructs
    ].slice(0, 6);
    const transLine = makeLine({
      name: `${CELL_TYPES[targetLine.baseId].short}+${plasmid.name.slice(0, 12)}`,
      baseId: targetLine.baseId,
      plantForm: targetLine.plantForm,
      mode: 'agro',
      edits: targetLine.edits,
      constructs: combinedConstructs,
      agroPlasmidName: plasmid.name,
      createdAtH: dish.timeH
    });
    const toTransform = plantCells.filter(() => Math.random() < efficiency);
    if (!toTransform.length && plantCells.length) toTransform.push(plantCells[0]);
    dish.lines.push(transLine);
    for (const cell of toTransform) {
      transformedCount++;
      cell.lineId = transLine.lineId;
      while (cell.geneState.length < transLine.constructs.length) {
        const c = transLine.constructs[cell.geneState.length];
        cell.geneState.push(c.genes.map(() => ({ mrna: 1.8, protein: 5.0, mature: 3.2, activity: 0 })));
      }
      aggregateCell(dish, cell);
    }
  }

  // Visual burst of Agrobacterium particles around transformed cells
  const now = performance.now();
  for (const c of plantCells.slice(0, 24)) {
    dish.agroBursts.push({ x: c.x, y: c.y, r: c.r, birth: now });
  }
  if (dish.agroBursts.length > 48) dish.agroBursts.splice(0, dish.agroBursts.length - 48);

  addDishEvent(
    dish,
    `农杆菌浸染完成（${plasmid.name}）· 成功转化 ${transformedCount}/${plantCells.length} 个植物细胞（转化率 ${Math.round((transformedCount / plantCells.length) * 100)}%）`,
    'signal'
  );
  return { ok: true, transformedCount, total: plantCells.length };
}
