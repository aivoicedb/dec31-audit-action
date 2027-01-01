import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(),'voice-audit-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root = join(dir,'checkout');
  const output = join(dir,'results');
  mkdirSync(root);
  const run = (path='.') => {
    writeFileSync(output,'');
    const child = spawnSync(process.execPath,[fileURLToPath(new URL('../run.mjs',import.meta.url))],{
      cwd:root,encoding:'utf8',env:{...process.env,GITHUB_WORKSPACE:root,INPUT_PATH:path,GITHUB_OUTPUT:output,
        INPUT_REPORT:'none',GITHUB_STEP_SUMMARY:join(dir,'summary.md')}
    });
    return {...child, outputs:readFileSync(output,'utf8')};
  };
  return {root,dir,run};
}
for (const [name,id,category] of [
  ['Rachel','21m00Tcm4TlvDq8ikWAM','legacy'],['Adam','pNInz6obpgDQGcFmaJgB','legacy'],
  ['Bella','hpp4J3VqNfWAUOO0d1Us','legacy'],
  ['Sarah','EXAVITQu4vr4xnSDxMaL','dec31'],['George','JBFqnCBsd6RMkjVDRZzb','dec31']
]) test('blocks '+name+' with correct category',t=>{
  const {root,run}=fixture(t);
  const path=join(root,'voice%,file.json');
  const body='{\n  "voice_id":"'+id+'", "other":"unlogged"\n}';
  writeFileSync(path,body);
  const r=run();
  assert.equal(r.status,1);
  assert.ok(r.outputs.includes(category+'=1\n'));
  assert.match(r.stdout,/voice%25%2Cfile.json,line=2/);
  assert.ok(r.stdout.includes(name));
  assert.doesNotMatch(r.stdout,/unlogged/);
  assert.equal(readFileSync(path,'utf8'),body);
});
test('the broken Callum ID from the ElevenLabs table points to the working one',t=>{
  const {root,run}=fixture(t);
  writeFileSync(join(root,'config'),'fs2OqxduwXgp9foh2xjK');
  const r=run();
  assert.equal(r.status,1);
  assert.match(r.stdout,/Callum replacement ID returns voice_not_found/);
  assert.doesNotMatch(r.stdout,/expires December 31/);
});
test('migrated repo and embedded substrings pass',t=>{
  const {root,run}=fixture(t);
  writeFileSync(join(root,'config'),'OZ0L6eISlOejga3XjDFt 6WwXjDDEMyNmFG95zycZ prefixEXAVITQu4vr4xnSDxMaL');
  const r=run();
  assert.equal(r.status,0);
  assert.equal(r.outputs,'findings=0\ndec31=0\nlegacy=0\nother-providers=0\nscanned-files=1\n');
});
test('empty, missing and escaping paths fail closed',t=>{
  const {run,root,dir}=fixture(t);
  for (const path of ['.','missing','..',root]) assert.equal(run(path).status,2);
  mkdirSync(join(dir,'outside'));
  symlinkSync(join(dir,'outside'),join(root,'alias'),'junction');
  assert.equal(run('alias').status,2);
});
test('path input scopes detection and cannot enable CLI fixes',t=>{
  const {run,root}=fixture(t);
  writeFileSync(join(root,'--fix'),'EXAVITQu4vr4xnSDxMaL');
  writeFileSync(join(root,'a b'),'clean');
  assert.equal(run('a b').status,0);
  assert.equal(run('--fix').status,1);
  assert.equal(readFileSync(join(root,'--fix'),'utf8'),'EXAVITQu4vr4xnSDxMaL');
});

test('other provider shutdowns warn by default, fail with strict and reach the summary and SARIF',t=>{
  const {root,dir}=fixture(t);
  writeFileSync(join(root,'agent.py'),'model = "tts-1"\n# model = "sonic-2"\nlive = "gpt-realtime-2.1"\n');
  const output=join(dir,'provider-output');
  const go=(extra={})=>{
    writeFileSync(output,'');writeFileSync(join(dir,'provider-summary.md'),'');
    return spawnSync(process.execPath,[fileURLToPath(new URL('../run.mjs',import.meta.url))],{cwd:root,encoding:'utf8',
      env:{...process.env,GITHUB_WORKSPACE:root,INPUT_PATH:'.',INPUT_REPORT:'none',GITHUB_OUTPUT:output,GITHUB_STEP_SUMMARY:join(dir,'provider-summary.md'),...extra}});
  };
  const warn=go();
  assert.equal(warn.status,0,warn.stdout);
  assert.equal(warn.stdout.match(/::warning file=agent\.py,line=1::tts-1/g).length,1);
  assert.doesNotMatch(warn.stdout,/::error|sonic-2/);
  assert.match(readFileSync(output,'utf8'),/other-providers=1\n/);
  assert.match(readFileSync(join(dir,'provider-summary.md'),'utf8'),/\| tts-1 \| 1 \| OpenAI, January 6, 2027 \|/);
  const strict=go({INPUT_STRICT:'true',INPUT_SARIF_FILE:'out.sarif'});
  assert.equal(strict.status,1);
  assert.match(strict.stdout,/::error file=agent\.py/);
  const sarif=JSON.parse(readFileSync(join(root,'out.sarif'),'utf8'));
  assert.equal(sarif.version,'2.1.0');
  assert.deepEqual(sarif.runs[0].results.map(x=>x.ruleId),['provider-shutdown']);
  assert.equal(go({INPUT_STRICT:'maybe'}).status,2);
  assert.equal(go({INPUT_SARIF_FILE:'../escape.sarif'}).status,2);
});
