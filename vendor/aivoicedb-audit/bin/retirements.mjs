// Built from src/data/retirements.ts by scripts/build-cli-rules.mjs. Do not edit.
/** Dated shutdowns that break a voice agent, each read from the vendor's own page. */

export const RETIREMENTS_CHECKED = '2027-01-01';

/** Dated snapshots that stopped before the rest of their family. */
export const SNAPSHOT_DATES                                                      = {
  'gpt-4o-realtime-preview-2024-10-01': { date: '2025-10-10', dateLabel: 'October 10, 2025' },
  'gpt-realtime-mini-2025-10-06': { date: '2026-07-23', dateLabel: 'July 23, 2026' },
};

/** Retell voices that work only with GPT Live, so they stay. https://docs.retellai.com/build/gpt-live */
export const RETELL_LIVE_VOICES = ('Pearl Quartz Ripple Halo Vesper Aabha Willow Stone Gleam Meridian Bossa Tempo Calandria Compas Hornero Luciernaga Destello Senda Lino Beacon Delta Cinder '
  + 'Yomna Nader Nuri Juni Flitz Brise Sillage Nira Harema Shida Noeul Sandeul Bailin Tanyang Yaz Orkun').split(' ');

export const RETIREMENTS               = [
  {
    id: 'openai-realtime-preview',
    provider: 'OpenAI',
    date: '2026-05-07',
    dateLabel: 'May 7, 2026',
    what: 'GPT-4o Realtime previews',
    models: ['gpt-4o-realtime-preview', 'gpt-4o-mini-realtime-preview'],
    moveTo: 'gpt-realtime-2.1 or gpt-realtime-2.1-mini',
    note: 'OpenAI first named gpt-realtime-1.5 and gpt-realtime-mini as replacements. It has since set a shutdown date for gpt-realtime-mini too.',
    source: 'https://developers.openai.com/api/docs/deprecations',
  },
  {
    id: 'cartesia-sonic-2',
    provider: 'Cartesia',
    date: '2026-10-20',
    dateLabel: 'October 20, 2026',
    what: 'Sonic 2, Sonic Turbo and the October 2025 Sonic 3 snapshot',
    models: ['sonic-2', 'sonic-turbo', 'sonic-3-2025-10-27'],
    moveTo: 'sonic-3.6',
    note: 'Cartesia set this date for every sonic-2 and sonic-turbo snapshot and for sonic-3-2025-10-27. Newer Sonic 3 snapshots stay.',
    source: 'https://docs.cartesia.ai/build-with-cartesia/tts-models/older-models',
  },
  {
    id: 'elevenlabs-default-voices',
    provider: 'ElevenLabs',
    date: '2026-12-31',
    dateLabel: 'December 31, 2026',
    what: 'All Default voices',
    models: [],
    moveTo: 'Infinity or Voice Library IDs',
    note: 'ElevenLabs lists replacements for 19 of them. Adam and Bella have none.',
    source: 'https://elevenlabs.io/docs/help-center/product/voices/my-voices/what-are-default-voices',
  },
  {
    id: 'openai-speech-models',
    provider: 'OpenAI',
    date: '2027-01-06',
    dateLabel: 'January 6, 2027',
    what: 'Text-to-speech models',
    models: ['tts-1', 'tts-1-hd', 'gpt-4o-mini-tts'],
    moveTo: 'gpt-realtime-2.1-mini',
    note: 'The replacement runs on the Realtime API, not /v1/audio/speech, and OpenAI says the speech may not match your text word for word.',
    source: 'https://developers.openai.com/api/docs/deprecations',
  },
  {
    id: 'openai-realtime-legacy',
    provider: 'OpenAI',
    date: '2027-01-20',
    dateLabel: 'January 20, 2027',
    what: 'First Realtime models',
    models: ['gpt-realtime', 'gpt-realtime-mini', 'gpt-4o-realtime', 'gpt-4o-mini-realtime'],
    moveTo: 'gpt-realtime-2.1 or gpt-realtime-2.1-mini',
    note: 'The Realtime API stays. Only these model names stop.',
    source: 'https://developers.openai.com/api/docs/deprecations',
  },
  {
    id: 'retell-openai-voices',
    provider: 'Retell',
    date: '2027-01-25',
    dateLabel: 'January 25, 2027',
    what: 'OpenAI text-to-speech voices',
    // The same model names are OpenAI's own above. src/lib/retell-openai.ts reads Retell settings.
    models: [],
    moveTo: 'a Retell platform voice or your own clone',
    note: 'A main voice is moved to a similar one. A backup voice is removed from the list. Agents on GPT Realtime or GPT Live keep their OpenAI voices.',
    source: 'https://docs.retellai.com/deprecation-notice/2027/01-25_openai_tts_voices',
    page: '/retell-jan-25',
  },
  {
    id: 'openai-realtime-2',
    provider: 'OpenAI',
    date: '2027-06-01',
    dateLabel: 'June 1, 2027',
    what: 'Realtime 2',
    models: ['gpt-realtime-2'],
    moveTo: 'gpt-realtime-2.1',
    note: 'gpt-realtime-2.1 and gpt-realtime-2.1-mini stay.',
    source: 'https://developers.openai.com/api/docs/deprecations',
  },
];
