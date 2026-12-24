// DENETIM (yalniz yerel): ayni anda birden cok masa oynanirken bir masanin hali digerine karisiyor mu?
// Sahte Supabase + gercek canli sunucu (sunucu-canli/server.mjs). Canliya hic dokunmaz.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const K = '/home/claude/hazir/';
const E = require(K + 'mobil/src/engine.js'), GM = require(K + 'mobil/src/game.js'), { check } = require(K + 'test/lib');
const PORT = +(process.env.P || 55722), MASA = +(process.argv[2] || 6), SURE = +(process.argv[3] || 60) * 1000, bekle = ms => new Promise(r => setTimeout(r, ms));
const SRV = process.env.SRV || (K + 'sunucu-canli/server.mjs');
const DB = { masalar: new Map(), gizli: new Map(), oyuncular: new Map() };
const GEC = []; const S = { yazim: 0, karisik: 0, kontrol: 0, ornek: [], bitti: 0, odeme: 0 };
const ad = (m, k) => 'M' + m + 'K' + k;
function yeniMasa(id, tohum) {
  const names = [0, 1, 2, 3].map(k => ad(id, k)), humans = [true, false, false, false];
  E.setRng(E.mulberry(tohum)); GM.H.wait = () => new Promise(() => {});
  GM.newGame({ humans, names, hands: 1, mode: id % 2 ? 'katlamali' : 'klasik', team: false, speed: 'normal', pen: { herTas: id % 3 === 0 } });
  DB.masalar.set(id, { id, salon: 0, bahis: 1000, ayar: { hands: 1, team: false, mode: 'katlamali', pen: {} }, durum: 'oynaniyor', koltuk: ['u-' + id, null, null, null], isim: names, surum: 1, son_tarih: null, sonuc: null, olaylar: [], olay_no: 0 });
  DB.gizli.set(id, { masa: id, durum: { ...JSON.parse(GM.exportState()), _v: 1, _ev: [], _evno: 0, _dl: new Date(Date.now() + 1500).toISOString() } });
  DB.oyuncular.set('u-' + id, { id: 'u-' + id, ad: names[0], cip: 1e6, oyun: 0, galibiyet: 0, xp: 0 });
}
const fake = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c; const j = body ? JSON.parse(body) : null;
  const u = new URL(req.url, 'http://x'), p = u.pathname, q = u.searchParams, say = s => +String(s).replace('eq.', '');
  const send = (o, st = 200) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/auth/v1/user') { const tok = (req.headers.authorization || '').replace('Bearer ', ''); return DB.oyuncular.has(tok) ? send({ id: tok }) : send({}, 401); }
  if (p === '/rest/v1/masalar') { const m = DB.masalar.get(say(q.get('id'))); if (req.method === 'PATCH') { if (j.durum === 'bitti') S.bitti++; Object.assign(m, j); } return send(m ? [m] : []); }
  if (p === '/rest/v1/masa_gizli' && req.method === 'GET') { const g = DB.gizli.get(say(q.get('masa'))); return send(!g ? [] : [(q.get('select') || '*').startsWith('*') ? g : { v: String(g.durum._v), y: g.durum._yz || null }]); }
  if (p === '/rest/v1/masa_gizli') {
    if (!DB.gizli.get(say(q.get('masa')))) { console.log('YOK', req.method, req.url.slice(0, 200)); return send([]); }
    const id = say(q.get('masa')), g = DB.gizli.get(id), y = q.get('durum->>_yz'), tamam = String(g.durum._v) === q.get('durum->>_v').replace('eq.', '') && (!y || g.durum._yz === y.replace('eq.', ''));
    if (!tamam) return send([]); g.durum = j.durum; S.yazim++;
    const isim = j.durum.players.map(x => x.name.replace(' (Bot)', '')).join(',');
    if (isim !== [0, 1, 2, 3].map(k => ad(id, k)).join(',')) { S.karisik++; if (S.ornek.length < 6) S.ornek.push('masa ' + id + ' içine yazılan oyuncular: ' + isim + ' (sürüm ' + j.durum._v + ')'); }
    const b = check(JSON.parse(JSON.stringify(j.durum))); if (b) { S.kontrol++; if (S.ornek.length < 6) S.ornek.push('masa ' + id + ' kontrol: ' + b); }
    return send([{ masa: g.masa }]);
  }
  if (p === '/rest/v1/oyuncular') { const o = DB.oyuncular.get(q.get('id').replace('eq.', '')); if (req.method === 'PATCH') Object.assign(o, j); return send(o ? [o] : []); }
  if (p === '/rest/v1/rpc/gorunum_yaz') { const m = DB.masalar.get(j.p_masa); if (j.p_surum > m.surum) Object.assign(m, j.p_head, { surum: j.p_surum }); return send(null); }
  if (p === '/rest/v1/rpc/cip_degistir') { S.odeme++; return send(0); }
  if (p === '/rest/v1/rpc/oyun_bitir') { const m = DB.masalar.get(j.p_masa); if (m.durum === 'oynaniyor') { m.durum = 'bitti'; S.bitti++; S.odeme++; } return send({ ok: true }); }
  send(null);
});
await new Promise(r => fake.listen(PORT + 1, r));
const srv = spawn(process.execPath, [SRV], { env: { ...process.env, PORT: String(PORT), SUPABASE_URL: 'http://127.0.0.1:' + (PORT + 1), SUPABASE_SERVICE_ROLE_KEY: 'eyJtest' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.on('exit', (k, s) => console.log('SUNUCU KAPANDI', k, s, log.slice(-1500))); srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
await bekle(700);
const gorKarisik = { n: 0, ornek: [] };
async function telefon(uid, masa) {
  const ws = new WebSocket('ws://127.0.0.1:' + PORT), bek = new Map(), t = { surum: 0, son: null, masa }; let id = 0;
  t.al = r => { if (r && r.gorunum && r.surum >= t.surum) { t.surum = r.surum; t.son = r.gorunum; const n = r.gorunum.players.map(x => x.name).join(','); if (!n.split(',').every(x => x === 'Sen' || x.startsWith('M' + masa + 'K'))) { gorKarisik.n++; if (gorKarisik.ornek.length < 4) gorKarisik.ornek.push('masa ' + masa + ' telefonunda görünen: ' + n); } } return r; };
  ws.onmessage = e => { const o = JSON.parse(e.data); if (o.t === 'c') { const f = bek.get(o.id); bek.delete(o.id); f && f(o); } else if (o.t === 'v' && o.surum > t.surum) t.al(o); };
  await new Promise(r => { ws.onopen = r; });
  t.iste = o => new Promise(r => { bek.set(++id, r); ws.send(JSON.stringify({ ...o, id })); });
  t.hamle = async (a, args) => { const z = performance.now(), r = t.al(await t.iste({ t: 'hamle', masa, ad: a, args })); GEC.push(performance.now() - z); return r; }; t.kapat = () => ws.close();
  if (!(await t.iste({ t: 'giris', token: uid })).ok || !(await t.iste({ t: 'izle', masa })).ok) { console.log('bağlanamadı', uid); process.exit(1); }
  return t;
}
const el = t => t.son.players[0].slots.filter(Boolean);
async function oyna(masa) {
  const t = await telefon('u-' + masa, masa), bit = Date.now() + SURE;
  while (Date.now() < bit && DB.masalar.get(masa).durum !== 'bitti') {
    if (!t.son || t.son.turn !== 0 || t.son.phase === 'over') { await bekle(15); continue; }
    await bekle(2500 + Math.random() * 6000);
    if (t.son.phase === 'draw') await t.hamle('hDraw', ['deck']);
    if (t.son.phase === 'discard' && t.son.turn === 0) for (const x of el(t).filter(x => !x.wild)) { const r = await t.hamle('hDiscard', [x.id]); if (r.r && r.r.ok) break; if (/yerden çekmeli|zaten taş/.test((r.r || {}).msg || '')) break; }
  }
  t.kapat();
}
import fs from 'node:fs'; const cpu = () => { const a = fs.readFileSync('/proc/' + srv.pid + '/stat', 'utf8').split(') ')[1].split(' '); return (+a[11] + +a[12]) / 100; };
for (let m = 1; m <= MASA; m++) yeniMasa(m, 1000 + m * 17);
const c0 = cpu(), z0 = Date.now(); await Promise.all([...DB.masalar.keys()].map(async m => { await bekle(Math.random() * 6000); return oyna(m); })); const sn = (Date.now() - z0) / 1000, c1 = cpu(); GEC.sort((a, b) => a - b);
const mem = +fs.readFileSync('/proc/' + srv.pid + '/status', 'utf8').match(/VmRSS:\s+(\d+)/)[1] / 1024;
console.log(`${MASA} masa · ${sn.toFixed(0)} sn · işlemci %${((c1 - c0) / sn * 100).toFixed(1)} · bellek ${mem.toFixed(0)} MB · hamle cevabı orta ${GEC[GEC.length >> 1].toFixed(0)} ms, %95 ${GEC[Math.floor(GEC.length * .95)].toFixed(0)} ms, en çok ${GEC.at(-1).toFixed(0)} ms · hamle ${GEC.length} · karışık ${S.karisik} · taş hatası ${S.kontrol} · biten ${S.bitti}`);
if (/Error/.test(log)) console.log(log.slice(-800)); srv.kill(); fake.close(); process.exit(0);
