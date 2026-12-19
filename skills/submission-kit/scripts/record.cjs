// Screen recorder for narrated demo videos. A scene module (run by cdp.cjs) calls this and gets helpers:
// seg() plays one narration segment and stays at least as long as its audio; until(i) waits for sentence i;
// laser() outlines an element and moves the pointer dot to it; zoomAt()/zoomOut() are applied later by compose.py.
// It writes frames and <out>/log.json {dur, subs, zooms, audio, frames}. Subtitles are the narration sentences.
'use strict';
const fs = require('fs');
module.exports = async function recorder({ c, ev, sleep }, o) {
  const J = JSON.stringify, OUT = o.out, N = o.narration, DUR = o.durations, GAP = o.gap ?? 0.28;
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const frames = [], log = { subs: [], zooms: [], audio: [] }; let t0 = 0, rec = false, grabbing = null, cur = null;
  const now = () => (Date.now() - t0) / 1000;
  const X = (sel) => sel.startsWith('(') ? sel : `document.querySelector(${J(sel)})`;
  // pointer, laser dot and outline, badge, full-screen card. Re-attached to an open <dialog> so they stay on top.
  const CSS = `#vrec{position:fixed;right:150px;top:16px;z-index:2147483001;background:#FEF0C7;color:#7A2E0E;font:600 12px system-ui,sans-serif;padding:4px 10px;border-radius:99px}
#vcur{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483001;pointer-events:none;transition:transform .55s cubic-bezier(.3,.1,.2,1);transform:translate(900px,420px)}
#vlz{position:fixed;left:0;top:0;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:#F04438;box-shadow:0 0 0 5px rgba(240,68,56,.28),0 0 20px 8px rgba(240,68,56,.6);z-index:2147483003;pointer-events:none;transition:transform .5s cubic-bezier(.3,.1,.2,1),opacity .25s;opacity:0}
#vbox{position:fixed;left:0;top:0;border:3px solid #F04438;border-radius:10px;box-shadow:0 0 12px rgba(240,68,56,.45);z-index:2147483002;pointer-events:none;opacity:0;transition:all .4s cubic-bezier(.3,.1,.2,1)}
#vwrap{transition:transform .9s ease}
#vcard{position:fixed;inset:0;z-index:2147482999;background:#101828;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 90px 80px;font-family:system-ui,sans-serif;word-break:keep-all}
#vcard.w{background:#fff;padding:14px 0 0;align-items:center;justify-content:flex-start;overflow:hidden}
`;
  const install = (css = '') => ev(`(()=>{const s=document.createElement('style');s.textContent=${J(CSS + css)};document.head.append(s);
const mk=(id,html)=>{const e=document.createElement('div');e.id=id;if(html)e.innerHTML=html;return e};
const u=mk('vcur','<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11-7 1-4 7z" fill="#101828" stroke="#fff" stroke-width="1.6"/></svg>'),q=mk('vrec'),lb=mk('vbox'),lz=mk('vlz');q.textContent=${J(o.badge || '')};if(!q.textContent)q.style.display='none';
const top=()=>{const t=document.querySelector('dialog[open]')||document.body;if(u.parentNode!==t)t.append(u,q,lb,lz)};window.vtop=top;top();setInterval(top,60)})()`);
  const grab = async () => { while (rec) { const t = Date.now() / 1000, r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); if (!r.data) { await sleep(30); continue; } const f = `${OUT}/f${String(frames.length).padStart(5, '0')}.jpg`; fs.writeFileSync(f, Buffer.from(r.data, 'base64')); frames.push([f, t]); await sleep(15); } };
  const start = async () => { rec = true; grabbing = grab(); await sleep(400); t0 = Date.now(); await sleep(200); };
  const finish = async () => { const dur = now(); rec = false; await grabbing; const T0 = t0 / 1000; fs.writeFileSync(OUT + '/log.json', JSON.stringify({ dur, ...log, frames: frames.map(([f, t]) => [f, Math.max(0, t - T0)]) })); console.log('frames', frames.length, 'sec', dur.toFixed(1)); return dur; };
  // zoom (coordinates in CSS pixels of the viewport)
  const zoomAt = (x, y, z) => log.zooms.push([now(), x, y, z]), zoomOut = () => log.zooms.push([now(), o.width / 2, o.height / 2, 1]);
  const rect = (sel) => ev(`(()=>{const e=${X(sel)};if(!e)return null;const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()`);
  const zoom = async (sel, z = 1.6, dy = 0) => { const r = await rect(sel); if (!r) return console.log('NOZOOM', sel); zoomAt(r[0] + r[2] / 2, r[1] + Math.min(r[3], o.height / z) / 2 + dy, z); };
  // one narration segment: every sentence has its own audio file, so sentence starts are exact
  const seg = async (k, fn = async () => {}) => { const st = []; let a = now() + 0.12; N[k].forEach((x, i) => { const d = DUR[k + '-' + i]; st.push(a); log.audio.push([a, k + '-' + i]); log.subs.push([a, a + d + 0.1, x]); a += d + GAP; }); cur = { st, end: a };
    await fn(); const left = a - now(); if (left > 0) await sleep(left * 1000); else if (left < -0.3) console.log('LONG', k, (-left).toFixed(1)); };
  const until = async (i, off = 0) => { const w = cur.st[i] + off - now(); if (w > 0) await sleep(w * 1000); }, rest = () => cur.end - now(), span = (i) => cur.end - cur.st[i];
  const laser = async (sel, pad = 6) => { const ok = await ev(`(()=>{const e=${X(sel)};if(!e)return false;const r=e.getBoundingClientRect(),p=${pad},x=Math.max(4,r.x-p),y=Math.max(4,r.y-p),w=Math.min(innerWidth-8-x,r.width+2*p),h=Math.min(innerHeight-110-y,r.height+2*p);const b=document.getElementById('vbox'),z=document.getElementById('vlz');b.style.cssText='opacity:1;left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';z.style.opacity=1;z.style.transform='translate('+(x+w)+'px,'+(y+h)+'px)';return true})()`); if (!ok) console.log('NOLASER', sel); await sleep(450); };
  const laserOff = () => ev("document.getElementById('vbox').style.opacity=0;document.getElementById('vlz').style.opacity=0");
  // selector expressions: a box of an SVG diagram shown in the card, and a card-sized block around an exact text
  const node = (t) => `(()=>{const sv=document.querySelector('#vcard svg'),tx=[...sv.querySelectorAll('text')].find(e=>e.textContent.trim()===${J(t)})||[...sv.querySelectorAll('text')].find(e=>e.textContent.includes(${J(t)}));if(!tx)return null;const c=tx.getBoundingClientRect(),cx=c.x+c.width/2,cy=c.y+c.height/2;return [...sv.querySelectorAll('rect')].map(r=>[r,r.getBoundingClientRect()]).filter(([r,b])=>b.width>40&&b.x<=cx&&cx<=b.right&&b.y<=cy&&cy<=b.bottom).sort((p,q)=>p[1].width*p[1].height-q[1].width*q[1].height)[0]?.[0]||tx})()`;
  const block = (t, root = 'document') => `(()=>{const e=[...${root}.querySelectorAll('*')].find(e=>e.children.length===0&&e.textContent.trim()===${J(t)});if(!e)return null;let p=e;while(p.parentElement&&(p.getBoundingClientRect().height<56||p.getBoundingClientRect().width<300))p=p.parentElement;return p})()`;
  const card = (html, white) => ev(`(()=>{let d=document.getElementById('vcard')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'vcard'}));d.className=${J(white ? 'w' : '')};d.innerHTML=${J(html)}})()`), off = () => ev("document.getElementById('vcard')?.remove()");
  const into = (sel) => ev(`${X(sel)}?.scrollIntoView({block:'center'})`);
  const scroll = (sel, offp = 80, ms = 700, box = o.scrollBox || 'html') => ev(`(()=>{const b=document.querySelector(${J(box)}),e=${X(sel)};if(!e||!b)return;const y0=b.scrollTop,y1=Math.max(0,y0+e.getBoundingClientRect().top-b.getBoundingClientRect().top-${offp}),t=performance.now();return new Promise(r=>{const s=n=>{const k=Math.min(1,(n-t)/${ms}),z=k<.5?2*k*k:1-(2-2*k)**2/2;b.scrollTop=y0+(y1-y0)*z;k<1?requestAnimationFrame(s):r()};requestAnimationFrame(s)})})()`);
  const move = async (sel) => { const ok = await ev(`(()=>{const e=${X(sel)};if(!e)return false;window.vt=e;const r=e.getBoundingClientRect();document.getElementById('vcur').style.transform='translate('+(r.x+Math.min(r.width/2,200))+'px,'+(r.y+r.height/2)+'px)';return true})()`); if (!ok) console.log('MISSING', sel); await sleep(700); };
  const click = async (sel, z) => { await move(sel); if (z) { await zoom(sel, z); await sleep(500); } await ev("window.vt&&(window.vt.animate([{transform:'scale(1)'},{transform:'scale(.94)'},{transform:'scale(1)'}],220),window.vt.click())"); await sleep(350); await ev('vtop()'); };
  const type = async (sel, text, per = 45) => { await ev(`document.querySelector(${J(sel)}).focus()`); for (let i = 1; i <= text.length; i++) { await ev(`(()=>{const t=document.querySelector(${J(sel)});t.value=${J(text)}.slice(0,${i});t.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(per); } };
  return { install, start, finish, now, seg, until, rest, span, laser, laserOff, node, block, zoomAt, zoomOut, zoom, rect, card, off, into, scroll, move, click, type };
};
