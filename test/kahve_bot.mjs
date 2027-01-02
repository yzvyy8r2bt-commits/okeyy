// Test: Kendi Kahvehanen'deki Bot1-2-3 hızlı oynuyor, yazmıyor, hediye atmıyor; diğer botlar eskisi gibi mi? (sahte Supabase + gerçek canlı sunucu, insan koltuğu kendiliğinden oynar)
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import * as M from '../sunucu-canli/motor.mjs';
const require = createRequire(import.meta.url), { check } = require('./lib');
const PORT = +(process.env.P || 54782), KAC = +(process.argv[2] || 12), SN = +(process.argv[3] || 75), bekle = ms => new Promise(r => setTimeout(r, ms));
for (const t of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[t] = () => {}; M.H.wait = () => new Promise(() => {});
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
let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; }); for (let k = 0; k < 300 && !log.includes('dinliyor'); k++) await bekle(50);
const MODLAR = ['klasik', 'katlamali'], S = { hizli: { tur: [], sohbet: 0, hediye: 0, el: 0 }, normal: { tur: [], sohbet: 0, hediye: 0, el: 0 } }; let H = 0; const ok = (b, m) => { console.log((b ? '  ✓ ' : '  HATA ') + m); if (!b) H++; };
await Promise.all(Array.from({ length: KAC }, async (_, k) => {
  const tip = k < Math.ceil(KAC * 0.75) ? 'hizli' : 'normal', adlar = tip === 'hizli' ? ['Ali', 'Bot1', 'Bot2', 'Bot3'] : ['Ali', 'veli' + k, 'can' + k, 'cem' + k], id = 300 + k;
  M.setRng(M.mulberry(9100 + k)); M.newGame({ humans: [true, false, false, false], names: adlar, hands: 8, mode: MODLAR[k % 2], team: k % 4 === 3, speed: 'normal', pen: { okeyCal: true, rekor: true, herTas: k % 3 === 0, yanAc: k % 3 === 1 } });
  const dl = new Date(Date.now() + 800).toISOString();
  satir.set(id, { id, salon: 0, bahis: 0, ozel: true, ayar: { hands: 8 }, durum: 'oynaniyor', koltuk: ['u-ali', null, null, null], isim: adlar, surum: 1, son_tarih: dl, sonuc: null, olaylar: [], olay_no: 0 });
  DB.set(id, { masa: id, durum: { ...JSON.parse(M.exportState()), _v: 1, _ev: [], _evno: 0, _dl: dl } });
  const ws = new WebSocket('ws://127.0.0.1:' + PORT), bek = new Map(); let no = 0, tn = null, tz = 0, ev = 0, kim = -1, oyn = ''; const iste = o => new Promise(r => { bek.set(++no, r); ws.send(JSON.stringify({ ...o, id: no })); });
  ws.onmessage = e => { const o = JSON.parse(e.data); if (o.t === 'c') { const f = bek.get(o.id); bek.delete(o.id); f && f(o); return; } if (o.t !== 'v' && o.t !== 'h') return;
    if (o.head) for (const x of o.head.olaylar || []) if (x.no > ev) { ev = x.no; if (x.t === 'sohbet') S[tip].sohbet++; if (x.t === 'gift') S[tip].hediye++; if (x.t === 'handEnd') S[tip].el++; }
    const g = o.gorunum; if (!g) return; const a = g.handNo + ':' + g.turnNo, z = Date.now();
    if (a !== tn) { if (tn && kim > 0 && !tn.endsWith(':1') && g.handNo + '' === tn.split(':')[0]) { S[tip].tur.push(z - tz); } tn = a; tz = z; kim = g.turn; }
    const f = a + g.phase; if (g.phase === 'over') { if (oyn !== f) { oyn = f; iste({ t: 'hazir', masa: id }); } }
    else if (g.turn === 0 && oyn !== f) { oyn = f; setTimeout(async () => { if (g.phase === 'draw') await iste({ t: 'hamle', masa: id, ad: 'hDraw', args: ['deck'] }); else { const el = g.players[0].slots.filter(Boolean), t = M.otoSec ? el.slice().sort((x, y) => x.n - y.n).find(t => !t.wild) : el[0]; await iste({ t: 'hamle', masa: id, ad: 'hDiscard', args: [(t || el[0]).id] }); } }, 60); } };
  await new Promise(r => { ws.onopen = r; }); await iste({ t: 'giris', token: 'a' }); await iste({ t: 'izle', masa: id });
  // botlara hediye: normal botlar bazen teşekkür eder, Bot1-2-3 hiç yazmaz
  for (const [h, to] of [['Çay', 1], ['Çay', 2], ['Çay', 3]]) { const r = await iste({ t: 'hediye_gonder', masa: id, kime: to, ad: h }); if (r.ok) S[tip].aldi = (S[tip].aldi || 0) + 1; await bekle(9500); }
  await bekle(SN * 1000 - 28500); const b = check(JSON.parse(JSON.stringify(DB.get(id).durum))); if (b) ok(false, 'taş/puan kontrolü masa ' + id + ': ' + b); ws.close();
}));
const oz = L => { L.sort((a, b) => a - b); return L.length + ' tur · ortalama ' + (L.reduce((a, b) => a + b, 0) / L.length / 1000).toFixed(1) + ' sn · ortanca ' + (L[L.length >> 1] / 1000).toFixed(1) + ' · yüzde 95 ' + (L[Math.floor(L.length * .95)] / 1000).toFixed(1) + ' · en uzun ' + (L[L.length - 1] / 1000).toFixed(1); };
for (const k in S) console.log(k, oz(S[k].tur), '· yazı', S[k].sohbet, '· hediye (benimkiler hariç)', S[k].hediye - (S[k].aldi || 0), '· aldığı hediye', S[k].aldi || 0, '· biten el', S[k].el);
{ const c = (await import('node:fs')).readFileSync('/proc/' + srv.pid + '/stat', 'utf8').split(' '); console.log('sunucu işlemci süresi', (+c[13] + +c[14]) / 100, 'sn /', SN, 'sn'); }
const ort = L => L.reduce((a, b) => a + b, 0) / L.length;
ok(ort(S.hizli.tur) < 2600, 'Bot1-2-3 hızlı'); ok(S.hizli.tur[0] >= 900, 'hamleler yine tek tek görünüyor'); ok(!S.hizli.sohbet && S.hizli.hediye === (S.hizli.aldi || 0), 'Bot1-2-3 yazmıyor, hediye atmıyor'); ok(S.normal.sohbet > 0, 'diğer botlar hediyeye teşekkür ediyor'); ok(ort(S.normal.tur) > 3000, 'diğer botlar eskisi gibi');
if (/TypeError|ReferenceError|bot hatası/.test(log)) { ok(false, 'sunucu hata yazdı'); console.log(log.slice(-1200)); }
srv.kill(); fake.close(); process.exit(H ? 1 : 0);
