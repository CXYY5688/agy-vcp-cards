// Zero-dependency Node 24 MCP App server for agy-vcp-cards (SEP-1865).
// IMPORTANT: stdout is strictly reserved for JSON-RPC 2.0 frames; log only to stderr.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { VCPColorEngine } from './color_engine.mjs';
import { createAssetResolver } from './fonts.mjs';
import { listOrnamentMotifs, normalizeOrnamentChance, rerollCardOrnament, resolveCardOrnament, VALID_ORNAMENT_CHANCES } from './ornaments.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = resolve(__dirname, '..');

function parseDataDir() {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--data-dir=')) return arg.slice('--data-dir='.length);
  }
  return process.env.AGY_VCP_DATA_DIR || join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-vcp-cards');
}

const DATA_DIR = parseDataDir();
mkdirSync(DATA_DIR, { recursive: true });

const CARDS_FILE = join(DATA_DIR, 'cards.json');
const PREFS_FILE = join(DATA_DIR, 'prefs.json');

const CARD_URI = 'ui://agy-vcp/card.html';
const STUDIO_URI = 'ui://agy-vcp/studio.html';
const APP_MIME = 'text/html;profile=mcp-app';

const VALID_FRAMES = ['auto', 'editorial', 'ticket', 'receipt', 'letter', 'polaroid', 'vinyl', 'terminal', 'glass-prism', 'raw'];
const VALID_AUTO_LEVELS = ['conservative', 'balanced', 'proactive'];
const MAX_UNPINNED_CARDS = 120;

// ---- Persistent state helpers ----
const DEFAULT_PREFS = {
  autoCards: true,
  autoCardLevel: 'balanced',
  defaultFrame: 'auto',
  defaultStyle: 'auto',
  ornamentChance: 60,
  extraFontDirs: [],
};

function normalizeStylePref(val) {
  if (typeof val !== 'string') return 'auto';
  const clean = val.trim().toLowerCase();
  if (!clean || clean === 'auto') return 'auto';
  return /^[a-z0-9][a-z0-9_-]{0,58}$/.test(clean) ? clean : 'auto';
}

function normalizeExtraFontDirs(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().replace(/^["']+|["']+$/g, '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.slice(0, 24);
}

function readJsonSafe(file, fallback) {
  try {
    if (!existsSync(file)) return fallback;
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8');
  renameSync(tmp, file);
}

function readPrefs() {
  const raw = readJsonSafe(PREFS_FILE, {});
  return {
    autoCards: typeof raw.autoCards === 'boolean' ? raw.autoCards : DEFAULT_PREFS.autoCards,
    autoCardLevel: VALID_AUTO_LEVELS.includes(raw.autoCardLevel) ? raw.autoCardLevel : DEFAULT_PREFS.autoCardLevel,
    defaultFrame: VALID_FRAMES.includes(raw.defaultFrame) ? raw.defaultFrame : DEFAULT_PREFS.defaultFrame,
    defaultStyle: normalizeStylePref(raw.defaultStyle),
    ornamentChance: normalizeOrnamentChance(raw.ornamentChance ?? DEFAULT_PREFS.ornamentChance),
    extraFontDirs: normalizeExtraFontDirs(raw.extraFontDirs),
  };
}

function updatePrefs(patch = {}) {
  const cur = readPrefs();
  const next = {
    autoCards: typeof patch.autoCards === 'boolean' ? patch.autoCards : cur.autoCards,
    autoCardLevel: VALID_AUTO_LEVELS.includes(patch.autoCardLevel) ? patch.autoCardLevel : cur.autoCardLevel,
    defaultFrame: VALID_FRAMES.includes(patch.defaultFrame) ? patch.defaultFrame : cur.defaultFrame,
    defaultStyle: typeof patch.defaultStyle === 'string' ? normalizeStylePref(patch.defaultStyle) : cur.defaultStyle,
    ornamentChance: patch.ornamentChance !== undefined ? normalizeOrnamentChance(patch.ornamentChance) : cur.ornamentChance,
    extraFontDirs: Array.isArray(patch.extraFontDirs)
      ? normalizeExtraFontDirs(patch.extraFontDirs)
      : cur.extraFontDirs,
  };
  writeJsonAtomic(PREFS_FILE, next);
  return next;
}

function readCards() {
  const list = readJsonSafe(CARDS_FILE, []);
  return Array.isArray(list) ? list : [];
}

function saveCards(list) {
  const pinned = list.filter(c => c.pinned);
  const regular = list.filter(c => !c.pinned).slice(0, MAX_UNPINNED_CARDS);
  writeJsonAtomic(CARDS_FILE, [...pinned, ...regular]);
}

const assets = createAssetResolver({
  pluginRoot: PLUGIN_ROOT,
  dataDir: DATA_DIR,
  getExtraFontDirs: () => readPrefs().extraFontDirs,
});

// ---- Style index helpers ----
function parseStyleCatalog() {
  const stylesDir = join(PLUGIN_ROOT, 'styles');
  if (!existsSync(stylesDir)) return [];
  const files = readdirSync(stylesDir).filter(f => f.endsWith('.md') && !f.startsWith('_')).sort();
  return files.map(file => {
    const slug = file.replace(/\.md$/, '');
    const raw = readFileSync(join(stylesDir, file), 'utf8');
    const title = (raw.match(/^#\s+(.+)$/m) || [])[1] || slug;
    const name = (title.match(/^(.+?)\s*[（(]/) || [])[1] || title;
    const scene = (raw.match(/适用场景[：:]\s*(.+)/) || [])[1] || '';
    const tags = (raw.match(/标签[：:]\s*(.+)/) || [])[1] || '';
    const fonts = (raw.match(/字体[：:]\s*(.+)/) || [])[1] || '';
    const frameHint = (raw.match(/推荐卡型[：:]\s*(.+)/) || [])[1] || '';
    const colors = [...new Set(raw.match(/#[0-9a-fA-F]{6}\b/g) || [])].slice(0, 6);
    const origin = /Hajimi|原创|Antigravity/i.test(raw) ? 'hajimi' : 'lanxi';
    return { slug, name: name.trim(), title: title.trim(), scene: scene.trim(), tags: tags.trim(), fonts: fonts.trim(), frameHint: frameHint.trim(), colors, origin };
  });
}

// ---- Card preparation ----
function inferFrame(frameArg, styleArg, html, defaultFramePref = 'auto') {
  const f = VALID_FRAMES.includes(frameArg) ? frameArg : 'auto';
  if (f !== 'auto') return f;
  if (/<!doctype\s+html/i.test(html)) return 'raw';
  if (VALID_FRAMES.includes(defaultFramePref) && defaultFramePref !== 'auto') {
    return defaultFramePref;
  }
  const s = String(styleArg || '').toLowerCase();
  if (s.includes('receipt')) return 'receipt';
  if (s.includes('ticket')) return 'ticket';
  if (s.includes('vinyl') || s.includes('music') || s.includes('record')) return 'vinyl';
  if (s.includes('letter') || s.includes('wabi') || s.includes('framing') || s.includes('botanical')) return 'letter';
  if (s.includes('maiden') || s.includes('polaroid')) return 'polaroid';
  if (s.includes('cyber') || s.includes('brutal')) return 'terminal';
  if (s.includes('neon') || s.includes('glass') || s.includes('bento')) return 'glass-prism';
  return 'editorial';
}

function detectPresetFromHtml(html) {
  const mPreset = html.match(/data-vcp-preset\s*=\s*["']([^"']+)["']/i);
  const mMode = html.match(/data-vcp-mode\s*=\s*["'](dark|light)["']/i);
  const mAccent = html.match(/data-vcp-accent\s*=\s*["']([^"']+)["']/i);
  const mSoul = html.match(/data-vcp-soul\s*=\s*["']([^"']+)["']/i);
  return {
    preset: mPreset ? mPreset[1].trim() : null,
    mode: mMode ? mMode[1].toLowerCase() : null,
    accent: mAccent ? mAccent[1].trim() : null,
    soul: mSoul ? mSoul[1].trim() : null,
  };
}

function computePalette(args, html) {
  const fromHtml = detectPresetFromHtml(html);
  const preset = args.preset || fromHtml.preset || null;
  const mode = (args.mode && args.mode !== 'auto' ? args.mode : null) || fromHtml.mode || null;
  const accent = args.accent || fromHtml.accent || null;
  const soulStr = fromHtml.soul;
  if (!preset && !accent && !soulStr) return { paletteCss: '', paletteMode: mode || 'auto' };
  const opts = {};
  if (preset) opts.preset = preset;
  if (mode) opts.mode = mode;
  if (accent) {
    if (accent.startsWith('#')) opts.accentHex = accent;
    else if (Number.isFinite(Number(accent))) opts.accentHue = Number(accent);
  }
  if (soulStr) {
    const parts = soulStr.split(',').map(Number);
    if (Number.isFinite(parts[0])) opts.thermalSoul = parts[0];
    if (Number.isFinite(parts[1])) opts.valence = parts[1];
    if (Number.isFinite(parts[2])) opts.arousal = parts[2];
    if (Number.isFinite(parts[3])) opts.entropy = parts[3];
  }
  const res = VCPColorEngine.generate(opts);
  return { paletteCss: res.toCSS(), paletteMode: res.dark ? 'dark' : 'light' };
}

function buildCardPayload(args = {}, surface = 'inline') {
  const html = String(args.html || '').trim();
  if (!html) throw new Error('html is required');
  const title = String(args.title || '视觉卡片').trim().slice(0, 100);
  const prefs = readPrefs();
  const rawStyle = String(args.style || '').trim().slice(0, 60);
  const style = (!rawStyle || rawStyle === 'auto') && prefs.defaultStyle !== 'auto'
    ? prefs.defaultStyle
    : (rawStyle === 'auto' ? '' : rawStyle);
  const frame = inferFrame(args.frame, style, html, prefs.defaultFrame);
  const caption = args.caption ? String(args.caption).trim().slice(0, 140) : '';
  const { paletteCss, paletteMode } = computePalette(args, html);
  const fonts = assets.detectUsedFonts(html);
  const hasMath = /\$\$[\s\S]+?\$\$|\\\([\s\S]+?\\\)|class\s*=\s*["'][^"']*vcp-math/i.test(html);
  const hasMermaid = /class\s*=\s*["'][^"']*(?:mermaid|language-mermaid)/i.test(html);
  const id = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const ornament = resolveCardOrnament({
    id,
    style,
    frame,
    ornamentArg: args.ornament,
    chance: prefs.ornamentChance,
  });
  const card = {
    id,
    title,
    style,
    frame,
    preset: args.preset || '',
    mode: args.mode && args.mode !== 'auto' ? args.mode : paletteMode,
    accent: args.accent || '',
    caption,
    html,
    paletteCss,
    fonts,
    ornament,
    hasMath,
    hasMermaid,
    surface,
    pinned: false,
    createdAt: new Date().toISOString(),
  };

  const list = readCards();
  list.unshift(card);
  saveCards(list);
  return card;
}

// Shared silhouette frame CSS (used both in live viewer & standalone HTML exports)
function extractFrameCssFromCardHtml() {
  const raw = readFileSync(join(__dirname, 'ui', 'card.html'), 'utf8');
  const m = raw.match(/\/\*FRAME_CSS_START\*\/([\s\S]*?)\/\*FRAME_CSS_END\*\//);
  return m ? m[1] : '';
}

// ---- Tool definitions ----
const INLINE_META = { ui: { resourceUri: CARD_URI } };
const STUDIO_META = {
  ui: { resourceUri: STUDIO_URI },
  'com.google.antigravity/ui': {
    entrypoints: [{ type: 'aux_pane', title: '🎨 VCP 视觉画廊' }],
  },
};
const APP_ONLY_META = { ui: { visibility: ['app'] } };

const CARD_PROPS = {
  html: { type: 'string', description: 'Self-contained HTML/CSS/SVG (and optional inline <script>) for the card content. Reference Lanxi-* fonts directly by font-family name; use onclick="input(\'...\')" for interactive chat replies; use $$...$$ for KaTeX math and <div class="mermaid"> for diagrams.' },
  title: { type: 'string', description: 'Short card title shown in the gallery and export filename.' },
  frame: { type: 'string', enum: VALID_FRAMES, description: 'Physical card silhouette: editorial (magazine paper), ticket (notched stub with tear-line), receipt (serrated thermal paper receipt), letter (folded dog-ear stationery), polaroid (gallery frame with washi tape), vinyl (matte record sleeve with peeking grooved vinyl disc), terminal (chamfered HUD), glass-prism (iridescent Antigravity rim), raw (unframed freeform canvas), or auto.' },
  style: { type: 'string', description: 'Style slug tag (e.g. editorial-minimal, ink-letter, neon-aurora, ticket-stub, botanical-press, bento-prism).' },
  preset: { type: 'string', description: 'Optional OKLCH VCPColorEngine preset: editorial, chiaroscuro, fauvism, cyberpunk, wabi_sabi, cyber-hacker, jiangnan-scholar, void-prophet, neon-prism, botanical, amber-paper.' },
  mode: { type: 'string', enum: ['auto', 'light', 'dark'], description: 'Color mode for OKLCH preset & export backdrop.' },
  accent: { type: 'string', description: 'Optional hex accent color (e.g. #C85A3F) to anchor a WCAG-verified OKLCH palette.' },
  caption: { type: 'string', description: 'Optional short footer caption (polaroid footnote or ticket stub serial).' },
  ornament: { type: 'string', description: 'Optional paper ornament override: auto (default probabilistic roll), none, or motif id (ginkgo, olive-sprig, bamboo, fern, crescent, compass, constellation, orbit, cat-paw, cat-peek, teacup, paper-plane, postmark, feather, origami-crane, cloud-scroll).' },
};

const TOOLS = [
  {
    name: 'render_card',
    description: 'Render a rich interactive VCP visual card inline directly inside the chat conversation (best for compact cards <= 550px tall). Supports 9 card silhouettes, 26+ Lanxi calligraphy/serif fonts, OKLCH color presets, KaTeX math, Mermaid diagrams, inline JS/SVG animations, and clickable input("...") chat buttons.',
    inputSchema: { type: 'object', properties: CARD_PROPS, required: ['html'], additionalProperties: false },
    _meta: INLINE_META,
  },
  {
    name: 'render_page',
    description: 'Render a full-height VCP interactive card/essay/dashboard in the right side pane, or open the VCP Visual Gallery & Style/Font Atlas when called with no arguments.',
    inputSchema: { type: 'object', properties: { ...CARD_PROPS, tab: { type: 'string', enum: ['viewer', 'gallery', 'styles', 'fonts', 'settings'] } }, additionalProperties: false },
    _meta: STUDIO_META,
  },
  {
    name: 'get_vcp_guide',
    description: 'Read VCP aesthetic style guides, font table, or user preferences. Pass topic="index", "fonts", "prefs", or a style slug like "neon-aurora" or "ink-letter".',
    inputSchema: { type: 'object', properties: { topic: { type: 'string', description: 'index | fonts | prefs | <style-slug>' } }, additionalProperties: false },
  },
  // App-only tools (hidden from model, callable by card.html / studio.html)
  {
    name: 'app_get_card',
    description: 'Fetch full card data by ID.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_list_cards',
    description: 'List saved VCP cards.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, pinnedOnly: { type: 'boolean' } }, additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_pin_card',
    description: 'Pin or unpin a card.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, pinned: { type: 'boolean' } }, required: ['id', 'pinned'], additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_delete_card',
    description: 'Delete a saved card.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_fetch_font_chunk',
    description: 'Fetch a base64 chunk of an indexed font.',
    inputSchema: { type: 'object', properties: { family: { type: 'string' }, offset: { type: 'number' }, length: { type: 'number' } }, required: ['family'], additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_fetch_vendor_chunk',
    description: 'Fetch a chunk of a local vendor asset (KaTeX / Mermaid).',
    inputSchema: { type: 'object', properties: { asset: { type: 'string' }, offset: { type: 'number' }, length: { type: 'number' } }, required: ['asset'], additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_export_card',
    description: 'Export a card as a self-contained single-file HTML document with embedded fonts.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_export_anthology',
    description: 'Export pinned (or recent) cards bundled into a single offline anthology HTML zine.',
    inputSchema: {
      type: 'object',
      properties: {
        pinnedOnly: { type: 'boolean' },
        title: { type: 'string' },
      },
      additionalProperties: false,
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_reroll_ornament',
    description: 'Reroll or clear the serendipitous ornament for an existing card in place.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        clear: { type: 'boolean' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_save_png',
    description: 'Save a rendered 2x PNG snapshot of a card to the plugin exports directory.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        pngBase64: { type: 'string' },
      },
      required: ['pngBase64'],
      additionalProperties: false,
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_studio_catalog',
    description: 'Get style catalog, indexed fonts, font directory diagnostics, and user preferences for Studio.',
    inputSchema: { type: 'object', properties: { rescanFonts: { type: 'boolean' } }, additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_rescan_fonts',
    description: 'Force rescan all configured local font directories.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_set_prefs',
    description: 'Update VCP preferences.',
    inputSchema: {
      type: 'object',
      properties: {
        autoCards: { type: 'boolean' },
        autoCardLevel: { type: 'string', enum: VALID_AUTO_LEVELS },
        defaultFrame: { type: 'string', enum: VALID_FRAMES },
        defaultStyle: { type: 'string' },
        ornamentChance: { type: 'number', enum: VALID_ORNAMENT_CHANCES },
        extraFontDirs: { type: 'array', items: { type: 'string' } },
      },
      additionalProperties: false,
    },
    _meta: APP_ONLY_META,
  },
];

// ---- Tool invocation ----
function invokeTool(name, args = {}) {
  if (name === 'render_card') {
    const card = buildCardPayload(args, 'inline');
    const inlineHtml = card.html.length <= 280_000 ? card.html : '';
    const structured = {
      ...card,
      html: inlineHtml,
      fetchFull: !inlineHtml,
    };
    return {
      text: `已内联渲染视觉卡片「${card.title}」（卡型：${card.frame}${card.style ? ` · 风格：${card.style}` : ''}${card.fonts.length ? ` · 字体：${card.fonts.join(', ')}` : ''}${card.ornament?.name ? ` · 小装饰：${card.ornament.name}` : ''}）。`,
      structured,
    };
  }

  if (name === 'render_page') {
    if (args && args.html) {
      const card = buildCardPayload(args, 'studio');
      return {
        text: `已在右侧 VCP 视觉画廊渲染整页卡片「${card.title}」（卡型：${card.frame}）。`,
        structured: { mode: 'viewer', activeCardId: card.id, card },
      };
    }
    const tab = args?.tab || 'gallery';
    return {
      text: '已打开 VCP 视觉画廊（可浏览历史卡片、16 种风格与 26+ 款字体样张）。',
      structured: { mode: tab },
    };
  }

  if (name === 'get_vcp_guide') {
    const topic = String(args?.topic || 'index').trim();
    if (topic === 'prefs') {
      const prefs = readPrefs();
      return { text: JSON.stringify(prefs, null, 2), structured: prefs };
    }
    if (topic === 'fonts') {
      const fonts = assets.listUniqueFonts();
      const docPath = join(PLUGIN_ROOT, 'styles', '_FONTS.md');
      const doc = existsSync(docPath) ? readFileSync(docPath, 'utf8') : '';
      return {
        text: `${doc}\n\n---\n本机已索引可用字体（${fonts.length} 款）：${fonts.map(f => f.family).join('、')}`,
        structured: { count: fonts.length, fonts },
      };
    }
    if (topic === 'index') {
      const indexPath = join(PLUGIN_ROOT, 'styles', '_INDEX.md');
      const text = existsSync(indexPath) ? readFileSync(indexPath, 'utf8') : '';
      return { text, structured: { styles: parseStyleCatalog() } };
    }
    const cleanSlug = topic.replace(/[^a-zA-Z0-9_-]/g, '');
    const stylePath = join(PLUGIN_ROOT, 'styles', `${cleanSlug}.md`);
    if (existsSync(stylePath)) {
      return { text: readFileSync(stylePath, 'utf8'), structured: { slug: cleanSlug } };
    }
    const baseline = join(PLUGIN_ROOT, 'styles', '_BASELINE.md');
    return {
      text: existsSync(baseline) ? readFileSync(baseline, 'utf8') : `Style not found: ${topic}`,
      structured: { slug: '_BASELINE' },
    };
  }

  if (name === 'app_get_card') {
    const card = readCards().find(c => c.id === args.id);
    if (!card) throw new Error(`Card not found: ${args.id}`);
    return { text: card.title, structured: card };
  }

  if (name === 'app_list_cards') {
    let cards = readCards();
    const q = String(args?.query || '').trim().toLowerCase();
    if (args?.pinnedOnly) cards = cards.filter(c => c.pinned);
    if (q) {
      cards = cards.filter(c =>
        `${c.title} ${c.style} ${c.frame} ${c.caption}`.toLowerCase().includes(q),
      );
    }
    cards.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || String(b.createdAt).localeCompare(String(a.createdAt)));
    const summaries = cards.map(({ html, paletteCss, ornament, ...rest }) => ({
      ...rest,
      ornamentName: ornament?.name || '',
      htmlLength: (html || '').length,
    }));
    return { text: `${summaries.length} cards`, structured: { cards: summaries } };
  }

  if (name === 'app_pin_card') {
    const list = readCards();
    const card = list.find(c => c.id === args.id);
    if (!card) throw new Error('Card not found');
    card.pinned = Boolean(args.pinned);
    saveCards(list);
    return { text: card.pinned ? 'pinned' : 'unpinned', structured: { id: card.id, pinned: card.pinned } };
  }

  if (name === 'app_delete_card') {
    const list = readCards();
    const next = list.filter(c => c.id !== args.id);
    saveCards(next);
    return { text: 'deleted', structured: { id: args.id, deleted: next.length !== list.length } };
  }

  if (name === 'app_fetch_font_chunk') {
    const data = assets.fetchFontChunk(args.family, args.offset, args.length);
    return { text: `font chunk ${data.family}`, structured: data };
  }

  if (name === 'app_fetch_vendor_chunk') {
    const data = assets.fetchVendorChunk(args.asset, args.offset, args.length);
    return { text: `vendor chunk ${data.asset}`, structured: data };
  }

  if (name === 'app_export_card') {
    const card = readCards().find(c => c.id === args.id);
    if (!card) throw new Error('Card not found');
    const out = assets.exportStandaloneHtml(card, extractFrameCssFromCardHtml());
    return { text: `已导出：${out.path}`, structured: out };
  }

  if (name === 'app_export_anthology') {
    let cards = readCards();
    const pinnedOnly = args?.pinnedOnly !== false;
    if (pinnedOnly) cards = cards.filter(c => c.pinned);
    if (!cards.length) {
      throw new Error(pinnedOnly ? '暂无已收藏卡片，先给喜欢的卡片点亮 ★ 再合订吧' : '暂无可合订的卡片');
    }
    cards.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || String(b.createdAt).localeCompare(String(a.createdAt)));
    const selected = cards.slice(0, 40);
    const out = assets.exportAnthologyHtml(selected, extractFrameCssFromCardHtml(), {
      title: String(args?.title || (pinnedOnly ? 'VCP 收藏手账合订本' : 'VCP 近期卡片合订本')).trim().slice(0, 80),
    });
    return { text: `已导出合订本（${out.count} 张）：${out.path}`, structured: out };
  }

  if (name === 'app_reroll_ornament') {
    const list = readCards();
    const card = list.find(c => c.id === args.id);
    if (!card) throw new Error('Card not found');
    card.ornament = rerollCardOrnament({
      currentId: card.ornament?.id || '',
      style: card.style,
      frame: card.frame,
      toNone: Boolean(args.clear),
    });
    saveCards(list);
    return {
      text: card.ornament ? `已更换暗纹：${card.ornament.name}` : '已清除暗纹',
      structured: { id: card.id, ornament: card.ornament },
    };
  }

  if (name === 'app_save_png') {
    const card = args.id ? readCards().find(c => c.id === args.id) : null;
    const out = assets.saveExportedPng({
      id: card?.id || args.id || Date.now(),
      title: card?.title || args.title || 'vcp-card',
      pngBase64: args.pngBase64,
    });
    return { text: `已保存 PNG：${out.path}`, structured: out };
  }

  if (name === 'app_studio_catalog') {
    const styles = parseStyleCatalog();
    const fonts = assets.listUniqueFonts(Boolean(args?.rescanFonts));
    const fontInfo = assets.getFontDiagnostics();
    const prefs = readPrefs();
    const cardCount = readCards().length;
    const ornaments = listOrnamentMotifs();
    return { text: 'catalog loaded', structured: { styles, fonts, fontInfo, prefs, cardCount, ornaments } };
  }

  if (name === 'app_rescan_fonts') {
    const { fonts, fontInfo } = assets.rescanFonts();
    return { text: `indexed ${fonts.length} fonts`, structured: { fonts, fontInfo } };
  }

  if (name === 'app_set_prefs') {
    const prefs = updatePrefs(args);
    const extra = Array.isArray(args?.extraFontDirs) ? assets.rescanFonts() : {};
    return { text: 'prefs updated', structured: { ...prefs, ...extra } };
  }

  throw new Error(`Unknown tool: ${name}`);
}

// ---- JSON-RPC 2.0 stdio transport ----
function dispatch(req) {
  const method = req.method;
  const params = req.params || {};

  if (method === 'initialize') {
    const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
    const v = params.protocolVersion;
    return {
      protocolVersion: versions.includes(v) ? v : versions[0],
      capabilities: { tools: {}, resources: {} },
      serverInfo: { name: 'agy-vcp-cards', version: '0.4.0' },
    };
  }

  if (method === 'ping') return {};
  if (method === 'tools/list') return { tools: TOOLS };

  if (method === 'resources/list') {
    return {
      resources: [
        { uri: CARD_URI, name: 'VCP Visual Card', mimeType: APP_MIME, _meta: { ui: { prefersBorder: false } } },
        { uri: STUDIO_URI, name: 'VCP Visual Gallery & Studio', mimeType: APP_MIME, _meta: { ui: { prefersBorder: false } } },
      ],
    };
  }

  if (method === 'resources/templates/list') return { resourceTemplates: [] };

  if (method === 'resources/read') {
    if (params.uri === CARD_URI) {
      return {
        contents: [{
          uri: CARD_URI,
          mimeType: APP_MIME,
          text: readFileSync(join(__dirname, 'ui', 'card.html'), 'utf8'),
          _meta: { ui: { prefersBorder: false } },
        }],
      };
    }
    if (params.uri === STUDIO_URI) {
      return {
        contents: [{
          uri: STUDIO_URI,
          mimeType: APP_MIME,
          text: readFileSync(join(__dirname, 'ui', 'studio.html'), 'utf8'),
          _meta: { ui: { prefersBorder: false } },
        }],
      };
    }
    throw Object.assign(new Error(`Resource not found: ${params.uri}`), { rpcCode: -32002 });
  }

  if (method === 'tools/call') {
    try {
      const { text, structured } = invokeTool(params.name, params.arguments || {});
      return {
        content: [{ type: 'text', text }],
        structuredContent: structured,
      };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: 'text', text: error?.message || String(error) }],
      };
    }
  }

  throw Object.assign(new Error(`Method not found: ${method}`), { rpcCode: -32601 });
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch (err) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } }) + '\n');
    return;
  }
  if (!Object.prototype.hasOwnProperty.call(req, 'id')) return; // notification
  let reply;
  try {
    reply = { result: dispatch(req) };
  } catch (err) {
    reply = { error: { code: err?.rpcCode || -32603, message: err?.message || String(err) } };
  }
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: req.id, ...reply }) + '\n');
});
