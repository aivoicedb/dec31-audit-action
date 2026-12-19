// Count explicit JSON settings only. Never return source values or infer call quality.
export function phoneCounts() {
  return {objects:0, invalidJson:0, flash:0, otherModel:0, unknownModel:0,
    ulaw:0, otherFormat:0, unknownFormat:0};
}

export function checkPhone(text, counts) {
  const stack = [];
  try { stack.push(JSON.parse(text.replace(/^\uFEFF/,''))); }
  catch { counts.invalidJson++; return; }
  while (stack.length) {
    const item = stack.pop();
    if (!item || typeof item !== 'object') continue;
    for (const v of Object.values(item)) if (v && typeof v === 'object') stack.push(v);
    if (Array.isArray(item)) continue;
    const model = item.model_id ?? item.modelId ?? item.model;
    const format = item.output_format ?? item.outputFormat;
    const explicit = ['elevenlabs','11labs'].includes(item.provider);
    if (!explicit && (item.provider != null || typeof model !== 'string' || !/^eleven_(flash|turbo|multilingual|monolingual|v[0-9])/.test(model))) continue;
    counts.objects++;
    if (model === 'eleven_flash_v2_5') counts.flash++;
    else if (typeof model === 'string' && /^eleven_[a-z0-9_]+$/.test(model)) counts.otherModel++;
    else counts.unknownModel++;
    if (format === 'ulaw_8000') counts.ulaw++;
    else if (typeof format === 'string' && /^(mp3|pcm|opus|alaw|ulaw)_\d+(_\d+)?$/.test(format)) counts.otherFormat++;
    else counts.unknownFormat++;
  }
}

export function phoneSummary(p) {
  return [
    'Phone settings (advisory) | ElevenLabs JSON objects: '+p.objects+' | Unreadable JSON files: '+p.invalidJson,
    'Flash v2.5: '+p.flash+' | Other model: '+p.otherModel+' | Missing or unrecognized: '+p.unknownModel,
    '8 kHz mu-law: '+p.ulaw+' | Other format: '+p.otherFormat+' | Missing or unrecognized: '+p.unknownFormat,
    'Check raw 8 kHz mu-law for Twilio Media Streams playback. Hosted agents may transcode. Measure first audio and p95 on your own route. No latency measured here.',
  ];
}
