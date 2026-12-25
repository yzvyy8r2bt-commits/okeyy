// Test: oyunu kapatan / interneti giden oyuncunun 2. süresi 30 sn; oyunun içinde olup süresi dolanın 2. süresi 45 sn kalır (gerçek süreyle, ~2 dk)
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import * as M from '../sunucu-canli/motor.mjs';
const require = createRequire(import.meta.url);
const E = require('../mobil/src/engine.js'), GM = require('../mobil/src/game.js'), { check } = require('./lib');
const PORT = +(process.env.P || 54822), U = ['u-ali', 'u-veli', 'u-can', 'u-cem'], bekle = ms => new Promise(r => setTimeout(r, ms));
const DB = { masalar: new Map(), gizli: new Map(), gorunum: new Map(), oyuncular: new Map(), cip: 0, gecikme: 0, hata: 0, hataYazsin: false };
for (const u of U) DB.oyuncular.set(u, { id: u, ad: u, cip: 1e6, oyun: 0, galibiyet: 0, xp: 0 });
function yeniMasa(id, tohum, cfg) {
  E.setRng(E.mulberry(tohum)); GM.newGame({ humans: [true, true, true, true], names: U.slice(), hands: 1, mode: 'katlamali', team: false, speed: 'normal', ...(cfg || {}) });
  DB.masalar.set(id, { id, salon: 0, bahis: 1000, ayar: { hands: 1, team: false, mode: 'katlamali', pen: {} }, durum: 'oynaniyor', koltuk: U.slice(), isim: U.slice(), surum: 1, son_tarih: null, sonuc: null, olaylar: [], olay_no: 0 });
  DB.gizli.set(id, { masa: id, durum: { ...JSON.parse(GM.exportState()), _v: 1, _ev: [], _evno: 0, _dl: new Date(Date.now() + 34000).toISOString() } });
}
const fake = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c; const j = body ? JSON.parse(body) : null;
  const u = new URL(req.url, 'http://x'), p = u.pathname, q = u.searchParams, say = s => +String(s).replace('eq.', '');
  const send = (o, st = 200) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/auth/v1/user') { const tok = (req.headers.authorization || '').replace('Bearer ', ''); return U.includes(tok) ? send({ id: tok }) : send({}, 401); }
  if (p === '/rest/v1/masalar') { const m = DB.masalar.get(say(q.get('id'))); if (req.method === 'PATCH') Object.assign(m, j); return send(m ? [m] : []); }
  if (p === '/rest/v1/masa_gizli' && req.method === 'GET') { const g = DB.gizli.get(say(q.get('masa'))); return send(!g ? [] : [(q.get('select') || '*').startsWith('*') ? g : { v: String(g.durum._v), y: g.durum._yz || null }]); }
  if (p === '/rest/v1/masa_gizli') {
    if (DB.gecikme) await bekle(DB.gecikme);
    const g = DB.gizli.get(say(q.get('masa'))), y = q.get('durum->>_yz'), tamam = String(g.durum._v) === q.get('durum->>_v').replace('eq.', '') && (!y || g.durum._yz === y.replace('eq.', ''));
    if (DB.hata > 0) { DB.hata--; if (DB.hataYazsin && tamam) g.durum = j.durum; return send({ message: 'geçici hata' }, 503); }
    if (!tamam) return send([]); g.durum = j.durum; return send([{ masa: g.masa }]);
  }
  if (p === '/rest/v1/oyuncular') { const o = DB.oyuncular.get(q.get('id').replace('eq.', '')); if (req.method === 'PATCH') Object.assign(o, j); return send(o ? [o] : []); }
  if (p === '/rest/v1/rpc/gorunum_yaz') { const e = DB.gorunum.get(j.p_masa); if (!e || j.p_surum > e.p_surum) DB.gorunum.set(j.p_masa, j); const m = DB.masalar.get(j.p_masa); if (j.p_surum > m.surum) Object.assign(m, j.p_head, { surum: j.p_surum }); return send(null); }
  if (p === '/rest/v1/rpc/cip_degistir') { DB.cip += j.miktar; return send(0); }
  if (p === '/rest/v1/rpc/oyun_bitir') {   // ödeme tek işlem: masa kapanır, çipler dağıtılır; ikinci çağrı bir şey yapmaz
    const m = DB.masalar.get(j.p_masa); if (m.durum !== 'oynaniyor') return send({ ok: true, zaten: true });
    m.durum = 'bitti'; m.sonuc = j.p_sonuc; for (const o of j.p_oyuncular) DB.cip += o.cip; return send({ ok: true });
  }
  send(null);
});
await new Promise(r => fake.listen(PORT + 1, r));
const srv = spawn(process.execPath, ['sunucu-canli/server.mjs'], { env: { ...process.env, PORT: String(PORT), SUPABASE_URL: 'http://127.0.0.1:' + (PORT + 1), SUPABASE_SERVICE_ROLE_KEY: 'eyJtest' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
await bekle(700);
const cik = (kod, m) => { console.log(m); if (kod) console.log(log.slice(-1500)); srv.kill(); fake.close(); process.exit(kod); };
// telefonun yedek yolu: Supabase fonksiyonundaki gibi veritabanını okur, motoru çalıştırır, doğrudan yazar
function yedek(masa, uid, ad, args) {
  const m = DB.masalar.get(masa), g = DB.gizli.get(masa), seat = m.koltuk.indexOf(uid), v = g.durum._v, ev = [];
  for (const t of ['toast', 'banner', 'sfx', 'ev']) M.H[t] = (...a) => { ev.push({ t, args: a }); };
  for (const t of ['render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[t] = () => {};
  M.importState(JSON.stringify(g.durum)); M.setMe(seat); const r = M[ad](...args) || {}; let G = M.getG();
  if (G.phase === 'over' && !G.finished && G.hands.length >= G.cfg.hands) { M.nextHand(); G = M.getG(); }
  let no = g.durum._evno || 0; const ol = (g.durum._ev || []).concat(ev.map(e => ({ no: ++no, ...e }))).slice(-40), dl = new Date(Date.now() + 45000).toISOString();
  g.durum = { ...JSON.parse(M.exportState()), _v: v + 1, _ev: ol, _evno: no, _dl: dl };
  DB.gorunum.set(masa, { p_masa: masa, p_surum: v + 1, p_views: [0, 1, 2, 3].map(k => ({ koltuk: k, oyuncu: U[k], gorunum: M.viewFor(G, k) })) }); m.surum = v + 1;
  return { ok: true, r: { ok: r.ok !== false, msg: r.msg || '' }, tile: r.tile && r.tile.id, gorunum: M.viewFor(G, seat), surum: v + 1 };
}
async function telefon(uid, masa) {
  const ws = new WebSocket('ws://127.0.0.1:' + PORT), bek = new Map(), t = { surum: 0, son: null }; let id = 0;
  t.al = r => { if (r && r.gorunum && r.surum >= t.surum) { t.surum = r.surum; t.son = r.gorunum; } return r; };
  ws.onmessage = e => { const o = JSON.parse(e.data); if (o.t === 'c') { const f = bek.get(o.id); bek.delete(o.id); f && f(o); } else if (o.t === 'v' && o.surum > t.surum) t.al(o); if (o.head) t.dl = Date.parse(o.head.son_tarih); };
  await new Promise(r => { ws.onopen = r; });
  t.iste = o => new Promise(r => { bek.set(++id, r); ws.send(JSON.stringify({ ...o, id })); });
  t.hamle = async (ad, args) => t.al(await t.iste({ t: 'hamle', masa, ad, args })); t.kapat = () => ws.close(); t.ping = () => ws.send('{"t":"ping"}');
  if (!(await t.iste({ t: 'giris', token: uid })).ok || !(await t.iste({ t: 'izle', masa })).ok) cik(1, 'bağlanamadı ' + uid);
  await bekle(20); return t;
}
const el = t => t.son.players[0].slots.filter(Boolean);
const at = async (t, fn) => { for (const x of el(t).filter(x => !x.wild)) { const r = await fn('hDiscard', [x.id]); if (r.r && r.r.ok) return r; if (/yerden çekmeli|zaten taş|^Sıra .* oyuncusunda/.test((r.r || {}).msg || '')) return r; } };   // sıra geçtiyse öbür taşları deneme (bir olay bir kez sayılsın)

const oyna = async t => { if (t.son.phase === 'draw') await t.hamle('hDraw', ['deck']); if (t.son.phase === 'discard' && t.son.turn === 0) for (const x of el(t).filter(x => !x.wild)) { const r = await t.hamle('hDiscard', [x.id]); if (r.r && r.r.ok) return; } };
// ad, 1. süre bitmeden kapat / sus, 2. sürenin kaçıncı sn'sinde kapat / dön, beklenen 2. süre, beklenen 3. süre
const DENE = [
  { ad: 'oyunun içinde, oynamıyor', bekle: [45, 45], uc: 10 },
  { ad: 'oyunu kapattı', kapat1: 12, bekle: [30, 30], uc: 10 },
  { ad: 'interneti sessizce gitti', sus1: 0, bekle: [30, 30], uc: 10 },
  { ad: 'kapattı, 2. süresinde geri geldi', kapat1: 12, don2: 12, bekle: [45, 45] },
  { ad: '2. süresinin ortasında kapattı', kapat2: 8, bekle: [29, 31] },
  { ad: '3 sn kopup geri geldi', kapat1: 31, don1: 34, bekle: [45, 45] },
  { ad: 'canlı hattı hiç kurulamadı', hic: true, bekle: [45, 45] }];
let kotu = 0;
await Promise.all(DENE.map(async (q, n) => {
  const MS = 100 + n; yeniMasa(MS, 900 + n * 7); const T0 = Date.now(), s = DB.gizli.get(MS).durum.turn, tel = [];
  for (let k = 0; k < 4; k++) tel[k] = k === s && q.hic ? null : await telefon(U[k], MS);
  let ping = !q.hic && q.sus1 === undefined, bagli = !q.hic, tur2 = 0, bit2 = 0, tur3 = 0, bit3 = 0; const gor = tel[(s + 1) % 4];
  const pz = setInterval(() => tel.forEach((t, k) => { if (t && (k !== s || (ping && bagli))) t.ping(); }), 10000);
  const kapat = () => { bagli = false; tel[s].kapat(); }, don = async () => { tel[s] = await telefon(U[s], MS); bagli = true; };
  if (q.kapat1) setTimeout(kapat, q.kapat1 * 1000); if (q.don1) setTimeout(don, q.don1 * 1000);
  while (Date.now() - T0 < 130e3) {
    await bekle(40); const d = DB.gizli.get(MS).durum, P = d.players[s];
    const benim = d.turn === s && d.phase !== 'over', say = P.sureSay || 0;
    if (benim && say === 1 && !tur2) { tur2 = Date.now(); if (q.kapat2) setTimeout(kapat, q.kapat2 * 1000); if (q.don2) setTimeout(don, q.don2 * 1000); }
    if (say === 2 && !bit2) { bit2 = Date.now(); if (!q.uc) break; }
    if (benim && say === 2 && !tur3) tur3 = Date.now();
    if (say === 3 && tur3) { bit3 = Date.now(); break; }
    if (!benim) for (let k = 0; k < 4; k++) if (k !== s && tel[k].son.turn === 0 && tel[k].son.phase !== 'over') { await bekle(500); await oyna(tel[k]); break; }
  }
  clearInterval(pz); const iki = (bit2 - tur2) / 1000, uc = (bit3 - tur3) / 1000, ok = iki > q.bekle[0] - 1.2 && iki < q.bekle[1] + 1.8 && (!q.uc || (uc > q.uc - 1.2 && uc < q.uc + 1.8));
  if (!ok) kotu++; console.log((ok ? '✓ ' : 'HATA ') + q.ad + ': 2. süre ' + iki.toFixed(1) + ' sn' + (q.uc ? ', 3. süre ' + uc.toFixed(1) + ' sn' : ''));
}));
if (/işlem|TypeError|ReferenceError|kaydı/.test(log)) { kotu++; console.log('sunucu hata yazdı'); }
cik(kotu ? 1 : 0, kotu ? 'SÜRE TESTİNDE HATA' : 'SÜRE TESTİ SORUNSUZ');
