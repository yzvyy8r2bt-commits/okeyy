// Test: telefonun canlı bağlantısı kopup gelirken masa bozulmuyor mu? (sahte Supabase + gerçek canlı sunucu)
// 1) İsmail'in hatası (23 Aralık): taş çekerken bağlantı koptu, hamle yedek yoldan veritabanına yazıldı; bağlantı gelince
//    taş atınca sunucu "önce yerden çekmelisin" dedi. 2) Oyun bittiği anda gelen sohbet çipleri iki kez dağıtmasın.
// 3) Dört telefon, rastgele kopmalar, geciken ve hata veren kayıtlar: oyunlar bitmeli, taş sayısı bozulmamalı, yanlış ret olmamalı.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import * as M from '../sunucu-canli/motor.mjs';
const require = createRequire(import.meta.url);
const E = require('../mobil/src/engine.js'), GM = require('../mobil/src/game.js'), { check } = require('./lib');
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
  if (p === '/realtime/v1/api/broadcast') DB.yedekHaber = (DB.yedekHaber || 0) + 1;
  send(null);
});
await new Promise(r => fake.listen(PORT + 1, r));
const srv = spawn(process.execPath, ['sunucu-canli/server.mjs'], { env: { ...process.env, PORT: String(PORT), SUPABASE_URL: 'http://127.0.0.1:' + (PORT + 1), SUPABASE_SERVICE_ROLE_KEY: 'eyJtest' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
for (let k = 0; k < 300 && !log.includes('dinliyor'); k++) await bekle(50);   // sunucu açılana kadar bekle (yavaş makinede 0,7 sn yetmiyor, test sonsuza dek bekliyordu)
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

// ---------- 1) taş çekerken kopan bağlantı ----------
yeniMasa(1, 77); let tel = []; for (const u of U) tel.push(await telefon(u, 1));
await at(tel[DB.gizli.get(1).durum.turn], (ad, a) => tel[DB.gizli.get(1).durum.turn].hamle(ad, a)); await bekle(150);
{ const s = DB.gizli.get(1).durum.turn; tel[s].kapat(); const r = yedek(1, U[s], 'hDraw', ['deck']); const t = tel[s] = await telefon(U[s], 1); t.al(r);
  const c = await at(t, t.hamle); if (!c || !c.r.ok) cik(1, 'HATA: taş çekip atınca → ' + (c && c.r.msg)); await bekle(150);
  // sıradaki oyuncu da bağlantısı kopuk oyuncunun yedek yoldan attığı taşı görmeli
  const s2 = DB.gizli.get(1).durum.turn; tel[s2].kapat(); let a = yedek(1, U[s2], 'hDraw', ['deck']); const x = a.gorunum.players[0].slots.filter(Boolean).find(q => !q.wild); a = yedek(1, U[s2], 'hDiscard', [x.id]);
  const s3 = DB.gizli.get(1).durum.turn, b = await tel[s3].hamle('hDraw', ['deck']); if (a.r.ok && !b.r.ok) cik(1, 'HATA: sıradaki oyuncu çekemedi → ' + b.r.msg);
  tel.forEach(q => q.kapat()); console.log('kopan bağlantıdan sonra çek/at: tamam'); }

// ---------- 2) oyun biterken sohbet: çip bir kez ----------
await bekle(300); if (!DB.yedekHaber) cik(1, 'HATA: bağlantısı kopan oyuncuya yedek haber gitmedi'); yeniMasa(2, 3157); tel = []; for (const u of U) tel.push(await telefon(u, 2)); DB.cip = DB.yedekHaber = 0;
for (let k = 0; k < 400 && tel[0].son.phase !== 'over'; k++) { const t = tel.find(x => x.son.turn === 0 && x.son.phase !== 'over'); if (!t) { await bekle(4); continue; } if (t.son.phase === 'draw') await t.hamle('hDraw', ['deck']); if (t.son.phase === 'discard' && t.son.turn === 0) await at(t, t.hamle); }
await tel[1].iste({ t: 'sohbet', masa: 2, metin: 'eline sağlık' });
for (let k = 0; k < 100 && DB.masalar.get(2).durum !== 'bitti'; k++) await bekle(50); await bekle(500); tel.forEach(q => q.kapat());
if (DB.masalar.get(2).durum !== 'bitti' || DB.cip !== 3720) cik(1, 'HATA: ödeme ' + DB.cip + ' (3720 olmalı), masa ' + DB.masalar.get(2).durum); console.log('oyun sonu ödemesi bir kez: tamam');
if (DB.yedekHaber) cik(1, 'HATA: herkes canlı bağlıyken ' + DB.yedekHaber + ' yedek haber gitti'); console.log('herkes bağlıyken yedek haber yok: tamam');

// ---------- 3) karışık deneme ----------
const R = E.mulberry(+(process.argv[2] || 1) * 9973), S = { hamle: 0, yedek: 0, yanlis: 0 }, OYUN = +(process.argv[3] || 5);
for (let o = 0; o < OYUN; o++) {
  const MS = 10 + o; yeniMasa(MS, 500 + o + 100 * +(process.argv[2] || 1), { mode: o % 2 ? 'klasik' : 'katlamali' }); tel = []; for (const u of U) tel.push(await telefon(u, MS)); const kopuk = [0, 0, 0, 0];
  const oku = setInterval(() => { const g = DB.gorunum.get(MS); if (g) g.p_views.forEach(v => { const t = tel[U.indexOf(v.oyuncu)]; if (g.p_surum > t.surum) t.al({ gorunum: v.gorunum, surum: g.p_surum }); }); }, 50);
  let iler = Date.now(), sv = 0;
  for (;;) {
    const d = DB.gizli.get(MS).durum; if (d.finished) break;
    if (d._v !== sv) { sv = d._v; iler = Date.now(); const b = check(JSON.parse(JSON.stringify(d))); if (b) cik(1, 'KONTROL oyun ' + o + ': ' + b); } else if (Date.now() - iler > 8000) cik(1, 'TAKILDI oyun ' + o + ' sürüm ' + d._v + ' ' + d.phase + ' sıra ' + d.turn);
    let yapti = false;
    for (let k = 0; k < 4 && !yapti; k++) {
      if (kopuk[k] && R() < 0.5) { kopuk[k] = 0; const y = await telefon(U[k], MS); if (tel[k].surum > y.surum) { y.surum = tel[k].surum; y.son = tel[k].son; } tel[k] = y; }
      const t = tel[k]; if (!t.son || t.son.turn !== 0 || t.son.phase === 'over') continue; yapti = true;
      const fn = async (ad, a) => { S.hamle++; if (!kopuk[k] && R() < 0.12) { kopuk[k] = 1; t.kapat(); } let r; if (kopuk[k]) { S.yedek++; await bekle(320); for (let w = 0; w < 100 && DB.gizli.get(MS).durum._v < t.surum; w++) await bekle(20);   /* insan bu kadar hızlı oynamaz: önceki hamlelerin kaydı bitsin */ r = t.al(yedek(MS, U[k], ad, a)); } else r = await t.hamle(ad, a); if (/yerden çekmeli|zaten taş|^Sıra .* oyuncusunda/.test((r.r || {}).msg || '')) S.yanlis++; return r; };
      if (t.son.phase === 'draw') await fn('hDraw', ['deck']);
      if (t.son.phase === 'discard' && t.son.turn === 0) await at(t, fn);
    }
    // hata ve gecikme hamle başına bir kez denenir: boş beklerken denenince oyun sonunda kayıtların neredeyse hepsi hata alıyor, test boşuna 'takıldı' diyordu
    if (yapti) { DB.gecikme = R() < 0.3 ? Math.floor(R() * 100) : 0; if (R() < 0.1) { DB.hata = 1; DB.hataYazsin = R() < 0.5; } } else await bekle(10);
  }
  clearInterval(oku); tel.forEach(q => q.kapat()); await bekle(100);
}
if (S.yanlis > S.hamle * 0.05) cik(1, 'HATA: ' + S.yanlis + '/' + S.hamle + ' hamle yanlış reddedildi');
console.log(OYUN + ' oyun, ' + S.hamle + ' hamle (' + S.yedek + ' tanesi yedek yoldan), yanlış ret ' + S.yanlis);
if (/işlem|TypeError|ReferenceError/.test(log)) cik(1, 'sunucu hata yazdı');
cik(0, 'KOPMA TESTİ SORUNSUZ');
