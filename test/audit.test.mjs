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
test('migrated repo and embedded substrings pass',t=>{
  const {root,run}=fixture(t);
  writeFileSync(join(root,'config'),'OZ0L6eISlOejga3XjDFt 6WwXjDDEMyNmFG95zycZ prefixEXAVITQu4vr4xnSDxMaL');
  const r=run();
  assert.equal(r.status,0);
  assert.equal(r.outputs,'findings=0\ndec31=0\nlegacy=0\nscanned-files=1\n');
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
