#!/usr/bin/env node
// Narration audio, one file per sentence, with Azure Speech (the Speech endpoint of an Azure AI Foundry resource).
// usage: AZURE_RESOURCE=<name> AZURE_API_KEY=<key> node tts.cjs <narration.json> <lang> <out dir>
// narration.json: { "<lang>": { "voice": "...", "lang": "ko-KR", "rate": "+6%", "<segment>": ["sentence", ...], ... } }
// Writes <out>/<lang>-<segment>-<i>.wav (leading and trailing silence trimmed) and <out>/<lang>-dur.json. The key is never printed.
'use strict';
const fs = require('fs'), cp = require('child_process'), path = require('path');
const [file, L, out] = process.argv.slice(2), n = JSON.parse(fs.readFileSync(file))[L], META = ['voice', 'lang', 'rate'];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&apos;');
const len = (f) => +cp.execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();
(async () => {
  if (!process.env.AZURE_RESOURCE || !process.env.AZURE_API_KEY) { console.error('set AZURE_RESOURCE and AZURE_API_KEY'); process.exit(1); }
  fs.mkdirSync(out, { recursive: true }); const dur = {};
  for (const [k0, arr] of Object.entries(n)) { if (META.includes(k0)) continue;
    for (const [i, t] of arr.entries()) { const k = k0 + '-' + i, f = path.join(out, `${L}-${k}.wav`), raw = f + '.raw.wav';
      const r = await fetch(`https://${process.env.AZURE_RESOURCE}.cognitiveservices.azure.com/tts/cognitiveservices/v1`, { method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': process.env.AZURE_API_KEY, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm', 'User-Agent': 'demo-narration' }, body: `<speak version='1.0' xml:lang='${n.lang}'><voice name='${n.voice}'><prosody rate='${n.rate || '0%'}'>${esc(t)}</prosody></voice></speak>` });
      if (!r.ok) { console.error('FAIL', k, r.status); process.exit(1); }
      fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer()));
      cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', f]); fs.unlinkSync(raw); dur[k] = len(f); } }
  fs.writeFileSync(path.join(out, `${L}-dur.json`), JSON.stringify(dur));
  console.log(L, 'sentences', Object.keys(dur).length, 'speech', Object.values(dur).reduce((a, b) => a + b, 0).toFixed(1) + 's');
})();
