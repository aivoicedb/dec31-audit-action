#!/usr/bin/env node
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
  { id: 'N2lVS1w4EtoT3dr4eOWO', name: 'Callum', rep: 'fs2OqxduwXgp9foh2xjK', repName: 'Callum (Infinity)', slug: 'callum', severity: 'dec31' },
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
  // Legacy pre-2025 premade IDs
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam (Legacy)', rep: '8dEUmyPMdDdK91vboYih', repName: 'Sawyer (Infinity)', slug: null, severity: 'legacy' },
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

const args = process.argv.slice(2);
const jsonMode = args.includes('--json');
const fixMode = args.includes('--fix');
const targetArg = args.find((a) => !a.startsWith('-')) || '.';
const targetPath = path.resolve(targetArg);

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

const files = walk(targetPath);
const findings = [];
let filesPatched = 0;
let scannedFiles = 0;
const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});

for (const file of files) {
  let content;
  try {
    const stat = fs.statSync(file);
    if (stat.size > 2 * 1024 * 1024) continue;
    content = decoder.decode(fs.readFileSync(file));
    if (content.includes('\0')) continue;
    scannedFiles++;
  } catch {
    continue;
  }

  let updated = content;
  let fileChanged = false;
  const lines = content.split(/\r?\n/);

  for (const item of RETIRING) {
    if (!content.includes(item.id)) continue;
    const token = new RegExp('(?<![A-Za-z0-9_])' + item.id + '(?![A-Za-z0-9_])', 'g');
    if (!content.match(token)) continue;
    lines.forEach((line, idx) => {
      if (line.match(token)) {
        findings.push({
          file: path.relative(process.cwd(), file) || file,
          line: idx + 1,
          voiceName: item.name,
          oldVoiceId: item.id,
          severity: item.severity,
          ...(item.severity === 'dec31'
            ? { officialReplacementName: item.repName, officialReplacementId: item.rep }
            : { suggestedAlternativeName: item.repName, suggestedAlternativeId: item.rep }),
          guideUrl: item.slug ? `https://aivoicedb.com/replace/${item.slug}` : 'https://aivoicedb.com/dec-31',
        });
      }
    });
    if (fixMode && item.severity === 'dec31') {
      updated = updated.replace(token, item.rep);
      fileChanged = true;
    }
  }

  if (fixMode && fileChanged) {
    fs.writeFileSync(file, updated, 'utf8');
    filesPatched++;
  }
}

const outstanding = findings.some(f => !fixMode || f.severity === 'legacy');
process.exitCode = outstanding ? 1 : 0;
if (jsonMode) {
  console.log(JSON.stringify({ scannedFiles, findings, filesPatched }, null, 2));
} else {
  console.log('AIVoiceDB scanned ' + scannedFiles + ' file(s).');
  for (const f of findings) {
    console.log(f.file + ':' + f.line + ' ' + f.voiceName + ' (' + f.oldVoiceId + ')');
    console.log(f.severity === 'dec31'
      ? '  Official replacement: ' + f.officialReplacementName + ' ' + f.officialReplacementId
      : '  Review manually. Suggested alternative: ' + f.suggestedAlternativeName + ' ' + f.suggestedAlternativeId);
    console.log('  ' + f.guideUrl);
  }
  if (!findings.length) console.log('No matching voice IDs found.');
  if (fixMode) console.log('Patched ' + filesPatched + ' file(s). Legacy IDs stay unchanged.');
  if (findings.length) console.log('Voice Library API calls require a paid ElevenLabs plan.');
}
