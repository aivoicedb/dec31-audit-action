import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const brian = 'nPczCjzI2devNBz1zQrb';
const adam = 'pNInz6obpgDQGcFmaJgB';
const runner = fileURLToPath(new URL('../run.mjs',import.meta.url));

function run(t, format, text, options = {}) {
  const temp = mkdtempSync(join(tmpdir(),'voice-report-'));
  t.after(()=>rmSync(temp,{force:true,recursive:true}));
  const root = join(temp,'checkout');
  const summary = join(temp,'summary');
  const output = join(temp,'outputs');
  const hook = join(temp,'offline.cjs');
  mkdirSync(root);
  if (text !== null) writeFileSync(join(root,'private.repo.json'),text);
  writeFileSync(hook, [
    "function reject(){process.exit(88)}",
    "global.fetch = reject; global.WebSocket = reject;",
    "require('node:net').Socket.prototype.connect = reject;",
    "for(const mod of ['node:http','node:https']) { require(mod).get = reject; require(mod).request = reject; }",
    "require('node:dns').lookup = reject; require('node:dgram').createSocket = reject;",
    "require('node:module').syncBuiltinESMExports();"
  ].join('\n'));
  const env = { ...process.env, GITHUB_WORKSPACE:root, INPUT_PATH:'.', INPUT_REPORT:format, INPUT_PHONE:options.phone || 'false',
    GITHUB_OUTPUT:output, GITHUB_STEP_SUMMARY:summary, RUNNER_TEMP:options.inside ? root : temp,
    NODE_OPTIONS:'--require "' + hook.replaceAll('\\','/') + '"' };
  const result = spawnSync(process.execPath,[runner],{cwd:root,encoding:'utf8',env});
  const read = f => readFileSync(f,'utf8');
  const out = readdirSync(temp).includes('outputs') ? read(output) : '';
  const path = /^report-path=(.+)$/m.exec(out)?.[1];
  if (text !== null) assert.equal(read(join(root,'private.repo.json')),text);
  assert.deepEqual(readdirSync(root),text === null ? [] : ['private.repo.json']);
  assert.equal(result.stderr,'');
  return {...result, out, summary:read(summary), path, files:path ? readdirSync(path).sort() : [],
    report:name=>read(join(path,'migration.'+name))};
}

test('job summary groups occurrences and hides paths, private text and input values',t=>{
  const r = run(t,'all','secret_marker '+brian+' '+brian+'\n'+adam);
  assert.equal(r.status,1);
  assert.match(r.out,/findings=3\ndec31=2\nlegacy=1/);
  assert.match(r.summary,/Brian \| 2/);
  assert.match(r.summary,/Manual suggestion only/);
  assert.doesNotMatch(r.summary,/private\.repo|secret_marker|checkout/);
  assert.deepEqual(r.files,['migration.html','migration.json','migration.md']);
  for (const ext of ['html','json','md']) {
    const body = r.report(ext);
    assert.match(body,/private\.repo\.json/);
    assert.doesNotMatch(body,/secret_marker|cli-report|checkout/);
    assert.ok(body.includes('/replace/brian?src=gh-action'));
    assert.ok(body.includes('/dec-31?src=gh-action#legacy-'+adam));
    assert.ok(body.includes('RETELL_WORKSPACE_VOICE_ID'));
    assert.ok(body.includes('eleven_flash_v2_5'));
    assert.ok(body.includes('vendor/aivoicedb-audit/bin/'));
  }
  const json=JSON.parse(r.report('json'));
  assert.equal(json.plans[1].guardedCommand,null);
  assert.equal(json.findings[2].line,2);
  assert.equal(json.findings[1].column,36);
  assert.equal(json.plans[0].examples.vapi.voice.provider,'11labs');
  assert.ok(json.plans[0].examples.n8n.url.endsWith('8dEUmyPMdDdK91vboYih'));
});
for (const [input, ext] of [['none',null],['markdown','md'],['html','html'],['json','json']]) {
  test('clean run with '+input,t=>{
    const r=run(t,input,'8dEUmyPMdDdK91vboYih');
    assert.equal(r.status,0);
    assert.match(r.summary,/No known IDs/);
    assert.doesNotMatch(r.summary,/https?:/);
    assert.deepEqual(r.files,ext ? ['migration.'+ext] : []);
  });
}
test('bad input, empty checkout and unsafe output location fail without artifacts',t=>{
  for (const r of [run(t,'../unsafe',brian),run(t,'html',null),run(t,'all',adam,{inside:true})]){
    assert.equal(r.status,2);
    assert.match(r.summary,/Scan incomplete/);
    assert.equal(r.path,undefined);
  }
});
test('large scans cap annotations and keep all report hits',t=>{
  const r=run(t,'json',(brian+'\n').repeat(150));
  assert.equal(r.status,1);
  assert.equal(r.stdout.match(/::error file=/g).length,50);
  assert.match(r.summary,/Brian \| 150/);
  assert.ok(Buffer.byteLength(r.summary)<4096);
  assert.equal(JSON.parse(r.report('json')).findings.length,150);
});

test('disclose creator rewards consistently without claiming an active affiliate program', t=>{
  const r=run(t,'all',brian);
  for(const text of [r.summary, ...['md','html','json'].map(ext=>r.report(ext))]){
    assert.match(text,/may earn rewards when you use those voices/);
    assert.doesNotMatch(text,/affiliate|referral commission|try\.elevenlabs\.io/i);
  }
});

test('phone review runs offline with no ID hits and omits customer data',t=>{
  const input=JSON.stringify({voice:{provider:'11labs',model:'eleven_flash_v2_5',output_format:'ulaw_8000',prompt:'private_marker'}});
  const r=run(t,'all',input,{phone:'true'});
  assert.equal(r.status,0);
  assert.equal(JSON.parse(r.report('json')).phone.flash,1);
  for(const body of [r.summary,r.report('md'),r.report('html')]){
    assert.match(body,/8 kHz mu-law: 1/);
    assert.match(body,/twilio-and-ivr\?src=gh-action/);
    assert.doesNotMatch(body,/private_marker|cli-report/);
  }
  assert.equal(run(t,'none',input,{phone:'yes'}).status,2);
  assert.equal(run(t,'none',brian,{phone:'true'}).status,1);
  assert.equal(JSON.parse(run(t,'json',input).report('json')).phone,undefined);
});
