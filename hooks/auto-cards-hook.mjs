#!/usr/bin/env node
// Lightweight cross-platform lifecycle hook for agy-vcp-cards (SessionStart & PreInvocation).
// Syncs live prefs.json (autoCards & defaultFrame) into the conversation context with minimal tokens.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const VALID_FRAMES = ['auto', 'editorial', 'ticket', 'letter', 'polaroid', 'terminal', 'glass-prism', 'raw'];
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

function readPrefs() {
  const raw = readJsonSafe(PREFS_FILE, {});
  return {
    autoCards: typeof raw.autoCards === 'boolean' ? raw.autoCards : true,
    defaultFrame: VALID_FRAMES.includes(raw.defaultFrame) ? raw.defaultFrame : 'auto',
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

function isTrivialAck(text) {
  const clean = text.trim();
  if (!clean) return true;
  if (/^:[^:\s]{1,24}:$/.test(clean)) return true;
  if (/^(好|好的|行|可以|可以的|行的|嗯|哦|啊|谢谢|多谢|感谢|收到|明白|了解|懂了|没问题|没毛病|赞|棒|很好|做的很好|做得很好|太棒了|真棒|厉害|哈哈+|666+|ok|okay|yes|no|yep|nope|sure|thanks|thx|cool|nice|great|got\s*it)[!！。.~～\s]*$/i.test(clean)) {
    return true;
  }
  if (clean.length <= 4 && !/[?？吗呢啥咋怎]/.test(clean) && !/卡片|画廊|票根|笺信|公式|流程图/.test(clean)) {
    return true;
  }
  return false;
}

function buildStatusMessage(prefs, changed = false) {
  const prefix = changed ? '[agy-vcp-cards 偏好已实时更新]' : '[agy-vcp-cards 实时偏好]';
  if (!prefs.autoCards) {
    return `${prefix} 主动视觉出卡模式：已关闭。本轮起默认使用纯文字回复；除非用户明确要求制作卡片或打开 VCP 视觉画廊，否则不要主动调用 render_card / render_page。`;
  }
  const frameHint = prefs.defaultFrame === 'auto'
    ? '默认卡型：auto（按内容自动匹配）'
    : `默认卡型：${prefs.defaultFrame}（未指定特殊卡型时优先使用）`;
  return `${prefix} 主动视觉出卡模式：已开启（${frameHint}）。只要回答包含结构化总结、方案对比、故障诊断、计划清单、知识科普、公式/流程图、故事诗文或情绪美感，请主动调用 agy-vcp-cards_vcp 的 render_card（紧凑内联卡）或 render_page（长文整页）呈现，并在卡片外只补 1–2 句简短导语；简单确认或纯命令输出则保持纯文字。`;
}

function buildTurnNudge(prefs) {
  const framePart = prefs.defaultFrame === 'auto' ? 'auto' : prefs.defaultFrame;
  return `[VCP 主动出卡已开启 · 默认卡型: ${framePart}] 若本轮最终回复包含结构化信息、对比、清单、诊断、科普、公式图表、总结或创意内容，请优先直接调用 agy-vcp-cards_vcp.render_card 出卡（卡外仅补 1–2 句导语，不重复正文）；若仅为简短确认或操作回执则保持纯文字。`;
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
  const prefSig = `${prefs.autoCards}:${prefs.defaultFrame}`;
  const promptSig = userInput.replace(/\s+/g, ' ').slice(0, 200);

  const state = readJsonSafe(STATE_FILE, {});
  const prev = state[convId] || {};

  if (event === 'SessionStart') {
    state[convId] = { lastPrefSig: prefSig, lastPromptSig: '', ts: Date.now() };
    writeJsonSafe(STATE_FILE, pruneState(state));
    emit([systemStep(buildStatusMessage(prefs, false))]);
    return;
  }

  // PreInvocation: 1) Always sync immediately when user toggled prefs in Studio UI
  if (prev.lastPrefSig !== prefSig) {
    const isChange = Boolean(prev.lastPrefSig);
    state[convId] = { lastPrefSig: prefSig, lastPromptSig: promptSig, ts: Date.now() };
    writeJsonSafe(STATE_FILE, pruneState(state));
    emit([systemStep(buildStatusMessage(prefs, isChange))]);
    return;
  }

  // PreInvocation: 2) When autoCards is OFF and unchanged, emit nothing (0 token overhead)
  if (!prefs.autoCards) {
    emit([]);
    return;
  }

  // PreInvocation: 3) When autoCards is ON, nudge at most once per new substantive user prompt
  if (promptSig && promptSig !== prev.lastPromptSig) {
    state[convId] = { lastPrefSig: prefSig, lastPromptSig: promptSig, ts: Date.now() };
    writeJsonSafe(STATE_FILE, pruneState(state));
    if (isPlainTextRequest(userInput) || isTrivialAck(userInput)) {
      emit([]);
      return;
    }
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
