/* CellScope 前端交互控制、多培养皿调度、表达盒弹窗与右键档案系统 */
import {
  clamp, pad2, fmt, WORLD, START_HOUR, PHASES, PHASE_LABEL, PHASE_COLOR,
  fmtElapsed, fmtAbsolute, fmtEvent, hostScopeLabel, isCompatibleWithHost,
  THEMES, KINGDOM_META, CELL_TYPES, CELL_ORDER_BY_KINGDOM,
  PROMOTERS, PROMOTER_ORDER, GENES, GENE_GROUPS, LINKER_TYPES,
  EDIT_DEFS_BY_KINGDOM, ADDITIVE_TABS, ADDITIVES, PRESETS, DEFAULT_AGRO_PLASMIDS
} from './data.js';
import {
  state, activeDish, createDish, getCellLine, defaultEdits, newConstruct, normalizeConstruct,
  formatConstructText, calcOsmolarity, canInoculateIntoDish, dishPrimaryKingdom,
  phaseDur, cycleRate, maxField, computeStats, addEvent, addDishEvent,
  simulate, washMedium, inoculateIntoDish, transfectPlantDishWithAgro
} from './sim.js';
import {
  viewState, initRenderAssets, resizeScene, getTf, invalidateWellCache,
  drawPlasmid, renderScene, drawCharts
} from './render.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

const el = {
  themeSelect: $('#themeSelect'),
  builderKingdomTag: $('#builderKingdomTag'),
  dishKingdomTag: $('#dishKingdomTag'),
  kingdomTabs: $('#kingdomTabs'),
  hostGrid: $('#hostGrid'),
  hostNote: $('#hostNote'),
  plantWallBox: $('#plantWallBox'),
  plantFormTabs: $('#plantFormTabs'),
  plantFormNote: $('#plantFormNote'),
  plasmid: $('#plasmid'),
  plasmidName: $('#plasmidName'),
  plasmidMeta: $('#plasmidMeta'),
  plasmidSub: $('#plasmidSub'),
  burdenChip: $('#burdenChip'),
  modeRow: $('#modeRow'),
  agroSelectBox: $('#agroSelectBox'),
  agroPlasmidSelect: $('#agroPlasmidSelect'),
  agroPlasmidDesc: $('#agroPlasmidDesc'),
  directCircuitBox: $('#directCircuitBox'),
  openCassetteBtn: $('#openCassetteBtn'),
  constructList: $('#constructList'),
  agroCraftBox: $('#agroCraftBox'),
  agroPlasmidNameInput: $('#agroPlasmidNameInput'),
  craftAgroPlasmidBtn: $('#craftAgroPlasmidBtn'),
  constructWarning: $('#constructWarning'),
  editGrid: $('#editGrid'),
  editMeta: $('#editMeta'),
  editDesc: $('#editDesc'),
  saveBuilderLineBtn: $('#saveBuilderLineBtn'),
  presetGrid: $('#presetGrid'),
  addToDishBtn: $('#addToDishBtn'),
  resetDishBtn: $('#resetDishBtn'),
  newDishInocBtn: $('#newDishInocBtn'),
  footNote: $('#footNote'),

  dishTabs: $('#dishTabs'),
  addDishBtn: $('#addDishBtn'),
  dishAgroBtn: $('#dishAgroBtn'),
  dishLinesBar: $('#dishLinesBar'),

  stage: $('#stage'),
  scene: $('#scene'),
  tooltip: $('#cellTooltip'),
  hudDishName: $('#hudDishName'),
  hudMedium: $('#hudMedium'),
  activeAdditives: $('#activeAdditives'),
  signalKey: $('#signalKey'),
  zoomResetBtn: $('#zoomResetBtn'),
  liveText: $('#liveText'),
  hudTemp: $('#hudTemp'),
  hudO2: $('#hudO2'),
  hudPh: $('#hudPh'),
  hudOsmo: $('#hudOsmo'),
  scaleBar: $('#scaleBar'),
  scaleLabel: $('#scaleLabel'),

  statCells: $('#statCells'),
  statConf: $('#statConf'),
  statViability: $('#statViability'),
  statAtp: $('#statAtp'),
  topPhaseBar: $('#topPhaseBar'),
  clock: $('#clock'),
  dayLine: $('#dayLine'),
  playBtn: $('#playBtn'),
  playIcon: $('#playIcon'),

  inspector: $('#inspector'),
  gGlucose: $('#gGlucose'),
  gOsmo: $('#gOsmo'),
  gPh: $('#gPh'),
  gO2: $('#gO2'),
  barGlucose: $('#barGlucose'),
  barOsmo: $('#barOsmo'),
  barPh: $('#barPh'),
  barO2: $('#barO2'),
  tempVal: $('#tempVal'),
  saltVal: $('#saltVal'),
  o2Val: $('#o2Val'),
  serumVal: $('#serumVal'),
  tempRange: $('#tempRange'),
  saltRange: $('#saltRange'),
  o2Range: $('#o2Range'),
  serumRange: $('#serumRange'),
  additiveTabs: $('#additiveTabs'),
  additiveGrid: $('#additiveGrid'),
  events: $('#events'),
  eventCount: $('#eventCount'),

  toast: $('#toast'),
  chart1: $('#chart1'),
  chart2: $('#chart2'),
  chart3: $('#chart3'),

  // Modals & Dossier
  cassetteModal: $('#cassetteModal'),
  showAllPartsChk: $('#showAllPartsChk'),
  promoterPickerList: $('#promoterPickerList'),
  genePickerList: $('#genePickerList'),
  cassetteChainPreview: $('#cassetteChainPreview'),
  clearChainBtn: $('#clearChainBtn'),
  linkerSelect: $('#linkerSelect'),
  modalCopyRange: $('#modalCopyRange'),
  modalCopyVal: $('#modalCopyVal'),
  confirmCassetteBtn: $('#confirmCassetteBtn'),

  saveLineModal: $('#saveLineModal'),
  saveLineNameInput: $('#saveLineNameInput'),
  saveLineSummary: $('#saveLineSummary'),
  confirmSaveLineBtn: $('#confirmSaveLineBtn'),

  agroModal: $('#agroModal'),
  agroTransfectSelect: $('#agroTransfectSelect'),
  agroTransfectPreview: $('#agroTransfectPreview'),
  confirmAgroTransfectBtn: $('#confirmAgroTransfectBtn'),

  helpModal: $('#helpModal'),

  partDossier: $('#partDossier'),
  pdName: $('#pdName'),
  pdLabel: $('#pdLabel'),
  pdScope: $('#pdScope'),
  pdFn: $('#pdFn'),
  pdTraits: $('#pdTraits'),
  pdUsage: $('#pdUsage'),
  pdOrigin: $('#pdOrigin'),
  pdClose: $('#pdClose')
};

const sctx = el.scene.getContext('2d');
let toastTimer = 0;
let drag = null;
let mouse = null;
let lastHud = 0;
let lastInspector = 0;
let lastChart = 0;
let lastTs = 0;
let activeAdditiveTab = 'select';

// Cassette modal draft state
let cassetteDraft = {
  promoter: 'CMV',
  genes: ['EGFP'],
  linker: 'P2A',
  copies: 2
};

// Pending save line payload (from dish line or builder)
let pendingSavePayload = null;

function toast(text, type = '') {
  el.toast.textContent = text;
  el.toast.className = 'toast show ' + (type === 'error' ? 'error' : type === 'warn' ? 'warn' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.className = 'toast'; }, 2800);
}

/* ── 主题切换（4 套档案风格） ─────────────────────────────────── */
function applyTheme(themeId) {
  const valid = THEMES.some((t) => t.id === themeId) ? themeId : 'standard-light';
  state.theme = valid;
  document.documentElement.classList.add('theme-switching');
  document.documentElement.setAttribute('data-theme', valid);
  el.themeSelect.value = valid;
  // Force synchronous style recalc so theme paints instantaneously without transition flash
  void document.documentElement.offsetHeight;
  requestAnimationFrame(() => document.documentElement.classList.remove('theme-switching'));
  try { localStorage.setItem('cellscope_theme', valid); } catch {}
  invalidateWellCache();
  drawPlasmidCurrent();
  renderScene(sctx);
  drawCharts(el.chart1, el.chart2, el.chart3);
}

/* ── 遗传组件右键档案浮窗（功能 / 特性 / 主要用途 / 来源） ──────── */
function showPartDossier(kind, id, clientX, clientY) {
  const part = kind === 'promoter' ? PROMOTERS[id] : GENES[id];
  if (!part) return;
  el.pdName.textContent = part.name;
  el.pdLabel.textContent = (kind === 'promoter' ? '启动子 · ' : '遗传组件 · ') + part.label;
  el.pdScope.textContent = hostScopeLabel(part.hosts);
  el.pdFn.textContent = part.fn || '—';
  el.pdTraits.textContent = part.traits || '—';
  el.pdUsage.textContent = part.usage || '—';
  el.pdOrigin.textContent = part.origin || '—';

  el.partDossier.classList.add('open');
  el.partDossier.setAttribute('aria-hidden', 'false');

  const rect = el.partDossier.getBoundingClientRect();
  const x = clamp(clientX + 10, 12, window.innerWidth - rect.width - 12);
  const y = clamp(clientY + 10, 12, window.innerHeight - rect.height - 12);
  el.partDossier.style.left = x + 'px';
  el.partDossier.style.top = y + 'px';
}

function hidePartDossier() {
  el.partDossier.classList.remove('open');
  el.partDossier.setAttribute('aria-hidden', 'true');
}

/* ── 构建台：宿主界别、细胞系、高等植物去壁与载体模式 ──────────── */
function setKingdom(kingdom) {
  if (!KINGDOM_META[kingdom]) return;
  state.builder.kingdom = kingdom;
  $$('.seg-tab', el.kingdomTabs).forEach((b) => b.classList.toggle('active', b.dataset.kingdom === kingdom));
  el.builderKingdomTag.textContent = KINGDOM_META[kingdom].label;

  const list = CELL_ORDER_BY_KINGDOM[kingdom];
  if (!list.includes(state.builder.baseId)) {
    state.builder.baseId = list[0];
  }

  // Set sensible default mode per kingdom
  if (kingdom === 'plant') {
    if (!['direct', 'agro'].includes(state.builder.mode)) state.builder.mode = 'direct';
  } else if (kingdom === 'prokaryote') {
    state.builder.mode = 'stable';
  } else {
    if (!['stable', 'transient'].includes(state.builder.mode)) state.builder.mode = 'stable';
  }

  // Ensure at least one compatible default construct when switching kingdoms if none match
  const hasCompat = state.builder.constructs.some((c) => isCompatibleWithHost(PROMOTERS[c.promoter], kingdom));
  if (!hasCompat) {
    if (kingdom === 'plant') {
      state.builder.constructs = [newConstruct('CAMV35S', ['EGFP', 'HYGRO'], 2, 'P2A')];
    } else if (kingdom === 'prokaryote') {
      state.builder.constructs = [newConstruct('J23100', ['EGFP', 'AMPR'], 2, 'RBS')];
    } else {
      state.builder.constructs = [newConstruct('CMV', ['EGFP'], 2, 'P2A')];
    }
  }

  buildHostCards();
  setHost(state.builder.baseId, { silent: true });
}

function buildHostCards() {
  const list = CELL_ORDER_BY_KINGDOM[state.builder.kingdom] || [];
  el.hostGrid.innerHTML = list.map((id) => {
    const t = CELL_TYPES[id];
    const tag = t.kingdom === 'plant'
      ? (t.plantTier === 'higher' ? '高等植物' : '低等植物')
      : t.kingdom === 'prokaryote'
        ? `${t.optTemp}°C · 原核`
        : `${t.adherent ? '贴壁' : '悬浮'} · ${t.doubling}h`;
    return `<button class="host-card${id === state.builder.baseId ? ' active' : ''}" data-host="${id}" title="${t.desc}">
      <b>${t.name}</b>
      <small>${tag}</small>
    </button>`;
  }).join('');

  $$('.host-card', el.hostGrid).forEach((btn) => {
    btn.addEventListener('click', () => setHost(btn.dataset.host));
  });
}

function setHost(id, { silent = false } = {}) {
  const t = CELL_TYPES[id];
  if (!t) return;
  state.builder.baseId = id;
  state.builder.kingdom = t.kingdom;
  state.builder.edits = defaultEdits(id);

  $$('.host-card', el.hostGrid).forEach((b) => b.classList.toggle('active', b.dataset.host === id));

  // Higher plant cell wall removal toggle
  const isHigherPlant = t.kingdom === 'plant' && t.plantTier === 'higher';
  el.plantWallBox.classList.toggle('hidden', !isHigherPlant);
  if (isHigherPlant) updatePlantFormUI();

  // Agrobacterium Ti-plasmid crafting box
  el.agroCraftBox.classList.toggle('hidden', !t.isAgro);

  el.hostNote.textContent = `${t.name}（${t.genotype}，最适 ${t.optTemp}°C）：${t.desc}`;
  buildModeButtons();
  buildEditToggles();
  renderConstructs();
  if (!silent) toast(`已选宿主底盘：${t.name}`);
}

function updatePlantFormUI() {
  const form = state.builder.plantForm === 'callus' ? 'callus' : 'protoplast';
  state.builder.plantForm = form;
  $$('.seg-tab', el.plantFormTabs).forEach((b) => b.classList.toggle('active', b.dataset.form === form));
  el.plantFormNote.textContent = form === 'protoplast'
    ? '已去除纤维素细胞壁：细胞呈球形分散状态培养，可与其他非愈伤植物细胞共培养，但对低渗水环境敏感。'
    : '保留完整细胞壁：形成团聚型愈伤组织，耐受低渗冲击；愈伤组织细胞只能单独培养，不可与其他细胞系混养。';
  updateFootNote();
}

function buildModeButtons() {
  const k = state.builder.kingdom;
  let modes;
  if (k === 'plant') {
    modes = [
      { id: 'direct', label: '直接遗传编辑' },
      { id: 'agro', label: '农杆菌质粒转染' }
    ];
  } else if (k === 'prokaryote') {
    modes = [
      { id: 'stable', label: '质粒转化（稳定）' }
    ];
  } else {
    modes = [
      { id: 'stable', label: '稳定整合' },
      { id: 'transient', label: '瞬时转染' }
    ];
  }
  if (!modes.some((m) => m.id === state.builder.mode)) state.builder.mode = modes[0].id;
  el.modeRow.innerHTML = modes.map((m) =>
    `<button class="mode-btn${m.id === state.builder.mode ? ' active' : ''}" data-mode="${m.id}">${m.label}</button>`
  ).join('');
  $$('.mode-btn', el.modeRow).forEach((b) => b.addEventListener('click', () => {
    state.builder.mode = b.dataset.mode;
    $$('.mode-btn', el.modeRow).forEach((x) => x.classList.toggle('active', x === b));
    syncAgroModeUI();
  }));
  syncAgroModeUI();
}

function syncAgroModeUI() {
  const isPlantAgro = state.builder.kingdom === 'plant' && state.builder.mode === 'agro';
  el.agroSelectBox.classList.toggle('hidden', !isPlantAgro);
  el.directCircuitBox.classList.toggle('hidden', isPlantAgro);
  renderAgroPlasmidSelects();
  drawPlasmidCurrent();
  updateWarnings();
  updateFootNote();
}

function renderAgroPlasmidSelects() {
  const list = state.agroPlasmids;
  const opts = list.map((p) => `<option value="${p.id}">${p.name}（${p.strain} · 效率 ${Math.round((p.efficiency || 0.75) * 100)}%）</option>`).join('');
  el.agroPlasmidSelect.innerHTML = opts;
  el.agroTransfectSelect.innerHTML = opts;
  if (list.some((p) => p.id === state.builder.agroPlasmidId)) {
    el.agroPlasmidSelect.value = state.builder.agroPlasmidId;
  } else if (list.length) {
    state.builder.agroPlasmidId = list[0].id;
    el.agroPlasmidSelect.value = list[0].id;
  }
  updateAgroPlasmidDesc();
}

function updateAgroPlasmidDesc() {
  const p = state.agroPlasmids.find((x) => x.id === el.agroPlasmidSelect.value);
  if (!p) { el.agroPlasmidDesc.textContent = '暂无可用 Ti 质粒，请先选择根癌农杆菌制备。'; return; }
  const txt = p.constructs.map(formatConstructText).join(' ； ');
  el.agroPlasmidDesc.textContent = `T-DNA 载荷（LB—RB）：${txt}`;
}

function drawPlasmidCurrent() {
  const isPlantAgro = state.builder.kingdom === 'plant' && state.builder.mode === 'agro';
  const base = CELL_TYPES[state.builder.baseId];
  let cs = state.builder.constructs;
  if (isPlantAgro) {
    const p = state.agroPlasmids.find((x) => x.id === state.builder.agroPlasmidId);
    cs = p ? p.constructs : [];
    el.plasmidName.textContent = p ? p.name : 'Ti 转化载体';
    el.plasmidSub.textContent = '农杆菌 T-DNA 转移质粒 · LB / RB 边界';
  } else if (base?.isAgro) {
    el.plasmidName.textContent = 'pTi-CellScope 农杆菌载体';
    el.plasmidSub.textContent = '可组装植物启动子并点击下方“制备质粒”';
  } else {
    el.plasmidName.textContent = base?.kingdom === 'prokaryote' ? 'pET/pSB 原核质粒' : base?.kingdom === 'plant' ? 'pCAMBIA 植物载体' : 'pCellScope 真核载体';
    el.plasmidSub.textContent = '支持多基因串联 · 右键任意组件查看档案';
  }
  drawPlasmid(el.plasmid, el.plasmidMeta, cs);
}

function renderConstructs() {
  const list = state.builder.constructs;
  if (!list.length) {
    el.constructList.innerHTML = '<div class="empty-construct">尚未组装表达盒 · 点击上方“新建表达盒”选择遗传组件</div>';
  } else {
    el.constructList.innerHTML = list.map((c, i) => {
      const p = PROMOTERS[c.promoter];
      const geneTags = c.genes.map((gk, gi) => {
        const g = GENES[gk];
        const link = gi > 0 ? `<i class="c-arrow">${c.linker}</i>` : '';
        return `${link}<span class="g-tag" data-part-kind="gene" data-part-id="${gk}" style="--c:${g.color}" title="右键查看 ${g.name} 档案">${g.name}</span>`;
      }).join('');
      return `<div class="construct" data-cid="${c.id}">
        <span class="c-index">${pad2(i + 1)}</span>
        <div class="c-main">
          <span class="p-tag" data-part-kind="promoter" data-part-id="${c.promoter}" style="--c:${p.color}" title="右键查看 ${p.name} 档案">${p.name}</span>
          <i class="c-arrow">→</i>
          ${geneTags}
        </div>
        <span class="c-copy">×${c.copies}</span>
        <button class="c-del" data-del="${c.id}" title="移除表达盒">×</button>
      </div>`;
    }).join('');
    $$('.c-del', el.constructList).forEach((b) => b.addEventListener('click', () => {
      state.builder.constructs = state.builder.constructs.filter((c) => c.id !== b.dataset.del);
      renderConstructs();
    }));
  }

  const totalGenes = list.reduce((s, c) => s + c.genes.length, 0);
  const totalCopies = list.reduce((s, c) => s + c.copies, 0);
  const highBurden = totalGenes >= 6 || totalCopies >= 16;
  el.burdenChip.textContent = !list.length ? '空载' : highBurden ? '高表达负荷' : '正常负荷';
  el.burdenChip.classList.toggle('warn', highBurden);

  drawPlasmidCurrent();
  updateWarnings();
  updateFootNote();
}

function updateWarnings() {
  const isPlantAgro = state.builder.kingdom === 'plant' && state.builder.mode === 'agro';
  const cs = isPlantAgro
    ? (state.agroPlasmids.find((x) => x.id === state.builder.agroPlasmidId)?.constructs || [])
    : state.builder.constructs;

  const hasGene = (g) => cs.some((c) => c.genes.includes(g));
  const warns = [];
  if (cs.some((c) => c.promoter === 'TRE3G') && !hasGene('RTTA')) warns.push('TRE3G 需要 rtTA 配合：请添加含 rtTA 的表达盒。');
  if (cs.some((c) => c.promoter === 'LUX') && !hasGene('LUXR')) warns.push('pLux 群体感应需要 LuxR 受体：请添加 LuxR。');
  if (!cs.length) warns.push('请先组装至少 1 个表达盒（或选择农杆菌质粒）。');

  // Check co-culture compatibility with active dish
  const dish = activeDish();
  if (dish && dish.lines.length) {
    const check = canInoculateIntoDish(dish, state.builder.baseId, state.builder.plantForm);
    if (!check.ok) warns.push(check.reason);
  }

  el.constructWarning.classList.toggle('show', warns.length > 0);
  el.constructWarning.innerHTML = warns.join('<br>');
}

function updateFootNote() {
  const t = CELL_TYPES[state.builder.baseId];
  const formTxt = t.kingdom === 'plant' && t.plantTier === 'higher'
    ? (state.builder.plantForm === 'callus' ? ' · 愈伤组织(留壁)' : ' · 原生质体(去壁)')
    : '';
  const isPlantAgro = t.kingdom === 'plant' && state.builder.mode === 'agro';
  const cs = isPlantAgro
    ? (state.agroPlasmids.find((x) => x.id === state.builder.agroPlasmidId)?.constructs || [])
    : state.builder.constructs;
  const summary = cs.length ? cs.map(formatConstructText).join(' ; ') : '空载';
  el.footNote.textContent = `${t.name}${formTxt} · ${summary}`;
}

function buildEditToggles() {
  const k = state.builder.kingdom;
  const defs = EDIT_DEFS_BY_KINGDOM[k] || [];
  const edits = state.builder.edits;
  el.editMeta.textContent = `${KINGDOM_META[k].short}基因组位点`;
  el.editGrid.innerHTML = defs.map((d) => `
    <label class="chk" title="${d.desc}">
      <input type="checkbox" data-edit="${d.key}" ${edits[d.key] ? 'checked' : ''}>
      <span class="box"></span><span>${d.label}</span>
    </label>`).join('');
  el.editDesc.textContent = k === 'plant'
    ? '编辑植物激素、细胞壁或光合相关位点，调节愈伤活力、农杆菌转化效率与逆境响应。'
    : k === 'prokaryote'
      ? '优化原核重组、核酸酶与蛋白酶背景，提高外源串联质粒稳定性与表达效率。'
      : '调控动物细胞周期、接触抑制、端粒限制与凋亡检查点位点。';
  $$('input[data-edit]', el.editGrid).forEach((inp) => {
    inp.addEventListener('change', () => {
      state.builder.edits[inp.dataset.edit] = inp.checked;
    });
  });
}

/* ── 弹窗：新建表达盒（支持串联多组件 + 右键查档案） ────────────── */
function openCassetteModal() {
  if (state.builder.constructs.length >= 6) {
    toast('单个细胞系最多组装 6 个表达盒', 'warn');
    return;
  }
  const base = CELL_TYPES[state.builder.baseId];
  const k = base.kingdom;
  // For Agrobacterium, show cross-kingdom (plant) parts by default so users can easily build T-DNA cassettes!
  el.showAllPartsChk.checked = !!base.isAgro;

  const defaultP = base.isAgro ? 'CAMV35S' : k === 'plant' ? 'CAMV35S' : k === 'prokaryote' ? 'J23100' : 'CMV';
  const defaultL = k === 'prokaryote' && !base.isAgro ? 'RBS' : 'P2A';

  cassetteDraft = {
    promoter: defaultP,
    genes: ['EGFP'],
    linker: defaultL,
    copies: 2
  };
  el.linkerSelect.innerHTML = LINKER_TYPES.map((l) => `<option value="${l.id}">${l.label}</option>`).join('');
  el.linkerSelect.value = cassetteDraft.linker;
  el.modalCopyRange.value = String(cassetteDraft.copies);
  el.modalCopyVal.textContent = `×${cassetteDraft.copies}`;

  renderCassettePickers();
  renderCassettePreview();
  el.cassetteModal.classList.add('open');
  el.cassetteModal.setAttribute('aria-hidden', 'false');
}

function closeCassetteModal() {
  el.cassetteModal.classList.remove('open');
  el.cassetteModal.setAttribute('aria-hidden', 'true');
  hidePartDossier();
}

function renderCassettePickers() {
  const k = state.builder.kingdom;
  const showAll = el.showAllPartsChk.checked;

  // Group Promoters: Constitutive (Strong / Medium / Weak) FIRST so user sees them immediately!
  const pGroups = [
    {
      label: `组成型启动子（强 / 普通 / 弱 · 通用与${KINGDOM_META[k].short}）`,
      ids: PROMOTER_ORDER.filter((id) => PROMOTERS[id].constitutive && isCompatibleWithHost(PROMOTERS[id], k))
    },
    {
      label: '通用温控与环境传感启动子（热激 / 冷激 / 光控 / 渗透压）',
      ids: PROMOTER_ORDER.filter((id) => !PROMOTERS[id].constitutive && PROMOTERS[id].hosts.length === 3)
    },
    {
      label: `${KINGDOM_META[k].label}特异诱导与通路传感启动子`,
      ids: PROMOTER_ORDER.filter((id) => !PROMOTERS[id].constitutive && PROMOTERS[id].hosts.length < 3 && isCompatibleWithHost(PROMOTERS[id], k))
    }
  ];
  if (showAll) {
    const others = PROMOTER_ORDER.filter((id) => !isCompatibleWithHost(PROMOTERS[id], k));
    if (others.length) pGroups.push({ label: '其他界别启动子（跨界/农杆菌 T-DNA 载体）', ids: others, cross: true });
  }

  el.promoterPickerList.innerHTML = pGroups.filter((g) => g.ids.length).map((grp) => `
    <div>
      <div class="part-group-title">${grp.label}</div>
      <div class="part-chips">
        ${grp.ids.map((id) => {
          const p = PROMOTERS[id];
          const sel = cassetteDraft.promoter === id ? ' selected' : '';
          const cross = grp.cross ? ' cross-host' : '';
          const badge = p.constitutive ? `${p.family} · ${p.base.toFixed(2)}×` : p.family;
          return `<button type="button" class="part-chip${sel}${cross}" data-pick-promoter="${id}" data-part-kind="promoter" data-part-id="${id}" style="--c:${p.color}">
            <div class="part-chip-top"><b>${p.name}</b><span class="part-scope-tag">${badge}</span></div>
            <small>${p.label}</small>
          </button>`;
        }).join('')}
      </div>
    </div>
  `).join('');

  // Group Genes
  el.genePickerList.innerHTML = GENE_GROUPS.map((grp) => {
    const ids = grp.ids.filter((id) => showAll || isCompatibleWithHost(GENES[id], k));
    if (!ids.length) return '';
    return `
      <div>
        <div class="part-group-title">${grp.label}</div>
        <div class="part-chips">
          ${ids.map((id) => {
            const g = GENES[id];
            const compat = isCompatibleWithHost(g, k);
            const inChain = cassetteDraft.genes.includes(id) ? ' selected' : '';
            const cross = !compat ? ' cross-host' : '';
            return `<button type="button" class="part-chip${inChain}${cross}" data-pick-gene="${id}" data-part-kind="gene" data-part-id="${id}" style="--c:${g.color}">
              <div class="part-chip-top"><b>${g.name}</b><span class="part-scope-tag">${hostScopeLabel(g.hosts).replace('适用', '')}</span></div>
              <small>${g.label}</small>
            </button>`;
          }).join('')}
        </div>
      </div>`;
  }).join('');

  $$('[data-pick-promoter]', el.promoterPickerList).forEach((btn) => {
    btn.addEventListener('click', () => {
      cassetteDraft.promoter = btn.dataset.pickPromoter;
      renderCassettePickers();
      renderCassettePreview();
    });
  });

  $$('[data-pick-gene]', el.genePickerList).forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pickGene;
      if (cassetteDraft.genes.length >= 4) {
        toast('单个表达盒最多串联 4 个遗传组件', 'warn');
        return;
      }
      cassetteDraft.genes.push(id);
      renderCassettePickers();
      renderCassettePreview();
    });
  });
}

function renderCassettePreview() {
  const p = PROMOTERS[cassetteDraft.promoter];
  const parts = [
    `<span class="chain-pill" data-part-kind="promoter" data-part-id="${cassetteDraft.promoter}" style="--c:${p.color}">${p.name}</span>`,
    `<span class="chain-link">▸</span>`
  ];
  if (!cassetteDraft.genes.length) {
    parts.push(`<span class="info-text" style="margin:0">请从右侧点击至少 1 个遗传组件进行串联</span>`);
  } else {
    cassetteDraft.genes.forEach((gk, idx) => {
      const g = GENES[gk];
      if (idx > 0) parts.push(`<span class="chain-link">— ${cassetteDraft.linker} —</span>`);
      parts.push(`<span class="chain-pill" data-part-kind="gene" data-part-id="${gk}" style="--c:${g.color}">${g.name}<button type="button" data-rm-gene="${idx}" title="移除">×</button></span>`);
    });
  }
  el.cassetteChainPreview.innerHTML = parts.join('');
  $$('[data-rm-gene]', el.cassetteChainPreview).forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      cassetteDraft.genes.splice(Number(b.dataset.rmGene), 1);
      renderCassettePickers();
      renderCassettePreview();
    });
  });
}

/* ── 农杆菌制备 Ti 质粒 & 原位浸染植物培养皿 ──────────────────── */
async function craftAgroPlasmid() {
  if (!state.builder.constructs.length) {
    toast('请先在农杆菌中组装至少 1 个 T-DNA 表达盒', 'warn');
    return;
  }
  const hasVir = state.builder.constructs.some((c) => c.genes.includes('VIR_T'));
  const efficiency = hasVir ? 0.90 : 0.75;
  const name = el.agroPlasmidNameInput.value.trim() || `pTi-${state.builder.constructs[0].genes.join('-')}`;
  const payload = {
    name,
    strain: hasVir ? 'GV3101 (VirG* 增强)' : 'GV3101',
    efficiency,
    constructs: state.builder.constructs
  };
  try {
    const res = await fetch('/api/agro-plasmids', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const saved = res.ok ? await res.json() : { id: 'ti_' + Date.now().toString(36), ...payload };
    state.agroPlasmids.unshift(saved);
    try {
      const customOnly = state.agroPlasmids.filter((x) => !x.builtin);
      localStorage.setItem('cellscope_agro_plasmids', JSON.stringify(customOnly));
    } catch {}
    state.builder.agroPlasmidId = saved.id;
    el.agroPlasmidNameInput.value = '';
    renderAgroPlasmidSelects();
    toast(`已制备农杆菌 Ti 质粒「${saved.name}」（转化效率 ${Math.round(efficiency * 100)}%）`);
    addEvent(`农杆菌制备 T-DNA 工程质粒「${saved.name}」`, 'good');
  } catch {
    toast('质粒制备失败', 'error');
  }
}

function openAgroModal() {
  renderAgroPlasmidSelects();
  updateAgroTransfectPreview();
  el.agroModal.classList.add('open');
  el.agroModal.setAttribute('aria-hidden', 'false');
}

function closeAgroModal() {
  el.agroModal.classList.remove('open');
  el.agroModal.setAttribute('aria-hidden', 'true');
}

function updateAgroTransfectPreview() {
  const p = state.agroPlasmids.find((x) => x.id === el.agroTransfectSelect.value);
  if (!p) { el.agroTransfectPreview.textContent = '暂无质粒'; return; }
  const txt = p.constructs.map(formatConstructText).join(' ； ');
  el.agroTransfectPreview.textContent = `菌株：${p.strain} ｜ 预期转化率：${Math.round((p.efficiency || 0.75) * 100)}% ｜ T-DNA：${txt}`;
}

/* ── 多培养皿与当前皿细胞系清单 ────────────────────────────────── */
function renderDishBar() {
  const cur = activeDish();
  el.dishTabs.innerHTML = state.dishes.map((d) => {
    const alive = d.cells.filter((c) => c.state === 'alive').length;
    const isActive = cur && d.id === cur.id;
    const closeBtn = state.dishes.length > 1
      ? `<span class="dish-tab-close" data-close-dish="${d.id}" title="关闭培养皿">×</span>`
      : '';
    return `<button class="dish-tab${isActive ? ' active' : ''}" data-dish="${d.id}">
      <span>${d.name}</span>
      <span class="dish-tab-count">${alive}</span>
      ${closeBtn}
    </button>`;
  }).join('');

  $$('.dish-tab', el.dishTabs).forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const cls = e.target.closest('[data-close-dish]');
      if (cls) {
        e.stopPropagation();
        closeDish(cls.dataset.closeDish);
        return;
      }
      selectDish(btn.dataset.dish);
    });
  });

  // Show Agrobacterium in-situ transfection button when current dish contains living plant cells
  const hasPlant = cur && cur.lines.some((l) => l.kingdom === 'plant');
  el.dishAgroBtn.classList.toggle('hidden', !hasPlant);
  renderDishLinesBar();
}

function renderDishLinesBar() {
  const dish = activeDish();
  if (!dish || !dish.lines.length) {
    el.dishLinesBar.dataset.sig = '';
    el.dishLinesBar.innerHTML = '<span class="dish-lines-empty">当前培养皿为空 · 可从左侧构建细胞系并点击“加入当前皿”</span>';
    return;
  }
  const sig = dish.id + ':' + dish.lines.map((l) => l.lineId).join(',');
  if (el.dishLinesBar.dataset.sig === sig) {
    dish.lines.forEach((l) => {
      const cntEl = el.dishLinesBar.querySelector(`[data-line-cnt="${l.lineId}"]`);
      if (cntEl) cntEl.textContent = `${dish.cells.filter((c) => c.lineId === l.lineId && c.state === 'alive').length} 活`;
    });
    return;
  }
  el.dishLinesBar.dataset.sig = sig;
  el.dishLinesBar.innerHTML = dish.lines.map((l) => {
    const cnt = dish.cells.filter((c) => c.lineId === l.lineId && c.state === 'alive').length;
    const csTxt = l.constructs.map(formatConstructText).join(' ; ');
    return `<div class="dish-line-chip" title="${csTxt}">
      <span class="dish-line-dot" style="background:${l.tagColor}"></span>
      <b>${l.name}</b>
      <span data-line-cnt="${l.lineId}">${cnt} 活</span>
      <button class="line-save-btn" data-save-line="${l.lineId}" title="保存此细胞系至档案库">保存细胞系</button>
    </div>`;
  }).join('');

  $$('[data-save-line]', el.dishLinesBar).forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = activeDish();
      const line = d?.lines.find((l) => l.lineId === btn.dataset.saveLine);
      if (line) openSaveLineModal(line, d.name);
    });
  });
}

function selectDish(dishId) {
  if (!state.dishes.some((d) => d.id === dishId)) return;
  state.activeDishId = dishId;
  renderDishBar();
  renderEvents();
  updateWarnings();
  updateHUD(true);
  updateInspector(true);
  drawCharts(el.chart1, el.chart2, el.chart3);
}

function addNewDish({ switchTo = true } = {}) {
  if (state.dishes.length >= 8) {
    toast('最多同时开启 8 个培养皿', 'warn');
    return null;
  }
  const d = createDish();
  state.dishes.push(d);
  if (switchTo) selectDish(d.id);
  else renderDishBar();
  return d;
}

function closeDish(dishId) {
  if (state.dishes.length <= 1) return;
  const idx = state.dishes.findIndex((d) => d.id === dishId);
  if (idx < 0) return;
  state.dishes.splice(idx, 1);
  if (state.activeDishId === dishId) {
    state.activeDishId = state.dishes[Math.max(0, idx - 1)].id;
  }
  selectDish(state.activeDishId);
}

/* ── 细胞系保存（支持从培养皿或构建台保存至后端档案库） ─────────── */
function openSaveLineModal(lineObj, dishName = null) {
  const base = CELL_TYPES[lineObj.baseId];
  const formTag = lineObj.plantForm === 'callus' ? '愈伤' : lineObj.plantForm === 'protoplast' ? '原生质体' : '';
  const firstGene = lineObj.constructs[0]?.genes?.[0] ? GENES[lineObj.constructs[0].genes[0]]?.name : '';
  const suggested = `${base.short}${formTag ? '-' + formTag : ''}${firstGene ? '-' + firstGene : ''}`;

  pendingSavePayload = {
    baseId: lineObj.baseId,
    kingdom: base.kingdom,
    plantForm: lineObj.plantForm || null,
    mode: lineObj.mode || 'stable',
    edits: { ...(lineObj.edits || {}) },
    constructs: lineObj.constructs.map((c) => ({
      promoter: c.promoter,
      genes: [...c.genes],
      linker: c.linker || 'P2A',
      copies: c.copies
    })),
    savedFromDish: dishName
  };

  el.saveLineNameInput.value = suggested;
  const csTxt = lineObj.constructs.map(formatConstructText).join(' ； ');
  el.saveLineSummary.textContent = `底盘：${base.name}${formTag ? '（' + formTag + '）' : ''}${dishName ? ' ｜ 来源：' + dishName : ''} ｜ 表达盒：${csTxt}`;
  el.saveLineModal.classList.add('open');
  el.saveLineModal.setAttribute('aria-hidden', 'false');
  setTimeout(() => el.saveLineNameInput.focus(), 40);
}

function closeSaveLineModal() {
  el.saveLineModal.classList.remove('open');
  el.saveLineModal.setAttribute('aria-hidden', 'true');
  pendingSavePayload = null;
}

async function confirmSaveLine() {
  if (!pendingSavePayload) return;
  const name = el.saveLineNameInput.value.trim();
  if (!name) { toast('请输入细胞系名称', 'warn'); return; }
  const sub = pendingSavePayload.constructs.map(formatConstructText).join(' + ');
  const body = { ...pendingSavePayload, name, sub };
  try {
    const res = await fetch('/api/presets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error('保存失败');
    const saved = await res.json();
    state.customPresets.unshift(saved);
    try { localStorage.setItem('cellscope_presets', JSON.stringify(state.customPresets)); } catch {}
    renderPresets();
    closeSaveLineModal();
    toast(`细胞系「${saved.name}」已保存至档案库`);
    addEvent(`已将细胞系「${saved.name}」归档保存`, 'good');
  } catch {
    toast('细胞系保存失败，请检查本地服务', 'error');
  }
}

/* ── 档案库加载与渲染 ─────────────────────────────────────────── */
async function loadServerData() {
  let localPresets = [];
  let localAgro = [];
  try {
    localPresets = JSON.parse(localStorage.getItem('cellscope_presets') || '[]');
    localAgro = JSON.parse(localStorage.getItem('cellscope_agro_plasmids') || '[]');
  } catch {}
  try {
    const [pRes, aRes] = await Promise.all([fetch('/api/presets'), fetch('/api/agro-plasmids')]);
    const srvPresets = pRes.ok ? await pRes.json() : [];
    const srvAgro = aRes.ok ? await aRes.json() : [];
    state.customPresets = srvPresets.length ? srvPresets : localPresets;
    const customAgro = srvAgro.length ? srvAgro : localAgro;
    state.agroPlasmids = [...customAgro, ...DEFAULT_AGRO_PLASMIDS];
  } catch {
    state.customPresets = localPresets;
    state.agroPlasmids = [...localAgro, ...DEFAULT_AGRO_PLASMIDS];
  }
  renderPresets();
  renderAgroPlasmidSelects();
}

function renderPresets() {
  const all = [...state.customPresets, ...PRESETS];
  el.presetGrid.innerHTML = all.map((p) => {
    const cls = p.custom ? 'preset-btn saved' : 'preset-btn';
    return `<button class="${cls}" data-preset="${p.id}" title="${p.name} · ${p.sub || ''}">
      <b>${p.name}</b>
      <span>${p.sub || CELL_TYPES[p.baseId]?.name || ''}</span>
      ${p.custom ? `<span class="preset-del" data-del-preset="${p.id}" title="删除已保存细胞系">×</span>` : ''}
    </button>`;
  }).join('');

  $$('.preset-btn', el.presetGrid).forEach((b) => {
    b.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-preset]');
      if (delBtn) {
        e.stopPropagation();
        deleteCustomPreset(delBtn.dataset.delPreset);
        return;
      }
      applyPreset(b.dataset.preset);
    });
  });
}

async function deleteCustomPreset(id) {
  try {
    await fetch(`/api/presets/${encodeURIComponent(id)}`, { method: 'DELETE' });
    state.customPresets = state.customPresets.filter((p) => p.id !== id);
    try { localStorage.setItem('cellscope_presets', JSON.stringify(state.customPresets)); } catch {}
    renderPresets();
    toast('已从档案库移除该细胞系');
  } catch {
    toast('删除失败', 'error');
  }
}

function applyPreset(id) {
  const p = [...state.customPresets, ...PRESETS].find((x) => x.id === id);
  if (!p) return;
  const base = CELL_TYPES[p.baseId] || CELL_TYPES.hela;
  state.builder.kingdom = base.kingdom;
  state.builder.baseId = base.id;
  state.builder.plantForm = p.plantForm || (base.plantTier === 'higher' ? 'protoplast' : null);
  state.builder.mode = p.mode || (base.kingdom === 'plant' ? 'direct' : 'stable');
  state.builder.edits = p.edits ? { ...defaultEdits(base.id), ...p.edits } : defaultEdits(base.id);
  state.builder.constructs = (p.constructs || []).map(normalizeConstruct);

  $$('.seg-tab', el.kingdomTabs).forEach((b) => b.classList.toggle('active', b.dataset.kingdom === base.kingdom));
  el.builderKingdomTag.textContent = KINGDOM_META[base.kingdom].label;
  buildHostCards();
  setHost(base.id, { silent: true });
  toast(`已载入档案「${p.name}」· 请点击下方接种`);
}

/* ── 培养基添加物面板 ─────────────────────────────────────────── */
function renderAdditiveTabs() {
  el.additiveTabs.innerHTML = ADDITIVE_TABS.map((t) =>
    `<button class="seg-tab${t.id === activeAdditiveTab ? ' active' : ''}" data-add-tab="${t.id}">${t.label}</button>`
  ).join('');
  $$('.seg-tab', el.additiveTabs).forEach((b) => {
    b.addEventListener('click', () => {
      activeAdditiveTab = b.dataset.addTab;
      renderAdditiveTabs();
      renderAdditiveGrid();
    });
  });
}

function isAdditiveActive(dish, item) {
  if (!dish) return false;
  const env = dish.env;
  if (item.action === 'hypoxia') return env.o2Set < 6;
  if (item.envKey) return item.isBool ? !!env[item.envKey] : env[item.envKey] > 0;
  return false;
}

function syncAdditiveActiveStates() {
  const dish = activeDish();
  $$('.stim[data-stim]', el.additiveGrid).forEach((btn) => {
    const item = ADDITIVES[btn.dataset.stim];
    if (item) btn.classList.toggle('active', isAdditiveActive(dish, item));
  });
}

function renderAdditiveGrid() {
  const dish = activeDish();
  const items = Object.values(ADDITIVES).filter((a) => a.tab === activeAdditiveTab);
  el.additiveGrid.innerHTML = items.map((a) => {
    const active = isAdditiveActive(dish, a) ? ' active' : '';
    const wide = a.wide ? ' wide' : '';
    return `<button class="stim${active}${wide}" data-stim="${a.id}">
      <b>${a.name}</b>
      <span>${a.sub}</span>
    </button>`;
  }).join('');
  $$('.stim[data-stim]', el.additiveGrid).forEach((btn) => {
    btn.addEventListener('click', () => applyAdditive(btn.dataset.stim));
  });
}

function applyAdditive(id) {
  const dish = activeDish();
  const item = ADDITIVES[id];
  if (!dish || !item) return;
  const env = dish.env;
  const k = dishPrimaryKingdom(dish);
  const optTemp = KINGDOM_META[k]?.defaultTemp || 37;

  if (item.action) {
    switch (item.action) {
      case 'hypoxia':
        if (env.o2Set < 6) {
          env.o2Set = 21; env.o2 = 21;
          addDishEvent(dish, '恢复常氧培养 · 21% O₂', 'good');
          toast('已恢复常氧 21% O₂');
        } else {
          env.o2Set = 2; env.o2 = 2;
          addDishEvent(dish, '切换至缺氧培养 · 2% O₂', 'warn');
          toast('已切换缺氧 2% O₂');
        }
        break;
      case 'uv':
        env.uv = 1;
        dish.uvFlash = 1;
        addDishEvent(dish, '施加 UV-C 紫外脉冲 · DNA 损伤上升', 'danger');
        toast('已施加 UV-C 脉冲');
        break;
      case 'heat':
        env.temp = clamp(optTemp + 6, 10, 45);
        addDishEvent(dish, `施加升温热激至 ${env.temp.toFixed(1)} °C · 激活 HSP70`, 'warn');
        toast(`培养温度升至 ${env.temp.toFixed(1)} °C（热激）`);
        break;
      case 'cold':
        env.temp = clamp(optTemp - 8, 10, 45);
        addDishEvent(dish, `施加降温冷激至 ${env.temp.toFixed(1)} °C · 激活 CspA`, 'signal');
        toast(`培养温度降至 ${env.temp.toFixed(1)} °C（冷激）`);
        break;
      case 'feed':
        env.glucose = Math.min(40, env.glucose + 8);
        env.serum = Math.min(20, env.serum + 5);
        addDishEvent(dish, '补充新鲜营养液 · +8 mM 碳源 / +5% 基础营养', 'good');
        toast('已补充营养液');
        break;
      case 'wash':
        washMedium(dish);
        toast('已完成换液洗脱');
        break;
    }
  } else if (item.envKey) {
    if (item.isBool) {
      env[item.envKey] = !env[item.envKey];
      addDishEvent(dish, env[item.envKey] ? `开启 ${item.name}` : `关闭 ${item.name}`, item.kind);
      toast(env[item.envKey] ? `${item.name} 已开启` : `${item.name} 已关闭`);
    } else {
      const wasOn = env[item.envKey] > 0;
      env[item.envKey] = wasOn ? 0 : item.onVal;
      addDishEvent(dish, wasOn ? `洗脱培养基中的 ${item.name}` : `向培养基添加 ${item.name}（${item.sub}）`, wasOn ? 'info' : item.kind);
      toast(wasOn ? `已洗脱 ${item.name}` : `已添加 ${item.name}`);
    }
  }
  renderAdditiveGrid();
  updateHUD(true);
}

/* ── HUD、单细胞探针与蓝色培养记录 ────────────────────────────── */
function renderEvents() {
  const dish = activeDish();
  const list = dish?.events || [];
  el.eventCount.textContent = `${list.length} 条记录`;
  if (!list.length) {
    el.events.innerHTML = '<div class="event"><p>尚无培养记录。</p></div>';
    return;
  }
  el.events.innerHTML = list.slice(0, 40).map((e) =>
    `<div class="event ${e.kind}"><time>${fmtEvent(e.t)}</time><p>${e.text}</p></div>`
  ).join('');
}

function updateHUD(force = false) {
  const now = performance.now();
  if (!force && now - lastHud < 150) return;
  lastHud = now;
  const dish = activeDish();
  if (!dish) return;
  const s = computeStats(dish);
  const env = dish.env;
  const k = dishPrimaryKingdom(dish);
  const osmo = calcOsmolarity(env);

  el.statCells.textContent = s.alive;
  el.statConf.innerHTML = `${fmt(s.conf, 1)}<em>%</em>`;
  el.statViability.textContent = dish.cells.length ? `${Math.round(s.viability)}%` : '—';
  el.statAtp.innerHTML = s.alive ? `${Math.round(s.meanAtp * 100)}<em>%</em>` : '—';

  if (el.topPhaseBar && s.alive > 0) {
    const segs = $$('i', el.topPhaseBar);
    PHASES.forEach((ph, idx) => {
      if (segs[idx]) segs[idx].style.width = `${((s.phases[ph] / s.alive) * 100).toFixed(1)}%`;
    });
  }

  el.clock.textContent = fmtElapsed(dish.timeH);
  el.dayLine.textContent = fmtAbsolute(dish.timeH);
  el.liveText.textContent = state.playing ? '运行中' : '已暂停';
  el.stage.classList.toggle('paused', !state.playing);
  el.dishKingdomTag.textContent = dish.lines.some((l) => l.plantForm === 'callus')
    ? '植物愈伤（单系）'
    : `${KINGDOM_META[k].short}培养皿`;

  const zoomed = dish.camera.zoom > 1.03;
  el.zoomResetBtn.classList.toggle('hidden', !zoomed);
  if (zoomed) el.zoomResetBtn.textContent = `${dish.camera.zoom.toFixed(1)}× 复位`;

  el.hudDishName.textContent = dish.name;
  el.hudMedium.textContent = `${KINGDOM_META[k].medium} · NaCl ${Math.round(env.salt)} mM`;
  el.hudTemp.textContent = `${env.temp.toFixed(1)} °C`;
  el.hudO2.textContent = `${env.o2.toFixed(1)}% O₂`;
  el.hudPh.textContent = `pH ${env.ph.toFixed(2)}`;
  el.hudOsmo.textContent = `${osmo} mOsm`;

  // Active additive pills in HUD
  const pills = [];
  for (const a of Object.values(ADDITIVES)) {
    if (a.envKey && isAdditiveActive(dish, a)) pills.push(a.name);
  }
  el.activeAdditives.innerHTML = pills.slice(0, 6).map((n) => `<span class="add-pill">${n}</span>`).join('');

  // Gauges
  el.gGlucose.textContent = env.glucose.toFixed(1);
  el.gOsmo.textContent = osmo;
  el.gPh.textContent = env.ph.toFixed(2);
  el.gO2.textContent = env.o2.toFixed(1);
  el.barGlucose.style.width = clamp((env.glucose / 35) * 100, 0, 100) + '%';
  el.barOsmo.style.width = clamp((osmo / 900) * 100, 0, 100) + '%';
  el.barPh.style.width = clamp(((env.ph - 4.8) / 3.2) * 100, 0, 100) + '%';
  el.barO2.style.width = clamp((env.o2 / 21) * 100, 0, 100) + '%';

  // Sliders sync
  if (document.activeElement !== el.tempRange) el.tempRange.value = env.temp;
  if (document.activeElement !== el.saltRange) el.saltRange.value = env.salt;
  if (document.activeElement !== el.o2Range) el.o2Range.value = env.o2Set;
  if (document.activeElement !== el.serumRange) el.serumRange.value = env.serum;
  el.tempVal.textContent = env.temp.toFixed(1);
  el.saltVal.textContent = Math.round(env.salt);
  el.o2Val.textContent = Math.round(env.o2Set);
  el.serumVal.textContent = Math.round(env.serum);

  // Sync dish tab counts & line strip counts
  $$('.dish-tab', el.dishTabs).forEach((btn) => {
    const d = state.dishes.find((x) => x.id === btn.dataset.dish);
    const badge = btn.querySelector('.dish-tab-count');
    if (d && badge) badge.textContent = d.cells.filter((c) => c.state === 'alive').length;
  });
  renderDishLinesBar();
  syncAdditiveActiveStates();

  const scale = getTf().scale;
  let um = 50;
  if (scale * 50 > viewState.stageW * 0.26) um = 20;
  else if (scale * 50 < 54) um = 100;
  el.scaleLabel.textContent = `${um} µm`;
  el.scaleBar.style.width = (um * scale).toFixed(1) + 'px';

  const signalVisible = state.showSignals &&
    (maxField(dish, 'il6') + maxField(dish, 'wnt') + maxField(dish, 'ahl') > 0.035 ||
      dish.cells.some((c) => c.dll1 > 0.08));
  el.signalKey.classList.toggle('show', signalVisible);

  if (dish.hoveredId !== null) updateTooltipAtLast();
}

function buildCycleRingSvg(cell, dying) {
  const idx = PHASES.indexOf(cell.phase);
  const frac = idx >= 0 ? clamp((idx + clamp(cell.phaseT / phaseDur(cell, cell.phase), 0, 1)) / 4, 0, 1) : 0;
  const C = 2 * Math.PI * 15;
  const color = dying ? '#dc2626' : PHASE_COLOR[cell.phase] || '#2563eb';
  return `<svg class="cycle-ring" viewBox="0 0 38 38">
    <circle cx="19" cy="19" r="15" fill="none" stroke="var(--line)" stroke-width="3.2"/>
    <circle cx="19" cy="19" r="15" fill="none" stroke="${color}" stroke-width="3.2"
      stroke-linecap="round" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}"
      transform="rotate(-90 19 19)"/>
    <text x="19" y="22.5" text-anchor="middle" fill="var(--txt)" font-size="9.5" font-weight="600">${dying ? '×' : cell.phase}</text>
  </svg>`;
}

function updateInspector(force = false) {
  const now = performance.now();
  if (!force && now - lastInspector < 200) return;
  lastInspector = now;
  const dish = activeDish();
  const cell = dish?.cells.find((c) => c.id === dish.selectedId);
  if (!cell) {
    if (!el.inspector.dataset.empty) {
      el.inspector.innerHTML = `<div class="empty-state">
        <b>未选择细胞</b>
        <p class="info-text">点击培养皿中的任意细胞，查看所属细胞系、串联表达盒蛋白水平、周期与耐药状态。</p>
      </div>`;
      el.inspector.dataset.empty = '1';
    }
    return;
  }
  el.inspector.dataset.empty = '';
  const line = getCellLine(dish, cell);
  const base = CELL_TYPES[cell.typeId];
  const dying = cell.state !== 'alive';
  const phaseIdx = PHASES.indexOf(cell.phase);
  const pips = PHASES.map((p, i) => {
    let cls = '';
    if (dying || i < phaseIdx) cls = 'done';
    else if (i === phaseIdx) cls = 'active';
    return `<div class="ph ${cls}" title="${PHASE_LABEL[p]}"></div>`;
  }).join('');

  let phaseInfo;
  if (dying) {
    phaseInfo = `<em>${cell.state === 'apoptotic' ? '死亡中' : '裂解'}</em> · ${cell.apoptosisReason}`;
  } else if (cell.arrest) {
    phaseInfo = `<em>${cell.arrest}</em> · 周期阻滞`;
  } else {
    const rate = Math.max(0.05, cycleRate(dish, cell));
    const remain = Math.max(0, (phaseDur(cell, cell.phase) - cell.phaseT) / rate);
    phaseInfo = `${PHASE_LABEL[cell.phase]} · 预计剩余 ${remain.toFixed(1)} h`;
  }

  const exprItems = [];
  if (line) {
    line.constructs.forEach((c, ci) => {
      const slots = cell.geneState[ci] || [];
      c.genes.forEach((gk, gi) => {
        const g = GENES[gk];
        const gs = slots[gi];
        if (!g || !gs) return;
        const lvl = clamp(gs.protein / 12, 0, 2);
        exprItems.push(`<div class="expr" title="右键查看 ${g.name} 档案">
          <span class="expr-label" data-part-kind="gene" data-part-id="${gk}">${g.name}</span>
          <span class="expr-bar"><i style="--c:${g.color};width:${clamp((lvl / 1.7) * 100, 1, 100)}%"></i></span>
          <span class="expr-val">${lvl.toFixed(2)}</span>
        </div>`);
      });
    });
  }

  const traits = [];
  if (cell.plantForm === 'callus') traits.push('有细胞壁(愈伤)');
  else if (cell.plantForm === 'protoplast') traits.push('去壁原生质体');
  if (cell.puroRes) traits.push('PuroR⁺');
  if (cell.neoRes) traits.push('NeoR⁺');
  if (cell.hygroRes) traits.push('HygR⁺');
  if (cell.kanRes) traits.push('KanR⁺');
  if (cell.ampRes) traits.push('AmpR⁺');
  if (cell.cmRes) traits.push('CmR⁺');
  if (cell.barRes) traits.push('Bar⁺');
  if (cell.azideRes) traits.push('AzideR⁺');
  if (cell.osmoProt > 0.15) traits.push('耐高渗⁺');
  if (cell.depTrp) traits.push('色氨酸依赖');
  if (cell.depGln) traits.push('Gln依赖');
  if (cell.depThy) traits.push('HT依赖');
  if (cell.depAux) traits.push('生长素依赖');
  if (cell.depCyto) traits.push('分裂素依赖');
  if (cell.depDap) traits.push('DAP依赖');
  if (cell.depAra) traits.push('阿拉伯糖依赖');

  const phaseChip = dying
    ? `<span class="insp-phase dying">${cell.state === 'apoptotic' ? '凋亡' : '裂解'}</span>`
    : `<span class="insp-phase">${cell.phase} 期</span>`;

  const parentAlive = cell.parentId !== null && dish.cells.some((c) => c.id === cell.parentId);
  const parentHtml = cell.parentId === null
    ? '初代'
    : parentAlive
      ? `<span class="parent-link" data-select-cell="${cell.parentId}">#${cell.parentId}</span>`
      : `#${cell.parentId}`;

  el.inspector.innerHTML = `
    <div class="insp-top">
      ${buildCycleRingSvg(cell, dying)}
      <div>
        <div class="insp-name">${base.short}<small>#${cell.id}</small></div>
        <div class="insp-line-sub">${line ? line.name : ''}</div>
      </div>
      ${phaseChip}
      <button class="insp-x" id="deselectCell" title="取消选择">×</button>
    </div>
    <div class="phase-track">${pips}</div>
    <div class="insp-sub">${phaseInfo}</div>
    <div class="metric-grid">
      <div class="metric"><span>直径</span><b>${(cell.r * 2).toFixed(1)}<em>µm</em></b></div>
      <div class="metric"><span>龄期</span><b>${cell.age.toFixed(1)}<em>h</em></b></div>
      <div class="metric"><span>分裂</span><b>${cell.divisions}<em>次</em></b></div>
      <div class="metric"><span>ATP</span><b>${Math.round(cell.atp * 100)}<em>%</em></b></div>
      <div class="metric"><span>应激</span><b>${Math.round(cell.stress * 100)}<em>%</em></b></div>
      <div class="metric"><span>渗透缩放</span><b>${Math.round((cell.osmoScale || 1) * 100)}<em>%</em></b></div>
    </div>
    <div class="subhead">基因表达 <span>右键名称查档案</span></div>
    <div class="expr-list">${exprItems.join('') || '<span class="info-text small">无外源表达盒</span>'}</div>
    <div class="lineage">
      <div>亲代：${parentHtml} · 第 ${cell.generation + 1} 代${traits.length ? ' · ' + traits.join(' / ') : ''}</div>
      ${line ? `<div><button class="text-btn" data-save-inspected-line="${line.lineId}" style="padding:0">保存此细胞系（${line.name}）至档案库 →</button></div>` : ''}
    </div>`;
}

/* ── 画布交互、截图与 CSV 导出 ─────────────────────────────────── */
function cellAtWorld(wx, wy) {
  const dish = activeDish();
  if (!dish) return null;
  let best = null, bestD = Infinity;
  for (let i = dish.cells.length - 1; i >= 0; i--) {
    const c = dish.cells[i];
    const d = Math.hypot(c.x - wx, c.y - wy);
    if (d < Math.max(8, c.r * 1.25) && d < bestD) { best = c; bestD = d; }
  }
  return best;
}

function eventPos(e) {
  const rect = el.stage.getBoundingClientRect();
  const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
  const tf = getTf();
  return { sx, sy, wx: (sx - tf.ox) / tf.scale, wy: (sy - tf.oy) / tf.scale };
}

function updateTooltipAtLast() {
  const dish = activeDish();
  if (!dish || !mouse || !mouse.inside || drag?.moved) {
    el.tooltip.classList.remove('show');
    return;
  }
  const hit = cellAtWorld(mouse.wx, mouse.wy);
  dish.hoveredId = hit ? hit.id : null;
  if (!hit) { el.tooltip.classList.remove('show'); return; }
  const line = getCellLine(dish, hit);
  el.tooltip.innerHTML = `<div class="tt-head"><b>${line ? line.name : CELL_TYPES[hit.typeId].short} #${hit.id}</b><span>${hit.state === 'alive' ? hit.phase : '死亡'}</span></div>
    <div class="tt-row"><span>直径</span><em>${(hit.r * 2).toFixed(1)} µm</em></div>
    <div class="tt-row"><span>荧光报告</span><em>${hit.reporterSum.toFixed(2)} AU</em></div>
    <div class="tt-row"><span>ATP / 应激</span><em>${Math.round(hit.atp * 100)}% / ${Math.round(hit.stress * 100)}%</em></div>`;
  el.tooltip.classList.add('show');
  el.tooltip.style.left = clamp(mouse.sx + 14, 8, viewState.stageW - 178) + 'px';
  el.tooltip.style.top = clamp(mouse.sy + 14, 8, viewState.stageH - 108) + 'px';
}

function resetCamera() {
  const dish = activeDish();
  if (!dish) return;
  dish.camera = { zoom: 1, panX: 0, panY: 0 };
  el.stage.style.cursor = 'crosshair';
  updateHUD(true);
}

function setPlaying(playing) {
  state.playing = playing;
  el.playIcon.innerHTML = playing
    ? '<path d="M8 5h3v14H8zM13 5h3v14h-3z"/>'
    : '<path d="M8 5l11 7-11 7z"/>';
  el.playBtn.setAttribute('aria-label', playing ? '暂停' : '继续');
  updateHUD(true);
}

function setSpeed(speed) {
  state.speed = speed;
  $$('.speed-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.speed) === speed));
  updateHUD(true);
}

function snapshotView() {
  el.scene.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.href = URL.createObjectURL(blob);
    a.download = `CellScope_view_${stamp}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    addEvent('导出当前显微视野 PNG 截图', 'info');
    toast('显微截图已导出');
  }, 'image/png');
}

function exportCSV() {
  const dish = activeDish();
  if (!dish || !dish.history.length) { toast('当前培养皿暂无数据可导出', 'warn'); return; }
  const header = ['time_h', 'day', 'viable_cells', 'total_cells', 'confluence_pct', 'viability_pct', 'mean_ATP', 'mean_reporter_AU', 'reporter_positive_pct', 'glucose_mM', 'lactate_mM', 'pH', 'O2_pct', 'salt_mM', 'divisions', 'deaths'];
  const rows = dish.history.map((p) => [
    p.t.toFixed(3), 1 + Math.floor((START_HOUR + p.t) / 24), p.alive, p.total,
    p.conf.toFixed(2), p.viability.toFixed(1), p.atp.toFixed(3), p.rep.toFixed(3), p.pctRep.toFixed(1),
    p.glucose.toFixed(3), p.lactate.toFixed(3), p.ph.toFixed(3), p.o2.toFixed(2), Math.round(p.salt || 150), p.divisions, p.deaths
  ].join(','));
  const linesMeta = dish.lines.map((l) => `${l.name}[${l.constructs.map(formatConstructText).join('|')}]`).join('; ');
  const meta = `# CellScope Dish=${dish.name} | Lines=${linesMeta}`;
  const csv = '\uFEFF' + meta + '\n' + header.join(',') + '\n' + rows.join('\n') + '\n';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `CellScope_${dish.name}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  toast('实验数据 CSV 已导出');
  addEvent('导出培养皿时间序列数据 CSV', 'info');
}

function bindEvents() {
  // Theme switcher
  el.themeSelect.addEventListener('change', () => applyTheme(el.themeSelect.value));

  // Kingdom tabs
  $$('.seg-tab', el.kingdomTabs).forEach((btn) => {
    btn.addEventListener('click', () => setKingdom(btn.dataset.kingdom));
  });

  // Plant wall removal toggle
  $$('.seg-tab', el.plantFormTabs).forEach((btn) => {
    btn.addEventListener('click', () => {
      state.builder.plantForm = btn.dataset.form;
      updatePlantFormUI();
      updateWarnings();
    });
  });

  // Agro plasmid select
  el.agroPlasmidSelect.addEventListener('change', () => {
    state.builder.agroPlasmidId = el.agroPlasmidSelect.value;
    updateAgroPlasmidDesc();
    drawPlasmidCurrent();
    updateFootNote();
  });
  el.craftAgroPlasmidBtn.addEventListener('click', craftAgroPlasmid);

  // Cassette modal
  el.openCassetteBtn.addEventListener('click', openCassetteModal);
  $$('[data-close="cassette"]').forEach((b) => b.addEventListener('click', closeCassetteModal));
  el.showAllPartsChk.addEventListener('change', renderCassettePickers);
  el.linkerSelect.addEventListener('change', () => {
    cassetteDraft.linker = el.linkerSelect.value;
    renderCassettePreview();
  });
  el.modalCopyRange.addEventListener('input', () => {
    cassetteDraft.copies = Number(el.modalCopyRange.value);
    el.modalCopyVal.textContent = `×${cassetteDraft.copies}`;
  });
  el.clearChainBtn.addEventListener('click', () => {
    cassetteDraft.genes = [];
    renderCassettePickers();
    renderCassettePreview();
  });
  el.confirmCassetteBtn.addEventListener('click', () => {
    if (!cassetteDraft.genes.length) {
      toast('请至少选择 1 个遗传组件', 'warn');
      return;
    }
    const c = newConstruct(cassetteDraft.promoter, [...cassetteDraft.genes], cassetteDraft.copies, cassetteDraft.linker);
    state.builder.constructs.push(c);
    renderConstructs();
    closeCassetteModal();
    toast(`已添加表达盒：${formatConstructText(c)}`);
  });

  // Global right-click handler for genetic part dossier
  document.addEventListener('contextmenu', (e) => {
    const target = e.target.closest('[data-part-kind][data-part-id]');
    if (!target) return;
    e.preventDefault();
    showPartDossier(target.dataset.partKind, target.dataset.partId, e.clientX, e.clientY);
  });
  el.pdClose.addEventListener('click', hidePartDossier);
  document.addEventListener('pointerdown', (e) => {
    if (el.partDossier.classList.contains('open') && !e.target.closest('#partDossier')) {
      hidePartDossier();
    }
  });

  // Inoculation buttons
  el.addToDishBtn.addEventListener('click', () => {
    const dish = activeDish();
    const res = inoculateIntoDish(dish, { reset: false });
    if (!res.ok) { toast(res.reason, 'error'); return; }
    setPlaying(true);
    renderDishBar();
    updateWarnings();
    updateHUD(true);
    updateInspector(true);
    drawCharts(el.chart1, el.chart2, el.chart3);
    toast(`已将「${res.line.name}」加入 ${dish.name}`);
  });

  el.resetDishBtn.addEventListener('click', () => {
    const dish = activeDish();
    const res = inoculateIntoDish(dish, { reset: true });
    if (!res.ok) { toast(res.reason, 'error'); return; }
    setPlaying(true);
    renderDishBar();
    renderEvents();
    updateWarnings();
    updateHUD(true);
    updateInspector(true);
    drawCharts(el.chart1, el.chart2, el.chart3);
    toast(`已重置 ${dish.name} 并接种「${res.line.name}」`);
  });

  el.newDishInocBtn.addEventListener('click', () => {
    const d = addNewDish({ switchTo: true });
    if (!d) return;
    const res = inoculateIntoDish(d, { reset: true });
    if (!res.ok) { toast(res.reason, 'error'); return; }
    setPlaying(true);
    renderDishBar();
    renderEvents();
    updateWarnings();
    updateHUD(true);
    updateInspector(true);
    drawCharts(el.chart1, el.chart2, el.chart3);
    toast(`已在 ${d.name} 中接种「${res.line.name}」`);
  });

  // Dish bar
  el.addDishBtn.addEventListener('click', () => {
    const d = addNewDish({ switchTo: true });
    if (d) toast(`已新建空白 ${d.name}`);
  });
  el.dishAgroBtn.addEventListener('click', openAgroModal);
  $$('[data-close="agro"]').forEach((b) => b.addEventListener('click', closeAgroModal));
  el.agroTransfectSelect.addEventListener('change', updateAgroTransfectPreview);
  el.confirmAgroTransfectBtn.addEventListener('click', () => {
    const dish = activeDish();
    const plasmid = state.agroPlasmids.find((p) => p.id === el.agroTransfectSelect.value);
    const res = transfectPlantDishWithAgro(dish, plasmid);
    if (!res.ok) { toast(res.reason, 'error'); return; }
    closeAgroModal();
    renderDishBar();
    updateHUD(true);
    updateInspector(true);
    toast(`农杆菌浸染完成：${res.transformedCount}/${res.total} 个细胞转化成功`);
  });

  // Save builder config / dish cell line modal
  el.saveBuilderLineBtn.addEventListener('click', () => {
    const isPlantAgro = state.builder.kingdom === 'plant' && state.builder.mode === 'agro';
    const cs = isPlantAgro
      ? (state.agroPlasmids.find((x) => x.id === state.builder.agroPlasmidId)?.constructs || [])
      : state.builder.constructs;
    if (!cs.length) { toast('请先组装至少 1 个表达盒', 'warn'); return; }
    openSaveLineModal({
      baseId: state.builder.baseId,
      plantForm: state.builder.plantForm,
      mode: state.builder.mode,
      edits: state.builder.edits,
      constructs: cs
    }, null);
  });
  $$('[data-close="saveLine"]').forEach((b) => b.addEventListener('click', closeSaveLineModal));
  el.confirmSaveLineBtn.addEventListener('click', confirmSaveLine);
  el.saveLineNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmSaveLine();
  });

  // Environment sliders
  el.tempRange.addEventListener('input', () => {
    const dish = activeDish();
    if (!dish) return;
    dish.env.temp = Number(el.tempRange.value);
    el.tempVal.textContent = dish.env.temp.toFixed(1);
  });
  el.tempRange.addEventListener('change', () => {
    const dish = activeDish();
    if (!dish) return;
    addDishEvent(dish, `培养温度调整为 ${dish.env.temp.toFixed(1)} °C`, 'info');
    updateHUD(true);
  });

  el.saltRange.addEventListener('input', () => {
    const dish = activeDish();
    if (!dish) return;
    dish.env.salt = Number(el.saltRange.value);
    el.saltVal.textContent = Math.round(dish.env.salt);
    el.gOsmo.textContent = calcOsmolarity(dish.env);
  });
  el.saltRange.addEventListener('change', () => {
    const dish = activeDish();
    if (!dish) return;
    const osmo = calcOsmolarity(dish.env);
    addDishEvent(dish, `培养基 NaCl 盐浓度调至 ${Math.round(dish.env.salt)} mM（渗透压 ${osmo} mOsm/kg）`, dish.env.salt > 260 ? 'warn' : 'info');
    updateHUD(true);
  });

  el.o2Range.addEventListener('input', () => {
    const dish = activeDish();
    if (!dish) return;
    dish.env.o2Set = Number(el.o2Range.value);
    el.o2Val.textContent = dish.env.o2Set;
  });
  el.o2Range.addEventListener('change', () => {
    const dish = activeDish();
    if (!dish) return;
    addDishEvent(dish, `培养箱氧浓度调至 ${dish.env.o2Set}%`, dish.env.o2Set < 6 ? 'warn' : 'info');
    updateHUD(true);
  });

  el.serumRange.addEventListener('input', () => {
    const dish = activeDish();
    if (!dish) return;
    dish.env.serum = Number(el.serumRange.value);
    el.serumVal.textContent = dish.env.serum;
  });
  el.serumRange.addEventListener('change', () => {
    const dish = activeDish();
    if (!dish) return;
    addDishEvent(dish, `基础营养/血清浓度调至 ${dish.env.serum}%`, dish.env.serum < 1 ? 'warn' : 'info');
    updateHUD(true);
  });

  // Inspector actions
  el.inspector.addEventListener('click', (e) => {
    const dish = activeDish();
    if (!dish) return;
    if (e.target.id === 'deselectCell') {
      dish.selectedId = null;
      updateInspector(true);
    } else if (e.target.dataset?.selectCell) {
      dish.selectedId = Number(e.target.dataset.selectCell);
      updateInspector(true);
    } else if (e.target.dataset?.saveInspectedLine) {
      const line = dish.lines.find((l) => l.lineId === e.target.dataset.saveInspectedLine);
      if (line) openSaveLineModal(line, dish.name);
    }
  });

  // View tools & topbar
  $$('.view-btn[data-view]').forEach((btn) => btn.addEventListener('click', () => {
    state.view = btn.dataset.view;
    $$('.view-btn[data-view]').forEach((b) => b.classList.toggle('active', b === btn));
    invalidateWellCache();
    updateHUD(true);
  }));
  $('#signalToggle').addEventListener('click', (e) => {
    state.showSignals = !state.showSignals;
    e.currentTarget.classList.toggle('active', state.showSignals);
  });
  $('#gridToggle').addEventListener('click', (e) => {
    state.showGrid = !state.showGrid;
    e.currentTarget.classList.toggle('active', state.showGrid);
  });
  el.zoomResetBtn.addEventListener('click', resetCamera);

  el.playBtn.addEventListener('click', () => setPlaying(!state.playing));
  $$('.speed-btn').forEach((b) => b.addEventListener('click', () => setSpeed(Number(b.dataset.speed))));
  $('#csvBtn').addEventListener('click', exportCSV);
  $('#snapBtn').addEventListener('click', snapshotView);
  $('#helpBtn').addEventListener('click', () => { el.helpModal.classList.add('open'); });
  $$('[data-close="help"]').forEach((b) => b.addEventListener('click', () => el.helpModal.classList.remove('open')));

  document.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); setPlaying(!state.playing); }
    else if (['1', '2', '4', '8'].includes(e.key)) setSpeed(Number(e.key));
    else if (e.key.toLowerCase() === 'h') el.helpModal.classList.toggle('open');
    else if (e.key === 'Escape') {
      closeCassetteModal();
      closeSaveLineModal();
      closeAgroModal();
      el.helpModal.classList.remove('open');
      hidePartDossier();
    }
  });

  // Chart synchronized crosshair
  $$('.chart-wrap').forEach((wrap) => {
    wrap.addEventListener('pointermove', (e) => {
      const rect = wrap.getBoundingClientRect();
      const padL = 30, padR = 8;
      viewState.chartHoverFrac = clamp((e.clientX - rect.left - padL) / Math.max(1, rect.width - padL - padR), 0, 1);
      drawCharts(el.chart1, el.chart2, el.chart3);
    });
    wrap.addEventListener('pointerleave', () => {
      viewState.chartHoverFrac = null;
      drawCharts(el.chart1, el.chart2, el.chart3);
    });
  });

  // Stage pointer / wheel interaction
  el.stage.addEventListener('wheel', (e) => {
    if (e.target.closest('.view-tools,.hud')) return;
    const dish = activeDish();
    if (!dish) return;
    e.preventDefault();
    const pos = eventPos(e);
    const factor = Math.exp(-e.deltaY * 0.00125);
    const newZoom = clamp(dish.camera.zoom * factor, 1, 3.6);
    if (newZoom <= 1.01) { resetCamera(); return; }
    const scale = viewState.baseScale * newZoom;
    dish.camera.zoom = newZoom;
    dish.camera.panX = pos.sx - viewState.stageW / 2 - (pos.wx - WORLD.cx) * scale;
    dish.camera.panY = pos.sy - viewState.stageH / 2 - (pos.wy - WORLD.cy) * scale;
    el.stage.style.cursor = 'grab';
    updateHUD(true);
  }, { passive: false });

  el.stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.view-tools,.hud')) return;
    const dish = activeDish();
    if (!dish) return;
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, panX: dish.camera.panX, panY: dish.camera.panY, moved: false };
    try { el.stage.setPointerCapture(e.pointerId); } catch {}
    if (dish.camera.zoom > 1) el.stage.style.cursor = 'grabbing';
  });

  el.stage.addEventListener('pointermove', (e) => {
    const dish = activeDish();
    const pos = eventPos(e);
    mouse = { ...pos, inside: true };
    if (drag && dish) {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      if (dish.camera.zoom > 1) {
        dish.camera.panX = drag.panX + dx;
        dish.camera.panY = drag.panY + dy;
        el.tooltip.classList.remove('show');
        return;
      }
    }
    updateTooltipAtLast();
  });

  const endDrag = (e) => {
    if (!drag) return;
    const dish = activeDish();
    const d = drag;
    drag = null;
    el.stage.style.cursor = dish && dish.camera.zoom > 1 ? 'grab' : 'crosshair';
    if (!d.moved && dish) {
      const pos = eventPos(e);
      const cell = cellAtWorld(pos.wx, pos.wy);
      dish.selectedId = cell ? cell.id : null;
      updateInspector(true);
    }
    try { el.stage.releasePointerCapture(e.pointerId); } catch {}
  };
  el.stage.addEventListener('pointerup', endDrag);
  el.stage.addEventListener('pointercancel', endDrag);
  el.stage.addEventListener('pointerleave', () => {
    if (drag) return;
    const dish = activeDish();
    if (dish) dish.hoveredId = null;
    mouse = null;
    el.tooltip.classList.remove('show');
  });
  el.stage.addEventListener('dblclick', resetCamera);

  const onResize = () => {
    resizeScene(el.stage, el.scene);
    renderScene(sctx);
    drawCharts(el.chart1, el.chart2, el.chart3);
  };
  window.addEventListener('resize', onResize);
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(el.stage);
}

function loop(ts) {
  requestAnimationFrame(loop);
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.12, (ts - lastTs) / 1000);
  lastTs = ts;
  simulate(dt);
  renderScene(sctx);
  if (ts - lastHud > 160) updateHUD();
  if (ts - lastInspector > 220) updateInspector();
  if (ts - lastChart > 180) {
    drawCharts(el.chart1, el.chart2, el.chart3);
    lastChart = ts;
  }
}

function boot() {
  state.onEvent = renderEvents;

  // Restore theme
  let savedTheme = 'standard-light';
  try { savedTheme = localStorage.getItem('cellscope_theme') || 'standard-light'; } catch {}
  state.theme = THEMES.some((t) => t.id === savedTheme) ? savedTheme : 'standard-light';
  document.documentElement.setAttribute('data-theme', state.theme);
  el.themeSelect.value = state.theme;

  // Initial builder config
  state.builder.kingdom = 'animal';
  state.builder.baseId = 'hela';
  state.builder.plantForm = 'protoplast';
  state.builder.mode = 'stable';
  state.builder.edits = defaultEdits('hela');
  state.builder.constructs = [newConstruct('CMV', ['EGFP'], 2, 'P2A')];

  // Create initial dish A1 and inoculate HeLa
  const d1 = createDish('培养皿 A1');
  state.dishes = [d1];
  state.activeDishId = d1.id;

  setKingdom('animal');
  renderAdditiveTabs();
  renderAdditiveGrid();
  renderPresets();
  bindEvents();
  loadServerData();

  initRenderAssets();
  resizeScene(el.stage, el.scene);
  inoculateIntoDish(d1, { reset: true });
  renderDishBar();
  renderEvents();
  updateHUD(true);
  updateInspector(true);
  drawCharts(el.chart1, el.chart2, el.chart3);
  setPlaying(true);
  setSpeed(1);
  requestAnimationFrame(loop);
}

boot();
