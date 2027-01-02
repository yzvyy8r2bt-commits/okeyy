// Test: bot elini açınca çoğu zaman 2 sn sonra devam ediyor mu, dörtte birinde insan gibi bekliyor mu? (sahte Supabase + gerçek canlı sunucu)
// İşleği yoksa taşını atar, varsa önce işlekleri yapar.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import * as M from '../sunucu-canli/motor.mjs';
const require = createRequire(import.meta.url), { check } = require('./lib');
const PORT = +(process.env.P || 54762), KAC = +(process.argv[2] || 40), bekle = ms => new Promise(r => setTimeout(r, ms));
globalThis.BOT_ENV = { ILERI_SEYREK: 1 };
const sus = () => { for (const t of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[t] = () => {}; };
const imza = G => JSON.stringify([G.turnNo, G.phase, G.table.map(m => m.items.map(x => x.t.id))]);
async function tur(st, dur1) {   // dur1: bot elini açınca dur
  sus(); M.importState(st); const G = M.getG(), i = G.turn, once = G.players[i].opened; let dur = false, bitti = false;
  M.H.wait = () => { if (dur1 && !once && G.players[i].opened) { dur = true; return new Promise(() => {}); } return Promise.resolve(); };
  M.botTurn(i).then(() => { bitti = true; }); for (let k = 0; k < 5000 && !bitti && !dur; k++) await null;
  M.H.wait = () => new Promise(() => {}); return { st: M.exportState(), acti: dur };
}
const masalar = [];
for (let k = 0; masalar.length < KAC && k < 1500; k++) {
  sus(); M.setRng(M.mulberry(7000 + k)); M.H.wait = () => new Promise(() => {});
  M.newGame({ humans: [true, false, false, false], names: ['Ali', 'Veli' + k, 'Can' + k, 'Cem' + k], hands: 1, mode: k % 2 ? 'katlamali' : 'klasik', team: false, speed: 'normal', pen: { okeyCal: true, herTas: k % 3 === 0 } });
  let st = M.exportState();
  for (let t = 0; t < 90; t++) {
    M.importState(st); const G = M.getG(); if (G.phase === 'over') break;
    if (!G.players[G.turn].bot) { M.setMe(0); M.otoHamle(); M.getG().players[0].sureSay = 0; st = M.exportState(); continue; }
    if ((await tur(st, true)).acti) { masalar.push({ st, i: G.turn, ad: G.players[G.turn].name }); break; }
    st = (await tur(st, false)).st;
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
const sure = [], islekli = [];
await Promise.all(masalar.map(async (x, k) => {
  const id = 100 + k, dl = new Date(Date.now() + 1500).toISOString(), ad = JSON.parse(x.st).players.map(p => p.name);
  satir.set(id, { id, salon: 0, bahis: 1000, ayar: { hands: 1, team: false, mode: 'katlamali', pen: {} }, durum: 'oynaniyor', koltuk: ['u-ali', null, null, null], isim: ad, surum: 1, son_tarih: dl, sonuc: null, olaylar: [], olay_no: 0 });
  DB.set(id, { masa: id, durum: { ...JSON.parse(x.st), _v: 1, _ev: [], _evno: 0, _dl: dl } });
  const ws = new WebSocket('ws://127.0.0.1:' + PORT); let no = 0, zAc = 0, iAc = '', son = null; const bek = new Map();
  ws.onmessage = e => { const o = JSON.parse(e.data); if (o.t === 'c') { const f = bek.get(o.id); f && f(o); } else if (o.t === 'v' && !son) { const g = o.gorunum, z = Date.now();
    if (!zAc) { if (g.players[x.i].opened) { zAc = z; iAc = imza(g); } } else if (imza(g) !== iAc) { son = z - zAc; sure.push(son); if (g.turnNo === JSON.parse(x.st).turnNo && g.phase === 'discard') islekli.push(son); } } };
  await new Promise(r => { ws.onopen = r; }); const iste = o => new Promise(r => { bek.set(++no, r); ws.send(JSON.stringify({ ...o, id: no })); });
  await iste({ t: 'giris', token: 'a' }); if (!(await iste({ t: 'izle', masa: id })).ok) cik(1, 'bağlanamadı');
  for (let w = 0; w < 700 && !son; w++) await bekle(100);
  const b = check(JSON.parse(JSON.stringify(DB.get(id).durum))); if (b) cik(1, 'KONTROL: ' + b); ws.close();
}));
sure.sort((a, b) => a - b);
// ceza ya da rekor duyurusu çıktıysa sunucu yazı okunsun diye 1,5 sn ekler
const kisa = sure.filter(z => (z >= 1850 && z <= 2700) || (z >= 3350 && z <= 4000)), ort = sure.reduce((a, b) => a + b, 0) / sure.length;
if (process.env.LISTE) console.log(sure.join(' '));
console.log(sure.length + ' açılış · 2 sn sonra devam: ' + kisa.length + ' (%' + Math.round(100 * kisa.length / sure.length) + ') · ortalama ' + (ort / 1000).toFixed(1) + ' sn · en uzun ' + (sure[sure.length - 1] / 1000).toFixed(1) + ' sn · açtıktan sonra işlek yapan: ' + islekli.length);
if (sure.length < KAC) cik(1, 'HATA: takılan masa var'); if (sure[0] < 1850) cik(1, 'HATA: 2 sn dolmadan devam etti (' + sure[0] + ')');
if (kisa.length / sure.length < 0.58 || kisa.length / sure.length > 0.92) cik(1, 'HATA: oran beklenen gibi değil');
if (/TypeError|ReferenceError|bot hatası/.test(log)) cik(1, 'sunucu hata yazdı');
cik(0, 'AÇINCA BEKLEME TESTİ SORUNSUZ');
