// Font & vendor discovery + chunked base64 transfer + self-contained HTML exporter.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, extname, join, resolve, sep } from 'node:path';

function expandHome(p) {
  const s = String(p || '').trim();
  if (!s) return '';
  if (s === '~') return homedir();
  if (/^~[\\/]/.test(s)) return join(homedir(), s.slice(2));
  return s;
}

const FONT_MIME = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

const FONT_FORMAT = {
  '.woff2': 'woff2',
  '.woff': 'woff',
  '.ttf': 'truetype',
  '.otf': 'opentype',
};

// Known filename -> Lanxi-* alias mappings (matches dsh-raw-html-v2 §0.0 / §0.1)
const EXPLICIT_ALIASES = {
  'Aa狂派手书': 'Lanxi-狂派手书',
};

export function createAssetResolver({ pluginRoot, dataDir, getExtraFontDirs = () => [] }) {
  const dshPkgRoot = join(homedir(), '.dsh', 'profiles', 'desktop', 'node_modules', 'dsh-raw-html-v2');
  let fontIndex = null;
  let lastScanMs = 0;

  function fontSearchDirs() {
    const candidates = [
      join(pluginRoot, 'assets', 'fonts'),
      join(dataDir, 'fonts'),
      ...getExtraFontDirs().map(expandHome),
      join(dshPkgRoot, 'assets', 'fonts'),
    ];
    return candidates.filter(dir => dir && existsSync(dir));
  }

  function vendorSearchDirs() {
    return [
      join(pluginRoot, 'assets', 'vendor'),
      join(dshPkgRoot, 'assets', 'vendor'),
    ].filter(dir => existsSync(dir));
  }

  function walkFonts(dir, out) {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of entries) {
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        walkFonts(full, out);
      } else {
        const ext = extname(ent.name).toLowerCase();
        if (!FONT_MIME[ext]) continue;
        const stem = basename(ent.name, ext);
        const alias = EXPLICIT_ALIASES[stem] || stem;
        if (!out.has(alias)) {
          let size = 0;
          try { size = statSync(full).size; } catch {}
          out.set(alias, {
            family: alias,
            file: full,
            ext,
            mime: FONT_MIME[ext],
            format: FONT_FORMAT[ext],
            size,
          });
        }
        // Also allow matching by bare filename stem when an alias differs
        if (alias !== stem && !out.has(stem)) {
          out.set(stem, out.get(alias));
        }
      }
    }
  }

  function getFontIndex(force = false) {
    const now = Date.now();
    if (!force && fontIndex && now - lastScanMs < 15_000) return fontIndex;
    const map = new Map();
    for (const dir of fontSearchDirs()) walkFonts(dir, map);
    fontIndex = map;
    lastScanMs = now;
    return map;
  }

  function listUniqueFonts(force = false) {
    const seenFiles = new Set();
    const list = [];
    for (const entry of getFontIndex(force).values()) {
      if (seenFiles.has(entry.file)) continue;
      seenFiles.add(entry.file);
      list.push({
        family: entry.family,
        ext: entry.ext,
        size: entry.size,
      });
    }
    return list.sort((a, b) => a.family.localeCompare(b.family, 'zh-CN'));
  }

  function getFontDiagnostics() {
    const extraDirs = getExtraFontDirs().map(dir => {
      const resolved = expandHome(dir);
      return {
        dir,
        exists: Boolean(resolved && existsSync(resolved)),
      };
    });
    return {
      activeDirs: fontSearchDirs(),
      extraDirs,
      defaultUserFontDir: join(dataDir, 'fonts'),
      fontCount: listUniqueFonts(false).length,
    };
  }

  function rescanFonts() {
    const fonts = listUniqueFonts(true);
    return {
      fonts,
      fontInfo: getFontDiagnostics(),
    };
  }

  function detectUsedFonts(html = '') {
    const text = String(html || '');
    if (!text) return [];
    const index = getFontIndex();
    const found = [];
    const seen = new Set();
    for (const [family, entry] of index.entries()) {
      if (seen.has(entry.file)) continue;
      if (text.includes(family)) {
        seen.add(entry.file);
        found.push(entry.family);
      }
    }
    return found;
  }

  const base64Cache = new Map();
  function readBase64Cached(filePath) {
    const stat = statSync(filePath);
    const key = `${filePath}:${stat.mtimeMs}:${stat.size}`;
    const hit = base64Cache.get(key);
    if (hit) return hit;
    const b64 = readFileSync(filePath).toString('base64');
    // Keep cache bounded to 10 most recent binaries
    if (base64Cache.size >= 10) {
      const oldest = base64Cache.keys().next().value;
      base64Cache.delete(oldest);
    }
    base64Cache.set(key, b64);
    return b64;
  }

  function fetchFontChunk(family, offset = 0, length = 380_000) {
    const entry = getFontIndex().get(family);
    if (!entry) throw new Error(`Font not found: ${family}`);
    const b64 = readBase64Cached(entry.file);
    const start = Math.max(0, Number(offset) || 0);
    const sliceLen = Math.min(480_000, Math.max(64_000, Number(length) || 380_000));
    const chunk = b64.slice(start, start + sliceLen);
    return {
      family: entry.family,
      mime: entry.mime,
      format: entry.format,
      totalLength: b64.length,
      offset: start,
      nextOffset: start + chunk.length,
      done: start + chunk.length >= b64.length,
      chunk,
    };
  }

  function resolveVendorFile(relPath) {
    const clean = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean || clean.includes('..') || !/^[a-zA-Z0-9._/-]+$/.test(clean)) {
      throw new Error(`Invalid vendor asset path: ${relPath}`);
    }
    for (const dir of vendorSearchDirs()) {
      const root = resolve(dir);
      const full = resolve(root, clean);
      if (full !== root && !full.startsWith(root + sep)) continue;
      if (existsSync(full) && statSync(full).isFile()) return full;
    }
    throw new Error(`Vendor asset not found: ${clean}`);
  }

  function fetchVendorChunk(asset, offset = 0, length = 380_000) {
    const full = resolveVendorFile(asset);
    const ext = extname(full).toLowerCase();
    const isBinary = Boolean(FONT_MIME[ext]);
    const content = isBinary ? readBase64Cached(full) : readFileSync(full, 'utf8');
    const start = Math.max(0, Number(offset) || 0);
    const sliceLen = Math.min(480_000, Math.max(64_000, Number(length) || 380_000));
    const chunk = content.slice(start, start + sliceLen);
    return {
      asset,
      encoding: isBinary ? 'base64' : 'utf8',
      mime: FONT_MIME[ext] || (ext === '.css' ? 'text/css' : 'text/javascript'),
      totalLength: content.length,
      offset: start,
      nextOffset: start + chunk.length,
      done: start + chunk.length >= content.length,
      chunk,
    };
  }

  function buildFontFaceCssForExport(families = []) {
    const blocks = [];
    const index = getFontIndex();
    for (const family of families) {
      const entry = index.get(family);
      if (!entry) continue;
      // Avoid embedding >8MB fonts into exported HTML unless explicitly tiny
      if (entry.size > 9 * 1024 * 1024) continue;
      const b64 = readBase64Cached(entry.file);
      blocks.push(
        `@font-face{font-family:'${entry.family.replace(/'/g, "\\'")}';src:url(data:${entry.mime};base64,${b64}) format('${entry.format}');font-display:swap;}`,
      );
    }
    return blocks.join('\n');
  }

  function exportStandaloneHtml(card, frameCss) {
    const exportsDir = join(dataDir, 'exports');
    mkdirSync(exportsDir, { recursive: true });
    const safeTitle = String(card.title || 'vcp-card')
      .replace(/[\\/:*?"<>|\r\n]+/g, '-')
      .replace(/\s+/g, '-')
      .slice(0, 48) || 'vcp-card';
    const filename = `${safeTitle}-${String(card.id || Date.now()).slice(-6)}.html`;
    const filePath = join(exportsDir, filename);
    const escHtml = s => String(s || '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
    const fontCss = buildFontFaceCssForExport(card.fonts || []);
    const accentDecl = card.accent && /^#[0-9a-fA-F]{3,8}$/.test(String(card.accent).trim())
      ? `--vcp-accent: ${String(card.accent).trim()};\n`
      : '';
    const paletteRule = (card.paletteCss || accentDecl)
      ? `:root, .vcp-shell, #vcp-root {\n${accentDecl}${card.paletteCss || ''}\n}`
      : '';
    let footerHtml = '';
    if (card.frame === 'ticket') {
      const stubLabel = escHtml(card.caption || `VCP · ${(card.style || 'TICKET').toUpperCase()} · ${String(card.id || '').slice(-4).toUpperCase()}`);
      const bars = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 1, 2].map(w => `<i style="width:${w}px"></i>`).join('');
      footerHtml = `<div class="vcp-ticket-stub"><span>${stubLabel}</span><span class="vcp-ticket-bars" aria-hidden="true">${bars}</span></div>`;
    } else if (card.caption) {
      footerHtml = `<div class="vcp-frame-caption">${escHtml(card.caption)}</div>`;
    }
    const ornamentHtml = card.ornament?.svg
      ? `<div class="vcp-ornament" data-pos="${String(card.ornament.placement || 'corner-br').replace(/[^a-z0-9-]/gi, '')}" aria-hidden="true">${card.ornament.svg}</div>`
      : '';
    const inlineVignetteScript = card.ornament?.inlineVignette?.svg
      ? `\n(function(){var inner=document.querySelector('.vcp-card-inner');if(!inner)return;var ps=[].slice.call(inner.querySelectorAll('p')).filter(function(p){return !p.closest('button,table,pre,code,.mermaid,.katex')&&(p.textContent||'').trim().length>=8;});for(var i=0;i<ps.length;i++){var p=ps[i],n=p.nextElementSibling,par=p.parentElement;if(!n||n.tagName!=='P'||!par)continue;var d=getComputedStyle(par).display;if(d==='grid'||d==='inline-grid')continue;if((d==='flex'||d==='inline-flex')&&getComputedStyle(par).flexDirection.indexOf('column')!==0)continue;var v=document.createElement('div');v.className='vcp-inline-vignette';v.setAttribute('aria-hidden','true');v.innerHTML=${JSON.stringify(card.ornament.inlineVignette.svg)};p.after(v);break;}})();`
      : '';
    const doc = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(card.title || 'VCP Visual Card')}</title>
<style>
${fontCss}
${paletteRule}
html, body { margin: 0; padding: 24px 16px; min-height: 100vh; box-sizing: border-box; background: ${card.mode === 'dark' ? '#0e0f14' : '#ece9e2'}; display: flex; justify-content: center; align-items: flex-start; font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
.export-wrap { width: 100%; max-width: 780px; }
${frameCss}
</style>
</head>
<body>
<div class="export-wrap">
  <div class="vcp-shell" data-frame="${escHtml(card.frame || 'editorial')}" data-theme="${escHtml(card.mode || 'light')}">
    <div class="vcp-card-inner">${card.html || ''}</div>
    ${ornamentHtml}
    ${footerHtml}
  </div>
</div>
<script>
window.input = window.sendPrompt = window.__vcpInput = function(text) {
  if (navigator.clipboard) navigator.clipboard.writeText(String(text || '')).catch(function(){});
  alert('已复制回复内容（导出文件离线模式）：\\n' + text);
};${inlineVignetteScript}
</script>
</body>
</html>`;
    writeFileSync(filePath, doc, 'utf8');
    return { path: filePath, filename, bytes: Buffer.byteLength(doc, 'utf8') };
  }

  function saveExportedPng({ id, title, pngBase64 } = {}) {
    const raw = String(pngBase64 || '').replace(/^data:image\/png;base64,/i, '').replace(/\s+/g, '');
    if (!raw) throw new Error('PNG data is empty');
    if (raw.length > 28 * 1024 * 1024) throw new Error('PNG payload exceeds 20 MB limit');
    const buf = Buffer.from(raw, 'base64');
    // Verify PNG signature (89 50 4E 47 0D 0A 1A 0A)
    if (
      buf.length < 16 ||
      buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47 ||
      buf[4] !== 0x0d || buf[5] !== 0x0a || buf[6] !== 0x1a || buf[7] !== 0x0a
    ) {
      throw new Error('Invalid PNG image payload');
    }
    const exportsDir = join(dataDir, 'exports');
    mkdirSync(exportsDir, { recursive: true });
    const safeTitle = String(title || 'vcp-card')
      .replace(/[\\/:*?"<>|\r\n]+/g, '-')
      .replace(/\s+/g, '-')
      .slice(0, 48) || 'vcp-card';
    const filename = `${safeTitle}-${String(id || Date.now()).slice(-6)}.png`;
    const filePath = join(exportsDir, filename);
    writeFileSync(filePath, buf);
    return { path: filePath, filename, bytes: buf.length };
  }

  return {
    listUniqueFonts,
    getFontDiagnostics,
    rescanFonts,
    detectUsedFonts,
    fetchFontChunk,
    fetchVendorChunk,
    exportStandaloneHtml,
    saveExportedPng,
  };
}
