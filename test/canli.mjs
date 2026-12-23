// Test: gerçek zamanlı sunucu (sunucu-canli) — sahte bir Supabase ile uçtan uca.
// 1 insan + 3 bot ve 2 insan + 2 bot masaları; telefon WebSocket ile bağlanır, hamle yapar, botlar oynar, oyun biter, çipler dağıtılır.
// Ayrıca: hamle cevap süresi ölçülür, "kalk" ile insan yerine bot geçer.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../mobil/src/engine.js');
const GM = require('../mobil/src/game.js');

// ---------- sahte Supabase ----------
const DB = { masalar: new Map(), gizli: new Map(), gorunum: new Map(), oyuncular: new Map(), cipLog: [] };
const U = ['u-ali', 'u-veli'];
for (const u of U) DB.oyuncular.set(u, { id: u, ad: u, cip: 100000, oyun: 0, galibiyet: 0, xp: 0 });
function yeniMasa(id, humans, hands) {
  E.setRng(E.mulberry(id * 77));
  GM.newGame({ humans, names: humans.map((h, k) => h ? U[k] : 'Bot' + k), hands, mode: 'katlamali', team: false, speed: 'normal' });
  const st = JSON.parse(GM.exportState());
  DB.masalar.set(id, { id, salon: 0, bahis: 1000, ayar: { hands, team: false, mode: 'katlamali', pen: {} }, durum: 'oynaniyor', koltuk: humans.map((h, k) => h ? U[k] : null), isim: humans.map((h, k) => h ? U[k] : 'Bot' + k), surum: 1, son_tarih: null, sonuc: null });
  DB.gizli.set(id, { masa: id, durum: { ...st, _v: 1, _ev: [], _evno: 0, _dl: new Date(Date.now() + 45000).toISOString() } });
}
const fake = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  const j = body ? JSON.parse(body) : null;
  const u = new URL(req.url, 'http://x'), p = u.pathname, q = u.searchParams;
  const send = (o, st = 200) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  const idOf = s => s ? +String(s).replace('eq.', '') : null;
  if (p === '/auth/v1/user') { const tok = (req.headers.authorization || '').replace('Bearer ', ''); return U.includes(tok) ? send({ id: tok }) : send({}, 401); }
  if (p === '/realtime/v1/api/broadcast') return send({});
  if (p === '/rest/v1/masalar' && req.method === 'GET') { const m = DB.masalar.get(idOf(q.get('id'))); return send(m ? [m] : []); }
  if (p === '/rest/v1/masalar' && req.method === 'PATCH') { const m = DB.masalar.get(idOf(q.get('id'))); Object.assign(m, j); return send([m]); }
  if (p === '/rest/v1/masa_gizli' && req.method === 'GET') { const g = DB.gizli.get(idOf(q.get('masa'))); if (!g) return send([]); return send([(q.get('select') || '*').startsWith('*') ? g : { v: String(g.durum._v), y: g.durum._yz || null }]); }   // canlı sunucu sürümü sorar (select=v,y)
  if (p === '/rest/v1/masa_gizli' && req.method === 'PATCH') {
    const g = DB.gizli.get(idOf(q.get('masa'))), v = q.get('durum->>_v');
    if (!g || String(g.durum._v) !== v.replace('eq.', '')) return send([]);
    g.durum = j.durum; return send([g]);
  }
  if (p === '/rest/v1/oyuncular' && req.method === 'GET') { const o = DB.oyuncular.get(q.get('id').replace('eq.', '')); return send(o ? [o] : []); }
  if (p === '/rest/v1/oyuncular' && req.method === 'PATCH') { const o = DB.oyuncular.get(q.get('id').replace('eq.', '')); Object.assign(o, j); return send([o]); }
  if (p === '/rest/v1/rpc/gorunum_yaz') { DB.gorunum.set(j.p_masa, j); const m = DB.masalar.get(j.p_masa); Object.assign(m, j.p_head, { surum: j.p_surum }); return send(null); }
  if (p === '/rest/v1/rpc/oyun_bitir') {
    const m = DB.masalar.get(j.p_masa); if (m.durum !== 'oynaniyor') return send({ ok: true, zaten: true });
    m.durum = 'bitti'; m.sonuc = j.p_sonuc; for (const x of j.p_oyuncular) { const o = DB.oyuncular.get(x.id); if (o) { o.cip += x.cip; o.xp += x.xp; o.oyun += x.oyun; o.galibiyet += x.galibiyet; } DB.cipLog.push({ kim: x.id, miktar: x.cip }); }
    return send({ ok: true });
  }
  if (p === '/rest/v1/rpc/cip_degistir') { const o = DB.oyuncular.get(j.kim); if (o.cip + j.miktar < 0) return send({ message: 'yetersiz' }, 400); o.cip += j.miktar; DB.cipLog.push(j); return send(o.cip); }
  send({ message: 'yok ' + p }, 404);
});
const PORT = +(process.env.P || 54322), SURE = 600000;   // botlar insan hızında oynuyor: iki el birkaç dakika sürer
await new Promise(r => fake.listen(PORT - 1, r));

// ---------- canlı sunucuyu başlat ----------
const srv = spawn(process.execPath, ['sunucu-canli/server.mjs'], { env: { ...process.env, PORT: String(PORT), SUPABASE_URL: 'http://127.0.0.1:' + (PORT - 1), SUPABASE_SERVICE_ROLE_KEY: 'eyJtest', OKEY_DEBUG: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
await new Promise(r => setTimeout(r, 600));
const bitir = (kod, msg) => { console.log(msg); if (kod) console.log(log.slice(-3000)); srv.kill(); fake.close(); process.exit(kod); };

// ---------- telefon ----------
function telefon(uid) {
  const ws = new WebSocket('ws://127.0.0.1:' + PORT);
  const bek = new Map(); let id = 0; const tel = { son: null, sure: [] };
  ws.onmessage = (m) => {
    const o = JSON.parse(m.data);
    if (o.t === 'c') { const f = bek.get(o.id); bek.delete(o.id); f && f(o); }
    if (o.t === 'v') tel.son = o;
    if (o.t === 'h') tel.head = o.head;
  };
  tel.ac = new Promise(r => { ws.onopen = r; });
  tel.iste = (o) => new Promise(r => { const k = ++id; bek.set(k, r); ws.send(JSON.stringify({ ...o, id: k })); });
  tel.kapat = () => ws.close();
  tel.uid = uid;
  return tel;
}
async function oyna(masa, insanlar, hands, kalkan) {
  yeniMasa(masa, [0, 1, 2, 3].map(k => k < insanlar), hands);
  const tels = [];
  for (let k = 0; k < insanlar; k++) {
    const t = telefon(U[k]); await t.ac;
    if (!(await t.iste({ t: 'giris', token: U[k] })).ok) bitir(1, 'giriş olmadı');
    if (!(await t.iste({ t: 'izle', masa })).ok) bitir(1, 'izle olmadı');
    tels.push(t);
  }
  const t0 = Date.now(); let hamle = 0; const sureler = [];
  while (Date.now() - t0 < SURE) {
    await new Promise(r => setTimeout(r, 30));
    const m = DB.masalar.get(masa);
    if (m.durum === 'bitti') break;
    for (let k = 0; k < tels.length; k++) {
      const tel = tels[k], v = tel.son && tel.son.gorunum; if (!v || tel.mesgul) continue;
      if (kalkan === k && hamle > 6) { tel.mesgul = true; const r = await tel.iste({ t: 'kalk', masa }); if (!r.ok) bitir(1, 'kalk olmadı'); tels.splice(k, 1); kalkan = -1; break; }
      if (v.phase === 'over') { tel.mesgul = true; tel.iste({ t: 'hazir', masa }).then(() => { tel.mesgul = false; }); continue; }
      if (v.turn !== 0) continue;
      tel.mesgul = true;
      const a = Date.now();
      if (v.phase === 'draw') { const r = await tel.iste({ t: 'hamle', masa, ad: 'hDraw', args: ['deck'] }); sureler.push(Date.now() - a); if (r.ok) tel.son = { ...tel.son, gorunum: r.gorunum, surum: r.surum }; hamle++; }
      const g = tel.son.gorunum;
      if (g.phase === 'discard' && g.turn === 0) {
        const taslar = g.players[0].slots.filter(Boolean);
        for (const t of taslar) { const r = await tel.iste({ t: 'hamle', masa, ad: 'hDiscard', args: [t.id] }); if (r.ok && r.r.ok) { tel.son = { ...tel.son, gorunum: r.gorunum, surum: r.surum }; break; } }
        hamle++;
      }
      tel.mesgul = false;
    }
  }
  const m = DB.masalar.get(masa);
  tels.forEach(t => t.kapat());
  if (m.durum !== 'bitti') { const d = DB.gizli.get(masa).durum; bitir(1, 'masa ' + masa + ' bitmedi (hamle ' + hamle + ') phase ' + d.phase + ' turn ' + d.turn + ' hands ' + d.hands.length + ' dl ' + d._dl + ' son ' + JSON.stringify(tels.map(t => t.son && [t.son.gorunum.phase, t.son.gorunum.turn, t.son.surum]))); }
  sureler.sort((a, b) => a - b);
  return { hamle, p50: sureler[Math.floor(sureler.length / 2)] || 0, sonuc: m.sonuc };
}
const a = await oyna(101, 1, 2);
console.log('1 insan + 3 bot: bitti, insan hamlesi', a.hamle, '· cevap p50', a.p50, 'ms · ödeme', JSON.stringify(a.sonuc.odeme));
const b = await oyna(102, 2, 1, 1);
console.log('2 insan (biri kalktı) + bot: bitti, hamle', b.hamle, '· ödeme', JSON.stringify(b.sonuc.odeme));
if (!DB.masalar.get(102).isim[1].endsWith('(Bot)')) bitir(1, 'kalkanın yerine bot geçmedi');
if (DB.oyuncular.get('u-ali').oyun < 2) bitir(1, 'oyun sonu kaydı yazılmadı');
if (/hata|Error/i.test(log)) bitir(1, 'sunucu hata yazdı');
bitir(0, 'CANLI SUNUCU TESTİ SORUNSUZ');
