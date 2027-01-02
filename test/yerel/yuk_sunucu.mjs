// Test: telefonun canlı bağlantısı kopup gelirken masa bozulmuyor mu? (sahte Supabase + gerçek canlı sunucu)
// 1) İsmail'in hatası (23 Aralık): taş çekerken bağlantı koptu, hamle yedek yoldan veritabanına yazıldı; bağlantı gelince
//    taş atınca sunucu "önce yerden çekmelisin" dedi. 2) Oyun bittiği anda gelen sohbet çipleri iki kez dağıtmasın.
// 3) Dört telefon, rastgele kopmalar, geciken ve hata veren kayıtlar: oyunlar bitmeli, taş sayısı bozulmamalı, yanlış ret olmamalı.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import * as M from '../../sunucu-canli/motor.mjs';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const E = require('../../mobil/src/engine.js'), GM = require('../../mobil/src/game.js'), { check } = require('../lib');
const PORT = +(process.env.P || 54722), U = ['u-ali', 'u-veli', 'u-can', 'u-cem'], bekle = ms => new Promise(r => setTimeout(r, ms));
const DB = { masalar: new Map(), gizli: new Map(), gorunum: new Map(), oyuncular: new Map(), cip: 0, gecikme: 0, hata: 0, hataYazsin: false };
for (const u of U) DB.oyuncular.set(u, { id: u, ad: u, cip: 1e6, oyun: 0, galibiyet: 0, xp: 0 });
function yeniMasa(id, tohum, cfg) {
  E.setRng(E.mulberry(tohum)); GM.newGame({ humans: [true, true, true, true], names: U.slice(), hands: 1, mode: 'katlamali', team: false, speed: 'normal', ...(cfg || {}) });
  DB.masalar.set(id, { id, salon: 0, bahis: 1000, ayar: { hands: 1, team: false, mode: 'katlamali', pen: {} }, durum: 'oynaniyor', koltuk: U.slice(), isim: U.slice(), surum: 1, son_tarih: null, sonuc: null, olaylar: [], olay_no: 0 });
  DB.gizli.set(id, { masa: id, durum: { ...JSON.parse(GM.exportState()), _v: 1, _ev: [], _evno: 0, _dl: new Date(Date.now() + 45000).toISOString() } });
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
  ws.onmessage = e => { const o = JSON.parse(e.data); if (o.t === 'c') { const f = bek.get(o.id); bek.delete(o.id); f && f(o); } else if (o.t === 'v' && o.surum > t.surum) t.al(o); };
  await new Promise(r => { ws.onopen = r; });
  t.iste = o => new Promise(r => { bek.set(++id, r); ws.send(JSON.stringify({ ...o, id })); });
  t.hamle = async (ad, args) => t.al(await t.iste({ t: 'hamle', masa, ad, args })); t.kapat = () => ws.close();
  if (!(await t.iste({ t: 'giris', token: uid })).ok || !(await t.iste({ t: 'izle', masa })).ok) cik(1, 'bağlanamadı ' + uid);
  await bekle(20); return t;
}
const el = t => t.son.players[0].slots.filter(Boolean);
const at = async (t, fn) => { for (const x of el(t).filter(x => !x.wild)) { const r = await fn('hDiscard', [x.id]); if (r.r && r.r.ok) return r; if (/yerden çekmeli|zaten taş|^Sıra .* oyuncusunda/.test((r.r || {}).msg || '')) return r; } };   // sıra geçtiyse öbür taşları deneme (bir olay bir kez sayılsın)


// YÜK: N masa, her masada 1 insan + 3 bot. İnsan 3 sn düşünür, çeker, 4 sn sonra atar. node yuk_sunucu.mjs N saniye
const N = +process.argv[2], SN = +process.argv[3], ADLAR = ['ece', 'kaan', 'mert'];
const kim = []; for (let k = 0; k < N; k++) { const u = 'yuk' + k; U.push(u); kim.push(u); DB.oyuncular.set(u, { id: u, ad: u, cip: 1e6, oyun: 0, galibiyet: 0, xp: 0 });
  E.setRng(E.mulberry(k * 77 + 5)); GM.newGame({ humans: [true, false, false, false], names: [u, ...ADLAR], hands: 8, mode: k % 2 ? 'klasik' : 'katlamali', team: k % 4 === 3, hard: true, speed: 'normal', pen: { rekor: true, okeyCal: true, herTas: k % 3 === 0, yanAc: k % 3 < 2, gosterge: true } });
  DB.masalar.set(1000 + k, { id: 1000 + k, salon: 0, bahis: 1000, ayar: { hands: 8 }, durum: 'oynaniyor', koltuk: [u, null, null, null], isim: [u, ...ADLAR], surum: 1, son_tarih: null, sonuc: null, olaylar: [], olay_no: 0 });
  DB.gizli.set(1000 + k, { masa: 1000 + k, durum: { ...JSON.parse(GM.exportState()), _v: 1, _ev: [], _evno: 0, _dl: new Date(Date.now() + 2000).toISOString() } }); }
const cpu = () => { const a = fs.readFileSync('/proc/' + srv.pid + '/stat', 'utf8').split(') ')[1].split(' '); return (+a[11] + +a[12]) / 100; };
const gec = []; let hamle = 0; const t2 = [];
for (let k = 0; k < N; k++) { const t = await telefon(kim[k], 1000 + k); t2.push(t); (async () => { for (;;) { await bekle(200); const s = t.son; if (!s || s.turn !== 0 || s.phase === 'over') continue;
  if (s.phase === 'draw') { await bekle(2000 + Math.random() * 2000); const z = Date.now(); await t.hamle('hDraw', ['deck']); gec.push(Date.now() - z); hamle++; await bekle(2000 + Math.random() * 3000); }
  if (t.son.phase === 'discard' && t.son.turn === 0) { const z = Date.now(); await at(t, t.hamle); gec.push(Date.now() - z); hamle++; } } })(); }
await bekle(5000); gec.length = 0; const c0 = cpu(), z0 = Date.now(); await bekle(SN * 1000); const sn = (Date.now() - z0) / 1000, c = (cpu() - c0) / sn; gec.sort((a, b) => a - b);
console.log(N + ' masa: işlemci %' + (c * 100).toFixed(1) + ' · masa başına %' + (c * 100 / N).toFixed(2) + ' · hamle ' + gec.length + ' gecikme orta ' + gec[gec.length >> 1] + ' ms, %95 ' + gec[Math.floor(gec.length * .95)] + ' ms, en çok ' + gec[gec.length - 1] + ' ms · bellek ' + Math.round(+fs.readFileSync('/proc/' + srv.pid + '/status', 'utf8').match(/VmRSS:\s+(\d+)/)[1] / 1024) + ' MB');
cik(0, 'bitti');
