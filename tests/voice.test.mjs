import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transcribe } from '../src/ai.mjs';
import { executeVoiceAudio } from '../public/js/voice-flow.js';

test('audio recognition automatically applies one request without a keyboard send step', async () => {
  const audio = new Blob(['synthetic test audio'], { type: 'audio/mpeg' }); const events = []; const requests = [];
  const text = await executeVoiceAudio(audio, {
    transcribe: async (input) => { assert.equal(input, audio); return { text: ' 아이스 아메리카노 두 잔 주세요. ' }; },
    onTranscript: (value) => events.push(['heard', value]), onPhase: (phase) => events.push(phase),
    execute: async (value) => { requests.push(value); },
  });
  assert.equal(text, '아이스 아메리카노 두 잔 주세요.');
  assert.deepEqual(requests, [text]);
  assert.deepEqual(events, ['transcribing', ['heard', text], 'applying', 'done']);
});
test('failed or empty speech recognition never submits an order or reports success', async () => {
  for (const transcribe of [async () => { throw new Error('unavailable'); }, async () => ({ text: '' })]) {
    let submitted = false; const phases = [];
    await assert.rejects(executeVoiceAudio(new Blob(), { transcribe, execute: async () => { submitted = true; }, onPhase: (p) => phases.push(p) }));
    assert.equal(submitted, false); assert.equal(phases.at(-1), 'error'); assert.ok(!phases.includes('done'));
  }
});
test('leaving the voice screen during transcription does not submit a late order', async () => {
  let submitted = false;
  const result = await executeVoiceAudio(new Blob(), { transcribe: async () => ({ text: '아메리카노 두 잔' }), execute: async () => { submitted = true; }, isActive: () => false });
  assert.equal(result, null); assert.equal(submitted, false);
});

test('transcription uses the selected language and available menu while allowing language switches', async (t) => {
  const forms = [];
  t.mock.method(globalThis, 'fetch', async (_url, { body }) => {
    forms.push(body);
    return Response.json({ text: 'One Americano' });
  });
  const input = {
    key: 'test', model: 'gpt-transcribe', language: 'en', bytes: Buffer.alloc(512), type: 'audio/webm;codecs=opus',
    products: [{ id: 'americano', available: true }, { id: 'toast', available: false }, { id: 'x', name: '<invalid>', available: true }],
  };
  assert.equal(await transcribe(input), 'One Americano');
  assert.deepEqual(forms[0].getAll('languages[]'), ['en', 'ko', 'ja', 'zh']);
  assert.equal(forms[0].has('language'), false);
  assert.deepEqual(forms[0].getAll('keywords[]'), ['Americano']);
  await transcribe({ ...input, model: 'gpt-4o-mini-transcribe' });
  assert.equal(forms[1].has('languages[]'), false);
  assert.equal(forms[1].has('keywords[]'), false);
  assert.match(forms[1].get('prompt'), /Americano/);
});
