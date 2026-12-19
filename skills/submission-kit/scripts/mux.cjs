#!/usr/bin/env node
// Encode <work dir>/mid.mp4 to fit a size limit (two passes) and lay the narration over it at the logged times.
// usage: node mux.cjs <work dir> <tts dir> <lang> <out.mp4> [hq-out.mp4]     LIMIT=<bytes, default 1960000>  AB=<audio kbps, default 24>
'use strict';
const fs = require('fs'), cp = require('child_process'), path = require('path');
const a = process.argv.slice(2), D = path.resolve(a[0]), TTS = path.resolve(a[1]), L = a[2], OUTF = path.resolve(a[3]), HQ = a[4] && path.resolve(a[4]), G = JSON.parse(fs.readFileSync(D + '/log.json'));
const AB = Number(process.env.AB || 24), LIMIT = Number(process.env.LIMIT || 1960000), dur = G.dur, vb = Math.floor((LIMIT * 8 / dur - AB * 1000 - 2500) / 1000);
const x = (args) => cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { cwd: D });
// low frame rate, long GOP and a smaller canvas keep text sharp at a very low bitrate
for (const pass of [1, 2]) x(['-i', 'mid.mp4', '-r', '5', '-vf', 'scale=1152:648:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryslow', '-x264-params', 'keyint=900:rc-lookahead=250:aq-mode=3', '-b:v', vb + 'k', '-pass', String(pass), '-an', '-pix_fmt', 'yuv420p', ...(pass === 1 ? ['-f', 'null', '/dev/null'] : ['-movflags', '+faststart', 'vid.mp4'])]);
const ins = []; G.audio.forEach(([t, k]) => ins.push('-i', path.join(TTS, `${L}-${k}.wav`)));
const f = G.audio.map(([t], i) => `[${i + 1}:a]aresample=24000,adelay=${Math.round(t * 1000)}:all=1[a${i}]`).join(';') + ';' + G.audio.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${G.audio.length}:normalize=0,apad[a]`;
x(['-i', 'vid.mp4', ...ins, '-filter_complex', f, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', AB + 'k', '-ac', '1', '-ar', '24000', '-t', String(dur), '-movflags', '+faststart', OUTF]);
if (HQ) x(['-i', 'mid.mp4', ...ins, '-filter_complex', f, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-ac', '1', '-ar', '24000', '-t', String(dur), '-movflags', '+faststart', HQ]);
console.log(L, dur.toFixed(1) + 's', 'video', vb + 'k', fs.statSync(OUTF).size, 'bytes');
