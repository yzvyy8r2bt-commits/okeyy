// Test: taşlar dağıtılınca 22 taşla başlayan bot 3–4 sn bekler; Kendi Kahvehanen'deki Bot1-2-3 eskisi gibi. (sahte Supabase + gerçek canlı sunucu, çok elli oyun)
import http from 'node:http'; import { spawn } from 'node:child_process'; import * as M from '../sunucu-canli/motor.mjs';
const PORT = +(process.env.P || 54882), KAC = +(process.argv[2] || 16), SN = +(process.argv[3] || 100), bekle = ms => new Promise(r => setTimeout(r, ms));
for (const t of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[t] = () => {}; M.H.wait = () => new Promise(() => {});
const DB = new Map(), satir = new Map(), S = { normal: { ilk: [], tur: [] }, kahve: { ilk: [], tur: [] } }, son = new Map(); let H = 0; const ok = (b, m) => { console.log((b ? '  ✓ ' : '  HATA ') + m); if (!b) H++; };
const kayit = (id, d) => { const x = son.get(id), t = Date.now(), el = d.players.map(p => (p.slots ? p.slots.filter(Boolean) : p.hand).length); const im = [d.handNo, d.turnNo, d.phase, el.join('.'), d.table.length].join(':');
  if (x && x.im === im) return; if (x && x.bot && x.phase === 'discard' && x.turnNo === 1 && x.taze) S[x.tip].ilk.push(t - x.t); else if (x && x.bot && x.turnNo > 1) S[x.tip].tur.push(t - x.t);
  const P = d.players[d.turn]; son.set(id, { im, t, bot: P.bot && d.phase !== 'over', phase: d.phase, turnNo: d.turnNo, taze: !x || x.hand !== d.handNo || x.phase === 'over', hand: d.handNo, tip: id < 400 ? 'normal' : 'kahve' }); };
const fake = http.createServer(async (req, res) => { let body = ''; for await (const c of req) body += c; const j = body ? JSON.parse(body) : null, u = new URL(req.url, 'http://x'), p = u.pathname, q = u.searchParams, say = s => +String(s).replace('eq.', ''), send = o => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/auth/v1/user') return send({ id: 'u-ali' });
  if (p === '/rest/v1/masalar') { const m = satir.get(say(q.get('id'))); if (req.method === 'PATCH' && m) Object.assign(m, j); return send(m ? [m] : []); }
  if (p === '/rest/v1/masa_gizli') { const id = say(q.get('masa')), g = DB.get(id); if (req.method === 'PATCH') { g.durum = j.durum; kayit(id, g.durum); return send([{ masa: g.masa }]); } return send(!g ? [] : [(q.get('select') || '*').startsWith('*') ? g : { v: String(g.durum._v), y: g.durum._yz || null }]); }
  send(p.includes('/rpc/') ? { ok: true } : []); });
await new Promise(r => fake.listen(PORT + 1, r));
const srv = spawn(process.execPath, ['sunucu-canli/server.mjs'], { env: { ...process.env, PORT: String(PORT), SUPABASE_URL: 'http://127.0.0.1:' + (PORT + 1), SUPABASE_SERVICE_ROLE_KEY: 'eyJtest' }, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; }); await bekle(700);
await Promise.all(Array.from({ length: KAC }, async (_, k) => {
  const kahve = k % 4 === 3, id = (kahve ? 400 : 300) + k, adlar = kahve ? ['Ali', 'Bot1', 'Bot2', 'Bot3'] : ['Ali', 'veli' + k, 'can' + k, 'cem' + k]; M.setRng(M.mulberry(777 + k)); M.newGame({ humans: [true, false, false, false], names: adlar, hands: 8, mode: ['klasik', 'katlamali'][k % 2], team: false, speed: 'normal', pen: { okeyCal: true, rekor: true } });
  const d = JSON.parse(M.exportState()), dl = new Date(Date.now() + 1500).toISOString(); // eli bitmek üzere yap: deste kısa olsun, sonraki eller çabuk gelsin
  d.deck = d.deck.slice(0, 4);
  satir.set(id, { id, salon: 0, bahis: 0, ozel: true, ayar: { hands: 8 }, durum: 'oynaniyor', koltuk: ['u-ali', null, null, null], isim: adlar, surum: 1, son_tarih: dl, sonuc: null, olaylar: [], olay_no: 0 }); DB.set(id, { masa: id, durum: { ...d, _v: 1, _ev: [], _evno: 0, _dl: dl } });
  const ws = new WebSocket('ws://127.0.0.1:' + PORT); let no = 0, oyn = ''; const iste = o => ws.send(JSON.stringify({ ...o, id: ++no }));
  ws.onmessage = e => { const g = JSON.parse(e.data).gorunum; if (!g) return; const f = g.handNo + ':' + g.turnNo + g.phase; if (oyn === f) return; if (g.phase === 'over') { oyn = f; iste({ t: 'hazir', masa: id }); } else if (g.turn === 0) { oyn = f; setTimeout(() => { if (g.phase === 'draw') iste({ t: 'hamle', masa: id, ad: 'hDraw', args: ['deck'] }); else { const el = g.players[0].slots.filter(Boolean).sort((x, y) => x.n - y.n); iste({ t: 'hamle', masa: id, ad: 'hDiscard', args: [(el.find(t => !t.wild) || el[0]).id] }); } }, 60); } };
  await new Promise(r => { ws.onopen = r; }); iste({ t: 'giris', token: 'a' }); await bekle(200); iste({ t: 'izle', masa: id }); await bekle(SN * 1000); ws.close(); }));
const y = L => { L.sort((a, b) => a - b); return L.length ? L.length + ' kez · en kısa ' + (L[0] / 1000).toFixed(1) + ' · ortanca ' + (L[L.length >> 1] / 1000).toFixed(1) + ' · en uzun ' + (L[L.length - 1] / 1000).toFixed(1) + ' sn' : 'yok'; };
for (const k in S) console.log(k, 'dağıtımdan sonra ilk taş:', y(S[k].ilk), '| diğer adımlar:', y(S[k].tur));
const N = S.normal.ilk; ok(N.length >= 4 && N[0] >= 2900 && N[N.length - 1] <= 4400, 'normal botlar 3–4 sn bekliyor'); ok(S.kahve.ilk.length > 0 && S.kahve.ilk[S.kahve.ilk.length - 1] < 2900, 'kahvehane botları eskisi gibi'); if (/TypeError|ReferenceError|bot hatası/.test(log)) { ok(false, 'sunucu hata yazdı'); console.log(log.slice(-800)); }
srv.kill(); fake.close(); process.exit(H ? 1 : 0);
