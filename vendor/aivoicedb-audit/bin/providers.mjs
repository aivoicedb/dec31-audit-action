// Finds speech models and Retell voices that OpenAI, Cartesia or Retell have set a shutdown date for.
// Advisory: nothing here is ever rewritten. The Python package follows the same steps and shares the tests.
import { RETELL_LIVE_VOICES, RETIREMENTS, SNAPSHOT_DATES } from './retirements.mjs';

const RETELL = RETIREMENTS.find((r) => r.id === 'retell-openai-voices');
const CHECK_MODEL = 'Agents on GPT Realtime or GPT Live keep their OpenAI voices. Check which model this agent uses.';
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const byModel = new Map(RETIREMENTS.flatMap((r) => r.models.map((m) => [m, r])));
// Longest first, so gpt-realtime-mini is never read as gpt-realtime.
const names = [...byModel.keys()].sort((a, b) => b.length - a.length).map(escape).join('|');
const MODEL = new RegExp(`(?<![\\w./-])(?:(openai|cartesia)/)?(${names})(-\\d{4}-\\d{2}-\\d{2})?(?![\\w/-]|\\.\\d)`, 'g');

const BEFORE = /(?:^|[\n=:([{,?|&+>]|\b(?:return|case|or|and|else|in|default|yield)|(?:^|\s)--?[a-zA-Z][\w-]*)\s*$/;
const AFTER = /^\s*(?:$|[^\w\s"'`]|\n|(?:if|else|or|and|as|for)\b)/;
const KEY = /^\s*(?:-\s+)?(?:(?:export|ENV)\s+)?[\w.-]+\s*[:=]\s*$/;
const MODEL_LIST = /(?:^|\n)[ \t]*(?:-[ \t]+)?[\w.-]*model[\w.-]*[ \t]*:[ \t]*(?:#[^\n]*)?\r?\n(?:[ \t]*(?:-[ \t]|#)[^\n]*\n)*$/i;

/** A quoted value in code, the model in a URL, or the whole value of an .env or YAML line. */
function isValue(text, from, to) {
  // Only nearby text is read, so one huge line stays fast.
  const near = text.slice(Math.max(0, from - 2000), from), at = near.lastIndexOf('\n');
  const whole = at >= 0 || from <= 2000, start = from - near.length + at + 1;
  const quote = text[from - 1];
  const quoted = (quote === '"' || quote === "'") && text[to] === quote;
  const before = near.slice(at + 1, quoted ? -1 : undefined), after = text.slice(quoted ? to + 1 : to, to + 200);
  if (quoted) {
    if (BEFORE.test(before.slice(-40)) && AFTER.test(after)) return true;
  } else if (/[?&]model=$/.test(before) && /^(?:["'`&\s]|$)/.test(after)) return true;
  if (!whole || !/^[ \t]*(?:#[^\n]*)?\r?(?:\n|$)/.test(after)) return false;
  if (!quoted && KEY.test(before)) return true;
  // A YAML list item counts when the list belongs to a model setting.
  return /^\s*-\s+$/.test(before) && MODEL_LIST.test(text.slice(Math.max(0, start - 2000), start));
}

// Python's floor division looks like a // comment, and **/*.js looks like the start of a block comment.
const TOKEN = /"""|'''|```[^\n`]*|["'`]|(?<![*\w])\/\*(?!\.)|<!--|(?<!:)\/\/(?![ \t]*(?:\d+[ \t]*[-+*/%]|(?:\d+|[A-Za-z_][\w.]*)[ \t]*[,)\]}]))[^\n]*|(?<![A-Za-z_.&/:=-])#[^\n]*|[{}()[\],;]|\n[ \t]*(?:-[ \t]+)?|[\w$][\w$.@-]*(?:\/[\w$.@-]+)*/g;
const BODY = { '"': /[^"\\\n]*(?:\\[^\n][^"\\\n]*)*/y, "'": /[^'\\\n]*(?:\\[^\n][^'\\\n]*)*/y, '`': /[^`\\]*(?:\\[\s\S][^`\\]*)*/y };
const IS_KEY = /\s{0,20}(?:=(?![=>])|\??:(?!:))/y;
// voice_id: string = and voice_id: Optional[str] = still set voice_id.
const TYPED = /\s{0,20}\??:\s{0,20}[A-Za-z_][\w.]*(?:\[[^\]\n]{0,80}\]|<[^>\n]{0,80}>)?(?:\s?\|\s?[A-Za-z_]\w*){0,5}\s{0,20}=(?![=>])/y;
const BLOCK_TEXT = /[ \t]{0,20}[|>][-+\d]{0,2}[ \t]*(?:#[^\n]*)?(?=\r?\n|\n)/y;
const NO_VALUE = /^(?:|null|Null|~|str|string|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*)$/;
// A plain word is a value only when it looks like one, or is all a YAML line holds. In code it is a variable.
const PLAIN_VALUE = /^(?:openai-|11labs-|gpt-)/i, LINE_END = /[ \t]*(?:#[^\n]*)?\r?(?:\n|$)/y;
const matchAt = (re, text, at) => { re.lastIndex = at; return re.test(text) ? re.lastIndex : -1; };
const MODEL_HOME = /^(?:response_engine|retell_llm|conversation_flow|model_config|model_choice|primary|duplex|llm)$/;
const SPEECH = /^gpt-(?:live|realtime|4o-realtime|4o-mini-realtime)/i;
const OPENAI_VOICE = /^openai-[\w-]{1,60}$/i;
const live = new Set(RETELL_LIVE_VOICES.map((name) => `openai-${name}`.toLowerCase()));

/** Splits a file into blocks, one per pair of brackets or level of YAML indentation, and notes the parts that are not code. */
function read(text) {
  const block = (key, parent, indent, call = false) => ({ key, parent, indent, call, listKey: '', mains: [], backups: [], voiceModels: [], models: [], beside: [] });
  const blocks = [block('', null, 0)], skipped = [], blocked = { '"': 0, "'": 0, '`': 0 };
  let top = blocks[0], key = '', pending = '', yaml = false;
  // Where each kind of comment next closes, and where the line ends, so no part is searched twice.
  const ahead = {};
  const nextAt = (what, at) => {
    if (ahead[what] === undefined || ahead[what] < at) { const i = text.indexOf(what, at); ahead[what] = i < 0 ? Infinity : i; }
    return ahead[what];
  };
  const open = (name, indent, call) => { top = block(name, top, indent, call); blocks.push(top); };
  const value = (name, v, index) => {
    // os.getenv("VOICE_ID", ...) names a setting. Empty values and type names say nothing either.
    if (NO_VALUE.test(v)) return;
    let b = top;
    while (b.parent && b.call && b.key === name) b = b.parent;
    if (/^voiceId$|^voice_id$|VOICE_ID$/.test(name)) b.mains.push({ v, index });
    else if (name === 'fallback_voice_ids') {
      while (b.parent && b.key === name) b = b.parent;
      b.backups.push({ v, index });
    } else if (name === 'voice_model') b.voiceModels.push({ v, index });
    else if (name === 's2s_model' || name === 'model') {
      // A model counts for the block it is in and for the agent that block configures.
      for (; b; b = b.parent) {
        b.models.push(v);
        if (/^(?:retell_llm|conversation_flow)$/.test(b.key)) b.parent?.beside.push(v);
        if (!MODEL_HOME.test(b.key)) break;
      }
    }
  };
  TOKEN.lastIndex = 0;
  for (let m; (m = TOKEN.exec(text));) {
    const t = m[0], c = t[0], from = m.index, end = from + t.length;
    if (c === '\n') {
      // Outside brackets, indentation groups settings the way YAML does.
      if (top.indent === null || end >= text.length || /[\r\n#]/.test(text[end])) continue;
      const lead = t.slice(1), dash = lead.indexOf('-'), column = dash < 0 ? lead.length : dash;
      if (key) pending = key;
      key = '';
      while (top.parent && top.indent > column) top = top.parent;
      if (top.indent < column) { open(pending, column); pending = ''; }
      if (dash >= 0) {
        // A list may start at the same column as its key.
        if (pending) top.listKey = pending;
        open(top.listKey || top.key, lead.length);
      } else top.listKey = '';
      pending = '';
      continue;
    }
    if (t === '/*' || t === '<!--') {
      const closer = t === '/*' ? '*/' : '-->', close = nextAt(closer, end);
      // path: /v1/* is a route. In the middle of a line, a comment has to close on that line.
      const alone = t !== '/*' || /\n[ \t]*$/.test(text.slice(Math.max(0, from - 200), from));
      if (close < Infinity && (alone || close < nextAt('\n', end))) { skipped.push([from, close]); TOKEN.lastIndex = close + closer.length; }
      continue;
    }
    if (c === '#' || t.startsWith('//')) { skipped.push([from, end]); continue; }
    if (c === '{' || c === '(' || c === '[') { open(key || (top.call ? top.key : ''), null, c === '(' || (c === '[' && /[\w$)\].]/.test(text[from - 1]))); key = ''; continue; }
    if (c === '}' || c === ')' || c === ']') {
      let b = top;
      while (b && b.indent !== null) b = b.parent;
      // After a call, as in getenv("A") or "b", the same setting goes on.
      key = b?.call ? b.key : '';
      if (b) top = b.parent;
      continue;
    }
    if (c === ',' || c === ';') { top.more = true; key = ''; continue; }
    if (t.startsWith('```')) {
      // Each fenced example in Markdown is read on its own.
      top = block('', null, 0);
      blocks.push(top);
      key = pending = '';
      continue;
    }
    if (t.length === 3 && (t === '"""' || t === "'''")) {
      const close = text.indexOf(t, end);
      if (close >= 0) { skipped.push([from, close]); TOKEN.lastIndex = close + 3; key = ''; }
      continue;
    }
    const quoted = c === '"' || c === "'" || c === '`';
    let v = t, stop = end;
    if (quoted) {
      if (from < blocked[c]) continue;
      stop = matchAt(BODY[c], text, end);
      if (text[stop] !== c) { blocked[c] = stop; continue; }
      v = text.slice(end, stop++);
      // JSON inside a shell command or a template: read what is in it.
      if (c !== '"' && /^\s*[[{]/.test(v) && /[\]}]$/.test(v.trimEnd().slice(-1))) { blocked[c] = stop; continue; }
      TOKEN.lastIndex = stop;
      // A word right after a quote is the rest of a string that was never closed.
    } else if (/["'`]/.test(text[from - 1])) { key = ''; continue; }
    const chosen = /\?\s*$/.test(text.slice(Math.max(0, from - 20), from));
    const typed = matchAt(TYPED, text, stop), colon = typed > 0 ? typed : matchAt(IS_KEY, text, stop);
    if (colon > 0 && !chosen) {
      key = v.slice(v.lastIndexOf('.') + 1);
      pending = '';
      yaml = text[colon - 1] === ':';
      TOKEN.lastIndex = colon;
      let at = top.indent === null ? -1 : matchAt(BLOCK_TEXT, text, colon);
      if (at > 0) {
        // prompt: | starts plain text that runs until the indentation ends.
        while (at < text.length) {
          const next = text.indexOf('\n', at + 1), row = text.slice(at + 1, next < 0 ? text.length : next);
          if (row.trim() && row.search(/\S/) <= top.indent) break;
          at = next < 0 ? text.length : next;
        }
        skipped.push([colon, at]);
        TOKEN.lastIndex = at;
        key = '';
      }
      continue;
    }
    const name = key || (top.key === 'fallback_voice_ids' || top.call ? top.key : '');
    // Otherwise the setting may still follow, as in env.ID || "x". The first thing in a lookup is its name.
    if (name && ((quoted && (key || !top.call || top.more)) || PLAIN_VALUE.test(v) || (key && yaml && top.indent !== null && matchAt(LINE_END, text, stop) >= 0))) value(name, v, from + (quoted ? 1 : 0));
  }
  return { blocks, skipped };
}

/** Voices and voice models Retell is retiring. Each agent is judged by the model set inside its own block. */
function retellHits(blocks) {
  const hits = [];
  for (const b of blocks) {
    const retired = b.voiceModels.filter((x) => /^(?:gpt-4o-mini-tts|tts-1)$/.test(x.v));
    const mains = b.mains.filter((x) => OPENAI_VOICE.test(x.v) && !live.has(x.v.toLowerCase()));
    const backups = b.backups.filter((x) => OPENAI_VOICE.test(x.v));
    if (!retired.length && !mains.length && !backups.length) continue;
    // agent_override keeps the model beside the agent object, not inside it.
    const models = b.models.length || b.key !== 'agent' ? b.models : b.parent?.beside ?? [];
    const speech = models.some((x) => SPEECH.test(x)) || b.mains.some((x) => live.has(x.v.toLowerCase()));
    const several = b.mains.length > 1;
    if (speech && !retired.length && !several) continue;
    const known = models.length || retired.length || (b.mains.length && !OPENAI_VOICE.test(b.mains[0].v));
    const rule = several || speech || !known ? { ...RETELL, note: CHECK_MODEL } : RETELL;
    for (const x of [...retired, ...mains, ...backups]) hits.push({ index: x.index - 1, value: x.v, rule });
  }
  return hits;
}

export function scanProviders(source, today = new Date().toISOString().slice(0, 10)) {
  // Windows editors may start a file with an invisible mark. It still counts as a column.
  const mark = source.startsWith('\ufeff') ? 1 : 0, text = source.slice(mark);
  const found = [...text.matchAll(MODEL)];
  if (!found.length && !/openai-[a-z]|voice_model/i.test(text)) return [];
  const { blocks, skipped } = read('\n' + text);
  const hits = new Map(retellHits(blocks).map((h) => [h.index, h]));
  let part = 0;
  for (const m of found) {
    // Comments, docstrings and blocks of plain text do not count.
    while (part < skipped.length && skipped[part][1] <= m.index + 1) part++;
    if (part < skipped.length && skipped[part][0] <= m.index) continue;
    const rule = byModel.get(m[2]);
    if (hits.has(m.index) || (m[1] && m[1] !== rule.provider.toLowerCase()) || !isValue(text, m.index, m.index + m[0].length)) continue;
    const value = m[2] + (m[3] ?? '');
    hits.set(m.index, { index: m.index, value, rule: { ...rule, ...SNAPSHOT_DATES[value] } });
  }
  let line = 1, seen = 0, next = text.indexOf('\n');
  return [...hits.values()].sort((a, b) => a.index - b.index).map(({ index, value, rule }) => {
    while (next !== -1 && next < index) { line++; seen = next + 1; next = text.indexOf('\n', seen); }
    return {
      line, column: index - seen + 1 + (line === 1 ? mark : 0), provider: rule.provider, value, rule: rule.id,
      date: rule.date, dateLabel: rule.dateLabel, stopped: rule.date < today, moveTo: rule.moveTo,
      note: rule.id === 'openai-speech-models' ? rule.note + ' Ignore this if you call your own OpenAI-compatible server.' : rule.note,
      source: rule.source, ...(rule.page && { guideUrl: 'https://aivoicedb.com' + rule.page }),
    };
  });
}

export const providerLine = (f) => `${f.value} ${f.stopped ? 'stopped' : 'stops'} ${f.dateLabel} (${f.provider}). Move to ${f.moveTo}.`;
