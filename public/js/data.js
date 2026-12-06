/* 常量、工具函数与合成生物学档案目录数据 */

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const pad2 = (n) => String(n).padStart(2, '0');
export const fmt = (v, d = 1) => Number(v).toFixed(d);

export const WORLD = { w: 400, h: 300, cx: 200, cy: 150, R: 138 };
export const MAX_CELLS = 180;
export const INITIAL_CELLS = 10;
export const HOURS_PER_SEC = 0.5;
export const START_HOUR = 8;

export const PHASES = ['G1', 'S', 'G2', 'M'];
export const PHASE_FRAC = { G1: 0.42, S: 0.31, G2: 0.15, M: 0.12 };
export const PHASE_LABEL = {
  G1: 'G1 · 生长期',
  S: 'S · DNA 合成',
  G2: 'G2 · 分裂准备',
  M: 'M · 分裂期'
};
export const PHASE_COLOR = {
  G1: '#2563eb',
  S: '#0891b2',
  G2: '#6366f1',
  M: '#d97706'
};

export const THEMES = [
  { id: 'standard-light', name: 'Standard Light', short: '标准浅色' },
  { id: 'standard-dark',  name: 'Standard Dark',  short: '标准深色' },
  { id: 'solarized-light', name: 'Solarized Light', short: 'Solarized 浅' },
  { id: 'solarized-dark',  name: 'Solarized Dark',  short: 'Solarized 深' }
];

export const KINGDOM_META = {
  animal:     { id: 'animal',     label: '动物细胞', short: '动物', defaultTemp: 37, defaultSalt: 150, medium: 'DMEM + 10% FBS' },
  plant:      { id: 'plant',      label: '植物细胞', short: '植物', defaultTemp: 24, defaultSalt: 90,  medium: 'MS 培养基 + 3% 蔗糖' },
  prokaryote: { id: 'prokaryote', label: '原核细胞', short: '原核', defaultTemp: 37, defaultSalt: 170, medium: 'LB 液体培养基' }
};

export const LINE_PALETTE = [
  '#2563eb', '#0d9488', '#d97706', '#9333ea', '#dc2626', '#0284c7'
];

export const FG = { n: 64, m: 44 };
export const FIELD_SPECS = {
  il6: { D: 780, decay: 0.42 },
  wnt: { D: 620, decay: 0.48 },
  ahl: { D: 940, decay: 0.28 }
};

export function fmtElapsed(t) {
  const total = Math.max(0, Math.round(t * 60));
  return `T+${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

export function fmtAbsolute(t) {
  const total = Math.round((START_HOUR + t) * 60);
  const day = 1 + Math.floor(total / 1440);
  const mins = ((total % 1440) + 1440) % 1440;
  return `第 ${day} 天 · ${pad2(Math.floor(mins / 60))}:${pad2(mins % 60)}`;
}

export function fmtEvent(t) {
  const m = Math.round(t * 60);
  return `+${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

export function hostScopeLabel(hosts) {
  if (!hosts || hosts.length === 3) return '三类通用';
  return hosts.map((k) => KINGDOM_META[k]?.short || k).join(' / ') + '适用';
}

export function isCompatibleWithHost(part, kingdom) {
  if (!part || !part.hosts) return true;
  return part.hosts.includes(kingdom);
}

/* ── 宿主细胞系（动物 / 植物[高等+低等] / 原核） ────────────────── */
export const CELL_TYPES = {
  /* 动物细胞 */
  hela: {
    id: 'hela', kingdom: 'animal', name: 'HeLa', sub: '人宫颈癌细胞', short: 'HeLa',
    doubling: 14, radius: 11.2, adherent: true, contact: 0.16, optTemp: 37, optSalt: 150,
    metabolism: 1.15, glycolysis: 1.55, apoptosis: 1.0,
    genotype: 'p53⁻/⁻ · Rb⁻/⁻', maxDiv: 1e9,
    defaultEdits: { p53: true, rb: true, pten: false, htert: true, bax: false },
    desc: '快速增殖的上皮样永生化细胞系，接触抑制弱，适合作为动物细胞报告基因与信号通路研究底盘。'
  },
  hek: {
    id: 'hek', kingdom: 'animal', name: 'HEK293T', sub: '人胚肾工程细胞', short: 'HEK293T',
    doubling: 13, radius: 11.4, adherent: true, contact: 0.34, optTemp: 37, optSalt: 150,
    metabolism: 1.05, glycolysis: 1.2, apoptosis: 1.0,
    genotype: 'SV40 T · 高转染率', maxDiv: 1e9,
    defaultEdits: { p53: true, rb: true, pten: false, htert: true, bax: false },
    desc: '高转染效率的哺乳动物工程底盘，适合构建多基因串联开关、瞬时表达与旁分泌线路。'
  },
  ipsc: {
    id: 'ipsc', kingdom: 'animal', name: 'hiPSC', sub: '人诱导多能干细胞', short: 'hiPSC',
    doubling: 22, radius: 10.4, adherent: true, contact: 0.92, optTemp: 37, optSalt: 150,
    metabolism: 0.78, glycolysis: 1.8, apoptosis: 1.35, colony: true,
    genotype: 'Oct4⁺ · 多能干性', maxDiv: 1e9,
    defaultEdits: { p53: false, rb: false, pten: false, htert: true, bax: false },
    desc: '贴壁致密克隆生长的多能干细胞，核质比高，对凋亡与营养波动高度敏感。'
  },
  fibro: {
    id: 'fibro', kingdom: 'animal', name: '成纤维细胞', sub: '原代人真皮成纤维', short: 'Fibroblast',
    doubling: 26, radius: 12.6, adherent: true, contact: 0.95, optTemp: 37, optSalt: 150,
    metabolism: 0.72, glycolysis: 0.9, apoptosis: 1.15,
    genotype: '原代 · 有限传代', maxDiv: 45,
    defaultEdits: { p53: false, rb: false, pten: false, htert: false, bax: false },
    desc: '梭形极化铺展的原代细胞，具有强接触抑制与端粒限制，适合观察衰老与周期检查点。'
  },
  cho: {
    id: 'cho', kingdom: 'animal', name: 'CHO-K1', sub: '中国仓鼠卵巢细胞', short: 'CHO-K1',
    doubling: 17, radius: 11.5, adherent: false, contact: 0.02, optTemp: 37, optSalt: 150,
    metabolism: 1.0, glycolysis: 1.25, apoptosis: 0.95,
    genotype: '悬浮 · 蛋白表达', maxDiv: 1e9,
    defaultEdits: { p53: true, rb: false, pten: false, htert: true, bax: false },
    desc: '生物制药核心悬浮哺乳动物宿主，球形悬游，适合群体感应、营养依赖与蛋白表达筛选。'
  },
  jurkat: {
    id: 'jurkat', kingdom: 'animal', name: 'Jurkat', sub: '人 T 淋巴细胞', short: 'Jurkat',
    doubling: 18, radius: 9.6, adherent: false, contact: 0.02, optTemp: 37, optSalt: 150,
    metabolism: 0.9, glycolysis: 1.45, apoptosis: 1.25,
    genotype: 'T 细胞 · 免疫响应', maxDiv: 1e9,
    defaultEdits: { p53: true, rb: false, pten: false, htert: true, bax: false },
    desc: '悬浮免疫 T 细胞系，对 TNF-α 炎症与 IL-6 信号高度敏感，适合免疫共培养研究。'
  },

  /* 植物细胞（高等植物 + 低等植物） */
  tobacco: {
    id: 'tobacco', kingdom: 'plant', plantTier: 'higher', name: '烟草 BY-2', sub: '高等植物 · 模式细胞系', short: 'BY-2',
    doubling: 18, radius: 12.2, adherent: true, contact: 0.30, optTemp: 25, optSalt: 100,
    metabolism: 0.85, glycolysis: 1.0, apoptosis: 0.85, hasWallByDefault: true,
    genotype: '双子叶 · 烟草属', maxDiv: 1e9,
    defaultEdits: { pds: false, ein2: false, abi1: false, wox5: false, chit: false },
    desc: '植物细胞生物学经典高等植物模式系；去壁后呈球形原生质体分散培养，留壁可诱导形成愈伤组织。'
  },
  arabidopsis: {
    id: 'arabidopsis', kingdom: 'plant', plantTier: 'higher', name: '拟南芥 Col-0', sub: '高等植物 · 双子叶模式', short: 'Col-0',
    doubling: 21, radius: 11.4, adherent: true, contact: 0.35, optTemp: 23, optSalt: 95,
    metabolism: 0.80, glycolysis: 0.95, apoptosis: 0.90, hasWallByDefault: true, photosynthetic: true,
    genotype: '双子叶 · 含叶绿体', maxDiv: 1e9,
    defaultEdits: { pds: false, ein2: false, abi1: false, wox5: false, chit: false },
    desc: '基因组测序完整的双子叶高等植物，含可见叶绿体；支持去壁制备原生质体或留壁培养愈伤组织，并支持农杆菌转化。'
  },
  rice: {
    id: 'rice', kingdom: 'plant', plantTier: 'higher', name: '水稻胚性细胞', sub: '高等植物 · 单子叶作物', short: 'Oryza',
    doubling: 22, radius: 11.8, adherent: true, contact: 0.32, optTemp: 26, optSalt: 110,
    metabolism: 0.88, glycolysis: 1.05, apoptosis: 0.82, hasWallByDefault: true,
    genotype: '单子叶 · 愈伤/原生质体', maxDiv: 1e9,
    defaultEdits: { pds: false, ein2: false, abi1: false, wox5: false, chit: false },
    desc: '重要单子叶禾本科作物细胞，对生长素 2,4-D 响应敏锐，可去壁培养原生质体或留壁诱导胚性愈伤。'
  },
  chlamy: {
    id: 'chlamy', kingdom: 'plant', plantTier: 'lower', name: '衣藻', sub: '低等植物 · 单细胞绿藻', short: 'Chlamy',
    doubling: 11, radius: 8.6, adherent: false, contact: 0.04, optTemp: 24, optSalt: 80,
    metabolism: 0.92, glycolysis: 0.85, apoptosis: 0.90, photosynthetic: true, flagellated: true,
    genotype: '低等绿藻 · 光合游动', maxDiv: 1e9,
    defaultEdits: { pds: false, ein2: false, abi1: false, wox5: false, chit: false },
    desc: '低等单细胞真核绿藻（Chlamydomonas reinhardtii），具双鞭毛游动与杯状叶绿体，蓝光可增强其光合 ATP 代谢。'
  },
  moss: {
    id: 'moss', kingdom: 'plant', plantTier: 'lower', name: '小立碗藓', sub: '低等植物 · 苔藓模式', short: 'Physcomitrium',
    doubling: 19, radius: 10.6, adherent: true, contact: 0.28, optTemp: 22, optSalt: 85,
    metabolism: 0.76, glycolysis: 0.88, apoptosis: 0.82, photosynthetic: true,
    genotype: '低等苔藓 · 高同源重组', maxDiv: 1e9,
    defaultEdits: { pds: false, ein2: false, abi1: false, wox5: false, chit: false },
    desc: '低等苔藓植物原丝体细胞，同源重组靶向编辑效率极高，适应较低温度且耐受微酸环境。'
  },

  /* 原核细胞 */
  ecoli: {
    id: 'ecoli', kingdom: 'prokaryote', name: '大肠杆菌', sub: '原核 · E. coli BL21/DH5α', short: 'E. coli',
    doubling: 4.5, radius: 6.4, adherent: false, contact: 0.03, optTemp: 37, optSalt: 170,
    metabolism: 1.35, glycolysis: 1.4, apoptosis: 0.85, morph: 'rod',
    genotype: '革兰氏阴性 · 杆状', maxDiv: 1e9,
    defaultEdits: { recA: true, endA: true, lon: false, relA: false },
    desc: '合成生物学核心原核底盘，杆状二分裂增殖迅速，无核膜结构，兼容 T7/Plac/PBAD 与各类抗性及 DAP 营养依赖模块。'
  },
  agrobacterium: {
    id: 'agrobacterium', kingdom: 'prokaryote', name: '根癌农杆菌', sub: '原核 · GV3101 (Ti 载体)', short: 'Agro GV3101',
    doubling: 6.5, radius: 6.2, adherent: false, contact: 0.04, optTemp: 28, optSalt: 130,
    metabolism: 1.05, glycolysis: 1.0, apoptosis: 0.85, morph: 'short-rod', isAgro: true,
    genotype: 'Ti 质粒 · 植物转染载体', maxDiv: 1e9,
    defaultEdits: { recA: true, endA: false, lon: false, relA: false },
    desc: '植物基因工程核心载体细菌，最适 28°C。可组装植物表达盒制成 T-DNA 工程质粒，并直接用于转化植物细胞。'
  },
  bsubtilis: {
    id: 'bsubtilis', kingdom: 'prokaryote', name: '枯草芽孢杆菌', sub: '原核 · B. subtilis 168', short: 'B. subtilis',
    doubling: 5.5, radius: 6.8, adherent: false, contact: 0.03, optTemp: 35, optSalt: 180,
    metabolism: 1.20, glycolysis: 1.15, apoptosis: 0.72, morph: 'long-rod',
    genotype: '革兰氏阳性 · 耐逆分泌', maxDiv: 1e9,
    defaultEdits: { recA: false, endA: false, lon: false, relA: false },
    desc: '革兰氏阳性工业分泌底盘，长杆状，对热激、高盐渗透压及营养缺乏具较强耐受性。'
  },
  cyano: {
    id: 'cyano', kingdom: 'prokaryote', name: '集胞藻蓝细菌', sub: '原核 · Synechocystis', short: 'Synechocystis',
    doubling: 8.5, radius: 6.0, adherent: false, contact: 0.04, optTemp: 30, optSalt: 140,
    metabolism: 0.85, glycolysis: 0.7, apoptosis: 0.80, morph: 'coccus', photosynthetic: true,
    genotype: '光合原核 · 蓝细菌', maxDiv: 1e9,
    defaultEdits: { recA: false, endA: false, lon: false, relA: false },
    desc: '球状光合原核蓝细菌，可利用 470 nm 蓝光提升胞内 ATP 水平，降低对葡萄糖碳源的依赖。'
  }
};

export const CELL_ORDER_BY_KINGDOM = {
  animal: ['hela', 'hek', 'ipsc', 'fibro', 'cho', 'jurkat'],
  plant: ['tobacco', 'arabidopsis', 'rice', 'chlamy', 'moss'],
  prokaryote: ['ecoli', 'agrobacterium', 'bsubtilis', 'cyano']
};

export const CELL_ORDER = [
  ...CELL_ORDER_BY_KINGDOM.animal,
  ...CELL_ORDER_BY_KINGDOM.plant,
  ...CELL_ORDER_BY_KINGDOM.prokaryote
];

/* ── 启动子档案目录（含完整右键技术档案：功能、特性、主要用途、来源） ── */
export const PROMOTERS = {
  /* 三类通用组成型启动子（强 / 普通 / 弱） */
  P_STRONG: {
    name: 'pConst-S', label: '通用强组成型启动子', base: 1.26, family: '强组成型', constitutive: 'strong',
    hosts: ['animal', 'plant', 'prokaryote'], color: '#ea580c',
    fn: '在动物、植物与原核细胞中均持续驱动高强度的组成型转录，无须任何外部诱导物。',
    traits: '转录活性极强（1.26×），荧光报告与目的蛋白积累迅速，多拷贝高表达时具有一定代谢负荷。',
    usage: '强效荧光标记、高产重组蛋白表达、跨界穿梭载体的高水平驱动对照。',
    origin: '融合真核核心增强元件与原核共识 -35/-10 σ70 高亲和盒的人工跨界强组成型启动子。'
  },
  P_MED: {
    name: 'pConst-M', label: '通用普通组成型启动子', base: 0.78, family: '普通组成型', constitutive: 'medium',
    hosts: ['animal', 'plant', 'prokaryote'], color: '#d97706',
    fn: '在三类细胞底盘中提供稳定、均衡的中等强度持续表达，兼顾信号强度与细胞健康度。',
    traits: '转录强度适中（0.78×），细胞间波动小、长期传代不易沉默，几乎不引起额外代谢应激。',
    usage: '常规荧光示踪、合成线路调控蛋白（如 rtTA、LuxR）及代谢酶系的稳态供给。',
    origin: '基于管家基因核心启动子基序与标准中等强度核糖体招募区设计的通用组成型元件。'
  },
  P_WEAK: {
    name: 'pConst-W', label: '通用弱组成型启动子', base: 0.34, family: '弱组成型', constitutive: 'weak',
    hosts: ['animal', 'plant', 'prokaryote'], color: '#b45309',
    fn: '以温和、低本底负荷的方式维持目的基因低水平持续转录。',
    traits: '转录强度温和（0.34×），最大限度节约宿主 ATP 与翻译资源，避免过表达毒性。',
    usage: '驱动高活性抗性筛选标记、敏感转录因子、膜通道蛋白或低水平背景参考荧光。',
    origin: '人工削弱型最小核心 TATA / Pribnow 盒通用弱组成型启动子。'
  },

  /* 通用环境与传感启动子（三类共用） */
  HSP70: {
    name: 'HSP70', label: '热激启动子', base: 0.03, family: '温控 · 热激', sensor: 'heat',
    hosts: ['animal', 'plant', 'prokaryote'], color: '#dc2626',
    fn: '感应环境温度升高并迅速启动下游基因转录，在高于宿主最适培养温度约 3.5–5°C 以上时强效激活。',
    traits: '本底泄漏极低、诱导倍数高（可达 40–100 倍）、撤除热刺激后随温度回落快速关闭，动物/植物/原核系统均有高度保守的热激元件。',
    usage: '用于温度可控的条件表达、毒性蛋白或安全开关定时触发、热休克应激荧光报告及跨物种温控线路。',
    origin: '保守热休克蛋白基因家族启动子（真核 HSPA1A/HSP18.2 HSE 元件与原核 σ32 groE 热激调控元件融合模型）。'
  },
  CSPA: {
    name: 'CspA', label: '冷激启动子', base: 0.03, family: '温控 · 冷激', sensor: 'cold',
    hosts: ['animal', 'plant', 'prokaryote'], color: '#0284c7',
    fn: '在培养温度显著低于宿主最适温（约低 6°C 以上）时被激活，驱动冷适应状态下的目的基因高表达。',
    traits: '低温下 mRNA 稳定性显著增强、无须添加化学诱导剂、避免高温热应激导致的蛋白错误折叠，可与热激启动子组成双温区逻辑门。',
    usage: '低温可溶性蛋白表达、冷应激监测、低温保存诱导保护蛋白及生物安全低温触发器。',
    origin: '大肠杆菌冷休克蛋白基因 cspA 启动子与真核冷诱导 RNA 结合蛋白 CIRBP/COR15A 低温应答元件。'
  },
  LIGHT: {
    name: 'pLight', label: '蓝光光控启动子', base: 0.03, family: '光控型', sensor: 'light',
    hosts: ['animal', 'plant', 'prokaryote'], color: '#2563eb',
    fn: '在 470 nm 蓝光照射下发生光敏二聚化并招募转录机器，精确开启下游基因表达。',
    traits: '时空分辨率高、完全无化学残留、开/关可逆响应快，跨原核与真核底盘均可构建光遗传模块。',
    usage: '光控细胞增殖、光诱导基因开关、空间图案化表达及非侵入式实时动态调控。',
    origin: '基于 LOV2/EL222 或 CRY2–CIB1 光敏蛋白结构域构建的合成光控转录系统。'
  },
  LUX: {
    name: 'pLux', label: 'LuxR/AHL 群体感应', base: 0.02, family: '群体感应', sensor: 'lux',
    hosts: ['animal', 'plant', 'prokaryote'], color: '#16a34a',
    fn: '与胞内受体 LuxR 协同感应微环境中扩散的小分子信号 AHL，当群体密度达到阈值后爆发式激活表达。',
    traits: '需配合 LuxR 受体共同使用；典型正反馈 S 型阈值开关，天然连接单细胞状态与群体密度。',
    usage: '构建群体密度自限控制、跨细胞系群体通讯网络及自同步荧光振荡器。',
    origin: '海洋发光菌费氏弧菌（Vibrio fischeri）lux 操纵子调控区及跨界优化合成盒。'
  },
  OSMO: {
    name: 'pOsmo', label: '高渗盐应答启动子', base: 0.03, family: '传感 · 渗透压', sensor: 'osmo',
    hosts: ['animal', 'plant', 'prokaryote'], color: '#0891b2',
    fn: '监测培养基 NaCl 盐浓度与渗透压升高（高于宿主等渗基线），按渗透胁迫强度分级激活转录。',
    traits: '对高渗环境响应灵敏，常与渗透保护酶（BetA/SOS1）串联构成负反馈抗盐稳态回路。',
    usage: '高盐胁迫传感、盐诱导蛋白生产及渗透压自适应工程菌/耐盐细胞构建。',
    origin: '综合细菌 proU/ompC 高渗调控元件与真核 TonEBP/ORE 渗透应答元件设计。'
  },

  /* 动物细胞特有启动子 */
  CMV: {
    name: 'CMV', label: 'CMV 动物强组成型', base: 1.06, family: '强组成型', constitutive: 'strong',
    hosts: ['animal'], color: '#d97706',
    fn: '在大多数哺乳动物细胞中持续驱动高水平组成型转录。',
    traits: '转录起始活性极强、适用细胞系广，但在部分干细胞长期传代中可能出现轻度甲基化沉默。',
    usage: '哺乳动物瞬时高表达、荧光报告对照、调控因子（如 rtTA、LuxR）的稳态供给。',
    origin: '人巨细胞病毒（Human Cytomegalovirus）主要即刻早期基因增强子/启动子区。'
  },
  CAG: {
    name: 'CAG', label: 'CAG 动物超强组成型', base: 1.22, family: '强组成型', constitutive: 'strong',
    hosts: ['animal'], color: '#ea580c',
    fn: '在贴壁、悬浮及干细胞系中均提供超高且持久稳定的组成型表达。',
    traits: '融合 CMV 增强子与鸡 β-actin 核心启动子，抗表观遗传沉默能力优于单纯 CMV。',
    usage: 'hiPSC 与原代细胞稳定株构建、多基因串联表达盒（2A 链）的高效驱动。',
    origin: '人工杂合启动子（CMV early enhancer + chicken β-actin promoter + rabbit β-globin splice acceptor）。'
  },
  EF1A: {
    name: 'EF1α', label: 'EF1α 动物普通组成型', base: 0.80, family: '普通组成型', constitutive: 'medium',
    hosts: ['animal'], color: '#ca8a04',
    fn: '提供中等且极其平稳的持续转录活性，代谢负荷适中。',
    traits: '生理内源型启动子，细胞间表达波动小，在干细胞与免疫 T 细胞中稳定性极佳。',
    usage: '抗性筛选基因（PuroR/NeoR）与常规荧光报告的稳定驱动、长期传代细胞系构建。',
    origin: '人真核翻译延伸因子 1α（EEF1A1）基因内源启动子。'
  },
  PGK: {
    name: 'PGK', label: 'PGK 动物弱组成型', base: 0.36, family: '弱组成型', constitutive: 'weak',
    hosts: ['animal'], color: '#b45309',
    fn: '以温和、低代谢负担的方式维持目的基因低水平持续表达。',
    traits: '避免过表达毒性，不会显著消耗细胞 ATP 与核糖体资源。',
    usage: '驱动敏感转录因子、抗性筛选标记或基因功能挽救实验。',
    origin: '小鼠/人磷酸甘油酸激酶 1（PGK1）管家基因启动子。'
  },
  TRE3G: {
    name: 'TRE3G', label: 'Tet-On 应答元件', base: 0.02, family: '化学诱导型', sensor: 'dox',
    hosts: ['animal'], color: '#f97316',
    fn: '在反式激活因子 rtTA 与多西环素（Dox）共同存在时强力开启转录。',
    traits: '第三代四环素应答元件，无 Dox 时本底极低；加入 Dox 后快速开启，换液洗脱后可关闭。',
    usage: '哺乳动物可逆基因开关、诱导表达促凋亡蛋白/周期蛋白或条件性基因敲回。',
    origin: '大肠杆菌 Tn10 四环素操纵子（tetO）七联重复序列融合最小 CMV 核心启动子。'
  },
  NFKB: {
    name: 'NF-κB', label: 'NF-κB 炎症应答', base: 0.03, family: '通路传感型', sensor: 'nfkb',
    hosts: ['animal'], color: '#e11d48',
    fn: '特异性感应 TNF-α 炎症刺激及胞内损伤炎症信号，驱动下游报告或反馈基因。',
    traits: '动态响应经典 NF-κB 核转位通路，可实时定量反映细胞炎症状态。',
    usage: '炎症生物传感器、免疫细胞（如 Jurkat）激活监测及自调节抗炎线路。',
    origin: '多拷贝 κB 结合基序（5×κB）串联最小真核启动子构建。'
  },
  STAT3: {
    name: 'STAT3', label: 'STAT3 旁分泌传感', base: 0.03, family: '通路传感型', sensor: 'stat3',
    hosts: ['animal'], color: '#0d9488',
    fn: '响应微环境中 IL-6 细胞因子激活的 JAK–STAT3 信号通路。',
    traits: '高灵敏度捕获邻近分泌细胞释放的 IL-6 扩散梯度，支持多细胞系混养通讯。',
    usage: '构建双细胞系旁分泌“发送者–接收者”通讯体系与空间梯度成像。',
    origin: '急性期应答元件（APRE / 4×M67 SIE）STAT3 结合基序。'
  },
  WNT: {
    name: 'TCF/LEF', label: 'Wnt 应答元件', base: 0.03, family: '通路传感型', sensor: 'wnt',
    hosts: ['animal'], color: '#7c3aed',
    fn: '响应局部 Wnt-3a 配体诱导的 β-catenin 核积累并激活转录。',
    traits: '典型发育形态发生素传感器，可与 Wnt-3a 分泌株混养观察近距增殖信号。',
    usage: '干细胞微环境模拟、发育梯度报告及组织形态发生研究。',
    origin: 'TOPFlash 7×TCF/LEF 共识结合序列融合最小启动子。'
  },
  NOTCH: {
    name: 'CSL', label: 'Notch 接触传感', base: 0.03, family: '接触传感型', sensor: 'notch',
    hosts: ['animal'], color: '#ca8a04',
    fn: '仅当本细胞直接接触表面表达 DLL1 配体的相邻细胞时被 Notch 胞内域激活。',
    traits: '严格接触依赖、无扩散模糊边界，适合在混养体系中标识两类细胞的接触界面。',
    usage: '侧向抑制图案形成、细胞间直接接触边界荧光标记。',
    origin: '哺乳动物 Notch 下游转录因子 CSL/RBPJκ 结合响应元件。'
  },
  HRE: {
    name: 'HRE', label: '缺氧应答元件', base: 0.03, family: '环境传感型', sensor: 'hre',
    hosts: ['animal'], color: '#0284c7',
    fn: '当培养箱溶解氧降至 8% 以下时，由稳定化的 HIF-1α 转录因子强力激活。',
    traits: '对低氧微环境响应清晰，复氧后 HIF-1α 降解使表达迅速回落。',
    usage: '肿瘤低氧核心模拟、缺氧诱导抗凋亡或荧光监测线路。',
    origin: '人 VEGF / EPO 基因缺氧应答元件（5×HRE 串联序列）。'
  },
  P53RE: {
    name: 'p53RE', label: 'p53 DNA损伤应答', base: 0.03, family: '应激传感型', sensor: 'p53',
    hosts: ['animal'], color: '#be123c',
    fn: '在 UV-C 脉冲或基因组损伤后由功能型 p53 激活；在 p53 缺失细胞中反应微弱。',
    traits: '高度依赖宿主 p53 状态，可用于直观验证 p53 敲除或外源 p53 挽救效果。',
    usage: 'DNA 损伤生物传感器、基因毒性评估及损伤触发安全开关。',
    origin: '人 p21/CDKN1A 启动子区 p53 共识结合元件。'
  },

  /* 植物细胞特有启动子 */
  CAMV35S: {
    name: 'CaMV 35S', label: '35S 植物强组成型', base: 1.18, family: '强组成型', constitutive: 'strong',
    hosts: ['plant'], color: '#15803d',
    fn: '在双子叶与多数植物细胞中持续驱动超高水平的组成型外源基因表达。',
    traits: '植物基因工程最经典的强启动子，无论在原生质体还是愈伤组织中均表现强劲，常用于农杆菌 T-DNA 载体。',
    usage: '植物荧光报告、抗性筛选（KanR/HygR/Bar）及农杆菌介导转化标准驱动元件。',
    origin: '花椰菜花叶病毒（Cauliflower Mosaic Virus）35S RNA 转录启动子。'
  },
  UBI: {
    name: 'ZmUbi', label: '泛素植物普通组成型', base: 0.82, family: '普通组成型', constitutive: 'medium',
    hosts: ['plant'], color: '#0f766e',
    fn: '在单子叶（如水稻）及双子叶植物中提供极稳定、低沉默率的组成型表达。',
    traits: '在单子叶作物中的稳定性优于 CaMV 35S，适合愈伤组织长期继代培养。',
    usage: '单子叶作物转化、耐盐/激素代谢基因稳定表达与原生质体瞬时分析。',
    origin: '玉米多聚泛素基因（Zea mays Ubi-1）启动子及第一内含子增强区。'
  },
  PNOS: {
    name: 'pNOS', label: '胭脂碱合酶植物弱组成型', base: 0.36, family: '弱组成型', constitutive: 'weak',
    hosts: ['plant'], color: '#65a30d',
    fn: '在植物原生质体与愈伤组织中提供温和、稳定的低水平组成型表达。',
    traits: '农杆菌 T-DNA 天然植物表达启动子，代谢负担极小，不会干扰目的基因邻近启动子。',
    usage: '植物抗性筛选基因（KanR/Bar/HygR）温和驱动及低背景植物转基因构建。',
    origin: '根癌农杆菌（Agrobacterium tumefaciens）Ti 质粒胭脂碱合酶基因（nos）启动子。'
  },
  RBCS: {
    name: 'rbcS', label: '光合光诱导启动子', base: 0.10, family: '植物光控型', sensor: 'light_plant',
    hosts: ['plant'], color: '#059669',
    fn: '受光照（开启 470 nm 光照刺激）显著增强的光合组织特异启动子，暗培养下保持低本底。',
    traits: '与植物叶绿体发育及光合活性高度协同，在拟南芥、衣藻与苔藓中响应尤为显著。',
    usage: '光控光合代谢增强、植物生物反应器光依赖表达。',
    origin: '核酮糖-1,5-二磷酸羧化酶/加氧酶小亚基（RuBisCO small subunit）基因启动子。'
  },
  DR5: {
    name: 'DR5', label: '生长素应答启动子', base: 0.03, family: '植物激素传感', sensor: 'auxin',
    hosts: ['plant'], color: '#d97706',
    fn: '高度特异性响应培养基中外源生长素（2,4-D / IAA）浓度并激活下游基因。',
    traits: '人工合成的 7 串联生长素响应元件（AuxRE），动态范围宽、灵敏度极高。',
    usage: '实时监测植物细胞生长素信号、愈伤组织诱导期调控及激素驱动表达。',
    origin: '基于大豆 GH3 基因 AuxRE 序列人工优化的 DR5 合成启动子。'
  },
  TCSN: {
    name: 'TCSn', label: '细胞分裂素应答', base: 0.03, family: '植物激素传感', sensor: 'cytokinin',
    hosts: ['plant'], color: '#0d9488',
    fn: '特异性感应培养基中的细胞分裂素（6-BA），报告植物分裂素信号活性。',
    traits: '第二代双组分输出传感器，本底干净，可与 DR5 组合实现双激素比例检测。',
    usage: '愈伤组织激素配比优化、植物细胞分裂与延衰通路监测。',
    origin: '基于拟南芥 B 型 ARR 转录因子结合位点设计的合成传感器 TCSnew。'
  },
  RD29A: {
    name: 'RD29A', label: '盐旱/ABA 应答', base: 0.03, family: '植物逆境传感', sensor: 'aba_salt',
    hosts: ['plant'], color: '#b45309',
    fn: '响应高盐渗透胁迫与植物逆境激素脱落酸（ABA），迅速诱导抗逆保护基因表达。',
    traits: '同时含 DRE（高渗）与 ABRE（ABA）顺式作用元件，避免正常生长时的能量浪费。',
    usage: '构建逆境诱导耐盐植物（串联 SOS1/BetA）及胁迫预警荧光报告株。',
    origin: '拟南芥干旱与高盐诱导基因 RD29A（COR78）内源启动子。'
  },

  /* 原核细胞特有启动子 */
  PT7: {
    name: 'PT7', label: 'T7 原核强组成型', base: 1.30, family: '强组成型', constitutive: 'strong',
    hosts: ['prokaryote'], color: '#7c3aed',
    fn: '在原核底盘中实现极高速率的持续 mRNA 转录，可使外源荧光蛋白快速达到高亮度。',
    traits: '转录强度极高，需注意多拷贝串联时带来的原核代谢负荷与 ATP 消耗。',
    usage: '大肠杆菌等原核底盘高产荧光蛋白、酶制剂及代谢通路过表达。',
    origin: 'T7 噬菌体强启动子组成型表达模块（BL21 表达系统核心元件）。'
  },
  J23100: {
    name: 'J23100', label: 'Anderson 原核普通组成型', base: 0.84, family: '普通组成型', constitutive: 'medium',
    hosts: ['prokaryote'], color: '#4f46e5',
    fn: '在各类革兰氏阴性与阳性细菌中均稳定运行的标准中等组成型启动子。',
    traits: '来自 iGEM 标准生物元件库，序列紧凑（35 bp）、可预测性强、跨菌种兼容性优异。',
    usage: '原核荧光标记、抗性标记（AmpR/KanR/CmR）、群体感应受体及代谢模块稳定表达。',
    origin: 'Chris Anderson 合成启动子文库（Registry of Standard Biological Parts BBa_J23100）。'
  },
  J23114: {
    name: 'J23114', label: 'Anderson 原核弱组成型', base: 0.34, family: '弱组成型', constitutive: 'weak',
    hosts: ['prokaryote'], color: '#6366f1',
    fn: '在原核细胞中维持低水平、低能耗的持续转录活性。',
    traits: '强度约为 J23100 的 35%–40%，在高拷贝质粒上也不会造成细菌生长阻滞或包涵体堆积。',
    usage: '原核毒性调控蛋白、膜转运蛋白、营养依赖模块及弱荧光参比株构建。',
    origin: 'Chris Anderson 合成启动子文库弱启动子元件（BBa_J23114）。'
  },
  PLAC: {
    name: 'Plac', label: 'IPTG 乳糖诱导启动子', base: 0.03, family: '原核化学诱导', sensor: 'iptg',
    hosts: ['prokaryote'], color: '#0284c7',
    fn: '在培养基添加 IPTG 后解除 LacI 阻遏，强力启动原核下游基因或操纵子表达。',
    traits: '细菌基因工程最经典的诱导开关，剂量可控，洗脱换液后重新关闭。',
    usage: '大肠杆菌/枯草芽孢杆菌诱导蛋白生产、分阶段生长与表达控制。',
    origin: '大肠杆菌乳糖操纵子（lac operon）启动子/操纵基因杂合体（Ptac/PlacUV5）。'
  },
  PBAD: {
    name: 'PBAD', label: '阿拉伯糖诱导启动子', base: 0.02, family: '原核严格诱导', sensor: 'ara',
    hosts: ['prokaryote'], color: '#0891b2',
    fn: '受 L-阿拉伯糖严格正向激活，无阿拉伯糖时几乎完全关闭（零泄漏）。',
    traits: '严密性优于 Plac，特别适合控制高毒性自毁基因或关键代谢开关。',
    usage: '毒性蛋白严密控制、原核双诱导正交线路及营养依赖控制。',
    origin: '大肠杆菌 L-阿拉伯糖操纵子（araBAD）受 AraC 调控的启动子。'
  },
  PVIR: {
    name: 'Pvir', label: '农杆菌毒力诱导启动子', base: 0.04, family: '农杆菌特异', sensor: 'acetosyringone',
    hosts: ['prokaryote'], color: '#15803d',
    fn: '响应植物伤口分泌的酚类信号分子乙酰丁香酮（Acetosyringone），激活农杆菌转化系统。',
    traits: '由农杆菌 VirA/VirG 双组分系统精确感知，可增强 T-DNA 切割与转移准备。',
    usage: '农杆菌 Ti 质粒工程优化、高效植物转化预诱导与共培养信号报告。',
    origin: '根癌农杆菌（Agrobacterium tumefaciens）Ti 质粒 virB/virE 毒力基因启动子。'
  }
};

export const PROMOTER_ORDER = [
  // 通用组成型（强 / 普通 / 弱）
  'P_STRONG', 'P_MED', 'P_WEAK',
  // 通用温控与传感（热激、冷激、光控、群体、高渗）
  'HSP70', 'CSPA', 'LIGHT', 'LUX', 'OSMO',
  // 动物
  'CAG', 'CMV', 'EF1A', 'PGK', 'TRE3G', 'NFKB', 'STAT3', 'WNT', 'NOTCH', 'HRE', 'P53RE',
  // 植物
  'CAMV35S', 'UBI', 'PNOS', 'RBCS', 'DR5', 'TCSN', 'RD29A',
  // 原核
  'PT7', 'J23100', 'J23114', 'PLAC', 'PBAD', 'PVIR'
];

/* ── 目的基因 / 遗传组件档案目录（含完整右键技术档案） ─────────── */
export const GENES = {
  /* 通用报告基因 */
  EGFP: {
    name: 'EGFP', label: '增强型绿色荧光蛋白', kind: 'reporter', color: '#00e650', brightness: 1.0,
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '在细胞质中折叠成熟并发出鲜亮的 507 nm 翡翠绿荧光（激发波长 488 nm），直观指示启动子活性。',
    traits: '成熟快、光稳定性高、对细胞几乎无毒性，跨动物/植物/原核全部底盘通用。',
    usage: '作为核心定量报告基因，用于追踪基因表达强度、转化效率与多细胞系混养区分。',
    origin: '维多利亚多管发光水母（Aequorea victoria）野生型 GFP 经 F64L/S65T 密码子优化获得。'
  },
  MCHERRY: {
    name: 'mCherry', label: '单体红色荧光蛋白', kind: 'reporter', color: '#ff2448', brightness: 0.98,
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '发射高饱和度的 610 nm 洋红/深红荧光（激发 587 nm），在复杂微环境中背景自发荧光极低。',
    traits: '单体结构不易聚集、耐酸性强，与 EGFP 光谱分离良好，非常适合双色串联或混养示踪。',
    usage: '双色/三色报告线路、不同细胞系混养标记、细胞间通讯接收株指示。',
    origin: '珊瑚虫（Discosoma sp.）DsRed 经定向进化改造的 mFruit 系列红色荧光蛋白。'
  },
  MTAGBFP: {
    name: 'mTagBFP2', label: '亮蓝色荧光蛋白', kind: 'reporter', color: '#2979ff', brightness: 0.96,
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '发射明亮的 457 nm 荧光蓝（激发 399 nm），为多通道合成线路提供第三光谱维度。',
    traits: '量子产率高、单体化且光漂白抗性优良，可与绿/红/黄荧光蛋白叠加呈现混色。',
    usage: '三色逻辑门输出、多细胞系共培养标识及热激/冷激双温区独立指示。',
    origin: '海葵（Entacmaea quadricolor）TagRFP 经生色团定点突变进化而来。'
  },
  EYFP: {
    name: 'EYFP', label: '增强型黄色荧光蛋白', kind: 'reporter', color: '#ffd000', brightness: 0.98,
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '发射 527 nm 亮黄色荧光，在半透明白色细胞基底上具有极高对比度。',
    traits: '亮度高于 EGFP、折叠迅速，适合与 mTagBFP2 或 mCherry 组成高对比度双色体系。',
    usage: '串联表达盒第二报告子、激素响应可视化及原核/植物双标记筛选。',
    origin: '水母 GFP 经 T203Y 红移突变改造的黄色荧光蛋白变体。'
  },

  /* 通用功能 / 通讯 / 渗透保护 / 安全开关 */
  LUXI: {
    name: 'LuxI', label: 'AHL 群体信号合成酶', kind: 'synthase', signal: 'ahl', color: '#65a30d',
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '催化合成可跨膜自由扩散的酰基高丝氨酸内酯（AHL）群体感应信号分子并释放到培养基中。',
    traits: '扩散系数高，随产信号细胞数量增多在二维空间中形成清晰浓度场。',
    usage: '作为群体感应“发送者”元件，与 LuxR + pLux 构成自反馈或跨细胞系密度通讯。',
    origin: '费氏弧菌（Vibrio fischeri）AHL 合成酶基因 luxI。'
  },
  LUXR: {
    name: 'LuxR', label: 'AHL 信号受体', kind: 'receptor', color: '#16a34a',
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '在胞内特异性结合扩散进入的 AHL 分子，形成激活二聚体并结合 pLux 启动子。',
    traits: '表达 pLux 启动子时必须具备的协同调控蛋白；单拷贝组成型表达即可稳定工作。',
    usage: '赋予细胞感知群体密度的能力，构成合成生物学经典群体感应回路。',
    origin: '费氏弧菌（Vibrio fischeri）转录激活因子 luxR。'
  },
  CHR2: {
    name: 'ChR2', label: '光敏阳离子通道', kind: 'opto', color: '#2563eb',
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '在 470 nm 蓝光照射下开放阳离子通道，引发胞内 Ca²⁺ 升高、膜电位去极化与迁移加速。',
    traits: '毫秒级光门控响应，关闭蓝光后迅速恢复静息电位。',
    usage: '光遗传学电生理调控、钙信号触发及光控细胞运动行为模拟。',
    origin: '莱茵衣藻（Chlamydomonas reinhardtii）通道视紫红质-2（Channelrhodopsin-2）。'
  },
  PRO_OSMO: {
    name: 'BetA/ProB', label: '渗透保护酶', kind: 'resistance', color: '#0891b2',
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '在胞内合成甜菜碱与脯氨酸等相容性渗透调节溶质，维持高盐环境下的胞内水分平衡。',
    traits: '显著减轻高 NaCl 渗透压引起的细胞皱缩、质壁分离与代谢停滞，三类细胞均有效。',
    usage: '赋予动物细胞、植物原生质体/愈伤组织及工程菌株高渗高盐耐受能力。',
    origin: '大肠杆菌胆碱脱氢酶 betA 与耐盐植物脯氨酸合成酶 P5CS 融合功能模块。'
  },
  AZIDE_R: {
    name: 'AzideR', label: '叠氮化物抗性基因 (AOX/Cyd)', kind: 'resistance', color: '#0f766e',
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '表达对叠氮化物不敏感的交替氧化酶（AOX）或细胞色素 bd 氧化酶旁路，在叠氮化钠阻断呼吸链复合物 IV 时维持电子传递与 ATP 合成。',
    traits: '三类细胞通用的呼吸链抗性标记，可完全抵消叠氮化钠（NaN₃）造成的能量衰竭与致死筛选效应。',
    usage: '用于含叠氮化钠培养基的正向抗性筛选，以及呼吸链抑制条件下的代谢旁路研究。',
    origin: '植物线粒体交替氧化酶（AOX1A）与大肠杆菌抗叠氮化物细胞色素 bd 氧化酶（cydAB）旁路工程模块。'
  },
  TRP_DEP: {
    name: 'Trp-Dep', label: '色氨酸依赖模块', kind: 'dependence', dep: 'trp', color: '#0369a1',
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '阻断内源色氨酸合成通路或提高色氨酸代谢阈值，使细胞严格依赖培养基中的外源 L-色氨酸才能维持蛋白质合成与周期推进。',
    traits: '三类细胞通用的经典营养缺陷/营养依赖型模块：缺少 L-色氨酸时细胞停滞于 G1 期并逐渐凋亡，补加 L-色氨酸后立即恢复生长。',
    usage: '构建色氨酸营养缺陷筛选体系、生物安全防逃逸菌株/细胞系及氨基酸代谢依赖研究。',
    origin: '基于大肠杆菌色氨酸合成酶基因 trpA/trpB 缺陷与真核色氨酸稳态依赖调控模型构建。'
  },
  SOD_CAT: {
    name: 'SOD-CAT', label: '抗氧化保护酶', kind: 'survival', color: '#14b8a6',
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '清除热激、UV-C 辐射及高代谢负荷下产生的活性氧（ROS），加快损伤修复并降低应激。',
    traits: '广谱细胞保护模块，有效提升极端温度或辐射脉冲后的存活率。',
    usage: '工程底盘抗逆强化、高表达代谢负荷缓冲与 UV 辐射防护。',
    origin: '超氧化物歧化酶（SOD）与过氧化氢酶（CAT）串联抗氧化融合盒。'
  },
  KILL_TOX: {
    name: 'MazF*', label: '通用自毁安全开关', kind: 'death', color: '#dc2626',
    hosts: ['animal', 'plant', 'prokaryote'],
    fn: '表达序列特异性核糖核酸内切酶，迅速切割胞内 mRNA 并诱导细胞死亡清除。',
    traits: '跨原核与真核均有效的生物安全自毁元件；务必搭配热激/冷激/化学诱导型启动子使用！',
    usage: '构建温度/化学触发的生物防逃逸安全开关（Kill Switch）。',
    origin: '大肠杆菌毒素-抗毒素系统 mazEF 的毒素亚基 MazF 工程化变体。'
  },

  /* 跨界抗性基因 */
  HYGRO: {
    name: 'HygR', label: '潮霉素 B 抗性基因', kind: 'resistance', color: '#d97706',
    hosts: ['animal', 'plant'],
    fn: '表达潮霉素 B 磷酸转移酶（HPT），通过磷酸化使培养基中的致死抗生素潮霉素 B 失活。',
    traits: '动物细胞与植物细胞（含水稻、拟南芥、烟草）共用的高效显性筛选标记。',
    usage: '用于多细胞系混养中的正向筛选，或鉴定农杆菌成功转化的植物细胞株。',
    origin: '大肠杆菌质粒耐药基因 hph（hygromycin B phosphotransferase）。'
  },
  KANR: {
    name: 'KanR', label: '卡那霉素抗性基因', kind: 'resistance', color: '#b45309',
    hosts: ['plant', 'prokaryote'],
    fn: '编码新霉素磷酸转移酶 II（NPTII），中和培养基中的卡那霉素以保护核糖体翻译。',
    traits: '原核质粒维护与植物转基因筛选最经典的双界通用抗性基因。',
    usage: '大肠杆菌/农杆菌菌株筛选，以及农杆菌 T-DNA 转化植物后的卡那霉素阳性株筛选。',
    origin: '细菌转座子 Tn5 编码的 nptII（aph(3\')-II）氨基糖苷磷酸转移酶基因。'
  },

  /* 动物细胞特有基因（抗性、依赖、信号、命运） */
  PURO: {
    name: 'PuroR', label: '嘌呤霉素抗性基因', kind: 'resistance', color: '#ca8a04',
    hosts: ['animal'],
    fn: '编码嘌呤霉素 N-乙酰转移酶（PAC），迅速灭活培养基中的嘌呤霉素，防止翻译提前终止。',
    traits: '筛选速度快、本底清除彻底，是哺乳动物稳转株构建的一线抗性标记。',
    usage: '在含嘌呤霉素（2 µg/mL）培养基中快速纯化阳性哺乳动物细胞系。',
    origin: '白色链霉菌（Streptomyces alboniger）pac 抗性基因。'
  },
  NEO: {
    name: 'NeoR', label: '遗传霉素 (G418) 抗性', kind: 'resistance', color: '#d97706',
    hosts: ['animal'],
    fn: '灭活哺乳动物筛选抗生素 G418（遗传霉素），维持阳性细胞蛋白合成与存活。',
    traits: '可与 PuroR 正交联用，在混养培养皿中实现两个动物细胞系的独立双抗性筛选。',
    usage: '哺乳动物双稳转株构建、混养体系定向保留特定细胞系。',
    origin: 'Tn5 转座子新霉素抗性基因在哺乳动物中的优化表达盒（neo/G418R）。'
  },
  GLN_DEP: {
    name: 'Gln-Dep', label: '谷氨酰胺依赖模块', kind: 'dependence', dep: 'gln', color: '#0369a1',
    hosts: ['animal'],
    fn: '抑制内源谷氨酰胺合成酶通路，使动物细胞严格依赖培养基中外源 L-谷氨酰胺才能维持增殖与存活。',
    traits: '人工营养缺陷型生物防护模块：缺少 L-谷氨酰胺时细胞停滞于 G1 并逐步凋亡，补加后立即恢复。',
    usage: 'CHO/HEK 工程细胞营养筛选、生物安全营养羁绊控制及共培养代谢依赖实验。',
    origin: '基于哺乳动物谷氨酰胺合成酶（GLUL/GS）条件性抑制筛选体系构建。'
  },
  THY_DEP: {
    name: 'Thy-Dep', label: '胸苷/HT 依赖模块', kind: 'dependence', dep: 'thy', color: '#0284c7',
    hosts: ['animal'],
    fn: '阻断内源胸苷酸从头合成途径，细胞必须从培养基摄取外源胸苷/HT 补充液方可通过 S 期复制。',
    traits: '缺少 HT 补充液时细胞阻滞在 S 期并累积 DNA 损伤，加入 HT 补充液即可完全挽救。',
    usage: '动物细胞营养缺陷型筛选、DHFR⁻/TK⁻ 代谢依赖模拟与生物防护。',
    origin: '哺乳动物胸苷酸合成酶/DHFR 补救途径缺陷模型。'
  },
  IL6: {
    name: 'IL-6', label: '白细胞介素-6', kind: 'signal', signal: 'il6', color: '#0d9488',
    hosts: ['animal'],
    fn: '持续分泌炎症/增殖细胞因子 IL-6 到培养基中，经二维扩散激活邻近细胞的 JAK–STAT3 通路。',
    traits: '典型哺乳动物旁分泌因子，可跨细胞系通讯（例如发送株分泌 IL-6，接收株 STAT3→mCherry 发光）。',
    usage: '双细胞系混养旁分泌通讯、微环境梯度建模与免疫交互模拟。',
    origin: '人白细胞介素-6（IL6）分泌型细胞因子编码序列。'
  },
  WNT3A: {
    name: 'Wnt-3a', label: 'Wnt 分泌配体', kind: 'signal', signal: 'wnt', color: '#7c3aed',
    hosts: ['animal'],
    fn: '分泌形态发生素 Wnt-3a，激活周围细胞的 TCF/LEF 启动子并适度加速其细胞周期。',
    traits: '扩散半径中等，适合在局部微环境中形成增殖生态位。',
    usage: '干细胞生态位模拟、近距旁分泌增殖调控与 Wnt 报告株激活。',
    origin: '哺乳动物经典 Wnt 通路分泌糖蛋白 WNT3A 基因。'
  },
  DLL1: {
    name: 'DLL1', label: 'Notch 膜结合配体', kind: 'ligand', signal: 'notch', color: '#ca8a04',
    hosts: ['animal'],
    fn: '定位于细胞膜表面，与直接接触的邻近细胞表面 Notch 受体结合并激活其 CSL 启动子。',
    traits: '不向培养基扩散，仅通过物理接触传递信号，同时可抑制接收细胞的过度增殖。',
    usage: '细胞接触边界可视化、发育侧向抑制模式构建。',
    origin: '人 Delta 样经典 Notch 配体 1（DLL1）跨膜蛋白基因。'
  },
  RTTA: {
    name: 'rtTA', label: 'Tet-On 反式激活因子', kind: 'regulator', color: '#ea580c',
    hosts: ['animal'],
    fn: '在培养基存在多西环素（Dox）时构象改变，特异性结合并强效激活 TRE3G 启动子。',
    traits: 'Tet-ON 诱导系统必需的调控元件，通常由组成型启动子（CMV/EF1α）驱动。',
    usage: '与 TRE3G 组合实现哺乳动物精准化学开关。',
    origin: '大肠杆菌 TetR 反转突变体与单纯疱疹病毒 VP16 激活域融合蛋白（rtTA3G）。'
  },
  CYCLIND1: {
    name: 'Cyclin D1', label: 'G1 期周期蛋白', kind: 'cycle', color: '#0891b2',
    hosts: ['animal'],
    fn: '激活 CDK4/6 激酶复合物，强力推进 G1/S 转换、削弱接触抑制并加快细胞倍增速度。',
    traits: '增殖推动效果明显，可与光控或 Dox 启动子联用实现按需加速生长。',
    usage: '光控/化学可控增殖、原代细胞生长加速与细胞周期动力学研究。',
    origin: '人细胞周期蛋白 D1（CCND1）基因。'
  },
  MYC: {
    name: 'c-Myc', label: '促增殖转录因子', kind: 'oncogene', color: '#ea580c',
    hosts: ['animal'],
    fn: '全面上调核糖体生物合成与糖酵解代谢，提升增殖速率，但高表达会增加代谢负担与应激。',
    traits: '双刃剑型生长引擎：营养充足时加速增殖，营养匮乏时加速 ATP 耗竭。',
    usage: '代谢重编程研究、高增殖肿瘤表型模拟。',
    origin: '人原癌基因 MYC 转录因子。'
  },
  P21: {
    name: 'p21', label: 'CDK 周期抑制因子', kind: 'cdki', color: '#64748b',
    hosts: ['animal'],
    fn: '直接抑制 CDK2/4 活性，使细胞平稳停滞在 G1 检查点而不立即诱发凋亡。',
    traits: '可逆细胞周期制动器，适合配合诱导启动子实现“生长–停滞产蛋白”两阶段切换。',
    usage: '诱导周期停滞、生物制造高产稳态期维持。',
    origin: '人周期蛋白依赖性激酶抑制因子 1A（CDKN1A / p21Cip1）。'
  },
  P53: {
    name: 'p53', label: '基因组守护者', kind: 'tumor', color: '#e11d48',
    hosts: ['animal'],
    fn: '恢复 p53 缺失细胞（如 HeLa/HEK293T）的 DNA 损伤检查点功能与 p53RE 转录响应。',
    traits: '在 UV-C 损伤后有效触发 G1/G2 阻滞或凋亡清除受损细胞。',
    usage: '抑癌基因功能挽救、p53RE 传感器灵敏度重建。',
    origin: '人野生型抑癌基因 TP53 编码序列。'
  },
  BCL2: {
    name: 'Bcl-2', label: '抗凋亡线粒体保护蛋白', kind: 'survival', color: '#16a34a',
    hosts: ['animal'],
    fn: '稳定线粒体外膜，大幅提高凋亡阈值，显著抵抗星形孢菌素与代谢应激引起的细胞凋亡。',
    traits: '可拮抗 Bax 促凋亡效应，显著延长高负荷或逆境下的细胞存活期。',
    usage: '抗凋亡工程细胞系（CHO/HEK）构建、药物耐受机制研究。',
    origin: '人 B 细胞淋巴瘤-2 抗凋亡基因 BCL2。'
  },
  BAX: {
    name: 'Bax', label: '促凋亡通道蛋白', kind: 'death', color: '#f97316',
    hosts: ['animal'],
    fn: '寡聚化并打孔线粒体外膜，显著提高细胞对凋亡信号的敏感度。',
    traits: '与 Bcl-2 存在剂量拮抗关系，单独高表达会逐步引发程序性凋亡。',
    usage: '凋亡阈值调控、Bcl-2/Bax 平衡验证。',
    origin: '人 BCL2 相关 X 蛋白（BAX）基因。'
  },
  CASP3: {
    name: 'Caspase-3*', label: '活性凋亡执行酶', kind: 'death', color: '#dc2626',
    hosts: ['animal'],
    fn: '持续激活型凋亡执行蛋白酶，一旦表达即快速触发细胞膜起泡与经典凋亡清除。',
    traits: '哺乳动物高效安全开关，建议与 TRE3G、HSP70 或 p53RE 等条件启动子搭配。',
    usage: '条件性细胞清除、合成生物安全终止开关。',
    origin: '人半胱天冬酶-3（CASP3）组成型活性重排突变体。'
  },
  OCT4: {
    name: 'Oct4', label: '多能性转录因子', kind: 'stem', color: '#2563eb',
    hosts: ['animal'],
    fn: '维持干细胞多能性状态并促进致密克隆形成，适度放缓过度分化。',
    traits: '核心重编程因子之一，适度延长周期但维持高核质比特征。',
    usage: '干细胞特性维持与细胞命运重编程模拟。',
    origin: '人 POU5F1（Oct-3/4）多能性主控转录因子。'
  },

  /* 植物细胞特有基因（抗性、依赖、生长/抗逆功能） */
  BAR: {
    name: 'Bar', label: '草铵膦除草剂抗性', kind: 'resistance', color: '#15803d',
    hosts: ['plant'],
    fn: '编码草丁膦乙酰转移酶（PAT），乙酰化灭活除草剂草铵膦（Basta/PPT），保护植物谷氨酰胺合成酶。',
    traits: '植物基因工程专用强效筛选基因，在烟草、拟南芥、水稻愈伤与原生质体中筛选界限分明。',
    usage: '农杆菌转化植物细胞阳性筛选、抗除草剂工程植物构建。',
    origin: '吸水链霉菌（Streptomyces hygroscopicus）bar 基因。'
  },
  AUX_DEP: {
    name: 'Auxin-Dep', label: '生长素依赖模块', kind: 'dependence', dep: 'auxin', color: '#d97706',
    hosts: ['plant'],
    fn: '阻断植物内源生长素（IAA）生物合成，使植物细胞增殖与愈伤维持严格依赖培养基中外源生长素（2,4-D/IAA）。',
    traits: '缺乏外源生长素时植物细胞停滞于 G1 期并缓慢褐化衰老；添加 2,4-D 后立即恢复旺盛分裂。',
    usage: '植物愈伤组织外源激素依赖控制、转基因植物细胞生物隔离防护。',
    origin: '基于植物色氨酸氨基转移酶/YUCCA 生长素合成缺陷工程模块设计。'
  },
  CYTO_DEP: {
    name: 'Cyto-Dep', label: '细胞分裂素依赖模块', kind: 'dependence', dep: 'cytokinin', color: '#0d9488',
    hosts: ['plant'],
    fn: '敲低内源细胞分裂素信号基础水平，使细胞必须依赖外源细胞分裂素（6-BA）才能启动有丝分裂。',
    traits: '与生长素依赖模块正交，可精细研究生长素/分裂素双激素配比对愈伤与原生质体的调控。',
    usage: '植物组织培养双激素依赖筛选、愈伤增殖开关控制。',
    origin: '基于植物异戊烯基转移酶（IPT）合成阻断与 CKX 过表达依赖模块设计。'
  },
  WUS: {
    name: 'WUSCHEL', label: '植物干细胞/愈伤因子', kind: 'cycle', color: '#059669',
    hosts: ['plant'],
    fn: '激活植物分生组织干细胞身份，显著加速愈伤组织与原生质体的细胞周期与胚性增殖。',
    traits: '植物基因工程著名的“形态发生调控因子”，可大幅提高难转化作物的愈伤再生活力。',
    usage: '加速植物愈伤组织扩增、克服单子叶水稻转化瓶颈与植物发育研究。',
    origin: '拟南芥同源异型域转录因子 WUSCHEL（AtWUS）。'
  },
  IPT: {
    name: 'IPT', label: '内源分裂素合成酶', kind: 'survival', color: '#10b981',
    hosts: ['plant'],
    fn: '催化植物胞内自主合成细胞分裂素，延缓细胞衰老、减少逆境死亡并温和促进分裂。',
    traits: '可部分抵消细胞分裂素匮乏，提高植物细胞在低营养或高密度条件下的存活率。',
    usage: '抗衰老工程植物细胞、低激素成本悬浮/愈伤培养体系。',
    origin: '根癌农杆菌 T-DNA 源异戊烯基转移酶基因（ipt）。'
  },
  SOS1: {
    name: 'SOS1', label: '植物 Na⁺/H⁺ 排钠泵', kind: 'resistance', color: '#0284c7',
    hosts: ['plant'],
    fn: '定位于植物质膜，主动将涌入胞内的过量 Na⁺ 泵出胞外，极大幅度提升植物耐盐能力。',
    traits: '植物特有高盐耐受核心基因，在高 NaCl 渗透胁迫下保护叶绿体与原生质体不发生质壁分离裂解。',
    usage: '耐盐碱工程植物细胞构建、与 RD29A 启动子串联构建智能抗盐回路。',
    origin: '拟南芥盐过度敏感通路关键膜转运蛋白基因 AtSOS1（NHX7）。'
  },
  CHLP_SYN: {
    name: 'GUN4', label: '叶绿素合成增强因子', kind: 'survival', color: '#16a34a',
    hosts: ['plant'],
    fn: '增强镁螯合酶活性以促进叶绿素合成与光合产能，在蓝光照射下显著提升植物细胞 ATP 与低糖耐受。',
    traits: '植物光合细胞专属代谢强化元件，可缓解培养基碳源消耗引起的能量不足。',
    usage: '光自养强化植物细胞（拟南芥/衣藻/苔藓）培养与光合生物反应器优化。',
    origin: '拟南芥叶绿体逆向信号与叶绿素合成调控蛋白 GUN4。'
  },

  /* 原核细胞特有基因（抗性、依赖、转化与代谢功能） */
  AMPR: {
    name: 'AmpR', label: '氨苄青霉素抗性基因', kind: 'resistance', color: '#ca8a04',
    hosts: ['prokaryote'],
    fn: '编码周质空间 β-内酰胺酶，迅速水解培养基中的氨苄青霉素，保护原核肽聚糖细胞壁合成。',
    traits: '大肠杆菌与农杆菌质粒筛选最经典的原核抗性标记，单拷贝即可提供高强度保护。',
    usage: '原核质粒维持、多菌株共培养中的氨苄青霉素定向筛选。',
    origin: '细菌转座子 Tn3 编码的 TEM-1 β-内酰胺酶基因（bla）。'
  },
  CMR: {
    name: 'CmR', label: '氯霉素抗性基因', kind: 'resistance', color: '#d97706',
    hosts: ['prokaryote'],
    fn: '编码氯霉素乙酰转移酶（CAT），乙酰化灭活氯霉素，防止原核 50S 核糖体肽链延伸受阻。',
    traits: '与 AmpR、KanR 完全正交，可在同一原核培养皿中实现三菌株独立抗性筛选。',
    usage: '原核多质粒兼容筛选、合成菌群组成精确调控。',
    origin: '细菌转座子 Tn9 编码的氯霉素乙酰转移酶基因（cat）。'
  },
  DAP_DEP: {
    name: 'DAP-Dep', label: 'DAP 细胞壁营养依赖', kind: 'dependence', dep: 'dap', color: '#0369a1',
    hosts: ['prokaryote'],
    fn: '阻断内源二氨基庚二酸（DAP）合成通路，原核细胞必须依赖培养基中的外源 DAP 合成肽聚糖细胞壁。',
    traits: '国际标准原核生物安全防逃逸机制：无 DAP 时细菌分裂期壁缺损裂解，添加 DAP 后正常高速增殖。',
    usage: '工程大肠杆菌/农杆菌生物防护、营养缺陷筛选及共培养安全控制。',
    origin: '大肠杆菌二氢吡啶二羧酸合酶基因 dapA 缺失营养依赖模型。'
  },
  ARA_DEP: {
    name: 'Ara-Dep', label: '阿拉伯糖代谢依赖', kind: 'dependence', dep: 'ara', color: '#0284c7',
    hosts: ['prokaryote'],
    fn: '将原核核心必需基因置于阿拉伯糖依赖调控之下，仅在培养基存在 L-阿拉伯糖时维持存活与分裂。',
    traits: '化学可控原核依赖模块，与 PBAD 启动子天然协同，洗脱阿拉伯糖后细胞停滞清除。',
    usage: '原核条件生长控制、生物反应器分批启动与安全隔离。',
    origin: '基于大肠杆菌 AraC/PBAD 必需基因条件依赖工程系统构建。'
  },
  VIR_T: {
    name: 'VirG*', label: '农杆菌转化增强模块', kind: 'regulator', color: '#15803d',
    hosts: ['prokaryote'],
    fn: '组成型活性 VirG 突变体与 T-DNA 转移辅助蛋白，大幅提升农杆菌制备的 Ti 质粒对植物细胞的转化效率。',
    traits: '农杆菌专属工程元件：携带该模块的农杆菌制得的转化质粒，对双子叶与单子叶植物转化率显著跃升。',
    usage: '构建超毒力农杆菌转化载体，高效将串联植物基因盒导入愈伤组织或原生质体。',
    origin: '根癌农杆菌超级毒力 Ti 质粒（pTiBo542）virGN54D 增益突变体。'
  },
  FTSZ_OE: {
    name: 'FtsZ', label: '原核分裂环蛋白', kind: 'cycle', color: '#0891b2',
    hosts: ['prokaryote'],
    fn: '促进原核细胞中部 Z 环（Z-ring）组装，加速原核二分裂进程并增强高密度条件下的分裂稳定性。',
    traits: '原核特有的微管蛋白同源物，仅在细菌中发挥二分裂加速作用。',
    usage: '高密度发酵底盘增殖强化、原核细胞分裂动力学研究。',
    origin: '大肠杆菌细胞分裂关键 GTP 酶基因 ftsZ。'
  },
  PHB_SYN: {
    name: 'PhaCAB', label: '储能颗粒合成途径', kind: 'survival', color: '#0d9488',
    hosts: ['prokaryote'],
    fn: '在原核胞内合成聚-β-羟基丁酸酯（PHB）生物塑料储能颗粒，在碳源耗尽时缓释维持 ATP。',
    traits: '典型原核代谢工程途径，既提升细菌饥饿耐受，又模拟工业生物材料合成负荷。',
    usage: '原核生物塑料生产模拟、贫营养环境细菌存活强化。',
    origin: '真养罗尔斯通氏菌（Cupriavidus necator）phaCAB 操纵子。'
  }
};

export const GENE_GROUPS = [
  { label: '报告基因（通用）', ids: ['EGFP', 'MCHERRY', 'MTAGBFP', 'EYFP'] },
  { label: '抗性筛选基因', ids: ['AZIDE_R', 'PRO_OSMO', 'PURO', 'NEO', 'HYGRO', 'KANR', 'BAR', 'AMPR', 'CMR'] },
  { label: '营养/激素依赖基因', ids: ['TRP_DEP', 'GLN_DEP', 'THY_DEP', 'AUX_DEP', 'CYTO_DEP', 'DAP_DEP', 'ARA_DEP'] },
  { label: '信号与调控', ids: ['LUXI', 'LUXR', 'CHR2', 'IL6', 'WNT3A', 'DLL1', 'RTTA', 'VIR_T'] },
  { label: '增殖、保护与安全开关', ids: ['SOD_CAT', 'KILL_TOX', 'CYCLIND1', 'MYC', 'P21', 'P53', 'BCL2', 'BAX', 'CASP3', 'OCT4', 'WUS', 'IPT', 'SOS1', 'CHLP_SYN', 'FTSZ_OE', 'PHB_SYN'] }
];

export const REPORTERS = Object.keys(GENES).filter((k) => GENES[k].kind === 'reporter');

export const LINKER_TYPES = [
  { id: 'P2A', label: 'P2A 自剪切肽', desc: '真核共表达几乎等摩尔（~95%），紧凑高效' },
  { id: 'IRES', label: 'IRES 内部核糖体位点', desc: '真核双顺反子独立翻译，下游表达略低（~70%）' },
  { id: 'RBS', label: 'RBS 原核操纵子', desc: '原核多顺反子标准串联核糖体结合位点（~90%）' }
];

/* ── 基因组编辑位点（按宿主界别独立配置） ─────────────────────── */
export const EDIT_DEFS_BY_KINGDOM = {
  animal: [
    { key: 'p53',   label: 'p53⁻/⁻',   desc: 'p53 敲除 · 失去 DNA 损伤检查点' },
    { key: 'rb',    label: 'RB1⁻/⁻',   desc: 'RB1 敲除 · 显著削弱接触抑制' },
    { key: 'pten',  label: 'PTEN⁻/⁻',  desc: 'PTEN 敲除 · Akt 存活与增殖增强' },
    { key: 'htert', label: 'hTERT',    desc: '端粒酶永生化 · 消除传代上限' },
    { key: 'bax',   label: 'BAX/BAK⁻', desc: '促凋亡通道敲除 · 提高凋亡抗性' }
  ],
  plant: [
    { key: 'wox5', label: 'WOX5↑',  desc: '分生组织因子激活 · 加速愈伤与原生质体增殖' },
    { key: 'ein2', label: 'EIN2⁻/⁻', desc: '乙烯信号敲除 · 延迟植物细胞衰老褐化' },
    { key: 'abi1', label: 'ABI1⁻/⁻', desc: 'ABA 负调控敲除 · 增强 RD29A 与耐盐响应' },
    { key: 'chit', label: 'CHIT⁻/⁻', desc: '细胞壁松弛编辑 · 提高农杆菌转化效率' },
    { key: 'pds',  label: 'PDS⁻/⁻',  desc: '八氢番茄红素脱氢酶敲除 · 经典植物编辑表型标记' }
  ],
  prokaryote: [
    { key: 'recA', label: 'recA⁻',     desc: '同源重组酶敲除 · 稳定多拷贝串联质粒' },
    { key: 'endA', label: 'endA⁻',     desc: '核酸内切酶敲除 · 提升质粒稳定性与得率' },
    { key: 'lon',  label: 'lon/ompT⁻', desc: '蛋白酶敲除 · 减少外源蛋白降解' },
    { key: 'relA', label: 'relA⁻',     desc: '严紧应答敲除 · 延缓营养耗尽时的转录停滞' }
  ]
};

/* ── 培养基添加物质目录（激素 / 盐与渗透压 / 筛选致死 / 营养诱导 / 物理刺激） ── */
export const ADDITIVE_TABS = [
  { id: 'select',   label: '筛选与致死' },
  { id: 'nutrient', label: '营养与诱导' },
  { id: 'hormone',  label: '激素与因子' },
  { id: 'physical', label: '物理与维护' }
];

export const ADDITIVES = {
  /* 筛选与致死物质 */
  puro:   { id: 'puro',   tab: 'select',   name: '嘌呤霉素',   sub: '动物 PuroR 筛选 · 2 µg/mL',   envKey: 'puro',   onVal: 2,   kind: 'warn' },
  g418:   { id: 'g418',   tab: 'select',   name: '遗传霉素 G418', sub: '动物 NeoR 筛选 · 400 µg/mL', envKey: 'g418',   onVal: 400, kind: 'warn' },
  hygro:  { id: 'hygro',  tab: 'select',   name: '潮霉素 B',   sub: '动/植 HygR 筛选 · 50 µg/mL', envKey: 'hygro',  onVal: 50,  kind: 'warn' },
  kan:    { id: 'kan',    tab: 'select',   name: '卡那霉素',   sub: '植/原核 KanR 筛选 · 50 µg/mL', envKey: 'kan',    onVal: 50,  kind: 'warn' },
  amp:    { id: 'amp',    tab: 'select',   name: '氨苄青霉素', sub: '原核 AmpR 筛选 · 100 µg/mL', envKey: 'amp',    onVal: 100, kind: 'warn' },
  cm:     { id: 'cm',     tab: 'select',   name: '氯霉素',     sub: '原核 CmR 筛选 · 25 µg/mL',   envKey: 'cm',     onVal: 25,  kind: 'warn' },
  basta:    { id: 'basta',    tab: 'select',   name: '草铵膦 Basta',   sub: '植物 Bar 抗性筛选 · 10 mg/L',   envKey: 'basta',    onVal: 10,  kind: 'warn' },
  azide:    { id: 'azide',    tab: 'select',   name: '叠氮化钠 NaN₃',  sub: '阻断复合物 IV · AzideR 筛选 · 1 mM', envKey: 'azide',    onVal: 1,   kind: 'danger' },
  rotenone: { id: 'rotenone', tab: 'select',   name: '鱼藤酮 Rotenone', sub: '抑制复合物 I · 氧化应激 · 1 µM', envKey: 'rotenone', onVal: 1,   kind: 'danger' },
  stauro:   { id: 'stauro',   tab: 'select',   name: '星形孢菌素',     sub: '广谱凋亡诱导 · 1 µM',           envKey: 'stauro',   onVal: 1,   kind: 'danger' },
  noco:     { id: 'noco',     tab: 'select',   name: '诺考达唑',       sub: 'M 期纺锤体阻滞 · 1 µg/mL',      envKey: 'noco',     onVal: 1,   kind: 'warn' },

  /* 营养补充与化学诱导剂 */
  trp:    { id: 'trp',    tab: 'nutrient', name: 'L-色氨酸',   sub: '挽救 Trp-Dep 依赖株 · 100 µM', envKey: 'trp',    onVal: 100,  kind: 'good' },
  gln:    { id: 'gln',    tab: 'nutrient', name: 'L-谷氨酰胺', sub: '挽救动物 Gln-Dep · 4 mM',     envKey: 'gln',    onVal: 4,    kind: 'good' },
  thy:    { id: 'thy',    tab: 'nutrient', name: '胸苷 / HT',  sub: '挽救动物 Thy-Dep · 1× HT',    envKey: 'thy',    onVal: 1,    kind: 'good' },
  dap:    { id: 'dap',    tab: 'nutrient', name: '二氨基庚二酸', sub: '挽救原核 DAP-Dep · 50 µg/mL', envKey: 'dap',    onVal: 50,   kind: 'good' },
  ara:    { id: 'ara',    tab: 'nutrient', name: 'L-阿拉伯糖', sub: '激活 PBAD / 挽救 Ara-Dep',    envKey: 'ara',    onVal: 10,   kind: 'good' },
  iptg:   { id: 'iptg',   tab: 'nutrient', name: 'IPTG',       sub: '激活原核 Plac · 0.5 mM',      envKey: 'iptg',   onVal: 0.5,  kind: 'signal' },
  dox:    { id: 'dox',    tab: 'nutrient', name: '多西环素 Dox', sub: '激活动物 TRE3G · 1 µg/mL',  envKey: 'dox',    onVal: 1000, kind: 'signal' },
  as:     { id: 'as',     tab: 'nutrient', name: '乙酰丁香酮', sub: '激活农杆菌 Pvir · 100 µM',    envKey: 'as',     onVal: 100,  kind: 'signal' },

  /* 激素与生长因子 */
  auxin:  { id: 'auxin',  tab: 'hormone',  name: '生长素 2,4-D', sub: '促植物分裂 / DR5 / Aux-Dep', envKey: 'auxin',  onVal: 2,    kind: 'good' },
  cyto:   { id: 'cyto',   tab: 'hormone',  name: '分裂素 6-BA', sub: '促植物分裂 / TCSn / Cyto-Dep', envKey: 'cyto',   onVal: 1,    kind: 'good' },
  aba:    { id: 'aba',    tab: 'hormone',  name: '脱落酸 ABA',  sub: '逆境抑制 / 激活 RD29A',      envKey: 'aba',    onVal: 10,   kind: 'warn' },
  ga3:    { id: 'ga3',    tab: 'hormone',  name: '赤霉素 GA₃',  sub: '促植物细胞伸长与快速分裂',   envKey: 'ga3',    onVal: 5,    kind: 'good' },
  tnf:    { id: 'tnf',    tab: 'hormone',  name: 'TNF-α',      sub: '动物炎症因子 / NF-κB',       envKey: 'tnf',    onVal: 10,   kind: 'warn' },
  egf:    { id: 'egf',    tab: 'hormone',  name: 'EGF 生长因子', sub: '动物促有丝分裂 · 20 ng/mL',  envKey: 'egf',    onVal: 20,   kind: 'good' },

  /* 物理刺激与维护 */
  light:  { id: 'light',  tab: 'physical', name: '蓝光 470 nm', sub: '光遗传 / rbcS / 光合产能',  envKey: 'light',  isBool: true, kind: 'signal' },
  hypoxia:{ id: 'hypoxia',tab: 'physical', name: '缺氧 2% O₂',  sub: 'HIF-1α 稳定 / HRE 激活',   action: 'hypoxia', kind: 'warn' },
  uv:     { id: 'uv',     tab: 'physical', name: 'UV-C 脉冲',   sub: '瞬时 DNA 损伤 · p53RE',     action: 'uv',     kind: 'danger' },
  heat:   { id: 'heat',   tab: 'physical', name: '热激脉冲 +6°C', sub: '激活 HSP70 热激启动子',    action: 'heat',   kind: 'warn' },
  cold:   { id: 'cold',   tab: 'physical', name: '冷激降温 -8°C', sub: '激活 CspA 冷激启动子',     action: 'cold',   kind: 'signal' },
  feed:   { id: 'feed',   tab: 'physical', name: '补充营养液',  sub: '+8 mM 碳源 · +5% 基础营养', action: 'feed',   kind: 'good', wide: true },
  wash:   { id: 'wash',   tab: 'physical', name: '换液 / 洗脱', sub: '重置培养基，清除药物与信号', action: 'wash',   kind: 'good', wide: true }
};

/* ── 预设实验与默认农杆菌 Ti 质粒 ──────────────────────────────── */
export const PRESETS = [
  {
    id: 'gfp', name: 'HeLa 荧光报告', sub: '动物 · CMV→EGFP', baseId: 'hela', kingdom: 'animal', mode: 'stable',
    constructs: [{ promoter: 'CMV', genes: ['EGFP'], linker: 'P2A', copies: 2 }]
  },
  {
    id: 'thermo', name: '热/冷双温开关', sub: '动物 · HSP70→mCherry + CspA→mTagBFP2', baseId: 'hek', kingdom: 'animal', mode: 'stable',
    constructs: [
      { promoter: 'HSP70', genes: ['MCHERRY', 'PURO'], linker: 'P2A', copies: 2 },
      { promoter: 'CSPA', genes: ['MTAGBFP'], linker: 'P2A', copies: 2 }
    ]
  },
  {
    id: 'para', name: 'IL-6 旁分泌通讯', sub: '动物 · IL-6 + STAT3→EGFP', baseId: 'hela', kingdom: 'animal', mode: 'stable',
    constructs: [
      { promoter: 'CMV', genes: ['IL6', 'MCHERRY'], linker: 'P2A', copies: 2 },
      { promoter: 'STAT3', genes: ['EGFP'], linker: 'P2A', copies: 2 }
    ]
  },
  {
    id: 'plant_proto', name: '拟南芥原生质体', sub: '高等植物去壁 · 35S→EGFP+HygR', baseId: 'arabidopsis', kingdom: 'plant', plantForm: 'protoplast', mode: 'direct',
    constructs: [
      { promoter: 'CAMV35S', genes: ['EGFP', 'HYGRO'], linker: 'P2A', copies: 2 },
      { promoter: 'RD29A', genes: ['SOS1', 'EYFP'], linker: 'P2A', copies: 2 }
    ]
  },
  {
    id: 'plant_callus', name: '烟草愈伤组织', sub: '高等植物留壁 · DR5→EYFP + WUS', baseId: 'tobacco', kingdom: 'plant', plantForm: 'callus', mode: 'direct',
    constructs: [
      { promoter: 'DR5', genes: ['EYFP', 'WUS'], linker: 'P2A', copies: 2 },
      { promoter: 'CAMV35S', genes: ['BAR'], linker: 'P2A', copies: 1 }
    ]
  },
  {
    id: 'agro_ti', name: '农杆菌 Ti 工程株', sub: '原核 · 制备植物转化质粒', baseId: 'agrobacterium', kingdom: 'prokaryote', mode: 'stable',
    constructs: [
      { promoter: 'CAMV35S', genes: ['EGFP', 'KANR'], linker: 'P2A', copies: 2 },
      { promoter: 'PVIR', genes: ['VIR_T'], linker: 'RBS', copies: 2 }
    ]
  },
  {
    id: 'ecoli_bio', name: '大肠杆菌安全株', sub: '原核 · Plac→EGFP + DAP依赖', baseId: 'ecoli', kingdom: 'prokaryote', mode: 'stable',
    constructs: [
      { promoter: 'PLAC', genes: ['EGFP', 'EYFP'], linker: 'RBS', copies: 2 },
      { promoter: 'J23100', genes: ['AMPR', 'DAP_DEP'], linker: 'RBS', copies: 1 }
    ]
  }
];

export const DEFAULT_AGRO_PLASMIDS = [
  {
    id: 'ti_default_gfp',
    name: 'pCAMBIA-35S::EGFP-HygR',
    strain: 'GV3101 (标准)',
    efficiency: 0.78,
    builtin: true,
    constructs: [
      { promoter: 'CAMV35S', genes: ['EGFP', 'HYGRO'], linker: 'P2A', copies: 2 }
    ]
  },
  {
    id: 'ti_default_salt',
    name: 'pTi-RD29A::SOS1-EYFP-Bar',
    strain: 'GV3101 (耐盐)',
    efficiency: 0.82,
    builtin: true,
    constructs: [
      { promoter: 'RD29A', genes: ['SOS1', 'EYFP'], linker: 'P2A', copies: 2 },
      { promoter: 'CAMV35S', genes: ['BAR'], linker: 'P2A', copies: 1 }
    ]
  }
];
