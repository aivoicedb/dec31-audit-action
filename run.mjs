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

function jobSummary(scanned, findings, dec31, directory, phone) {
  const lines = ['**Files scanned** ' + scanned + ' &nbsp; **Retiring** ' + dec31 +
    ' &nbsp; **Legacy** ' + (findings.length - dec31)];
  if (!findings.length) lines.push('', 'No known IDs found in the scanned text. Dynamic and provider-side settings need separate review.');
  else {
    const groups = new Map();
    for (const f of findings) {
      if (!groups.has(f.oldVoiceId)) groups.set(f.oldVoiceId, {hit:f, count:0});
      groups.get(f.oldVoiceId).count++;
    }
    lines.push('', '| Voice | Hits | Review | Audition |', '|---|---:|---|---|');
    for (const {hit, count} of groups.values()) {
      const name = hit.officialReplacementName || hit.suggestedAlternativeName;
      const status = hit.severity === 'dec31' ? 'Retires Dec 31, 2026' : 'Manual suggestion only';
      lines.push('| ' + hit.voiceName + ' | ' + count + ' | ' + status + ' | [' + name + '](' + hit.auditionUrl + ') |');
    }
    lines.push('', 'Check workspace access before deploying. Voice Library API access requires a paid plan. Retell needs a workspace voice ID.',
      '', 'AIVoiceDB creates and promotes some catalog voices and may earn rewards when you use those voices.');
  }
  if (phone) {
    lines.push('', ...phoneSummary(phone).flatMap(line=>[line,'']));
    if (phone.objects) lines.push('[Compare reception voices](https://aivoicedb.com/platforms/twilio-and-ivr?src=gh-action). AIVoiceDB may earn usage rewards.');
  }
  if (directory) lines.push('', 'Report generated on the runner. A separate upload step is required for download.');
  summary(lines);
}

function writeReports(format, root, scanned, findings, phone) {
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
    writeFileSync(join(directory,'migration.' + extension), renderReport(type,scanned,findings,phone) + '\n',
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
  const scan = spawnSync(process.execPath, [cli,target,'--json',...(enabled==='true'?['--phone']:[])], {
    cwd:root, encoding:'utf8', maxBuffer:32*1024*1024, timeout:120000,
  });
  if (scan.error || ![0,1].includes(scan.status)) throw Error('Scanner did not complete.');
  const {scannedFiles,findings,phone} = JSON.parse(scan.stdout);
  if (!Number.isSafeInteger(scannedFiles) || !Array.isArray(findings) ||
      scan.status !== Number(findings.length > 0)) throw Error('Invalid scan result.');
  const dec31 = findings.filter(f=>f.severity === 'dec31').length;
  const legacy = findings.length - dec31;
  if (!scannedFiles) throw Error('No readable text files were scanned.');
  const directory = writeReports(format, root, scannedFiles, findings, phone);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, [
      'findings='+findings.length,'dec31='+dec31,'legacy='+legacy,'scanned-files='+scannedFiles,
      ...(directory ? ['report-path='+directory] : []),'',
    ].join('\n'));
  }
  jobSummary(scannedFiles,findings,dec31,directory,phone);
  for (const hit of findings.slice(0,50)) {
    const message = hit.voiceName + (hit.severity === 'dec31'
      ? ' expires December 31, 2026. Audition '+hit.officialReplacementName+' before migration.'
      : ' is an earlier legacy voice. Review the configured voice manually.');
    console.log('::error file='+escapeCommand(hit.file,true)+',line='+hit.line+'::'+escapeCommand(message));
  }
  console.log('Files scanned: %d. December defaults: %d. Other legacy: %d.', scannedFiles,dec31,legacy);
  if (findings.length>50) console.log('Showing the first 50 matches.');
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
