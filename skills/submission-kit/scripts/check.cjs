#!/usr/bin/env node
// Check a finished video: length, size, and silent stretches. Exits 1 when a limit is broken.
// usage: node check.cjs <video.mp4> [max seconds=180] [max bytes=2000000] [max silence seconds=1.5]
'use strict';
const cp = require('child_process'), fs = require('fs');
const [f, maxS = 180, maxB = 2000000, maxQ = 1.5] = process.argv.slice(2);
const dur = +cp.execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString(), size = fs.statSync(f).size;
const r = cp.spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'silencedetect=noise=-38dB:d=1.0', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const st = [...r.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]), du = [...r.matchAll(/silence_duration: ([\d.]+)/g)].map((m) => +m[1]);
const quiet = du.map((d, i) => [st[i], d]), bad = [];
if (dur > +maxS) bad.push(`longer than ${maxS}s`); if (size > +maxB) bad.push(`larger than ${maxB} bytes`);
for (const [t, d] of quiet) if (d > +maxQ) bad.push(`silence of ${d.toFixed(1)}s at ${t.toFixed(1)}s`);
console.log(f, dur.toFixed(1) + 's', size, 'bytes', 'silences over 1s:', quiet.length ? quiet.map(([t, d]) => `${d.toFixed(1)}s@${t.toFixed(0)}s`).join(' ') : 'none');
if (bad.length) { console.log('FAIL:', bad.join('; ')); process.exit(1); } console.log('OK');
