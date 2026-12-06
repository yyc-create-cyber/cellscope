/* 档案风格光学显微渲染、半透明白色细胞基底、三界形态与多主题联动图表 */
import {
  TAU, clamp, lerp, rnd, WORLD, FG, CELL_TYPES, PROMOTERS, GENES
} from './data.js';
import { state, activeDish, getCellLine, phaseDur } from './sim.js';

export const viewState = {
  stageW: 800,
  stageH: 600,
  dpr: 1,
  baseScale: 1,
  animTime: 0,
  specks: [],
  wellCache: null,
  wellCacheKey: '',
  fieldCanvas: null,
  fieldCtx: null,
  fieldImage: null,
  chartHoverFrac: null
};

const GENE_RGB = {};
for (const id of Object.keys(GENES)) GENE_RGB[id] = hexToRgb(GENES[id].color);

export function hexToRgb(hex) {
  const h = (hex || '#ffffff').replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return [Number.isNaN(r) ? 255 : r, Number.isNaN(g) ? 255 : g, Number.isNaN(b) ? 255 : b];
}
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function mixRgb(a, b, t) {
  t = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ── 主题感知配色读取 ─────────────────────────────────────────── */
function themePalette() {
  switch (state.theme) {
    case 'standard-dark':
      return {
        stageBg0: '#141820', stageBg1: '#0c0f14',
        ringFill: '#181e27', ringStroke: 'rgba(255,255,255,0.16)', tickMajor: 'rgba(255,255,255,0.28)', tickMinor: 'rgba(255,255,255,0.10)',
        well0: '#1f2630', well1: '#161b24', well2: '#10141b',
        fluoro0: '#0a0d12', fluoro1: '#05070a',
        gridLine: 'rgba(255,255,255,0.06)',
        selColor: '#60a5fa',
        chartGrid: 'rgba(255,255,255,0.08)', chartText: '#9ca3af', chartBg: '#161b22', chartBorder: 'rgba(255,255,255,0.18)',
        chartPrimary: 'rgba(96,165,250,0.92)', chartSecond: 'rgba(245,158,11,0.88)',
        chartGlu: 'rgba(56,189,248,0.92)', chartLac: 'rgba(248,113,113,0.88)',
        plasmidBack: 'rgba(255,255,255,0.16)', plasmidTxt: '#f3f4f6'
      };
    case 'solarized-light':
      return {
        stageBg0: '#f4eed9', stageBg1: '#eae3cc',
        ringFill: '#dfd7be', ringStroke: 'rgba(88,110,117,0.32)', tickMajor: 'rgba(88,110,117,0.45)', tickMinor: 'rgba(88,110,117,0.18)',
        well0: '#273942', well1: '#1d2d35', well2: '#142229',
        fluoro0: '#09181f', fluoro1: '#040d12',
        gridLine: 'rgba(88,110,117,0.07)',
        selColor: '#268bd2',
        chartGrid: 'rgba(88,110,117,0.14)', chartText: '#586e75', chartBg: '#fdf6e3', chartBorder: 'rgba(88,110,117,0.3)',
        chartPrimary: 'rgba(38,139,210,0.92)', chartSecond: 'rgba(181,137,0,0.88)',
        chartGlu: 'rgba(42,161,152,0.92)', chartLac: 'rgba(220,50,47,0.86)',
        plasmidBack: 'rgba(88,110,117,0.22)', plasmidTxt: '#073642'
      };
    case 'solarized-dark':
      return {
        stageBg0: '#04313d', stageBg1: '#00242e',
        ringFill: '#073642', ringStroke: 'rgba(147,161,161,0.24)', tickMajor: 'rgba(147,161,161,0.35)', tickMinor: 'rgba(147,161,161,0.12)',
        well0: '#0e3c48', well1: '#082c36', well2: '#052028',
        fluoro0: '#02151b', fluoro1: '#000c10',
        gridLine: 'rgba(147,161,161,0.06)',
        selColor: '#268bd2',
        chartGrid: 'rgba(147,161,161,0.12)', chartText: '#93a1a1', chartBg: '#073642', chartBorder: 'rgba(147,161,161,0.28)',
        chartPrimary: 'rgba(38,139,210,0.94)', chartSecond: 'rgba(181,137,0,0.90)',
        chartGlu: 'rgba(42,161,152,0.92)', chartLac: 'rgba(220,50,47,0.88)',
        plasmidBack: 'rgba(147,161,161,0.22)', plasmidTxt: '#eee8d5'
      };
    case 'standard-light':
    default:
      return {
        stageBg0: '#f3f5f8', stageBg1: '#e9edf2',
        ringFill: '#dfe5ec', ringStroke: 'rgba(17,24,39,0.20)', tickMajor: 'rgba(17,24,39,0.35)', tickMinor: 'rgba(17,24,39,0.12)',
        well0: '#27313d', well1: '#1d2530', well2: '#151c24',
        fluoro0: '#0b0f15', fluoro1: '#05080c',
        gridLine: 'rgba(17,24,39,0.05)',
        selColor: '#2563eb',
        chartGrid: 'rgba(17,24,39,0.09)', chartText: '#4b5563', chartBg: '#ffffff', chartBorder: 'rgba(17,24,39,0.18)',
        chartPrimary: 'rgba(37,99,235,0.92)', chartSecond: 'rgba(217,119,6,0.88)',
        chartGlu: 'rgba(8,145,178,0.92)', chartLac: 'rgba(220,38,38,0.85)',
        plasmidBack: 'rgba(17,24,39,0.15)', plasmidTxt: '#111827'
      };
  }
}

export function invalidateWellCache() {
  viewState.wellCache = null;
  viewState.wellCacheKey = '';
}

export function initRenderAssets() {
  viewState.specks = [];
  for (let i = 0; i < 42; i++) {
    const a = rnd(0, TAU), rad = Math.sqrt(Math.random()) * (WORLD.R - 8);
    viewState.specks.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad, s: rnd(0.28, 1.05), a: rnd(0.02, 0.06) });
  }
  viewState.fieldCanvas = document.createElement('canvas');
  viewState.fieldCanvas.width = FG.n;
  viewState.fieldCanvas.height = FG.m;
  viewState.fieldCtx = viewState.fieldCanvas.getContext('2d');
  viewState.fieldImage = viewState.fieldCtx.createImageData(FG.n, FG.m);
}

export function resizeScene(stageEl, canvasEl) {
  const rect = stageEl.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  viewState.stageW = Math.max(1, rect.width);
  viewState.stageH = Math.max(1, rect.height);
  viewState.dpr = dpr;
  canvasEl.width = Math.round(viewState.stageW * dpr);
  canvasEl.height = Math.round(viewState.stageH * dpr);
  canvasEl.style.width = viewState.stageW + 'px';
  canvasEl.style.height = viewState.stageH + 'px';
  viewState.baseScale = Math.min(viewState.stageW / (WORLD.w + 12), viewState.stageH / (WORLD.h + 12));
  invalidateWellCache();
}

export function getTf() {
  const dish = activeDish();
  const cam = dish ? dish.camera : { zoom: 1, panX: 0, panY: 0 };
  const scale = viewState.baseScale * cam.zoom;
  return {
    scale,
    ox: viewState.stageW / 2 - WORLD.cx * scale + cam.panX,
    oy: viewState.stageH / 2 - WORLD.cy * scale + cam.panY
  };
}

/* ── 简洁档案风格质粒矢量图（支持多基因串联分段） ──────────────── */
export function drawPlasmid(canvas, metaEl, constructsOverride = null) {
  const pal = themePalette();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const size = 76;
  if (canvas.width !== Math.round(size * dpr)) {
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
  }
  const pc = canvas.getContext('2d');
  pc.setTransform(dpr, 0, 0, dpr, 0, 0);
  pc.clearRect(0, 0, size, size);

  const cx = size / 2, cy = size / 2, R = 27.5;
  pc.save();

  // Clean backbone circle
  pc.beginPath(); pc.arc(cx, cy, R, 0, TAU);
  pc.strokeStyle = pal.plasmidBack; pc.lineWidth = 4.5; pc.stroke();

  const cs = constructsOverride || state.builder.constructs || [];
  const totalGenes = cs.reduce((s, c) => s + (c.genes?.length || 1), 0);
  const n = Math.max(1, cs.length);
  const totalArc = Math.PI * 1.74;
  const start = -Math.PI * 0.87;
  const gap = 0.14;
  const seg = totalArc / n;

  cs.forEach((c, i) => {
    const p = PROMOTERS[c.promoter];
    const genes = (c.genes || []).map((g) => GENES[g]).filter(Boolean);
    if (!p || !genes.length) return;
    const a0 = start + i * seg + gap / 2;
    const a1 = start + (i + 1) * seg - gap / 2;
    const span = Math.max(0.08, a1 - a0);
    const pEnd = a0 + span * 0.28;

    // Promoter arc
    pc.beginPath(); pc.arc(cx, cy, R, a0, pEnd - 0.02);
    pc.strokeStyle = p.color; pc.lineWidth = 4.5; pc.lineCap = 'butt'; pc.stroke();

    // Tandem gene arcs
    const gStart = pEnd + 0.03;
    const gSpan = Math.max(0.05, a1 - gStart);
    const perGene = gSpan / genes.length;
    genes.forEach((g, gi) => {
      const ga0 = gStart + gi * perGene + (gi > 0 ? 0.02 : 0);
      const ga1 = gStart + (gi + 1) * perGene;
      pc.beginPath(); pc.arc(cx, cy, R, ga0, Math.max(ga0 + 0.02, ga1));
      pc.strokeStyle = g.color; pc.lineWidth = 5.4; pc.lineCap = 'butt'; pc.stroke();
    });

    // End directional arrow
    const lastG = genes[genes.length - 1];
    const tipA = a1 + 0.03;
    pc.save();
    pc.translate(cx + Math.cos(tipA) * R, cy + Math.sin(tipA) * R);
    pc.rotate(tipA + Math.PI / 2);
    pc.fillStyle = lastG.color;
    pc.beginPath();
    pc.moveTo(3.2, 0); pc.lineTo(-2.2, -2.5); pc.lineTo(-2.2, 2.5);
    pc.closePath(); pc.fill();
    pc.restore();
  });

  if (!cs.length) {
    pc.beginPath(); pc.setLineDash([3, 3]); pc.arc(cx, cy, R, 0, TAU);
    pc.strokeStyle = pal.plasmidBack; pc.lineWidth = 1.5; pc.stroke();
    pc.setLineDash([]);
  }

  // Ori marker arc
  pc.beginPath(); pc.arc(cx, cy, R + 4.5, Math.PI * 0.37, Math.PI * 0.63);
  pc.strokeStyle = pal.selColor; pc.lineWidth = 1.8; pc.stroke();

  const kb = (4.8 + cs.length * 0.6 + totalGenes * 0.9).toFixed(1);
  pc.fillStyle = pal.plasmidTxt;
  pc.font = '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  pc.textAlign = 'center';
  pc.fillText(`${kb} kb`, cx, cy + 3.5);
  pc.restore();

  if (metaEl) metaEl.textContent = `${kb} kb · ${cs.length} 表达盒 · ${totalGenes} 基因`;
}

/* ── 培养皿显微视场 ───────────────────────────────────────────── */
function drawBackdrop(ctx, pal) {
  const w = viewState.stageW, h = viewState.stageH;
  const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, Math.max(w, h) * 0.8);
  g.addColorStop(0, pal.stageBg0);
  g.addColorStop(1, pal.stageBg1);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawWell(ctx, pal) {
  const R = WORLD.R;
  const fluoro = state.view === 'fluoro';
  ctx.save();
  ctx.translate(WORLD.cx, WORLD.cy);

  // Soft elevation shadow
  const shadow = ctx.createRadialGradient(0, 2, R * 0.82, 0, 2, R + 22);
  shadow.addColorStop(0, 'rgba(0,0,0,0.28)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath(); ctx.arc(0, 2, R + 22, 0, TAU); ctx.fill();

  // Clean archival instrument dish ring
  ctx.beginPath(); ctx.arc(0, 0, R + 12, 0, TAU);
  ctx.fillStyle = pal.ringFill;
  ctx.fill();
  ctx.strokeStyle = pal.ringStroke; ctx.lineWidth = 1; ctx.stroke();

  // Subtle degree ticks
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const cardinal = i % 18 === 0;
    const major = i % 6 === 0;
    const r0 = R + (cardinal ? 6.5 : major ? 8.5 : 10);
    const r1 = R + 11.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.strokeStyle = cardinal ? pal.tickMajor : major ? pal.ringStroke : pal.tickMinor;
    ctx.lineWidth = cardinal ? 1.0 : 0.6;
    ctx.stroke();
  }

  // Optical microscopy chamber interior (contrasts cleanly with translucent white cells)
  const med = ctx.createRadialGradient(-R * 0.22, -R * 0.25, 10, 0, 0, R + 4);
  if (fluoro) {
    med.addColorStop(0, pal.fluoro0);
    med.addColorStop(1, pal.fluoro1);
  } else {
    med.addColorStop(0, pal.well0);
    med.addColorStop(0.65, pal.well1);
    med.addColorStop(1, pal.well2);
  }
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU);
  ctx.fillStyle = med; ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, R - 0.5, 0, TAU); ctx.clip();
  for (const s of viewState.specks) {
    ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, TAU);
    ctx.fillStyle = `rgba(255,255,255,${s.a})`; ctx.fill();
  }
  ctx.restore();

  // Dish glass edge rim
  ctx.beginPath(); ctx.arc(0, 0, R - 0.6, 0, TAU);
  ctx.strokeStyle = fluoro ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.0; ctx.stroke();

  ctx.restore();
}

function drawReticleGrid(ctx) {
  if (!state.showGrid) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 0.45;
  for (let x = WORLD.cx - 125; x <= WORLD.cx + 125; x += 25) {
    ctx.beginPath(); ctx.moveTo(x, WORLD.cy - WORLD.R); ctx.lineTo(x, WORLD.cy + WORLD.R); ctx.stroke();
  }
  for (let y = WORLD.cy - 125; y <= WORLD.cy + 125; y += 25) {
    ctx.beginPath(); ctx.moveTo(WORLD.cx - WORLD.R, y); ctx.lineTo(WORLD.cx + WORLD.R, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(WORLD.cx - 10, WORLD.cy); ctx.lineTo(WORLD.cx + 10, WORLD.cy);
  ctx.moveTo(WORLD.cx, WORLD.cy - 10); ctx.lineTo(WORLD.cx, WORLD.cy + 10);
  ctx.stroke();
  ctx.restore();
}

function drawFieldLayer(ctx, dish) {
  if (!state.showSignals || !dish?.fields || !viewState.fieldImage) return;
  const img = viewState.fieldImage, data = img.data;
  const fI = dish.fields.il6, fW = dish.fields.wnt, fA = dish.fields.ahl;
  for (let i = 0; i < fI.length; i++) {
    const il6 = fI[i] / (1 + fI[i] * 0.6);
    const wnt = fW[i] / (1 + fW[i] * 0.6);
    const ahl = fA[i] / (1 + fA[i] * 0.6);
    const vis = il6 * 0.42 + wnt * 0.38 + ahl * 0.40;
    const j = i * 4;
    if (vis < 0.012) { data[j + 3] = 0; continue; }
    data[j] = clamp(il6 * 20 + wnt * 150 + ahl * 90, 0, 255);
    data[j + 1] = clamp(il6 * 195 + wnt * 75 + ahl * 210, 0, 255);
    data[j + 2] = clamp(il6 * 210 + wnt * 240 + ahl * 60, 0, 255);
    data[j + 3] = clamp(vis * 480, 0, 110);
  }
  viewState.fieldCtx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = state.view === 'fluoro' ? 0.78 : 0.45;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(viewState.fieldCanvas, 0, 0, WORLD.w, WORLD.h);
  ctx.restore();
}

function drawOpticalOverlays(ctx, dish) {
  if (dish.env.light) {
    const pulse = 0.09 + 0.025 * Math.sin(viewState.animTime * 4.0);
    const bg = ctx.createRadialGradient(WORLD.cx, WORLD.cy, 10, WORLD.cx, WORLD.cy, WORLD.R);
    bg.addColorStop(0, `rgba(59,130,246,${pulse})`);
    bg.addColorStop(1, `rgba(37,99,235,${pulse * 0.45})`);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  }

  if (dish.uvFlash > 0.01) {
    ctx.fillStyle = `rgba(168,85,247,${dish.uvFlash * 0.28})`;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    dish.uvFlash *= 0.9;
  }

  const now = performance.now();
  // Cytokinesis ripples
  for (let i = dish.ripples.length - 1; i >= 0; i--) {
    const rp = dish.ripples[i];
    const age = (now - rp.birth) / 1050;
    if (age >= 1) { dish.ripples.splice(i, 1); continue; }
    const ease = 1 - Math.pow(1 - age, 2.3);
    const rad = rp.r * (0.8 + ease * 1.45);
    ctx.save();
    ctx.translate(rp.x, rp.y);
    ctx.rotate(rp.angle || 0);
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 1.15, rad * 0.9, 0, 0, TAU);
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - age) * 0.34})`;
    ctx.lineWidth = 0.8 * (1 - age * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Agrobacterium transformation visual bursts
  for (let i = dish.agroBursts.length - 1; i >= 0; i--) {
    const ab = dish.agroBursts[i];
    const age = (now - ab.birth) / 1600;
    if (age >= 1) { dish.agroBursts.splice(i, 1); continue; }
    const fade = 1 - age;
    ctx.save();
    ctx.translate(ab.x, ab.y);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + age * 2.2;
      const d = ab.r * (1.05 + 0.45 * (1 - fade));
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, 1.8, 0.9, a + 1.4, 0, TAU);
      ctx.fillStyle = `rgba(96, 165, 250, ${0.72 * fade})`;
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBridges(ctx, dish) {
  if (!dish.bridges?.length) return;
  const now = performance.now();
  const fluoro = state.view === 'fluoro';
  for (let i = dish.bridges.length - 1; i >= 0; i--) {
    const br = dish.bridges[i];
    const age = (now - br.birth) / 1400;
    if (age >= 1) { dish.bridges.splice(i, 1); continue; }
    const a = dish.cells.find((c) => c.id === br.aId && c.state === 'alive');
    const b = dish.cells.find((c) => c.id === br.bId && c.state === 'alive');
    if (!a || !b) { dish.bridges.splice(i, 1); continue; }
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d > (a.r + b.r) * 1.85) { dish.bridges.splice(i, 1); continue; }

    const fade = 1 - age;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(angle), ny = Math.cos(angle);
    const neckW = Math.max(0.35, 2.0 * Math.pow(fade, 1.4));

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x + nx * a.r * 0.25, a.y + ny * a.r * 0.25);
    ctx.quadraticCurveTo(mx + nx * neckW * 0.5, my + ny * neckW * 0.5, b.x + nx * b.r * 0.25, b.y + ny * b.r * 0.25);
    ctx.lineTo(b.x - nx * b.r * 0.25, b.y - ny * b.r * 0.25);
    ctx.quadraticCurveTo(mx - nx * neckW * 0.5, my - ny * neckW * 0.5, a.x - nx * a.r * 0.25, a.y - ny * a.r * 0.25);
    ctx.closePath();
    ctx.fillStyle = fluoro ? `rgba(255,255,255,${0.12 * fade})` : `rgba(245,248,252,${0.32 * fade})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx, my, 1.0 * (0.5 + 0.5 * fade), 0, TAU);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * fade})`;
    ctx.fill();
    ctx.restore();
  }
}

function drawNotchLinks(ctx, dish) {
  if (!state.showSignals) return;
  ctx.save();
  ctx.lineWidth = 0.5;
  const cells = dish.cells;
  for (let i = 0; i < cells.length; i++) {
    const a = cells[i];
    if (a.dll1 < 0.08) continue;
    for (let j = 0; j < cells.length; j++) {
      if (i === j) continue;
      const b = cells[j];
      if (b.state !== 'alive') continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < (a.r + b.r) * 1.35 && d > 0.1) {
        const al = clamp(a.dll1 * b.notch * 0.42, 0, 0.36);
        if (al > 0.01) {
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(250,204,21,${al})`;
          ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}

/* ── 细胞轮廓几何（动物 / 植物愈伤 / 原生质体 / 原核杆状） ──────── */
function buildContourPoints(cell, rad, m = 0, wobble = 1, scaleMul = 1) {
  const n = cell.shape.length;
  const t = viewState.animTime;
  const base = CELL_TYPES[cell.typeId];
  const pts = [];

  // Prokaryotic rod / bacillus morphology
  if (base.kingdom === 'prokaryote' && base.morph !== 'coccus') {
    const aspect = base.morph === 'long-rod' ? 1.95 : base.morph === 'short-rod' ? 1.48 : 1.72;
    const elong = aspect * (1 + 0.35 * m);
    const halfW = rad * 0.56 * scaleMul;
    const halfL = rad * 0.62 * elong * scaleMul;
    const pinch = m > 0.45 ? 0.55 * smoothstep(0.45, 1, m) : 0;
    const segs = 24;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Superellipse stadium shape
      const x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.72) * halfL;
      const waist = 1 - pinch * Math.exp((-ca * ca) / 0.12);
      const y = Math.sign(sa) * Math.pow(Math.abs(sa), 0.72) * halfW * waist;
      pts.push({ x, y });
    }
    return pts;
  }

  // Mitotic division contour (eukaryotes)
  if (m > 0.02) {
    const roundBlend = smoothstep(0, 0.38, m);
    const anaphase = smoothstep(0.36, 0.76, m);
    const furrow = smoothstep(0.62, 1.0, m);
    const stretchX = 1 + 0.36 * anaphase + 0.16 * furrow;
    const stretchY = 1 / Math.sqrt(1 + 0.26 * anaphase);

    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const sh = lerp(cell.shape[i], 1, roundBlend * 0.85);
      const rr = rad * scaleMul * sh * (1 + 0.012 * wobble * Math.sin(t * 1.4 + cell.seed * 0.01 + i * 0.8));
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = ca * rr * stretchX;
      const pinch = cell.hasCellWall ? 1 - 0.18 * furrow * Math.exp((-ca * ca) / 0.12) : 1 - 0.64 * furrow * Math.exp((-ca * ca) / 0.11);
      const lobeBulge = 1 + 0.12 * furrow * (ca * ca);
      const y = sa * rr * stretchY * pinch * lobeBulge;
      pts.push({ x, y });
    }
    return pts;
  }

  // Interphase morphology
  const bornRound = clamp(cell.justBorn || 0, 0, 1) * 0.55;
  const isFibro = cell.typeId === 'fibro';
  const elongBase = isFibro ? 1.24 * (1 - bornRound * 0.5) : 1;
  const wobbleAmp = cell.hasCellWall ? 0.004 : 0.020;

  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const sh = lerp(cell.shape[i], 1, bornRound);
    let rr = rad * scaleMul * sh * (1 + wobbleAmp * wobble * Math.sin(t * 0.65 + cell.seed * 0.013 + i * 0.85));
    if (cell.polarityStrength > 0.02) {
      let da = a - cell.polarity;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      rr *= 1 + cell.polarityStrength * (1 - bornRound) * Math.exp((-da * da) / (isFibro ? 0.22 : 0.16));
      if (isFibro) {
        let daBack = a - (cell.polarity + Math.PI);
        daBack = Math.atan2(Math.sin(daBack), Math.cos(daBack));
        rr *= 1 + cell.polarityStrength * 0.78 * (1 - bornRound) * Math.exp((-daBack * daBack) / 0.18);
      }
    }
    const localA = isFibro ? a - cell.polarity : a;
    if (isFibro) {
      const lx = Math.cos(localA) * rr * elongBase;
      const ly = (Math.sin(localA) * rr) / Math.sqrt(elongBase);
      const cp = Math.cos(cell.polarity), sp = Math.sin(cell.polarity);
      pts.push({ x: lx * cp - ly * sp, y: lx * sp + ly * cp });
    } else {
      pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
    }
  }
  return pts;
}

function traceClosedSpline(ctx, pts) {
  const n = pts.length;
  const last = pts[n - 1], first = pts[0];
  ctx.beginPath();
  ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  ctx.closePath();
}

function nucleusPath(ctx, nr, seed, squash = 0.88) {
  const n = 20, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rr = nr * (1 + 0.028 * Math.sin(3 * a + seed) + 0.014 * Math.sin(5 * a + seed * 1.7));
    pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * squash });
  }
  traceClosedSpline(ctx, pts);
}

function drawInterphaseNucleus(ctx, cell, r, fluoro, detail = 2) {
  const base = CELL_TYPES[cell.typeId];
  // Prokaryotes have no membrane-bound nucleus: render subtle translucent nucleoid strand
  if (base.kingdom === 'prokaryote') {
    if (fluoro) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.08);
    ctx.bezierCurveTo(-r * 0.1, r * 0.22, r * 0.1, -r * 0.22, r * 0.35, r * 0.06);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const phaseMode = state.view === 'phase';
  const nucA = (fluoro ? 0.18 : phaseMode ? 0.92 : 0.72) * (detail === 0 ? 0.85 : 1);
  const nucRatio = cell.typeId === 'ipsc' ? 0.58 : cell.typeId === 'jurkat' ? 0.56 : cell.kingdom === 'plant' ? 0.38 : cell.typeId === 'fibro' ? 0.42 : 0.47;
  const nr = r * (nucRatio + (cell.phase === 'S' ? 0.03 : cell.phase === 'G2' ? 0.05 : 0));
  const nx = cell.kingdom === 'plant' ? r * 0.16 : (-r * 0.07 + Math.sin(cell.seed) * r * 0.025);
  const ny = -r * 0.02 + Math.cos(cell.seed) * r * 0.025;
  const squash = cell.typeId === 'fibro' ? 0.72 : 0.88;

  // Plant central vacuole (translucent delicate ring)
  if (!fluoro && cell.kingdom === 'plant' && detail >= 1 && cell.typeId !== 'chlamy') {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-r * 0.16, r * 0.04, r * 0.36, r * 0.30, 0.2, 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 0.35;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(nx, ny);
  if (cell.typeId === 'fibro') ctx.rotate(cell.polarity);

  nucleusPath(ctx, nr, cell.seed, squash);
  const ng = ctx.createRadialGradient(-nr * 0.25, -nr * 0.25, nr * 0.1, 0, 0, nr * 1.05);
  ng.addColorStop(0, `rgba(255, 255, 255, ${0.26 * nucA})`);
  ng.addColorStop(0.75, `rgba(215, 224, 236, ${0.20 * nucA})`);
  ng.addColorStop(1, `rgba(175, 190, 208, ${0.24 * nucA})`);
  ctx.fillStyle = ng;
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * nucA})`;
  ctx.lineWidth = 0.48;
  ctx.stroke();

  if (!fluoro && detail >= 1) {
    ctx.beginPath(); ctx.ellipse(-nr * 0.18, -nr * 0.08, nr * 0.20, nr * 0.16 * squash, 0.3, 0, TAU);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.30 * nucA})`; ctx.fill();
  }
  ctx.restore();
}

function drawMitoticApparatus(ctx, cell, r, m, fluoro) {
  const base = CELL_TYPES[cell.typeId];
  const alphaMul = fluoro ? 0.38 : 1;

  // Prokaryote binary fission Z-ring septum
  if (base.kingdom === 'prokaryote') {
    if (m > 0.35) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 * alphaMul})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.46);
      ctx.lineTo(0, r * 0.46);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  const anaphase = smoothstep(0.38, 0.76, m);
  const telophase = smoothstep(0.72, 1.0, m);
  const furrow = smoothstep(0.62, 1.0, m);
  const poleX = r * (0.45 + 0.34 * anaphase + 0.12 * furrow);
  const chromSep = r * (0.03 + 0.50 * anaphase + 0.14 * telophase);

  ctx.save();
  // Spindle fibers
  if (telophase < 0.92) {
    const spAlpha = (1 - telophase * 0.75) * 0.30 * alphaMul;
    ctx.strokeStyle = `rgba(230, 242, 255, ${spAlpha})`;
    ctx.lineWidth = 0.38;
    for (let k = -3; k <= 3; k++) {
      const yMid = k * r * 0.10 * (1 - furrow * 0.5);
      ctx.beginPath();
      ctx.moveTo(-poleX, 0);
      ctx.quadraticCurveTo(0, yMid, poleX, 0);
      ctx.stroke();
    }
  }

  // Plant cell plate vs animal cleavage contractile ring
  if (furrow > 0.05) {
    const waistH = r * (cell.hasCellWall ? 0.85 : (1 - 0.62 * furrow) * 0.85);
    ctx.beginPath();
    ctx.moveTo(0, -waistH);
    ctx.lineTo(0, waistH);
    ctx.strokeStyle = `rgba(255, 255, 255, ${furrow * 0.55 * alphaMul})`;
    ctx.lineWidth = cell.hasCellWall ? 1.1 : 0.7;
    if (!cell.hasCellWall) ctx.setLineDash([1.2, 1.2]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Chromatids / Twin nuclei
  if (telophase > 0.25) {
    const nr = r * (0.24 + 0.10 * telophase);
    const na = telophase * 0.70 * alphaMul;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * chromSep, 0);
      nucleusPath(ctx, nr, cell.seed + dir, 0.9);
      ctx.fillStyle = `rgba(235, 242, 250, ${0.22 * na})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * na})`;
      ctx.lineWidth = 0.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  const chrAlpha = (1 - telophase * 0.72) * 0.85 * alphaMul;
  if (chrAlpha > 0.05) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${chrAlpha})`;
    ctx.lineWidth = 0.85;
    ctx.lineCap = 'round';
    const count = 4;
    for (let k = 0; k < count; k++) {
      const yOff = (k - (count - 1) / 2) * r * 0.14 * (1 - 0.25 * anaphase);
      if (m < 0.38) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.08, yOff - r * 0.05);
        ctx.lineTo(r * 0.08, yOff + r * 0.05);
        ctx.stroke();
      } else {
        const arm = r * 0.11;
        ctx.beginPath();
        ctx.moveTo(-chromSep + arm, yOff - r * 0.045);
        ctx.lineTo(-chromSep - r * 0.03, yOff);
        ctx.lineTo(-chromSep + arm, yOff + r * 0.045);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(chromSep - arm, yOff - r * 0.045);
        ctx.lineTo(chromSep + r * 0.03, yOff);
        ctx.lineTo(chromSep - arm, yOff + r * 0.045);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function getCellReporterColor(dish, cell) {
  const line = getCellLine(dish, cell);
  if (!line) return null;
  let r = 0, g = 0, b = 0, total = 0;
  for (let ci = 0; ci < line.constructs.length; ci++) {
    const c = line.constructs[ci];
    const slots = cell.geneState[ci] || [];
    for (let gi = 0; gi < c.genes.length; gi++) {
      const geneKey = c.genes[gi];
      const gene = GENES[geneKey];
      if (!gene || gene.kind !== 'reporter') continue;
      const gs = slots[gi];
      if (!gs) continue;
      const inten = clamp(gs.mature / 9.2, 0, 2.8) * gene.brightness * (cell.transientFactor || 1);
      if (inten < 0.03) continue;
      const rgb = GENE_RGB[geneKey];
      r += rgb[0] * inten;
      g += rgb[1] * inten;
      b += rgb[2] * inten;
      total += inten;
    }
  }
  if (total < 0.03) return null;
  return { rgb: [clamp(r / total, 0, 255), clamp(g / total, 0, 255), clamp(b / total, 0, 255)], inten: total };
}

function drawCell(ctx, dish, cell) {
  const base = CELL_TYPES[cell.typeId];
  const line = getCellLine(dish, cell);
  const fluoro = state.view === 'fluoro';
  const phaseMode = state.view === 'phase';
  const bodyMul = phaseMode ? 1.12 : state.view === 'merge' ? 0.85 : 0.16;
  const detail = dish.cells.length > 105 ? 0 : dish.cells.length > 58 ? 1 : 2;
  const dying = cell.state !== 'alive';
  const m = !dying && cell.phase === 'M' ? clamp(cell.phaseT / phaseDur(cell, 'M'), 0, 1) : 0;
  const r = Number.isFinite(cell.r) && cell.r > 1 ? cell.r : base.radius * 0.82;

  // Pre-compute reporter fluorescence (null when unexpressed or in brightfield phase mode)
  const rep = state.view !== 'phase' ? getCellReporterColor(dish, cell) : null;
  const repVis = rep ? clamp((rep.inten - 0.04) / 1.45, 0, 1.38) : 0;

  // Initial / unexpressed base state: translucent pure white; smoothly tints toward fluorophore when expressed
  let col = [246, 249, 253];
  if (rep && repVis > 0.02 && !fluoro) {
    col = mixRgb(col, rep.rgb, clamp(repVis * 0.72, 0, 0.78));
  }
  if (cell.stress > 0.35 && !dying) {
    col = mixRgb(col, [252, 212, 172], clamp((cell.stress - 0.35) * 0.45, 0, 0.32));
  }
  if (cell.state === 'apoptotic') col = mixRgb(col, [242, 224, 155], 0.45);
  if (cell.state === 'necrotic') col = mixRgb(col, [242, 118, 114], 0.65);

  ctx.save();
  ctx.translate(cell.x, cell.y);
  if (base.kingdom === 'prokaryote' && base.morph !== 'coccus') {
    ctx.rotate(cell.polarity);
  } else if (m > 0.02) {
    ctx.rotate(cell.divAngle || 0);
  }

  // Flagella for Chlamydomonas (lower plant green alga)
  if (!dying && !fluoro && base.flagellated && detail >= 1) {
    const wave = Math.sin(viewState.animTime * 10 + cell.seed) * r * 0.32;
    ctx.save();
    ctx.rotate(cell.moveAngle);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 0.45;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(r * 0.85, sgn * r * 0.15);
      ctx.quadraticCurveTo(r * 1.4, sgn * (r * 0.48 + wave * 0.5), r * 1.85, sgn * r * 0.25 + wave);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rigid translucent white cellulose cell wall for walled plants (callus & lower plants)
  // If hypertonic plasmolysis occurs (osmoScale < 0.94), wall stays larger while protoplast shrinks inside!
  const wallScale = cell.hasCellWall && cell.kingdom === 'plant'
    ? Math.max(1.08, 1.08 / clamp(cell.osmoScale || 1, 0.72, 1))
    : 1;
  if (!dying && cell.hasCellWall && cell.kingdom === 'plant') {
    const wallPts = buildContourPoints(cell, r, m, 0.2, wallScale);
    traceClosedSpline(ctx, wallPts);
    ctx.fillStyle = fluoro ? 'rgba(255,255,255,0.03)' : 'rgba(255, 255, 255, 0.09)';
    ctx.fill();
    ctx.strokeStyle = fluoro ? 'rgba(255,255,255,0.22)' : 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = cell.plantForm === 'callus' ? 1.25 : 0.9;
    ctx.stroke();
  }

  const pts = buildContourPoints(cell, r, m, 1, 1);

  // Subtle phase-contrast optical rim halo for translucent white visibility
  if (!fluoro && !dying && (phaseMode || !base.adherent || cell.plantForm === 'protoplast' || m > 0.15)) {
    const haloBoost = (cell.plantForm === 'protoplast' || !base.adherent ? 1.25 : 0.75) + (m > 0.05 ? 0.9 * smoothstep(0, 0.45, m) : 0);
    traceClosedSpline(ctx, pts);
    ctx.strokeStyle = `rgba(255, 255, 255, ${clamp(0.12 * haloBoost, 0.05, 0.28)})`;
    ctx.lineWidth = 2.0;
    ctx.stroke();
  }

  // Translucent cytoplasm gradient fill (pure translucent white when unexpressed; saturated fluorophore when expressed)
  traceClosedSpline(ctx, pts);
  if (dying) {
    const gr = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 1, 0, 0, r * 1.15);
    gr.addColorStop(0, rgba(col, 0.36));
    gr.addColorStop(1, rgba(col, 0.12));
    ctx.fillStyle = gr;
  } else if (rep && repVis > 0.02) {
    const tSat = clamp(repVis / 1.15, 0.08, 1);
    const coreRgb = fluoro
      ? mixRgb(rep.rgb, [255, 255, 255], 0.24 * tSat)
      : mixRgb([255, 255, 255], mixRgb(rep.rgb, [255, 255, 255], 0.18), clamp(tSat * 0.92, 0.12, 0.92));
    const midRgb = fluoro
      ? rep.rgb
      : mixRgb([242, 246, 252], rep.rgb, clamp(tSat * 0.96, 0.15, 0.96));
    const edgeRgb = mixRgb(rep.rgb, [12, 18, 26], fluoro ? 0.35 : 0.25);
    const baseA = fluoro
      ? clamp(0.18 + repVis * 0.64, 0.18, 0.92)
      : clamp((0.36 + repVis * 0.42) * bodyMul, 0.32, 0.88);
    const gr = ctx.createRadialGradient(-r * 0.20, -r * 0.22, r * 0.05, 0, 0, r * 1.12);
    gr.addColorStop(0, rgba(coreRgb, clamp(baseA * 1.06, 0.2, 0.95)));
    gr.addColorStop(0.58, rgba(midRgb, baseA));
    gr.addColorStop(1, rgba(edgeRgb, baseA * 0.72));
    ctx.fillStyle = gr;
  } else if (fluoro) {
    ctx.fillStyle = rgba(col, 0.07);
  } else {
    const gr = ctx.createRadialGradient(-r * 0.26, -r * 0.28, r * 0.06, 0, 0, r * 1.14);
    gr.addColorStop(0, rgba([255, 255, 255], 0.46 * bodyMul));
    gr.addColorStop(0.55, rgba(col, 0.34 * bodyMul));
    gr.addColorStop(1, rgba([210, 220, 232], 0.22 * bodyMul));
    ctx.fillStyle = gr;
  }
  ctx.fill();

  // Crisp plasma membrane rim (translucent white at baseline, luminous fluorophore rim when expressed)
  traceClosedSpline(ctx, pts);
  const rimRgb = rep && repVis > 0.06 ? mixRgb([255, 255, 255], rep.rgb, clamp(repVis * 0.68, 0, 0.76)) : [255, 255, 255];
  ctx.strokeStyle = dying
    ? rgba(col, 0.34)
    : fluoro
      ? rgba(rimRgb, rep ? clamp(0.32 + repVis * 0.56, 0.32, 0.92) : 0.20)
      : m > 0.05
        ? rgba(rimRgb, 0.80)
        : rgba(rimRgb, rep ? clamp(0.52 + repVis * 0.32, 0.52, 0.88) : 0.52);
  ctx.lineWidth = m > 0.05 ? 0.85 : (rep && repVis > 0.2 ? 0.75 : 0.58);
  ctx.stroke();

  // Subtle multi-line badge dot (only when dish has > 1 cell line so user can tell lines apart cleanly)
  if (!dying && dish.lines.length > 1 && line?.tagColor) {
    ctx.beginPath();
    ctx.arc(r * 0.72, -r * 0.72, 1.5, 0, TAU);
    ctx.fillStyle = line.tagColor;
    ctx.fill();
  }

  // Organelles & Nucleus / Mitotic apparatus
  if (!dying) {
    if (!fluoro && detail >= 2 && m < 0.35 && base.kingdom !== 'prokaryote') {
      for (let i = 0; i < cell.organelles.length; i++) {
        const o = cell.organelles[i];
        const a = o.a + viewState.animTime * 0.025 * (i % 2 ? 1 : -1);
        const ox = Math.cos(a) * o.d * r * 0.84;
        const oy = Math.sin(a) * o.d * r * 0.82;
        if (o.kind === 'chloroplast' && !line?.edits?.pds) {
          ctx.beginPath();
          ctx.ellipse(ox, oy, 1.35 * o.s, 0.85 * o.s, a, 0, TAU);
          ctx.fillStyle = 'rgba(220, 245, 228, 0.26)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
          ctx.lineWidth = 0.3;
          ctx.stroke();
        } else if (o.kind === 'vesicle') {
          ctx.beginPath(); ctx.arc(ox, oy, 0.52 * o.s, 0, TAU);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'; ctx.fill();
        } else {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(a + 1.15);
          ctx.beginPath();
          ctx.moveTo(-1.1 * o.s, 0);
          ctx.quadraticCurveTo(0, 0.5 * o.s, 1.1 * o.s, -0.1 * o.s);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.lineWidth = 0.55 * o.s;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    if (m > 0.02) drawMitoticApparatus(ctx, cell, r, m, fluoro);
    else drawInterphaseNucleus(ctx, cell, r, fluoro, detail);
  } else {
    const nb = cell.state === 'apoptotic' ? 6 : 3;
    for (let i = 0; i < nb; i++) {
      const a = cell.shapePhase + (i * TAU) / nb + viewState.animTime * 0.04;
      const d = r * (0.9 + 0.12 * Math.sin(viewState.animTime * 1.4 + i));
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.13 + (i % 3) * 0.03), 0, TAU);
      ctx.fillStyle = cell.state === 'apoptotic' ? 'rgba(245,230,175,0.28)' : 'rgba(244,114,110,0.22)';
      ctx.fill();
    }
  }

  ctx.restore();
}

const glowSprites = {};
function getGlowSprite(hex) {
  if (glowSprites[hex]) return glowSprites[hex];
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const rgb = hexToRgb(hex);
  const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  gr.addColorStop(0, rgba(rgb, 0.52));
  gr.addColorStop(0.36, rgba(rgb, 0.24));
  gr.addColorStop(0.72, rgba(rgb, 0.06));
  gr.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 96, 96);
  glowSprites[hex] = c;
  return c;
}

function drawGlows(ctx, dish) {
  if (state.view === 'phase') return;
  const fluoro = state.view === 'fluoro';
  const crowdScale = clamp(1 / (1 + Math.max(0, dish.cells.length - 16) * 0.024), 0.16, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const cell of dish.cells) {
    const line = getCellLine(dish, cell);
    if (!line) continue;
    for (let ci = 0; ci < line.constructs.length; ci++) {
      const c = line.constructs[ci];
      const slots = cell.geneState[ci] || [];
      for (let gi = 0; gi < c.genes.length; gi++) {
        const g = GENES[c.genes[gi]];
        if (!g || g.kind !== 'reporter') continue;
        const gs = slots[gi];
        if (!gs) continue;
        const inten = clamp(gs.mature / 9.2, 0, 2.8) * g.brightness * (cell.transientFactor || 1);
        if (inten < 0.06) continue;
        const sprite = getGlowSprite(g.color);
        const rad = cell.r * (1.30 + 0.25 * Math.min(1.4, inten));
        ctx.globalAlpha = clamp((inten - 0.04) * (fluoro ? 0.36 : 0.22) * crowdScale, 0.02, fluoro ? 0.62 : 0.40);
        ctx.drawImage(sprite, cell.x - rad, cell.y - rad, rad * 2, rad * 2);
      }
    }
  }
  ctx.restore();
}

/* ── 简洁圆形选中指示圈 ───────────────────────────────────────── */
function drawRings(ctx, dish, pal) {
  for (const cell of dish.cells) {
    const selected = cell.id === dish.selectedId;
    const hovered = cell.id === dish.hoveredId;
    if (!selected && !hovered) continue;
    ctx.save();
    ctx.translate(cell.x, cell.y);
    ctx.beginPath();
    ctx.arc(0, 0, cell.r + 3.2, 0, TAU);
    ctx.strokeStyle = selected ? pal.selColor : 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = selected ? 1.15 : 0.65;
    if (!selected) ctx.setLineDash([2, 2]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

function drawMinimap(ctx, dish, tf, pal) {
  if (!dish || dish.camera.zoom <= 1.05) return;
  const R = 34;
  const mx = 52, my = viewState.stageH - 76;
  ctx.save();
  ctx.fillStyle = pal.chartBg;
  ctx.strokeStyle = pal.chartBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mx - R - 5, my - R - 5, (R + 5) * 2, (R + 5) * 2, 6);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath(); ctx.arc(mx, my, R, 0, TAU);
  ctx.fillStyle = pal.well1;
  ctx.fill();
  ctx.clip();

  const s = R / WORLD.R;
  for (const c of dish.cells) {
    const cx = mx + (c.x - WORLD.cx) * s;
    const cy = my + (c.y - WORLD.cy) * s;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1.2, c.r * s), 0, TAU);
    ctx.fillStyle = c.id === dish.selectedId ? pal.selColor : 'rgba(255,255,255,0.72)';
    ctx.fill();
  }

  const wx0 = -tf.ox / tf.scale, wy0 = -tf.oy / tf.scale;
  const ww = viewState.stageW / tf.scale, wh = viewState.stageH / tf.scale;
  ctx.strokeStyle = pal.selColor;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(mx + (wx0 - WORLD.cx) * s, my + (wy0 - WORLD.cy) * s, ww * s, wh * s);
  ctx.restore();
}

export function renderScene(ctx) {
  const dish = activeDish();
  if (!dish) return;
  const pal = themePalette();
  const dpr = viewState.dpr;
  viewState.animTime = performance.now() / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tf = getTf();
  const isDefaultView = dish.camera.zoom === 1 && dish.camera.panX === 0 && dish.camera.panY === 0;

  if (isDefaultView) {
    const key = `${viewState.stageW}|${viewState.stageH}|${dpr}|${state.view}|${state.theme}`;
    if (!viewState.wellCache || viewState.wellCacheKey !== key) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(viewState.stageW * dpr));
      c.height = Math.max(1, Math.round(viewState.stageH * dpr));
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackdrop(g, pal);
      g.save();
      g.translate(tf.ox, tf.oy);
      g.scale(tf.scale, tf.scale);
      drawWell(g, pal);
      g.restore();
      viewState.wellCache = c;
      viewState.wellCacheKey = key;
    }
    ctx.drawImage(viewState.wellCache, 0, 0, viewState.stageW, viewState.stageH);
  } else {
    drawBackdrop(ctx, pal);
    ctx.save();
    ctx.translate(tf.ox, tf.oy);
    ctx.scale(tf.scale, tf.scale);
    drawWell(ctx, pal);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(tf.ox, tf.oy);
  ctx.scale(tf.scale, tf.scale);
  ctx.save();
  ctx.beginPath(); ctx.arc(WORLD.cx, WORLD.cy, WORLD.R - 1, 0, TAU); ctx.clip();
  if (state.view === 'fluoro') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  }
  drawReticleGrid(ctx);
  drawFieldLayer(ctx, dish);
  drawOpticalOverlays(ctx, dish);
  drawNotchLinks(ctx, dish);
  drawBridges(ctx, dish);
  for (const cell of dish.cells) drawCell(ctx, dish, cell);
  drawGlows(ctx, dish);
  drawRings(ctx, dish, pal);

  // Empty dish hint
  if (!dish.lines.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.font = '500 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('空白培养皿 · 请从左侧构建并接种细胞系', WORLD.cx, WORLD.cy + 3);
  }
  ctx.restore();

  ctx.beginPath(); ctx.arc(WORLD.cx, WORLD.cy, WORLD.R + 0.2, 0, TAU);
  ctx.strokeStyle = dish.env.light ? 'rgba(59,130,246,0.55)' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 0.9; ctx.stroke();
  ctx.restore();

  drawMinimap(ctx, dish, tf, pal);
}

/* ── 档案风格联动遥测图表 ─────────────────────────────────────── */
function fitChart(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function chartBase(ctx, w, h, yMax, pal, hist) {
  const padL = 30, padR = 8, padT = 10, padB = 17;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = pal.chartGrid;
  ctx.lineWidth = 1;
  ctx.fillStyle = pal.chartText;
  ctx.font = '10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 2; i++) {
    const y = padT + ((h - padT - padB) * i) / 2;
    const v = yMax * (1 - i / 2);
    ctx.beginPath(); ctx.moveTo(padL, y + 0.5); ctx.lineTo(w - padR, y + 0.5); ctx.stroke();
    ctx.fillText(yMax < 8 ? v.toFixed(1) : String(Math.round(v)), padL - 5, y);
  }
  ctx.textAlign = 'left';
  ctx.fillText('0h', padL, h - 5);
  ctx.textAlign = 'right';
  const span = Math.max(1, hist.length ? hist[hist.length - 1].t : 1);
  ctx.fillText(span >= 10 ? `${Math.round(span)}h` : `${span.toFixed(1)}h`, w - padR, h - 5);
  return { padL, padR, padT, padB };
}

function traceSmooth(ctx, pts, xFor, yFor) {
  if (!pts.length) return;
  ctx.moveTo(xFor(pts[0].x), yFor(pts[0].y));
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (xFor(pts[i].x) + xFor(pts[i + 1].x)) / 2;
    const yc = (yFor(pts[i].y) + yFor(pts[i + 1].y)) / 2;
    ctx.quadraticCurveTo(xFor(pts[i].x), yFor(pts[i].y), xc, yc);
  }
  if (pts.length > 1) {
    const last = pts[pts.length - 1];
    ctx.lineTo(xFor(last.x), yFor(last.y));
  }
}

function drawSeries(ctx, pts, xFor, yFor, color, padB, h, fillAlpha = 0, dash = null) {
  if (!pts.length) return;
  if (fillAlpha > 0 && pts.length > 1) {
    const grad = ctx.createLinearGradient(0, 8, 0, h - padB);
    grad.addColorStop(0, color.replace(/[\d.]+\)$/, `${fillAlpha})`));
    grad.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xFor(pts[0].x), h - padB);
    ctx.lineTo(xFor(pts[0].x), yFor(pts[0].y));
    traceSmooth(ctx, pts, xFor, yFor);
    ctx.lineTo(xFor(pts[pts.length - 1].x), h - padB);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = dash ? 1.3 : 1.7;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  traceSmooth(ctx, pts, xFor, yFor);
  ctx.stroke();
  ctx.setLineDash([]);

  const last = pts[pts.length - 1];
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(xFor(last.x), yFor(last.y), 2.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawHoverCrosshair(ctx, hist, xFor, padL, padR, padT, padB, w, h, pal, formatReadout) {
  if (viewState.chartHoverFrac === null || !hist.length) return;
  const tMax = Math.max(2, hist[hist.length - 1].t);
  const targetT = viewState.chartHoverFrac * tMax;
  let nearest = hist[0], best = Infinity;
  for (const p of hist) {
    const d = Math.abs(p.t - targetT);
    if (d < best) { best = d; nearest = p; }
  }
  const x = clamp(xFor(nearest.t), padL, w - padR);
  ctx.save();
  ctx.strokeStyle = pal.selColor;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 2]);
  ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, h - padB); ctx.stroke();
  ctx.setLineDash([]);

  const label = formatReadout(nearest);
  ctx.font = '10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const tw = ctx.measureText(label).width + 12;
  const bx = clamp(x - tw / 2, padL, w - padR - tw);
  ctx.fillStyle = pal.chartBg;
  ctx.strokeStyle = pal.chartBorder;
  ctx.beginPath();
  ctx.roundRect(bx, padT - 2, tw, 16, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.plasmidTxt;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + 6, padT + 6);
  ctx.restore();
}

export function drawCharts(c1, c2, c3) {
  const dish = activeDish();
  const pal = themePalette();
  const hist = dish?.history || [];
  if (!hist.length) {
    for (const c of [c1, c2, c3]) {
      const { ctx, w, h } = fitChart(c);
      chartBase(ctx, w, h, 10, pal, []);
    }
    return;
  }
  const step = Math.max(1, Math.ceil(hist.length / 180));
  const pts = hist.filter((_, i) => i % step === 0 || i === hist.length - 1);
  const tMax = Math.max(2, hist[hist.length - 1].t);

  {
    const { ctx, w, h } = fitChart(c1);
    const maxAlive = Math.max(10, ...hist.map((p) => p.alive)) * 1.15;
    const { padL, padR, padT, padB } = chartBase(ctx, w, h, Math.ceil(maxAlive), pal, hist);
    const xFor = (t) => padL + (t / tMax) * (w - padL - padR);
    const yFor = (v) => h - padB - clamp(v / maxAlive, 0, 1) * (h - padT - padB);
    drawSeries(ctx, pts.map((p) => ({ x: p.t, y: p.alive })), xFor, yFor, pal.chartPrimary, padB, h, 0.14);
    drawSeries(ctx, pts.map((p) => ({ x: p.t, y: (p.conf * maxAlive) / 100 })), xFor, yFor, pal.chartSecond, padB, h, 0, [3, 2]);
    drawHoverCrosshair(ctx, hist, xFor, padL, padR, padT, padB, w, h, pal, (p) => `${p.t.toFixed(1)}h · ${p.alive} 活细胞 / ${p.conf.toFixed(0)}%`);
  }

  {
    const { ctx, w, h } = fitChart(c2);
    const maxV = Math.max(30, ...hist.map((p) => Math.max(p.glucose, p.lactate))) * 1.06;
    const { padL, padR, padT, padB } = chartBase(ctx, w, h, Math.ceil(maxV), pal, hist);
    const xFor = (t) => padL + (t / tMax) * (w - padL - padR);
    const yFor = (v) => h - padB - clamp(v / maxV, 0, 1) * (h - padT - padB);
    drawSeries(ctx, pts.map((p) => ({ x: p.t, y: p.glucose })), xFor, yFor, pal.chartGlu, padB, h, 0.12);
    drawSeries(ctx, pts.map((p) => ({ x: p.t, y: p.lactate })), xFor, yFor, pal.chartLac, padB, h, 0.08);
    drawHoverCrosshair(ctx, hist, xFor, padL, padR, padT, padB, w, h, pal, (p) => `碳源 ${p.glucose.toFixed(1)} · 乳酸 ${p.lactate.toFixed(1)}`);
  }

  {
    const { ctx, w, h } = fitChart(c3);
    const maxRep = Math.max(1.0, ...hist.map((p) => p.rep)) * 1.16;
    const { padL, padR, padT, padB } = chartBase(ctx, w, h, Math.ceil(maxRep * 10) / 10, pal, hist);
    const xFor = (t) => padL + (t / tMax) * (w - padL - padR);
    const yFor = (v) => h - padB - clamp(v / maxRep, 0, 1) * (h - padT - padB);
    drawSeries(ctx, pts.map((p) => ({ x: p.t, y: p.rep })), xFor, yFor, pal.chartPrimary, padB, h, 0.13);
    drawSeries(ctx, pts.map((p) => ({ x: p.t, y: (p.pctRep / 100) * maxRep })), xFor, yFor, pal.chartSecond, padB, h, 0, [3, 2]);
    drawHoverCrosshair(ctx, hist, xFor, padL, padR, padT, padB, w, h, pal, (p) => `${p.rep.toFixed(2)} AU · 阳性 ${p.pctRep.toFixed(0)}%`);
  }
}
