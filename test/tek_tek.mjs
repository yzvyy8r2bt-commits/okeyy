// Test: botlar işlekleri TEK TEK, 1,5 sn arayla işliyor mu? (sahte Supabase + gerçek canlı sunucu)
// Masanın kayıtlı halinden başlar: sıradaki botun en az 3 işleği var. Telefona gelen her görüntüde en çok bir işlek görünmeli,
// aralar 1,5 sn olmalı, botun sıradaki hamleleri telefona hiç gitmemeli, sonuç tek seferde oynanınca çıkanla aynı olmalı.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import * as M from '../sunucu-canli/motor.mjs';
const require = createRequire(import.meta.url), { check } = require('./lib');
const PORT = +(process.env.P || 54742), KAC = +(process.argv[2] || 3), bekle = ms => new Promise(r => setTimeout(r, ms));
globalThis.BOT_ENV = { ILERI_SEYREK: 1 };
const sus = () => { for (const t of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[t] = () => {}; };
const masaYazi = G => JSON.stringify(G.table.map(m => m.items.map(x => x.t.id)));
const tas = G => G.table.reduce((a, m) => a + m.items.length, 0);
async function tur(st, hepsi) {   // hepsi: tur bitene kadar; değilse ilk işlekte dur
  sus(); M.importState(st); const G = M.getG(), i = G.turn; let dur = false, bitti = false;
  M.H.wait = (ms, ne) => { if (!hepsi && ne === 'islek') { dur = true; return new Promise(() => {}); } return Promise.resolve(); };
  M.botTurn(i).then(() => { bitti = true; }); for (let k = 0; k < 5000 && !bitti && !dur; k++) await null;
  M.H.wait = () => new Promise(() => {}); return { st: M.exportState(), kalan: (G.players[i]._sira || { q: [] }).q.length };
}
const masalar = [];
for (let k = 0; masalar.length < KAC && k < 400; k++) {
  sus(); M.setRng(M.mulberry(4000 + k)); M.H.wait = () => new Promise(() => {});
  M.newGame({ humans: [true, false, false, false], names: ['Ali', 'Veli', 'Can', 'Cem'], hands: 1, mode: k % 2 ? 'katlamali' : 'klasik', team: false, speed: 'normal', pen: { okeyCal: true, herTas: k % 3 === 0 } });
  let st = M.exportState();
  for (let t = 0; t < 120; t++) {
    M.importState(st); const G = M.getG(); if (G.phase === 'over') break;
    if (!G.players[G.turn].bot) { M.setMe(0); M.otoHamle(); st = M.exportState(); M.getG().players[0].sureSay = 0; st = M.exportState(); continue; }
    const r = await tur(st, false); if (r.kalan >= 3 && G.deck.length > 0) { masalar.push({ st, n: r.kalan + 1, i: G.turn }); break; }
    st = (await tur(st, true)).st;
  }
}
const DB = new Map(), satir = new Map();
const fake = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c; const j = body ? JSON.parse(body) : null;
  const u = new URL(req.url, 'http://x'), p = u.pathname, q = u.searchParams, say = s => +String(s).replace('eq.', '');
  const send = o => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/auth/v1/user') return send({ id: 'u-ali' });
  if (p === '/rest/v1/masalar') { const m = satir.get(say(q.get('id'))); if (req.method === 'PATCH' && m) Object.assign(m, j); return send(m ? [m] : []); }
  if (p === '/rest/v1/masa_gizli') { const g = DB.get(say(q.get('masa'))); if (req.method === 'PATCH') { g.durum = j.durum; return send([{ masa: g.masa }]); } return send(!g ? [] : [(q.get('select') || '*').startsWith('*') ? g : { v: String(g.durum._v), y: g.durum._yz || null }]); }
  send(p.includes('/rpc/') ? { ok: true } : []);
});
await new Promise(r => fake.listen(PORT + 1, r));
const srv = spawn(process.execPath, ['sunucu-canli/server.mjs'], { env: { ...process.env, PORT: String(PORT), SUPABASE_URL: 'http://127.0.0.1:' + (PORT + 1), SUPABASE_SERVICE_ROLE_KEY: 'eyJtest' }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
for (let k = 0; k < 300 && !log.includes('dinliyor'); k++) await bekle(50);   // sunucu açılana kadar bekle (yavaş makinede 0,7 sn yetmiyor, test sonsuza dek bekliyordu)
const cik = (kod, m) => { console.log(m); if (kod) console.log(log.slice(-1500)); srv.kill(); fake.close(); process.exit(kod); };
if (masalar.length < KAC) cik(1, 'uygun masa bulunamadı');
await Promise.all(masalar.map(async (x, k) => {
  const id = 100 + k, dl = new Date(Date.now() + 1500).toISOString();
  satir.set(id, { id, salon: 0, bahis: 1000, ayar: { hands: 1, team: false, mode: 'katlamali', pen: {} }, durum: 'oynaniyor', koltuk: ['u-ali', null, null, null], isim: ['Ali', 'Veli', 'Can', 'Cem'], surum: 1, son_tarih: dl, sonuc: null, olaylar: [], olay_no: 0 });
  DB.set(id, { masa: id, durum: { ...JSON.parse(x.st), _v: 1, _ev: [], _evno: 0, _dl: dl } });
  const ws = new WebSocket('ws://127.0.0.1:' + PORT), gel = []; let no = 0; const bek = new Map();
  ws.onmessage = e => { const o = JSON.parse(e.data); if (o.t === 'c') { const f = bek.get(o.id); f && f(o); } else if (o.t === 'v') { if (/_sira/.test(e.data)) cik(1, 'HATA: botun sıradaki hamlesi telefona gitti'); gel.push({ z: Date.now(), g: o.gorunum }); } };
  await new Promise(r => { ws.onopen = r; }); const iste = o => new Promise(r => { bek.set(++no, r); ws.send(JSON.stringify({ ...o, id: no })); });
  await iste({ t: 'giris', token: 'a' }); if (!(await iste({ t: 'izle', masa: id })).ok) cik(1, 'bağlanamadı');
  const t0 = JSON.parse(x.st).turnNo; for (let w = 0; w < 1200; w++) { await bekle(100); const s = gel[gel.length - 1]; if (s && (s.g.turnNo !== t0 || s.g.phase === 'over')) break; }
  const isl = []; for (let a = 1; a < gel.length; a++) { const f = tas(gel[a].g) - tas(gel[a - 1].g), yeni = gel[a].g.table.length - gel[a - 1].g.table.length, ac = !gel[a - 1].g.players[x.i].opened && gel[a].g.players[x.i].opened; if (ac) continue; if (f > 0 || (gel[a].g.phase === 'discard' && masaYazi(gel[a].g) !== masaYazi(gel[a - 1].g))) {   // okey alma da bir işlektir (taş sayısı değişmez)
      if (yeni > 1 || (!yeni && f > 1)) cik(1, 'HATA: aynı anda ' + f + ' taş işlendi (masa ' + id + ')'); isl.push(gel[a].z); } }
  const ara = isl.slice(1).map((z, a) => z - isl[a]); console.log('masa ' + id + ': ' + isl.length + ' işlek, aralar (ms): ' + ara.join(' '));
  if (isl.length < 3 || ara.some(a => a < 1350 || a > 3200)) cik(1, 'HATA: aralar 1,5 sn değil');
  const b = check(JSON.parse(JSON.stringify(DB.get(id).durum))); if (b) cik(1, 'KONTROL: ' + b); ws.close();
}));
if (/TypeError|ReferenceError|bot hatası/.test(log)) cik(1, 'sunucu hata yazdı');
cik(0, 'TEK TEK İŞLEME TESTİ SORUNSUZ');
