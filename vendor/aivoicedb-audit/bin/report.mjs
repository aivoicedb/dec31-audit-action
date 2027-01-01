import { phoneSummary } from './phone.mjs';
import { providerLine } from './providers.mjs';
const notes = [
  'CI report. Locations can reveal filenames. Review them before sharing. No source text is included.',
  'Opening a link visits AIVoiceDB with a fixed gh-action tag for aggregate counts. No local data is added to the link.',
  'AIVoiceDB creates and promotes some catalog voices and may earn rewards when you use those voices.',
  'Voice Library API access requires a paid ElevenLabs plan, including Infinity. Check access and audition in the target workspace. No free-tier compatibility is assumed.',
  'Merge examples into a staging copy. Keep your existing credentials, model and other settings. The SDK call and deployed requests can consume credits.',
  'Retell requires its own voice_id after lookup or import. Never paste the provider ID into that field or run --fix on Retell exports.',
  'For the guarded command, run the bundled scanner from the root of a local copy of this Action. Use one reviewed file with exactly one retiring ID. Older npm releases may ignore the guard.',
];

function plan(f) {
  const legacy = f.severity === 'legacy';
  const id = legacy ? f.suggestedAlternativeId : f.officialReplacementId;
  return {
    oldVoiceId: f.oldVoiceId,
    voiceName: f.voiceName,
    status: legacy ? 'Manual audition only' : f.alreadyBroken ? 'Broken now. Replace with the Voice Library voice' : f.voiceLibraryReplacement ? 'Voice Library replacement. The ID in the ElevenLabs table is broken' : 'Official replacement for December 31, 2026',
    candidateName: legacy ? f.suggestedAlternativeName : f.officialReplacementName,
    candidateId: id,
    auditionUrl: f.auditionUrl,
    examples: {
      sdk: 'from elevenlabs.client import ElevenLabs\nimport os\n\n' +
        'client = ElevenLabs(api_key=os.environ["ELEVENLABS_API_KEY"])\n' +
        'def synthesize(text):\n' +
        '    return client.text_to_speech.convert(\n' +
        '        voice_id="' + id + '", text=text, model_id="eleven_flash_v2_5"\n    )',
      vapi: {voice: {provider: '11labs', voiceId: id, model: 'eleven_flash_v2_5'}},
      retell: {voice_id: '<REPLACE_WITH_RETELL_WORKSPACE_VOICE_ID>'},
      n8n: {method: 'POST', url: 'https://api.elevenlabs.io/v1/text-to-speech/' + id},
    },
    guardedCommand: legacy ? null : 'node vendor/aivoicedb-audit/bin/aivoicedb-audit.mjs reviewed-copy.json --fix --expect-id ' + f.oldVoiceId,
  };
}

function sections(p) {
  return [
    ['Python SDK · define without generating speech', p.examples.sdk, 'python'],
    ['Vapi · merge into an 11labs voice block', JSON.stringify(p.examples.vapi, null, 2), 'json'],
    ['Retell · replace the placeholder after workspace import', JSON.stringify(p.examples.retell), 'json'],
    ['n8n · HTTP Request parameters only, keep credentials and body', JSON.stringify(p.examples.n8n, null, 2), 'json'],
    ...(p.guardedCommand ? [['Reviewed copy only · never Retell', p.guardedCommand, 'sh']] : []),
  ];
}

const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Keep untrusted filenames inert even in Markdown renderers with raw HTML enabled.
const location = f => JSON.stringify(f.file).replace(/[\u202a-\u202e\u2066-\u2069\x60]/g,
  c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + ':' + f.line + ':' + f.column;
const title = 'Voice ID migration report';
const providerTitle = 'Other speech models and voices with a shutdown date';
const fence = '\x60\x60\x60';

export function renderReport(format, scannedFiles, findings, phone, providerFindings = []) {
  const lines = phone ? phoneSummary(phone) : [];
  const phoneLink = phone?.objects ? 'https://aivoicedb.com/platforms/twilio-and-ivr?src=gh-action' : undefined;
  const distinct = new Map();
  for (const f of findings) if (!distinct.has(f.oldVoiceId)) distinct.set(f.oldVoiceId, plan(f));
  const plans = [...distinct.values()];
  const summary = scannedFiles + ' files scanned · ' + findings.length + ' matches · ' + plans.length + ' distinct IDs';
  if (format === 'json') return JSON.stringify({ schemaVersion: 1, scannedFiles, findings, plans, providerFindings, notes, phone, phoneLink }, null, 2);

  const sameRule = new Map();
  for (const f of providerFindings) {
    const id = [f.rule, f.date, f.note].join(' ');
    if (sameRule.has(id)) sameRule.get(id).push(f);
    else sameRule.set(id, [f]);
  }
  const byRule = new Map([...sameRule.values()].map(list => [list[0], list]));
  const groups = new Map(plans.map(p => [p.oldVoiceId, []]));
  for (const f of findings) groups.get(f.oldVoiceId).push(location(f));
  if (format !== 'html') {
    const out = ['# ' + title, summary, ...lines, ...notes];
    if (phoneLink) out.push('[Compare phone voices on a sample IVR script](' + phoneLink + ')');
    for (const p of plans) {
      out.push('## ' + p.voiceName + ' (' + p.oldVoiceId + ')', p.status,
        '[Audition ' + p.candidateName.replace(' (Infinity)', '') + '](' + p.auditionUrl + ') · ' + p.candidateId,
        'File, line and column', fence + 'text\n' + groups.get(p.oldVoiceId).join('\n') + '\n' + fence);
      for (const [label, code, language] of sections(p)) out.push('### ' + label, fence + language + '\n' + code + '\n' + fence);
    }
    if (providerFindings.length) {
      out.push('## ' + providerTitle, 'Nothing here is changed for you.');
      for (const [rule, hits] of byRule) out.push('### ' + rule.provider + ', ' + rule.dateLabel, rule.note + ' [Source](' + rule.source + ')',
        fence + 'text\n' + hits.map(f => location(f) + ' ' + providerLine(f)).join('\n') + '\n' + fence);
    }
    return out.join('\n\n');
  }
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">',
    '<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>' + title + '</title><style>',
    ':root{color-scheme:light dark}body{max-width:52rem;margin:auto;padding:1.25rem;font:1rem/1.55 system-ui;overflow-wrap:anywhere}',
    'article{border-top:1px solid #8888;margin-top:2rem}pre{padding:1rem;background:#8882;white-space:pre-wrap;overflow-wrap:anywhere}',
    'summary{cursor:pointer}h3{font-size:1rem}li{margin:.4rem 0}a{font-weight:bold}@media print{article{break-before:page}}',
    '</style></head><body><main><h1>' + title + '</h1><p>' + summary + '</p>',
    '<details open><summary>Read before deploying</summary><ul>' + notes.map(n => '<li>' + escape(n) + '</li>').join('') + '</ul></details>',
    ...lines.map(line=>'<p>'+escape(line)+'</p>'),
    ...(phoneLink ? ['<a rel="noreferrer noopener" href="'+phoneLink+'">Compare phone voices on a sample IVR script</a>'] : []),
    ...plans.map(p =>
      '<article><h2>' + escape(p.voiceName) + ' · ' + p.oldVoiceId + '</h2><p>' + p.status + '</p>' +
      '<a rel="noreferrer noopener" href="' + escape(p.auditionUrl) + '">Audition ' + escape(p.candidateName) + '</a> · <code>' + p.candidateId + '</code>' +
      '<h3>File, line and column</h3><pre>' + escape(groups.get(p.oldVoiceId).join('\n')) + '</pre>' +
      sections(p).map(([label, code]) => '<h3>' + escape(label) + '</h3><pre>' + escape(code) + '</pre>').join('') +
      '</article>'),
    ...(providerFindings.length ? ['<article><h2>' + providerTitle + '</h2><p>Nothing here is changed for you.</p>' +
      [...byRule].map(([rule, hits]) => '<h3>' + escape(rule.provider + ', ' + rule.dateLabel) + '</h3><p>' + escape(rule.note) + ' <a rel="noreferrer noopener" href="' + escape(rule.source) + '">Source</a></p><pre>' +
        escape(hits.map(f => location(f) + ' ' + providerLine(f)).join('\n')) + '</pre>').join('') + '</article>'] : []),
    '</main></body></html>',
  ].join('\n');
}
