// VCPColorEngine (OKLCH perceptual palette generator with WCAG contrast projection).
// Base physics & presets adapted under MIT License from plolpl789/dsh-raw-html-v2,
// extended with Antigravity-native presets (`neon-prism`, `botanical`, `amber-paper`).

export class VCPColorEngine {
  static clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  static lerp(a, b, t) { return a + (b - a) * t; }
  static mod360(x) { return ((x % 360) + 360) % 360; }
  static angleDist(a, b) { return Math.abs(((a - b) % 360 + 540) % 360 - 180); }
  static lerpAngle(a, b, t) {
    const d = ((b - a) % 360 + 540) % 360 - 180;
    return this.mod360(a + d * t);
  }

  static oklchToHex(L, C, h) {
    const hRad = (h * Math.PI) / 180;
    const a = C * Math.cos(hRad);
    const b = C * Math.sin(hRad);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
    const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    const gamma = x => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(0, x), 1 / 2.4) - 0.055);
    const toHex = x => Math.round(this.clamp(gamma(x), 0, 1) * 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
  }

  static hexToRgb(hex) {
    let h = String(hex || '').replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return [0, 0, 0];
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }

  static hexToOklch(hex) {
    const [r, g, b] = this.hexToRgb(hex);
    const lin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const lr = lin(r), lg = lin(g), lb = lin(b);
    const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
    const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
    const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;
    const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
    const L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
    const oa = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
    const ob = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;
    return { L, C: Math.hypot(oa, ob), h: (Math.atan2(ob, oa) * 180 / Math.PI + 360) % 360 };
  }

  static inGamut(L, C, h) {
    const hRad = (h * Math.PI) / 180;
    const a = C * Math.cos(hRad), b = C * Math.sin(hRad);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
    const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    const eps = 1e-4;
    return r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && bl >= -eps && bl <= 1 + eps;
  }

  static maxChroma(L, h) {
    let lo = 0, hi = 0.4;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (this.inGamut(L, mid, h)) lo = mid; else hi = mid;
    }
    return lo;
  }

  static relativeLuminance(hex) {
    const [r, g, b] = this.hexToRgb(hex);
    const f = c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }

  static contrastRatio(hexA, hexB) {
    const y1 = this.relativeLuminance(hexA), y2 = this.relativeLuminance(hexB);
    const hi = Math.max(y1, y2), lo = Math.min(y1, y2);
    return (hi + 0.05) / (lo + 0.05);
  }

  static kelvinToHueChroma(kelvin) {
    const k = this.clamp(kelvin, 1000, 30000) / 100;
    const hWarm = 32 + Math.log(Math.max(1, k)) * 14;
    const cWarm = 0.06 * (1 - k / 100);
    const hCold = 220 + Math.min(60, Math.max(0, k - 66) * 0.4);
    const cCold = 0.04 + Math.min(0.06, Math.max(0, k - 66) * 0.0008);
    const t = this.clamp((k - 60) / 12, 0, 1);
    return {
      kelvin: Math.round(kelvin),
      h: this.lerpAngle(hWarm, hCold, t),
      c: this.clamp(this.lerp(cWarm, cCold, t), 0.005, 0.12),
    };
  }

  static PRESETS = {
    editorial: { thermalSoul: 6000, valence: 0.1, arousal: 0.5, entropy: 0.05, darkNative: false, accentHue: 220, accentC: 0.22 },
    chiaroscuro: { thermalSoul: 2400, valence: 0.2, arousal: 0.35, entropy: 0.15, darkNative: true, accentHue: 42 },
    fauvism: { thermalSoul: 5000, valence: 0.3, arousal: 0.85, entropy: 0.3, darkNative: true },
    cyberpunk: { thermalSoul: 18000, valence: -0.1, arousal: 0.7, entropy: 0.15, darkNative: true, accentHue: 170, accentC: 0.22 },
    wabi_sabi: { thermalSoul: 4000, valence: 0.4, arousal: 0.25, entropy: 0.35, darkNative: false },
    'cyber-hacker': { thermalSoul: 18000, valence: -0.2, arousal: 0.6, entropy: 0.15, darkNative: true, accentHue: 170, accentC: 0.22 },
    'jiangnan-scholar': { thermalSoul: 3000, valence: 0.4, arousal: 0.25, entropy: 0.35, darkNative: false },
    'void-prophet': { thermalSoul: 20000, valence: 0.1, arousal: 0.5, entropy: 0.7, darkNative: true },
    // Hajimi Antigravity-native presets
    'neon-prism': { thermalSoul: 15000, valence: 0.25, arousal: 0.68, entropy: 0.32, darkNative: true, accentHue: 292, accentC: 0.22 },
    botanical: { thermalSoul: 4800, valence: 0.45, arousal: 0.3, entropy: 0.22, darkNative: false, accentHue: 148, accentC: 0.12 },
    'amber-paper': { thermalSoul: 3200, valence: 0.35, arousal: 0.42, entropy: 0.25, darkNative: false, accentHue: 34, accentC: 0.16 },
  };

  static projectContrast(fg, bg, required) {
    const bgHex = this.oklchToHex(bg.L, bg.C, bg.H);
    const measure = () => this.contrastRatio(this.oklchToHex(fg.L, fg.C, fg.H), bgHex);
    if (measure() >= required) return false;
    const dir = fg.L > bg.L ? 1 : -1;
    let adjusted = false;
    for (let i = 0; i < 60; i++) {
      fg.L = this.clamp(fg.L + dir * 0.008, 0.02, 0.98);
      adjusted = true;
      if (measure() >= required) return true;
    }
    return adjusted;
  }

  static generate(opts = {}) {
    const presetKey = opts.movement || opts.preset;
    const preset = presetKey ? this.PRESETS[presetKey] : null;
    const p = preset ? { ...preset } : {};

    if (typeof opts.thermalSoul === 'number') p.thermalSoul = opts.thermalSoul;
    if (typeof opts.valence === 'number') p.valence = opts.valence;
    if (typeof opts.arousal === 'number') p.arousal = opts.arousal;
    if (typeof opts.entropy === 'number') p.entropy = opts.entropy;
    if (typeof opts.darkNative === 'boolean') p.darkNative = opts.darkNative;
    if (opts.mode === 'dark') p.darkNative = true;
    else if (opts.mode === 'light') p.darkNative = false;

    const dark = p.darkNative !== false;
    const V = this.clamp(p.valence === undefined ? 0 : p.valence, -1, 1);
    const A = this.clamp(p.arousal === undefined ? 0.5 : p.arousal, 0, 1);
    const H = this.clamp(p.entropy === undefined ? 0.3 : p.entropy, 0, 1);

    const soul = this.kelvinToHueChroma(p.thermalSoul === undefined ? 4500 : p.thermalSoul);
    const baseL = dark ? 0.08 + (V + 1) * 0.035 + H * 0.02 : 0.96 - (1 - V) * 0.03 - H * 0.02;
    const baseC = soul.c * (0.3 + H * 0.7);
    const baseH = soul.h;

    const accentExplicit = p.accentHue != null || opts.accentHue != null || opts.accentHex != null;
    let accentH, accentC, accentL;
    const autoAccentL = dark ? this.lerp(0.68, 0.82, (V + 1) / 2) : this.lerp(0.35, 0.48, 1 - (V + 1) / 2);
    if (typeof opts.accentHex === 'string' && opts.accentHex.trim().startsWith('#')) {
      const oc = this.hexToOklch(opts.accentHex);
      accentH = oc.h;
      accentC = Math.max(0.06 + A * 0.2, oc.C);
      accentL = autoAccentL;
    } else {
      accentH = typeof opts.accentHue === 'number'
        ? opts.accentHue
        : (p.accentHue != null ? p.accentHue : this.mod360(baseH + 137.5077 * A * (1 + (1 - H) * 0.2)));
      accentC = 0.06 + A * 0.2;
      accentL = autoAccentL;
    }
    if (typeof p.accentC === 'number' && !opts.accentHex) accentC = p.accentC;
    if (typeof p.accentL === 'number') accentL = p.accentL;
    accentC = this.clamp(accentC, 0.04, 0.34);
    accentL = this.clamp(accentL, 0.15, 0.95);

    if (!accentExplicit && accentL >= 0.2 && accentL <= 0.55 && accentC > 0.04 && accentH >= 85 && accentH <= 135) {
      const w = this.clamp(1 - Math.abs(accentH - 110) / 25, 0, 1);
      if (w > 0.01) {
        accentH = this.lerpAngle(accentH, accentH < 110 ? 65 : 155, 0.3 * w);
        accentC = accentC * (1 - 0.15 * w);
      }
    }

    const deltaL = dark ? 1 : -1;
    const textL = dark ? this.clamp(0.94 + V * 0.04, 0.02, 0.98) : this.clamp(0.12 - V * 0.04, 0.02, 0.98);
    const mutedL = this.clamp(textL + (dark ? -0.35 : 0.35), 0.02, 0.98);
    const textC = this.clamp(baseC * 0.2 * (1 - H), 0, 0.1);
    const tokens = {
      base: { L: baseL, C: baseC, H: baseH },
      surface: { L: this.clamp(baseL + 0.05 * deltaL, 0.02, 0.98), C: this.clamp(baseC * 1.1, 0, 0.2), H: baseH },
      border: { L: this.clamp(baseL + 0.12 * deltaL, 0.02, 0.98), C: this.clamp(baseC * 1.5, 0, 0.25), H: this.mod360(baseH + 10) },
      textPrimary: { L: textL, C: textC, H: baseH },
      textMuted: { L: mutedL, C: textC, H: baseH },
      accentPrimary: { L: accentL, C: accentC, H: accentH },
      accentSecondary: { L: this.clamp(accentL * (dark ? 0.9 : 1.06), 0.02, 0.98), C: this.clamp(accentC * 0.8, 0, 0.3), H: this.mod360(accentH + 40) },
      codeBg: { L: this.clamp(baseL - (dark ? 0.03 : 0.06), 0.02, 0.98), C: this.clamp(baseC * 0.8, 0, 0.15), H: baseH },
      codeText: { L: dark ? 0.85 : 0.3, C: 0.06, H: accentH },
      danger: { L: dark ? 0.62 : 0.5, C: 0.2, H: 25 },
      glow: { L: accentL, C: this.clamp(accentC * 1.15, 0, 0.35), H: accentH },
    };

    for (const k of Object.keys(tokens)) {
      const tk = tokens[k];
      const maxC = this.maxChroma(tk.L, tk.H);
      if (tk.C > maxC) tk.C = maxC;
    }

    const pairs = [
      ['textPrimary', 'base', 7],
      ['textPrimary', 'surface', 4.5],
      ['textMuted', 'base', 4.5],
      ['accentPrimary', 'base', 4.5],
      ['accentSecondary', 'base', 4.5],
      ['codeText', 'codeBg', 4.5],
      ['danger', 'base', 4.5],
      ['glow', 'base', 3],
    ];
    for (let pass = 0; pass < 3; pass++) {
      let anyFix = false;
      for (const [fgK, bgK, req] of pairs) {
        if (this.projectContrast(tokens[fgK], tokens[bgK], req)) anyFix = true;
      }
      for (const k of Object.keys(tokens)) {
        const tk = tokens[k];
        const maxC = this.maxChroma(tk.L, tk.H);
        if (tk.C > maxC) tk.C = maxC;
      }
      if (!anyFix) break;
    }

    const hex = {}, okl = {};
    for (const k of Object.keys(tokens)) {
      const t = tokens[k];
      hex[k] = this.oklchToHex(t.L, t.C, t.H);
      okl[k] = `oklch(${(t.L * 100).toFixed(1)}% ${+t.C.toFixed(4)} ${this.mod360(t.H).toFixed(1)})`;
    }

    return {
      dark,
      hex,
      cssOklch: okl,
      toCSS() {
        const kebab = k => k.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
        const out = [];
        for (const k of Object.keys(hex)) {
          out.push(`--vcp-${kebab(k)}: ${hex[k]};`);
          out.push(`--vcp-${kebab(k)}: ${okl[k]};`);
        }
        if (hex.accentPrimary) {
          out.push(`--vcp-accent: ${hex.accentPrimary};`);
          out.push(`--vcp-accent: ${okl.accentPrimary};`);
        }
        return out.join('\n');
      },
    };
  }
}
