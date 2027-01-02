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
test('badge-file: clean is green, findings are red, and a failed scan replaces an old green badge',t=>{
  const {root,dir}=fixture(t);
  const output=join(dir,'badge-results'), file=join(root,'.github','aivoicedb-badge.json');
  const run=(path='src',badge='.github/aivoicedb-badge.json')=>{
    writeFileSync(output,'');
    return spawnSync(process.execPath,[fileURLToPath(new URL('../run.mjs',import.meta.url))],{
      cwd:root,encoding:'utf8',env:{...process.env,GITHUB_WORKSPACE:root,INPUT_PATH:path,'INPUT_BADGE-FILE':badge,GITHUB_OUTPUT:output}
    });
  };
  const read=()=>{const {scan,...badge}=JSON.parse(readFileSync(file,'utf8'));return badge;};
  const schema=(message,color)=>({schemaVersion:1,label:'voice audit',message,color});
  mkdirSync(join(root,'src'));
  writeFileSync(join(root,'src','a.env'),'VOICE=8dEUmyPMdDdK91vboYih');
  assert.equal(run().status,0);
  assert.deepEqual(read(),schema('clean','brightgreen'));
  assert.ok(readFileSync(output,'utf8').endsWith('badge=clean\n'));
  assert.equal(run('missing').status,2);
  assert.deepEqual(read(),schema('unknown','lightgrey'));
  writeFileSync(join(root,'src','a.env'),'VOICE=EXAVITQu4vr4xnSDxMaL\nMODEL="tts-1"\n');
  assert.equal(run().status,1);
  assert.deepEqual(read(),schema('2 to fix','red'));
  rmSync(join(root,'src'),{recursive:true});
  assert.equal(run('.').status,2,'The saved badge is not a scanned file');
  assert.deepEqual(read(),schema('unknown','lightgrey'));
  writeFileSync(join(root,'package.json'),'{"name":"x"}');
  assert.equal(run('.','package.json').status,2);
  assert.equal(readFileSync(join(root,'package.json'),'utf8'),'{"name":"x"}','A file that is not a badge is never overwritten');
  for (const bad of ['../out.json',file]) { const r=run('.',bad); assert.equal(r.status,2); assert.match(r.stdout,/badge-file/); }
});
test('GitHub names the input INPUT_SARIF-FILE, and a badge can be written beside the report',t=>{
  const {root,dir}=fixture(t);
  writeFileSync(join(root,'voice.json'),'{"voice_id":"EXAVITQu4vr4xnSDxMaL"}');
  const output=join(dir,'both-output');writeFileSync(output,'');
  const go=extra=>spawnSync(process.execPath,[fileURLToPath(new URL('../run.mjs',import.meta.url))],{cwd:root,encoding:'utf8',
    env:{...process.env,GITHUB_WORKSPACE:root,INPUT_PATH:'.',INPUT_REPORT:'none',GITHUB_OUTPUT:output,GITHUB_STEP_SUMMARY:join(dir,'both-summary.md'),...extra}});
  assert.equal(go({'INPUT_SARIF-FILE':'out.sarif','INPUT_BADGE-FILE':'badge.json'}).status,1);
  const sarif=JSON.parse(readFileSync(join(root,'out.sarif'),'utf8'));
  assert.deepEqual(sarif.runs[0].results.map(x=>x.ruleId),['elevenlabs-dec31-default']);
  assert.equal(JSON.parse(readFileSync(join(root,'badge.json'),'utf8')).message,'1 to fix');
  assert.equal(go({'INPUT_SARIF-FILE':'../escape.sarif'}).status,2);
});
test('a bad input turns an old green badge unknown, and only a recent finished scan is green',async t=>{
  const {root,dir}=fixture(t);
  writeFileSync(join(root,'a.env'),'clean');
  const output=join(dir,'bad-output');writeFileSync(output,'');
  const go=extra=>spawnSync(process.execPath,[fileURLToPath(new URL('../run.mjs',import.meta.url))],{cwd:root,encoding:'utf8',
    env:{...process.env,GITHUB_WORKSPACE:root,INPUT_PATH:'.',INPUT_REPORT:'none',GITHUB_OUTPUT:output,GITHUB_STEP_SUMMARY:join(dir,'bad-summary.md'),'INPUT_BADGE-FILE':'badge.json',...extra}});
  const message=()=>JSON.parse(readFileSync(join(root,'badge.json'),'utf8')).message;
  for (const bad of [{INPUT_REPORT:'pdf'},{INPUT_PHONE:'maybe'},{INPUT_STRICT:'maybe'}]) {
    assert.equal(go({}).status,0);assert.equal(message(),'clean');
    assert.equal(go(bad).status,2);assert.equal(message(),'unknown');
  }
  const {scanBadge}=await import('../badge.mjs');
  const now=Date.parse('2027-01-02T12:00:00.000Z'), scan={complete:true,scannedFiles:3,toFix:0,scannedAt:'2027-01-01T12:00:00.000Z'};
  assert.equal(scanBadge(scan,now).color,'brightgreen');
  for (const change of [{complete:false},{scannedFiles:0},{toFix:-1},{scannedAt:'2026-11-30T12:00:00.000Z'},{scannedAt:'2027-02-01T12:00:00.000Z'},{scannedAt:'January 1, 2027'}])
    assert.equal(scanBadge({...scan,...change},now).color,'lightgrey',JSON.stringify(change));
});
