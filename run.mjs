import { appendFileSync, lstatSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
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

function main() {
  const {root,target} = checkedPath();
  const cli = fileURLToPath(new URL('./vendor/aivoicedb-audit/bin/aivoicedb-audit.mjs', import.meta.url));
  const scan = spawnSync(process.execPath, [cli,target,'--json'], {
    cwd:root, encoding:'utf8', maxBuffer:32*1024*1024, timeout:120000,
  });
  if (scan.error || ![0,1].includes(scan.status)) throw Error('Scanner did not complete.');
  const {scannedFiles,findings} = JSON.parse(scan.stdout);
  if (!Number.isSafeInteger(scannedFiles) || !Array.isArray(findings) ||
      scan.status !== Number(findings.length > 0)) throw Error('Invalid scan result.');
  const dec31 = findings.filter(f=>f.severity === 'dec31').length;
  const legacy = findings.length - dec31;
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, [
      'findings='+findings.length,'dec31='+dec31,'legacy='+legacy,'scanned-files='+scannedFiles,'',
    ].join('\n'));
  }
  if (!scannedFiles) throw Error('No readable text files were scanned.');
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
  const message = err.code || err instanceof SyntaxError ? 'Check the scan path and scanner installation.' : err.message;
  console.log('::error::Voice audit incomplete. '+escapeCommand(message));
  process.exitCode = 2;
}
