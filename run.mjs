import { phoneSummary } from './vendor/aivoicedb-audit/bin/phone.mjs';
import { appendFileSync, lstatSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { renderReport } from './vendor/aivoicedb-audit/bin/report.mjs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

function checkedPath() {
  const root = realpathSync(process.env.GITHUB_WORKSPACE || process.cwd());
  const input = process.env.INPUT_PATH || '.';
  if (isAbsolute(input) || /^[A-Za-z]:/.test(input)) throw Error('Use a relative path.');
  const target = resolve(root, input);
  const rel = relative(root, target);
  if (rel.split(sep)[0] === '..' || isAbsolute(rel)) throw Error('Path escapes the checkout.');
  let item = root;
  for (const part of rel.split(sep)) {
    item = resolve(item, part);
    if (lstatSync(item).isSymbolicLink()) throw Error('Choose a path without symlinks.');
  }
  return {root,target};
}

function escapeCommand(text, property = false) {
  const value = text.replaceAll('%','%25').replaceAll('\r','%0D').replaceAll('\n','%0A');
  return property ? value.replaceAll(':','%3A').replaceAll(',','%2C') : value;
}

function summary(lines) {
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, ['## Voice ID audit', '', ...lines, '', ''].join('\n'));
  }
}

const shutdown = hit => hit.value+(hit.stopped ? ' stopped ' : ' stops ')+hit.dateLabel+' ('+hit.provider+'). Move to '+hit.moveTo+'. '+hit.note;

function writeSarif(root, findings, providerFindings, strict) {
  const sarifOut = (process.env.INPUT_SARIF_FILE || '').trim();
  if (!sarifOut) return;
  if (isAbsolute(sarifOut) || /^[A-Za-z]:/.test(sarifOut)) throw Error('sarif-file must be a relative path.');
  const sarifTarget = resolve(root, sarifOut);
  const sarifRel = relative(root, sarifTarget);
  if (!sarifRel || sarifRel.split(sep)[0] === '..' || isAbsolute(sarifRel)) throw Error('sarif-file escapes the checkout.');
  let cursor = root;
  for (const part of sarifRel.split(sep)) {
    cursor = resolve(cursor, part);
    try {
      if (lstatSync(cursor).isSymbolicLink()) throw Error('sarif-file path must not traverse symlinks.');
    } catch (err) {
      if (err && err.code !== 'ENOENT') throw err;
    }
  }
  const sarif = {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [{
      tool: {
        driver: {
          name: 'AIVoiceDB Dec 31 Audit',
          informationUri: 'https://aivoicedb.com/dec-31',
          rules: [
            { id: 'elevenlabs-dec31-default', shortDescription: { text: 'Retiring ElevenLabs Default voice ID' } },
            { id: 'elevenlabs-legacy-voice', shortDescription: { text: 'Legacy ElevenLabs premade voice ID' } },
            { id: 'provider-shutdown', shortDescription: { text: 'Speech model or voice with a shutdown date' } },
          ],
        },
      },
      results: [...findings.map((hit) => ({
        ruleId: hit.severity === 'dec31' ? 'elevenlabs-dec31-default' : 'elevenlabs-legacy-voice',
        level: hit.severity === 'dec31' ? 'error' : 'warning',
        message: { text: `${hit.voiceName} (${hit.oldVoiceId}) -> ${hit.officialReplacementName || hit.suggestedAlternativeName || 'manual review'}` },
        locations: [{
          physicalLocation: {
            artifactLocation: { uri: hit.file.replaceAll('\\', '/') },
            region: { startLine: hit.line, startColumn: hit.column || 1 },
          },
        }],
      })), ...providerFindings.map((hit) => ({
        ruleId: 'provider-shutdown',
        level: strict ? 'error' : 'warning',
        message: { text: shutdown(hit) },
        locations: [{
          physicalLocation: {
            artifactLocation: { uri: hit.file.replaceAll('\\', '/') },
            region: { startLine: hit.line, startColumn: hit.column },
          },
        }],
      }))],
    }],
  };
  writeFileSync(sarifTarget, JSON.stringify(sarif, null, 2) + '\n', 'utf8');
}

function jobSummary(scanned, findings, dec31, directory, phone, providerFindings) {
  const lines = ['**Files scanned** ' + scanned + ' &nbsp; **Retiring** ' + dec31 +
    ' &nbsp; **Legacy** ' + (findings.length - dec31) + ' &nbsp; **Other providers** ' + providerFindings.length];
  if (!findings.length && !providerFindings.length) lines.push('', 'No known IDs found in the scanned text. Dynamic and provider-side settings need separate review.');
  if (findings.length) {
    const groups = new Map();
    for (const f of findings) {
      if (!groups.has(f.oldVoiceId)) groups.set(f.oldVoiceId, {hit:f, count:0});
      groups.get(f.oldVoiceId).count++;
    }
    lines.push('', '| Voice | Hits | Review | Audition |', '|---|---:|---|---|');
    for (const {hit, count} of groups.values()) {
      const name = hit.officialReplacementName || hit.suggestedAlternativeName;
      const status = hit.alreadyBroken ? 'Returns voice_not_found' : hit.severity === 'dec31' ? 'Retires Dec 31, 2026' : 'Manual suggestion only';
      lines.push('| ' + hit.voiceName + ' | ' + count + ' | ' + status + ' | [' + name + '](' + hit.auditionUrl + ') |');
    }
    lines.push('', 'Check workspace access before deploying. Voice Library API access requires a paid plan. Retell needs a workspace voice ID.',
      '', 'AIVoiceDB creates and promotes some catalog voices and may earn rewards when you use those voices.');
  }
  if (providerFindings.length) {
    const counts = new Map();
    for (const f of providerFindings) counts.set(f.value, {hit:f, count:(counts.get(f.value)?.count || 0) + 1});
    lines.push('', '| Model or voice | Hits | Shutdown | Move to |', '|---|---:|---|---|');
    for (const {hit, count} of counts.values()) {
      lines.push('| ' + hit.value + ' | ' + count + ' | ' + hit.provider + ', ' + hit.dateLabel + ' | ' + hit.moveTo + ' |');
    }
  }
  if (phone) {
    lines.push('', ...phoneSummary(phone).flatMap(line=>[line,'']));
    if (phone.objects) lines.push('[Compare reception voices](https://aivoicedb.com/platforms/twilio-and-ivr?src=gh-action). AIVoiceDB may earn usage rewards.');
  }
  if (directory) lines.push('', 'Report generated on the runner. A separate upload step is required for download.');
  summary(lines);
}

function writeReports(format, root, scanned, findings, phone, providerFindings) {
  if (format === 'none') return '';
  const temp = process.env.RUNNER_TEMP;
  if (!temp || !isAbsolute(temp) || /[\r\n]/.test(temp)) throw Error('A runner temporary directory is required.');
  const location = realpathSync(temp);
  const rel = relative(root, location);
  if (!isAbsolute(rel) && rel.split(sep)[0] !== '..') throw Error('Keep reports outside the checkout.');
  if (/[\r\n*?\[\]{}!]/.test(location)) throw Error('Choose a runner directory without glob characters.');
  const directory = mkdtempSync(join(location,'voice-audit-'));
  for (const type of format === 'all' ? ['markdown','html','json'] : [format]) {
    const extension = type === 'markdown' ? 'md' : type;
    writeFileSync(join(directory,'migration.' + extension), renderReport(type,scanned,findings,phone,providerFindings) + '\n',
      {flag:'wx',mode:0o600});
  }
  return directory;
}

function main() {
  const format = process.env.INPUT_REPORT || 'none';
  if (!['none','markdown','html','json','all'].includes(format)) throw Error('Invalid report format.');
  const {root,target} = checkedPath();
  const cli = fileURLToPath(new URL('./vendor/aivoicedb-audit/bin/aivoicedb-audit.mjs', import.meta.url));
  const enabled = process.env.INPUT_PHONE || 'false';
  if (!['true','false'].includes(enabled)) throw Error('Set phone to true or false.');
  const strictInput = (process.env.INPUT_STRICT || 'false').trim().toLowerCase();
  if (!['true','false'].includes(strictInput)) throw Error('Set strict to true or false.');
  const strict = strictInput === 'true';
  const scan = spawnSync(process.execPath, [cli,target,'--json',...(enabled==='true'?['--phone']:[]),...(strict?['--strict']:[])], {
    cwd:root, encoding:'utf8', maxBuffer:32*1024*1024, timeout:120000,
  });
  if (scan.error || ![0,1].includes(scan.status)) throw Error('Scanner did not complete.');
  const {scannedFiles,findings,phone,providerFindings} = JSON.parse(scan.stdout);
  if (!Number.isSafeInteger(scannedFiles) || !Array.isArray(findings) || !Array.isArray(providerFindings) ||
      scan.status !== Number(findings.length > 0 || (strict && providerFindings.length > 0))) throw Error('Invalid scan result.');
  const dec31 = findings.filter(f=>f.severity === 'dec31').length;
  const legacy = findings.length - dec31;
  if (!scannedFiles) throw Error('No readable text files were scanned.');
  const directory = writeReports(format, root, scannedFiles, findings, phone, providerFindings);
  writeSarif(root, findings, providerFindings, strict);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, [
      'findings='+findings.length,'dec31='+dec31,'legacy='+legacy,'other-providers='+providerFindings.length,'scanned-files='+scannedFiles,
      ...(directory ? ['report-path='+directory] : []),'',
    ].join('\n'));
  }
  jobSummary(scannedFiles,findings,dec31,directory,phone,providerFindings);
  for (const hit of findings.slice(0,50)) {
    const message = hit.voiceName + (hit.alreadyBroken
      ? ' ID returns voice_not_found. Audition '+hit.officialReplacementName+' and use its ID instead.'
      : hit.severity === 'dec31'
      ? ' expires December 31, 2026. Audition '+hit.officialReplacementName+' before migration.'
      : ' is an earlier legacy voice. Review the configured voice manually.');
    console.log('::error file='+escapeCommand(hit.file,true)+',line='+hit.line+'::'+escapeCommand(message));
  }
  for (const hit of providerFindings.slice(0,50)) {
    console.log((strict ? '::error' : '::warning')+' file='+escapeCommand(hit.file,true)+',line='+hit.line+'::'+escapeCommand(shutdown(hit)));
  }
  console.log('Files scanned: %d. December defaults: %d. Other legacy: %d. Other providers: %d.', scannedFiles,dec31,legacy,providerFindings.length);
  if (Math.max(findings.length,providerFindings.length)>50) console.log('Showing the first 50 matches.');
  return scan.status;
}
try {
  process.exitCode = main();
} catch (err) {
  try { summary(['Scan incomplete. Check the input path, report format and runner permissions.']); }
  catch { /* The summary destination itself may be unavailable. */ }
  const message = err.code || err instanceof SyntaxError ? 'Check the scan path and scanner installation.' : err.message;
  console.log('::error::Voice audit incomplete. '+escapeCommand(message));
  process.exitCode = 2;
}
