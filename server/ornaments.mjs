// Serendipitous dual-tone fine-line SVG ornaments & probabilistic multi-spot placement engine.
// Deterministic per card.id so the same card renders identically in chat, gallery, PNG, and HTML export.

export const VALID_ORNAMENT_CHANCES = [0, 35, 60, 100];

// 16 handcrafted dual-tone fine-line motifs (currentColor ink + var(--vcp-accent) tint)
export const ORNAMENT_MOTIFS = [
  {
    id: 'ginkgo',
    name: '银杏扇叶',
    group: 'botanical',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M48 84C48 72 47 62 46 54C26 51 13 38 12 20C21 16 32 16 40 22C44 25 46 29 48 34C49 27 53 21 60 18C69 14 78 17 84 23C81 40 67 51 49 54C49 63 50 74 51 86" fill="var(--vcp-accent, #7A9A7E)" fill-opacity="0.16"/><path d="M47 53C38 43 30 33 21 23M47 52C42 41 37 31 33 20M48 52C53 40 58 29 64 19M48 53C57 43 66 34 75 24" stroke="var(--vcp-accent, currentColor)" stroke-width="1.05"/></svg>',
  },
  {
    id: 'olive-sprig',
    name: '橄榄小枝',
    group: 'botanical',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 78C36 62 52 44 74 18"/><path d="M36 62C25 58 20 50 22 41C31 41 38 47 39 58" fill="var(--vcp-accent, currentColor)" fill-opacity="0.16"/><path d="M48 48C59 50 67 46 72 37C63 34 55 37 49 45"/><path d="M55 40C47 31 45 22 50 14C58 18 62 26 59 36" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/><circle cx="43" cy="64" r="3" fill="var(--vcp-accent, currentColor)" stroke="none" opacity="0.65"/><circle cx="62" cy="52" r="2.6" fill="var(--vcp-accent, currentColor)" stroke="none" opacity="0.55"/></svg>',
  },
  {
    id: 'bamboo',
    name: '疏竹清影',
    group: 'botanical',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M62 86L65 56M65 52L69 20"/><path d="M60 54H70M64 26H73" stroke="var(--vcp-accent, currentColor)" stroke-width="1.3"/><path d="M64 46C50 42 36 45 24 54C36 53 49 52 63 48" fill="var(--vcp-accent, currentColor)" fill-opacity="0.15"/><path d="M66 34C54 24 41 20 26 22C38 28 51 32 65 36"/><path d="M68 25C74 19 80 15 86 14C81 21 76 26 68 29"/></svg>',
  },
  {
    id: 'fern',
    name: '卷叶蕨芽',
    group: 'botanical',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M46 84C42 64 40 44 48 28C54 17 68 18 70 29C71 36 65 41 59 38C55 36 55 30 59 29"/><path d="M43 68C32 64 26 58 22 52M45 58C55 56 62 52 67 47M42 48C33 44 28 38 26 32" stroke="var(--vcp-accent, currentColor)" stroke-width="1.2"/></svg>',
  },
  {
    id: 'crescent',
    name: '弯月孤星',
    group: 'celestial',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M58 18C43 22 33 36 35 52C37 68 52 79 68 76C54 83 36 78 27 65C18 52 21 34 34 24C41 19 50 17 58 18Z" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/><path d="M69 24L71.5 31L78.5 33.5L71.5 36L69 43L66.5 36L59.5 33.5L66.5 31L69 24Z" stroke="var(--vcp-accent, currentColor)" stroke-width="1.3"/><circle cx="75" cy="54" r="2.2" fill="var(--vcp-accent, currentColor)" stroke="none"/></svg>',
  },
  {
    id: 'compass',
    name: '微光罗盘',
    group: 'celestial',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><circle cx="48" cy="48" r="30" stroke-dasharray="3 4"/><path d="M48 14L53 43L82 48L53 53L48 82L43 53L14 48L43 43L48 14Z" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/><path d="M29 29L43 43M67 29L53 43M29 67L43 53M67 67L53 53" stroke="var(--vcp-accent, currentColor)" stroke-width="1.1"/><circle cx="48" cy="48" r="3.2" fill="var(--vcp-accent, currentColor)" stroke="none"/></svg>',
  },
  {
    id: 'constellation',
    name: '星图连线',
    group: 'celestial',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M16 64L34 44L52 52L68 28L82 36M52 52L64 70" stroke-dasharray="3 3"/><circle cx="16" cy="64" r="2.5" fill="currentColor" stroke="none"/><circle cx="34" cy="44" r="3.5" fill="var(--vcp-accent, currentColor)" stroke="none"/><circle cx="52" cy="52" r="2.6" fill="currentColor" stroke="none"/><circle cx="68" cy="28" r="4" fill="var(--vcp-accent, currentColor)" stroke="none"/><circle cx="82" cy="36" r="2.2" fill="currentColor" stroke="none"/><circle cx="64" cy="70" r="2.4" fill="currentColor" stroke="none"/></svg>',
  },
  {
    id: 'orbit',
    name: '行星环轨',
    group: 'celestial',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><circle cx="48" cy="48" r="17" fill="var(--vcp-accent, currentColor)" fill-opacity="0.15"/><ellipse cx="48" cy="48" rx="38" ry="13" transform="rotate(-24 48 48)" stroke="var(--vcp-accent, currentColor)"/><circle cx="77" cy="33" r="3.2" fill="var(--vcp-accent, currentColor)" stroke="none"/><circle cx="24" cy="26" r="1.8" fill="currentColor" stroke="none"/></svg>',
  },
  {
    id: 'cat-paw',
    name: '小猫肉垫',
    group: 'whimsy',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M31 62C31 51 40 44 48 44C56 44 65 51 65 62C65 70 57 74 48 72C39 74 31 70 31 62Z" fill="var(--vcp-accent, currentColor)" fill-opacity="0.18"/><ellipse cx="26" cy="41" rx="6" ry="8" transform="rotate(-18 26 41)" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/><ellipse cx="41" cy="30" rx="6" ry="8.5" transform="rotate(-6 41 30)" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/><ellipse cx="56" cy="30" rx="6" ry="8.5" transform="rotate(6 56 30)" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/><ellipse cx="70" cy="41" rx="6" ry="8" transform="rotate(18 70 41)" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/></svg>',
  },
  {
    id: 'cat-peek',
    name: '探头小猫',
    group: 'whimsy',
    edgePeek: true,
    svg: '<svg viewBox="0 0 96 64" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M18 62V36L25 14L39 27C45 25 51 25 57 27L71 14L78 36V62" fill="var(--vcp-accent, currentColor)" fill-opacity="0.12"/><path d="M27 24L33 29M69 24L63 29" stroke="var(--vcp-accent, currentColor)" stroke-width="1.3"/><circle cx="38" cy="42" r="2.6" fill="currentColor" stroke="none"/><circle cx="58" cy="42" r="2.6" fill="currentColor" stroke="none"/><path d="M44 48Q48 51 52 48" stroke="var(--vcp-accent, currentColor)" stroke-width="1.4"/><path d="M11 45H22M12 51H22M74 45H85M74 51H84" stroke-width="1.2"/></svg>',
  },
  {
    id: 'teacup',
    name: '温茶细烟',
    group: 'stationery',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M21 44H67V58C67 70 57 78 44 78C31 78 21 70 21 58V44Z" fill="var(--vcp-accent, currentColor)" fill-opacity="0.12"/><path d="M67 49H74C79 49 82 52 82 56.5C82 61 79 64 74 64H66"/><path d="M35 35C33 28 38 24 36 16M47 33C45 25 51 21 48 12M57 36C55 30 60 26 58 20" stroke="var(--vcp-accent, currentColor)" stroke-width="1.3"/><path d="M25 83H63" stroke-width="1.35"/></svg>',
  },
  {
    id: 'paper-plane',
    name: '虚线纸飞机',
    group: 'stationery',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M82 18L18 46L44 54L54 78L82 18Z" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/><path d="M82 18L44 54"/><path d="M14 78C22 72 28 69 36 62" stroke="var(--vcp-accent, currentColor)" stroke-dasharray="3 4" stroke-width="1.35"/></svg>',
  },
  {
    id: 'postmark',
    name: '复古波浪邮戳',
    group: 'stationery',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"><circle cx="34" cy="48" r="22"/><circle cx="34" cy="48" r="16" stroke="var(--vcp-accent, currentColor)" stroke-dasharray="3 3"/><line x1="17" y1="48" x2="51" y2="48" stroke="var(--vcp-accent, currentColor)"/><path d="M58 36Q65 32 72 36T86 36M58 48Q65 44 72 48T86 48M58 60Q65 56 72 60T86 60"/></svg>',
  },
  {
    id: 'feather',
    name: '蘸水羽笔',
    group: 'stationery',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M76 16C54 20 38 36 28 64L18 82" /><path d="M76 16C74 36 62 52 38 60L28 64" fill="var(--vcp-accent, currentColor)" fill-opacity="0.16"/><path d="M58 32L49 33M50 43L40 44M41 53L32 54" stroke="var(--vcp-accent, currentColor)" stroke-width="1.15"/><path d="M22 82H46" stroke="var(--vcp-accent, currentColor)" stroke-dasharray="2 4" stroke-width="1.2"/></svg>',
  },
  {
    id: 'origami-crane',
    name: '折纸千纸鹤',
    group: 'whimsy',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 42L42 46L58 22L54 48L82 38L58 62L38 66L28 52L16 42Z" fill="var(--vcp-accent, currentColor)" fill-opacity="0.14"/><path d="M42 46L58 62M54 48L38 66M58 22L68 18" stroke="var(--vcp-accent, currentColor)" stroke-width="1.25"/></svg>',
  },
  {
    id: 'cloud-scroll',
    name: '云纹细卷',
    group: 'stationery',
    svg: '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 58H72C79 58 83 53 82 47C81 42 76 39 71 41C69 32 59 27 50 31C44 25 33 27 30 36C23 36 18 41 19 48" fill="var(--vcp-accent, currentColor)" fill-opacity="0.13"/><path d="M24 67H64C69 67 72 64 72 61" stroke="var(--vcp-accent, currentColor)" stroke-width="1.25"/><path d="M34 74H52" stroke-dasharray="3 4" stroke-width="1.15"/></svg>',
  },
];

// Compact inline text-flow vignettes (tucked delicately between paragraphs / beside text margins)
export const INLINE_VIGNETTES = [
  {
    id: 'divider-sprout',
    name: '文间嫩芽',
    svg: '<svg viewBox="0 0 180 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="10" x2="72" y2="10" stroke-opacity="0.32"/><line x1="108" y1="10" x2="168" y2="10" stroke-opacity="0.32"/><path d="M90 16V8"/><path d="M90 10C84 10 81 6 82 3C86 3 90 6 90 10Z" stroke="var(--vcp-accent, currentColor)" fill="var(--vcp-accent, currentColor)" fill-opacity="0.22"/><path d="M90 11C96 11 99 7 98 4C94 4 90 7 90 11Z" stroke="var(--vcp-accent, currentColor)" fill="var(--vcp-accent, currentColor)" fill-opacity="0.16"/></svg>',
  },
  {
    id: 'divider-stars',
    name: '星尘间隔',
    svg: '<svg viewBox="0 0 180 20" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><line x1="16" y1="10" x2="68" y2="10" stroke-dasharray="2 4" stroke-opacity="0.38"/><line x1="112" y1="10" x2="164" y2="10" stroke-dasharray="2 4" stroke-opacity="0.38"/><path d="M90 3L91.8 8.2L97 10L91.8 11.8L90 17L88.2 11.8L83 10L88.2 8.2L90 3Z" stroke="var(--vcp-accent, currentColor)" fill="var(--vcp-accent, currentColor)" fill-opacity="0.2"/><circle cx="77" cy="10" r="1.4" fill="currentColor" stroke="none" opacity="0.55"/><circle cx="103" cy="10" r="1.4" fill="currentColor" stroke="none" opacity="0.55"/></svg>',
  },
  {
    id: 'divider-paws',
    name: '小猫步印',
    svg: '<svg viewBox="0 0 180 20" fill="none" stroke="var(--vcp-accent, currentColor)" stroke-width="1.2" stroke-linecap="round"><line x1="16" y1="10" x2="66" y2="10" stroke="currentColor" stroke-opacity="0.26"/><line x1="114" y1="10" x2="164" y2="10" stroke="currentColor" stroke-opacity="0.26"/><circle cx="79" cy="11" r="2.2" fill="var(--vcp-accent, currentColor)" fill-opacity="0.28"/><circle cx="76" cy="7.5" r="1" fill="currentColor" stroke="none" opacity="0.65"/><circle cx="79.5" cy="6.6" r="1" fill="currentColor" stroke="none" opacity="0.65"/><circle cx="82.5" cy="7.8" r="1" fill="currentColor" stroke="none" opacity="0.65"/><circle cx="96" cy="9.5" r="2.2" fill="var(--vcp-accent, currentColor)" fill-opacity="0.28"/><circle cx="93" cy="6" r="1" fill="currentColor" stroke="none" opacity="0.65"/><circle cx="96.5" cy="5.2" r="1" fill="currentColor" stroke="none" opacity="0.65"/><circle cx="99.5" cy="6.4" r="1" fill="currentColor" stroke="none" opacity="0.65"/></svg>',
  },
  {
    id: 'divider-wave',
    name: '清波细纹',
    svg: '<svg viewBox="0 0 180 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M36 10Q48 5 60 10T84 10T108 10T132 10T144 10" stroke="var(--vcp-accent, currentColor)" stroke-opacity="0.6"/><circle cx="24" cy="10" r="1.4" fill="currentColor" stroke="none" opacity="0.4"/><circle cx="156" cy="10" r="1.4" fill="currentColor" stroke="none" opacity="0.4"/></svg>',
  },
  {
    id: 'divider-scale',
    name: '博物标尺',
    svg: '<svg viewBox="0 0 180 20" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><line x1="34" y1="10" x2="146" y2="10" stroke-opacity="0.45"/><line x1="34" y1="6" x2="34" y2="14" stroke-opacity="0.55"/><line x1="62" y1="8" x2="62" y2="12" stroke-opacity="0.45"/><line x1="90" y1="5" x2="90" y2="15" stroke="var(--vcp-accent, currentColor)"/><line x1="118" y1="8" x2="118" y2="12" stroke-opacity="0.45"/><line x1="146" y1="6" x2="146" y2="14" stroke-opacity="0.55"/></svg>',
  },
  {
    id: 'divider-plane',
    name: '折纸航迹',
    svg: '<svg viewBox="0 0 180 20" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"><path d="M26 12C48 16 68 8 88 10" stroke-dasharray="3 4" stroke-opacity="0.45"/><path d="M104 6L90 11L96 13L99 17L104 6Z" stroke="var(--vcp-accent, currentColor)" fill="var(--vcp-accent, currentColor)" fill-opacity="0.2"/><path d="M112 10H154" stroke-opacity="0.28"/></svg>',
  },
];

const MOTIF_MAP = new Map(ORNAMENT_MOTIFS.map(m => [m.id, m]));

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function nextRand(state) {
  state.s = (Math.imul(state.s, 1664525) + 1013904223) >>> 0;
  return state.s / 0x100000000;
}

function pickGroupPool(style = '', frame = '') {
  const s = `${style} ${frame}`.toLowerCase();
  if (/botanical|wabi|letter|ink/.test(s)) {
    return ORNAMENT_MOTIFS.filter(m => m.group === 'botanical' || m.group === 'stationery' || m.id === 'cat-paw');
  }
  if (/neon|aurora|cyber|terminal|prism|bento|vinyl|music|record/.test(s)) {
    return ORNAMENT_MOTIFS.filter(m => m.group === 'celestial' || m.group === 'whimsy' || m.id === 'paper-plane' || m.id === 'teacup');
  }
  if (/receipt|ticket/.test(s)) {
    return ORNAMENT_MOTIFS.filter(m => m.group === 'stationery' || m.group === 'whimsy');
  }
  if (/maiden|polaroid|pop/.test(s)) {
    return ORNAMENT_MOTIFS.filter(m => m.group === 'whimsy' || m.group === 'botanical' || m.id === 'crescent');
  }
  return ORNAMENT_MOTIFS;
}

function getSafePlacements(motif, frame = 'editorial') {
  if (motif?.edgePeek) return ['edge-bottom'];
  if (frame === 'ticket' || frame === 'receipt') return ['corner-br', 'corner-bl', 'margin-mid-r'];
  if (frame === 'vinyl') return ['corner-br', 'corner-bl', 'corner-tl'];
  if (frame === 'letter') return ['corner-br', 'corner-bl', 'margin-mid-r', 'corner-tl'];
  return ['corner-br', 'corner-bl', 'margin-mid-r', 'corner-tl'];
}

export function normalizeOrnamentChance(val) {
  const n = Number(val);
  if (VALID_ORNAMENT_CHANCES.includes(n)) return n;
  return 60;
}

/**
 * Deterministic serendipitous ornament roll for a card.
 * Returns null or { id, name, svg, placement, inlineVignette? }.
 */
export function resolveCardOrnament({ id, style = '', frame = 'editorial', ornamentArg = 'auto', chance = 60 } = {}) {
  const req = String(ornamentArg || 'auto').trim().toLowerCase();
  if (req === 'none' || req === 'off' || req === 'false') return null;

  // Explicit motif requested by caller/user
  if (req !== 'auto' && MOTIF_MAP.has(req)) {
    const motif = MOTIF_MAP.get(req);
    const placement = motif.edgePeek ? 'edge-bottom' : 'corner-br';
    return {
      id: motif.id,
      name: motif.name,
      svg: motif.svg,
      placement,
      inlineVignette: null,
    };
  }

  const pct = normalizeOrnamentChance(chance);
  if (pct <= 0) return null;

  const rng = { s: hashSeed(`${id || 'vcp'}:${style}:${frame}`) || 1 };
  const roll = nextRand(rng) * 100;
  if (roll >= pct) return null;

  // 70% contextual pool match, 30% full-library serendipity so surprises happen anywhere!
  const useContextual = nextRand(rng) < 0.7;
  const pool = useContextual ? pickGroupPool(style, frame) : ORNAMENT_MOTIFS;
  const motif = pool[Math.floor(nextRand(rng) * pool.length)] || ORNAMENT_MOTIFS[0];

  // Pick a tasteful placement that respects physical frame silhouettes
  const placements = getSafePlacements(motif, frame);
  const placement = placements[Math.floor(nextRand(rng) * placements.length)];

  // 55% chance (when ornament triggers) to ALSO tuck a delicate inline text-flow vignette inside the card body
  let inlineVignette = null;
  if (nextRand(rng) < 0.55) {
    const v = INLINE_VIGNETTES[Math.floor(nextRand(rng) * INLINE_VIGNETTES.length)];
    inlineVignette = { id: v.id, name: v.name, svg: v.svg };
  }

  return {
    id: motif.id,
    name: motif.name,
    svg: motif.svg,
    placement,
    inlineVignette,
  };
}

/**
 * Non-deterministic serendipitous reroll for interactive "换暗纹" button.
 */
export function rerollCardOrnament({ currentId = '', style = '', frame = 'editorial', toNone = false } = {}) {
  if (toNone) return null;
  const pool = ORNAMENT_MOTIFS.filter(m => m.id !== currentId);
  const motif = pool[Math.floor(Math.random() * pool.length)] || ORNAMENT_MOTIFS[0];
  const placements = getSafePlacements(motif, frame);
  const placement = placements[Math.floor(Math.random() * placements.length)];
  let inlineVignette = null;
  if (Math.random() < 0.55) {
    const v = INLINE_VIGNETTES[Math.floor(Math.random() * INLINE_VIGNETTES.length)];
    inlineVignette = { id: v.id, name: v.name, svg: v.svg };
  }
  return {
    id: motif.id,
    name: motif.name,
    svg: motif.svg,
    placement,
    inlineVignette,
  };
}

export function listOrnamentMotifs() {
  return ORNAMENT_MOTIFS.map(({ id, name, group }) => ({ id, name, group }));
}
