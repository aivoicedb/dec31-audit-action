#!/usr/bin/env node
import { phoneCounts, checkPhone, phoneSummary } from './phone.mjs';
import { renderReport } from './report.mjs';
import { scanProviders, providerLine } from './providers.mjs';
import { MEASURED, DISCLOSURE } from './measured.mjs';
import fs from 'node:fs';
import path from 'node:path';

const RETIRING = [
  { id: 'nPczCjzI2devNBz1zQrb', name: 'Brian', rep: '8dEUmyPMdDdK91vboYih', repName: 'Sawyer (Infinity)', slug: 'brian', severity: 'dec31' },
  { id: 'TX3LPaxmHKxFdv7VOQHJ', name: 'Liam', rep: 'ktkP7Nsj67dw2zcplQYt', repName: 'Lawrence (Infinity)', slug: 'liam', severity: 'dec31' },
  { id: 'CwhRBWXzGAHq8TQ4Fs17', name: 'Roger', rep: 'gOupLcAkjEnguROwi4oS', repName: 'Darian (Infinity)', slug: 'roger', severity: 'dec31' },
  { id: 'bIHbv24MWmeRgasZH58o', name: 'Will', rep: '7QN34D2r3hCNwbOYIeK0', repName: 'Warren (Infinity)', slug: 'will', severity: 'dec31' },
  { id: 'cjVigY5qzO86Huf0OWal', name: 'Eric', rep: 'l7kNoIfnJKPg7779LI2t', repName: 'Eddie (Infinity)', slug: 'eric', severity: 'dec31' },
  { id: 'iP95p4xoKVk53GoZ742B', name: 'Chris', rep: 'AaOhDHYJ1XLZk74lXhdE', repName: 'Caleb (Infinity)', slug: 'chris', severity: 'dec31' },
  { id: 'pqHfZKP75CvOlQylNhV4', name: 'Bill', rep: 'FrS6cKLB1wg4WYgPa9GW', repName: 'Wyatt (Infinity)', slug: 'bill', severity: 'dec31' },
  { id: 'SOYHLrjzK2X1ezoPC6cr', name: 'Harry', rep: '10NkTYmU7tSz3Kkl3Lex', repName: 'Kaelen (Infinity)', slug: 'harry', severity: 'dec31' },
  { id: 'N2lVS1w4EtoT3dr4eOWO', name: 'Callum', rep: '5OSluWlAJntR1KG2pWaB', repName: 'Callum - Husky Trickster (Voice Library)', slug: 'callum', severity: 'dec31', library: true },
  // ElevenLabs' own table lists this ID for Callum. It returns voice_not_found.
  { id: 'fs2OqxduwXgp9foh2xjK', name: 'Callum replacement', rep: '5OSluWlAJntR1KG2pWaB', repName: 'Callum - Husky Trickster (Voice Library)', slug: 'callum', severity: 'dec31', library: true, broken: true },
  { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George', rep: '6WwXjDDEMyNmFG95zycZ', repName: 'Eldrin (Infinity)', slug: 'george', severity: 'dec31' },
  { id: 'onwK4e9ZLuTAKqWW03F9', name: 'Daniel', rep: 'fnYMz3F5gMEDGMWcH1ex', repName: 'Finley (Infinity)', slug: 'daniel', severity: 'dec31' },
  { id: 'IKne3meq5aSn9XLyUdCD', name: 'Charlie', rep: 'jSuBIjxMKhqIfb0wCK1F', repName: 'Baxter (Infinity)', slug: 'charlie', severity: 'dec31' },
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah', rep: 'OZ0L6eISlOejga3XjDFt', repName: 'Talia (Infinity)', slug: 'sarah', severity: 'dec31' },
  { id: 'cgSgspJ2msm6clMCkdW9', name: 'Jessica', rep: 'g7LVvkPWALzPxOQbF6OE', repName: 'Jade (Infinity)', slug: 'jessica', severity: 'dec31' },
  { id: 'FGY2WhTYpPnrIDTdsKH5', name: 'Laura', rep: 'WQP7cQUF5aAS6Axh5yaa', repName: 'Elara (Infinity)', slug: 'laura', severity: 'dec31' },
  { id: 'XrExE9yKIg1WjnnlVkGX', name: 'Matilda', rep: 'QtY3JBOUKEB5xzrRfOKc', repName: 'Maisie (Infinity)', slug: 'matilda', severity: 'dec31' },
  { id: 'SAz9YHcvj6GT2YYXdXww', name: 'River', rep: 'dvbL7qkNGZY1IqPGZAjM', repName: 'Elowen (Infinity)', slug: 'river', severity: 'dec31' },
  { id: 'Xb7hH8MSUJpSbSDYk0k2', name: 'Alice', rep: 'BFd5oBc2DDna33pSi4Gf', repName: 'Alicia (Infinity)', slug: 'alice', severity: 'dec31' },
  { id: 'pFZP5JQG7iQjIQuC4Bku', name: 'Lily', rep: '22N9cF8z0o7y23njdyaY', repName: 'Florence (Infinity)', slug: 'lily', severity: 'dec31' },
  // Manual review only. Adam and Bella are Default voices missing from the official table. The rest are already routed.
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam (Default, no listed replacement)', rep: 'eGSd0uV8dNQnZuEEX9lu', repName: 'Adam (reported Library ID, confirm owner)', slug: null, severity: 'legacy' },
  { id: 'hpp4J3VqNfWAUOO0d1Us', name: 'Bella (Default, no listed replacement)', rep: 'dsigZNN9uZvzbZVKvb6a', repName: 'Bella (reported Library ID, confirm owner)', slug: null, severity: 'legacy' },
  { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel (Legacy)', rep: 'OZ0L6eISlOejga3XjDFt', repName: 'Talia (Infinity)', slug: null, severity: 'legacy' },
  { id: 'ErXwobaYiN019PkySvjV', name: 'Antoni (Legacy)', rep: 'ktkP7Nsj67dw2zcplQYt', repName: 'Lawrence (Infinity)', slug: null, severity: 'legacy' },
  { id: 'TxGEqnHWrfWFTfGW9XjX', name: 'Josh (Legacy)', rep: 'gOupLcAkjEnguROwi4oS', repName: 'Darian (Infinity)', slug: null, severity: 'legacy' },
  { id: 'VR6AewLTigWG4xSOukaG', name: 'Arnold (Legacy)', rep: 'FrS6cKLB1wg4WYgPa9GW', repName: 'Wyatt (Infinity)', slug: null, severity: 'legacy' },
  { id: 'AZnzlk1XvdvUeBnXmlld', name: 'Domi (Legacy)', rep: 'WQP7cQUF5aAS6Axh5yaa', repName: 'Elara (Infinity)', slug: null, severity: 'legacy' },
  { id: 'MF3mGyEYCl7XYWbV9V6O', name: 'Elli (Legacy)', rep: 'g7LVvkPWALzPxOQbF6OE', repName: 'Jade (Infinity)', slug: null, severity: 'legacy' },
  { id: 'yoZ06aMxZJJ28mfd3POQ', name: 'Sam (Legacy)', rep: '7QN34D2r3hCNwbOYIeK0', repName: 'Warren (Infinity)', slug: null, severity: 'legacy' },
  { id: '2EiwWnXFnvU5JabPnv8n', name: 'Clyde (Legacy)', rep: '10NkTYmU7tSz3Kkl3Lex', repName: 'Kaelen (Infinity)', slug: null, severity: 'legacy' },
];

const IGNORE_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', '.next', '.astro', '.venv', 'venv', '__pycache__', '.local']);
const BINARY_EXTS = new Set(['.mp3', '.wav', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.pdf', '.zip', '.woff', '.woff2', '.ico', '.mp4', '.mov']);

const usage = 'Usage: aivoicedb-audit [path] [--strict] [--phone] [--json] [--measured] [--fix [--dry-run] [--expect-id ID]]\n' +
  '       aivoicedb-audit migrate [path] [--write] [--strict] [--measured] [--json]\n' +
  '       aivoicedb-audit [path] --report md|html|json [--strict] [--output NEW_FILE]\n' +
  '       aivoicedb-audit --version';

function parse(args) {
  const options = {};
  const valued = ['--report', '--output', '--expect-id'];
  let positional = false;
  let start = 0;
  if (args[0] === 'migrate') {
    options.migrate = true;
    options['--fix'] = true;
    start = 1;
  }
  for (let i = start; i < args.length; i++) {
    const key = args[i];
    if (!positional && key === '--') { positional = true; continue; }
    if (positional || !key.startsWith('-')) {
      if (!key || options.target) throw Error(usage);
      options.target = key;
      continue;
    }
    if (Object.hasOwn(options, key)) throw Error(usage);
    if (valued.includes(key)) {
      const value = args[++i];
      if (!value || value.startsWith('-')) throw Error(usage);
      options[key] = value;
    } else if (['--strict', '--phone', '--fix', '--dry-run', '--write', '--measured', '--json', '--help', '-h', '--version', '-V'].includes(key)) options[key] = true;
    else throw Error(usage);
  }
  if (options.migrate) {
    if (options['--write'] && options['--dry-run']) throw Error(usage);
    // migrate is strictly dry-run by default; explicit --write is required to modify files.
    if (!options['--write']) options['--dry-run'] = true;
  } else if (options['--write']) {
    throw Error(usage);
  }
  const format = options['--report'];
  if ((format && (!['md','markdown','html','json'].includes(format) || options['--json'] || options['--fix'] || options['--measured'] || options.migrate)) || (options['--dry-run'] && !options['--fix']) ||
      (options['--output'] && !format) || (options['--expect-id'] && (!options['--fix'] || !options.target))) throw Error(usage);
  return options;
}

function walk(dir, files = []) {
  const stat = fs.lstatSync(dir);
  if (stat.isSymbolicLink()) return files;
  if (stat.isFile()) {
    if (!BINARY_EXTS.has(path.extname(dir).toLowerCase())) files.push(dir);
    return files;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) walk(path.join(dir, entry.name), files);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!BINARY_EXTS.has(ext)) files.push(path.join(dir, entry.name));
    }
  }
  return files;
}

const byId = new Map(RETIRING.map(item => [item.id, item]));
const token = new RegExp('(?<![A-Za-z0-9_])(' + [...byId.keys()].join('|') + ')(?![A-Za-z0-9_])', 'g');
const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
const auditUrl = 'https://aivoicedb.com/tools/agency-audit';

function main(options) {
  if (options['--help'] || options['-h']) return console.log(usage);
  if (options['--version'] || options['-V']) return console.log(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
  const format = options['--report'];
  const fix = options['--fix'];
  const dry = options['--dry-run'];
  const measured = options['--measured'];
  const nextId = item => measured && MEASURED[item.id] ? MEASURED[item.id].id : item.rep;
  const expected = options['--expect-id'];
  const target = path.resolve(options.target || '.');
  const stat = fs.lstatSync(target);
  if (expected && (!stat.isFile() || stat.nlink !== 1 || byId.get(expected)?.severity !== 'dec31')) {
    throw Error('Expected one regular file and a retiring ID. Nothing changed.');
  }
  if (!stat.isDirectory() && !stat.isFile()) throw Error('Select a regular file or directory.');
  const base = stat.isDirectory() ? target : path.dirname(target);
  const phone = options['--phone'] ? phoneCounts() : undefined;
  const findings = [];
  const providerFindings = [];
  let filesPatched = 0;
  let scannedFiles = 0;
  for (const file of walk(target)) {
    if (fs.statSync(file).size > 2 * 1024 * 1024) continue;
    const bytes = fs.readFileSync(file);
    let content;
    try { content = decoder.decode(bytes); } catch { continue; }
    if (content.includes('\0')) continue;
    scannedFiles++;
    if (phone && path.extname(file).toLowerCase() === '.json') checkPhone(content,phone);
    const relative = path.relative(format ? base : process.cwd(), file);
    for (const hit of scanProviders(content)) providerFindings.push({ file: relative, ...hit });
    const before = findings.length;
    let line = 0;
    for (const text of content.split(/\r\n?|\n/)) {
      line++;
      for (const match of text.matchAll(token)) {
        const item = byId.get(match[0]);
        const guideUrl = 'https://aivoicedb.com/' + (item.slug ? 'replace/' + item.slug : 'dec-31');
        const auditionUrl = guideUrl + '?src=gh-action' + (item.slug ? '' : '#legacy-' + item.id);
        findings.push({
          file: relative, line, column: match.index + 1,
          voiceName: item.name, oldVoiceId: item.id, severity: item.severity,
          ...(item.severity === 'dec31'
            ? { officialReplacementName: item.repName, officialReplacementId: item.rep, ...(item.library && { voiceLibraryReplacement: true }), ...(item.broken && { alreadyBroken: true }) }
            : { suggestedAlternativeName: item.repName, suggestedAlternativeId: item.rep }),
          ...(measured && MEASURED[item.id] && { measuredAlternative: MEASURED[item.id] }),
          guideUrl, auditionUrl,
        });
      }
    }
    if (expected && (findings.length !== 1 || findings[0].oldVoiceId !== expected)) {
      throw Error('Guard failed. Expected exactly one matching ID and no other findings. Nothing changed.');
    }
    if (fix && before !== findings.length) {
      const updated = content.replace(token, id => byId.get(id).severity === 'dec31' ? nextId(byId.get(id)) : id);
      if (updated !== content) {
        if (expected && !bytes.equals(fs.readFileSync(file))) throw Error('File changed during scan. Aborting.');
        if (!dry) fs.writeFileSync(file, updated, 'utf8');
        filesPatched++;
      }
    }
  }
  if (expected && filesPatched !== 1) throw Error('Guard failed. No eligible match. Nothing changed.');
  process.exitCode = findings.some(f => !fix || dry || f.severity === 'legacy') || (options['--strict'] && providerFindings.length) ? 1 : 0;
  if (format) {
    const report = renderReport(format, scannedFiles, findings, phone, providerFindings);
    const output = options['--output'];
    if (output) fs.writeFileSync(output, report + '\n', {flag: 'wx', mode: 0o600});
    else console.log(report);
    return;
  }
  if (options['--json']) return console.log(JSON.stringify({scannedFiles, findings, providerFindings, filesPatched: dry ? 0 : filesPatched, ...(dry && {dryRun: true, filesToPatch: filesPatched}), ...(measured && {disclosure: DISCLOSURE}), phone}, null, 2));

  console.log('Scanned ' + scannedFiles + ' files · ' + findings.length + ' matches' + (fix ? ' · ' + filesPatched + (dry ? ' files would change, nothing written' : ' files patched') : ''));
  if (phone) {
    console.log(phoneSummary(phone).join('\n'));
    if (phone.objects) console.log('Compare reception voices: https://aivoicedb.com/platforms/twilio-and-ivr?src=gh-action (AIVoiceDB may earn usage rewards).');
  }
  for (const f of findings) {
    const next = f.severity === 'dec31' ? nextId(byId.get(f.oldVoiceId)) : 'manual review only';
    console.log(JSON.stringify(f.file) + ':' + f.line + ':' + f.column + ' ' + f.voiceName + ' ' + f.oldVoiceId + ' → ' + next);
    if (f.measuredAlternative) {
      const m = f.measuredAlternative;
      console.log('    ' + m.name + ', measured ' + m.wpm + ' WPM. ' + m.use + '. Listen first: https://aivoicedb.com/voices/' + m.slug);
      console.log('    ' + (f.voiceLibraryReplacement ? 'The ID in the ElevenLabs table is broken. Use ' + f.officialReplacementName + ' ' + f.officialReplacementId + '.' : 'ElevenLabs lists ' + f.officialReplacementName + ' ' + f.officialReplacementId + ' for this ID.'));
    }
  }
  if (findings.length) {
    if (measured) console.log(DISCLOSURE);
    console.log('Voice Library API requires a paid plan. Legacy IDs stay unchanged.');
    const first = findings.find(f => f.severity === 'dec31') || findings[0];
    const link = new Set(findings.map(f => f.oldVoiceId)).size > 1 ? 'https://aivoicedb.com/dec-31?src=gh-action' : first.auditionUrl;
    console.log('Bulk audit ' + auditUrl + ' · Audition ' + link);
  }
  if (providerFindings.length) {
    console.log('\nOther speech models and voices with a shutdown date: ' + providerFindings.length + '. Nothing is changed for you.');
    const explained = new Set();
    for (const f of providerFindings) {
      console.log(JSON.stringify(f.file) + ':' + f.line + ':' + f.column + ' ' + providerLine(f));
      if (explained.has(f.rule + f.note)) continue;
      explained.add(f.rule + f.note);
      console.log('    ' + f.note + ' ' + (f.guideUrl || f.source));
    }
    if (!options['--strict']) console.log('These do not change the exit code. Add --strict to fail on them.');
  }
  const distinct = new Set([...findings.filter(f => !fix || dry || f.severity === 'legacy').map(f => f.oldVoiceId), ...providerFindings.map(f => f.value)]).size;
  // One line, only when there is a real job to do, and never in CI logs.
  if (distinct >= 3 && !process.env.CI) console.log('\nWant it done for you? AIVoiceDB sells a flat-price migration pull request: https://aivoicedb.com/services?for=dec31_migration_audit&src=gh-action');
}

try { main(parse(process.argv.slice(2))); }
catch (error) {
  process.exitCode = 2;
  console.error(error.code === 'EEXIST' ? 'Output exists. Choose a new filename.' :
    error.code ? 'File operation failed (' + error.code + '). Check paths and permissions.' : error.message);
}
