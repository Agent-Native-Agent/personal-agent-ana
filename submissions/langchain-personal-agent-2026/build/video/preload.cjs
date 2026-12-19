// Loaded into the demo server only (node -r). Change-watch calls that carry a recorded event id replay the recorded
// model responses, so the video shows the same runs as the published records. Every other call (the chat) goes to the
// real Azure OpenAI connector taken from AZURE_RESOURCE, AZURE_API_KEY and AZURE_DEPLOYMENT.
'use strict';
const path = require('path'), ROOT = path.resolve(__dirname, '../../../..') + '/';
const P = require(ROOT + 'personal/provider.js'), { recordedProvider } = require(ROOT + 'personal/watch.js');
const tapes = require('../../example/recordings.json');
const real = P.azureOpenAIProvider({ resource: process.env.AZURE_RESOURCE, apiKey: process.env.AZURE_API_KEY, deployment: process.env.AZURE_DEPLOYMENT });
P.anthropicProvider = () => { const r = recordedProvider(tapes); return { ...r, async stream(a) { if (!a.tag || !tapes[a.tag]) return real.stream(a); await new Promise((x) => setTimeout(x, Number(process.env.VDELAY || 350))); return r.stream(a); }, async check() { return true; } }; };
