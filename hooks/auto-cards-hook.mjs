#!/usr/bin/env node
// Lightweight cross-platform lifecycle hook for agy-vcp-cards (SessionStart & PreInvocation).
// Syncs live prefs.json (autoCards, autoCardLevel, defaultFrame, defaultStyle) with minimal tokens.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const VALID_FRAMES = ['auto', 'editorial', 'ticket', 'receipt', 'letter', 'polaroid', 'vinyl', 'terminal', 'glass-prism', 'raw'];
const VALID_LEVELS = ['conservative', 'balanced', 'proactive'];
const VALID_ORNAMENT_CHANCES = [0, 35, 60, 100];
const MAX_STATE_CONVERSATIONS = 40;

const DATA_DIR =
  process.env.PLUGIN_DATA ||
  process.env.AGY_VCP_DATA_DIR ||
  join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-vcp-cards');

const PREFS_FILE = join(DATA_DIR, 'prefs.json');
const STATE_FILE = join(DATA_DIR, '.hook-state.json');

function readJsonSafe(file, fallback) {
  try {
    if (!existsSync(file)) return fallback;
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonSafe(file, value) {
  try {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(value) + '\n', 'utf8');
    renameSync(tmp, file);
  } catch {
    // Non-fatal: never block conversation on state cache write failure
  }
}

function readStdin() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function parsePayload(raw) {
  if (!raw || !raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function normalizeStyle(val) {
  if (typeof val !== 'string') return 'auto';
  const clean = val.trim().toLowerCase();
  if (!clean || clean === 'auto') return 'auto';
  return /^[a-z0-9][a-z0-9_-]{0,58}$/.test(clean) ? clean : 'auto';
}

function readPrefs() {
  const raw = readJsonSafe(PREFS_FILE, {});
  const rawChance = Number(raw.ornamentChance);
  return {
    autoCards: typeof raw.autoCards === 'boolean' ? raw.autoCards : true,
    autoCardLevel: VALID_LEVELS.includes(raw.autoCardLevel) ? raw.autoCardLevel : 'balanced',
    defaultFrame: VALID_FRAMES.includes(raw.defaultFrame) ? raw.defaultFrame : 'auto',
    defaultStyle: normalizeStyle(raw.defaultStyle),
    ornamentChance: VALID_ORNAMENT_CHANCES.includes(rawChance) ? rawChance : 60,
  };
}

function emit(steps) {
  process.stdout.write(JSON.stringify({ injectSteps: steps }) + '\n');
}

function systemStep(text) {
  return { systemMessage: { systemMessage: text } };
}

function isPlainTextRequest(text) {
  return /纯文字|纯文本|不用卡片|不要卡片|别出卡|别用卡片|关掉卡片|关闭卡片|暂停出卡|plain\s*text|no\s*card/i.test(text);
}

function isTinyAck(text) {
  const clean = text.trim();
  if (!clean) return true;
  if (/^:[^:\s]{1,24}:$/.test(clean)) return true;
  return /^(好|好的|行|可以|嗯|哦|啊|要|不要|谢谢|收到|ok|yes|no|thx)[!！。.~～\s]*$/i.test(clean);
}

function isTrivialAck(text) {
  const clean = text.trim();
  if (isTinyAck(clean)) return true;
  if (/^(可以的|行的|多谢|感谢|明白|了解|懂了|没问题|没毛病|赞|棒|很好|做的很好|做得很好|太棒了|真棒|厉害|文笔好|哈哈+|666+|okay|yep|nope|sure|thanks|cool|nice|great|got\s*it)[!！。.~～\s]*$/i.test(clean)) {
    return true;
  }
  if (clean.length <= 4 && !/[?？吗呢啥咋怎]/.test(clean) && !/卡片|画廊|票根|笺信|公式|流程图|写诗|小诗/.test(clean)) {
    return true;
  }
  return false;
}

function isComplexOrVisualPrompt(text) {
  const clean = text.trim();
  if (clean.length >= 18) return true;
  return /对比|区别|差异|总结|复盘|分析|诊断|排查|计划|清单|架构|原理|公式|流程图|图表|报告|科普|教程|方案|路线图|推荐|设计|写一?首|小诗|诗歌|书信|信笺|故事|散文|卡片|画廊|票根|笺信|compare|summary|plan|diagram|mermaid|katex|poem|letter/i.test(clean);
}

const LEVEL_CN = { conservative: '克制', balanced: '均衡', proactive: '积极' };

function formatPrefsSummary(prefs) {
  const parts = [`频率：${LEVEL_CN[prefs.autoCardLevel] || '均衡'}`];
  parts.push(prefs.defaultFrame === 'auto' ? '默认卡型：auto' : `默认卡型：${prefs.defaultFrame}`);
  if (prefs.defaultStyle !== 'auto') parts.push(`默认风格：${prefs.defaultStyle}`);
  parts.push(prefs.ornamentChance === 0 ? '小装饰：关闭' : `小装饰：${prefs.ornamentChance}%`);
  return parts.join(' · ');
}

function buildStatusMessage(prefs, changed = false) {
  const prefix = changed ? '[agy-vcp-cards 偏好已实时更新]' : '[agy-vcp-cards 实时偏好]';
  if (!prefs.autoCards) {
    return `${prefix} 主动视觉出卡模式：已关闭。本轮起默认使用纯文字回复；除非用户明确要求制作卡片或打开 VCP 视觉画廊，否则不要主动调用 render_card / render_page。`;
  }
  const styleRule = prefs.defaultStyle !== 'auto'
    ? `偏好风格已锁定为「${prefs.defaultStyle}」（未临时指定其他风格时优先沿用其色板与气质）。`
    : '';
  const ornamentRule = prefs.ornamentChance > 0
    ? `偶遇小装饰已开启（${prefs.ornamentChance}%）：引擎会自动按概率印上暗纹与段间分隔小图；你在写卡片正文时也可随缘在文字旁、标题侧或留白处手绘 1 枚轻盈双色细线 SVG 小插画（标本/小猫/热茶/星月/标尺/涂鸦，偶尔留白更有惊喜感）。`
    : '偶遇小装饰已关闭：请保持纯洁留白，不额外添加装饰性小插画。';
  const levelRule =
    prefs.autoCardLevel === 'conservative'
      ? '当前为【克制】档：仅在复杂结构化分析、多维对比、公式/流程图、长计划清单或诗文书信创作时主动出卡，常规短问答保持纯文字。'
      : prefs.autoCardLevel === 'proactive'
        ? '当前为【积极】档：除极简确认外，优先用精炼的 agy-vcp-cards_vcp.render_card 承载绝大多数回复，卡片外仅补 1 句导语。'
        : '当前为【均衡】档：凡回复包含结构化总结、方案对比、故障诊断、计划清单、知识科普、公式/流程图、诗文书信或情绪美感，主动调用 agy-vcp-cards_vcp.render_card 呈现（卡外仅补 1–2 句导语，不重复正文）；简单确认或纯命令回执保持纯文字。';
  return `${prefix} 主动视觉出卡模式：已开启（${formatPrefsSummary(prefs)}）。${levelRule}${styleRule}${ornamentRule}`;
}

function buildTurnNudge(prefs) {
  const styleHint = prefs.defaultStyle !== 'auto' ? ` · 锁定风格: ${prefs.defaultStyle}` : '';
  const ornHint = prefs.ornamentChance > 0 ? ` · 彩蛋小装饰 ${prefs.ornamentChance}%（可随缘在文字旁画 1 枚双色细线小插画或留白）` : '';
  if (prefs.autoCardLevel === 'proactive') {
    return `[VCP 主动出卡·积极 | 卡型: ${prefs.defaultFrame}${styleHint}${ornHint}] 优先调用 agy-vcp-cards_vcp.render_card 用精炼视觉卡片承载本轮回复（卡外仅补 1 句导语，不复述正文）。`;
  }
  if (prefs.autoCardLevel === 'conservative') {
    return `[VCP 主动出卡·克制 | 卡型: ${prefs.defaultFrame}${styleHint}${ornHint}] 仅当本轮内容明显适合结构化对比/深度分析/公式图表/清单/诗文时，调用 agy-vcp-cards_vcp.render_card 呈现；普通短答保持纯文字。`;
  }
  return `[VCP 主动出卡·均衡 | 卡型: ${prefs.defaultFrame}${styleHint}${ornHint}] 若本轮最终回复包含结构化信息、对比、清单、诊断、科普、公式图表、总结或创意内容，请优先调用 agy-vcp-cards_vcp.render_card 出卡（卡外仅补 1–2 句导语，不重复正文）；简短确认则保持纯文字。`;
}

function pruneState(map) {
  const entries = Object.entries(map);
  if (entries.length <= MAX_STATE_CONVERSATIONS) return map;
  entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
  return Object.fromEntries(entries.slice(0, MAX_STATE_CONVERSATIONS));
}

function main() {
  const event = process.argv[2] || 'PreInvocation';
  const payload = parsePayload(readStdin());
  const convId = String(payload.conversationId || payload.conversation_id || 'default');
  const userInput = String(payload.lastUserInput || payload.last_user_input || '').trim();
  const prefs = readPrefs();
  const prefSig = `${prefs.autoCards}:${prefs.autoCardLevel}:${prefs.defaultFrame}:${prefs.defaultStyle}:${prefs.ornamentChance}`;
  const promptSig = userInput.replace(/\s+/g, ' ').slice(0, 200);

  const state = readJsonSafe(STATE_FILE, {});
  const prev = state[convId] || {};

  if (event === 'SessionStart') {
    state[convId] = { lastPrefSig: prefSig, lastPromptSig: '', ts: Date.now() };
    writeJsonSafe(STATE_FILE, pruneState(state));
    emit([systemStep(buildStatusMessage(prefs, false))]);
    return;
  }

  // PreInvocation 1: Sync immediately whenever user updates any preference in Studio UI
  if (prev.lastPrefSig !== prefSig) {
    const isChange = Boolean(prev.lastPrefSig);
    state[convId] = { lastPrefSig: prefSig, lastPromptSig: promptSig, ts: Date.now() };
    writeJsonSafe(STATE_FILE, pruneState(state));
    emit([systemStep(buildStatusMessage(prefs, isChange))]);
    return;
  }

  // PreInvocation 2: Zero token overhead when autoCards is OFF
  if (!prefs.autoCards) {
    emit([]);
    return;
  }

  // PreInvocation 3: Deduplicated per-turn nudge tailored to autoCardLevel
  if (promptSig && promptSig !== prev.lastPromptSig) {
    state[convId] = { lastPrefSig: prefSig, lastPromptSig: promptSig, ts: Date.now() };
    writeJsonSafe(STATE_FILE, pruneState(state));
    if (isPlainTextRequest(userInput)) {
      emit([]);
      return;
    }
    if (prefs.autoCardLevel === 'proactive') {
      if (isTinyAck(userInput)) { emit([]); return; }
      emit([systemStep(buildTurnNudge(prefs))]);
      return;
    }
    if (prefs.autoCardLevel === 'conservative') {
      if (isTrivialAck(userInput) || !isComplexOrVisualPrompt(userInput)) { emit([]); return; }
      emit([systemStep(buildTurnNudge(prefs))]);
      return;
    }
    if (isTrivialAck(userInput)) { emit([]); return; }
    emit([systemStep(buildTurnNudge(prefs))]);
    return;
  }

  emit([]);
}

try {
  main();
} catch {
  emit([]);
}
