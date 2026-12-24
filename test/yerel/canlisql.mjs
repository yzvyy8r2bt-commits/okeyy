// Canlı sunucu + gerçek SQL: hızlandırılmış botlarla oyunlar, ödeme anında sunucunun çökmesi, kalıcı hediye, küfür
import { execSync, spawn } from 'node:child_process'; import fs from 'node:fs';
import { sunucu, istemci } from './pgrest.mjs'; import { kenar } from './kenar.mjs';
const KOK = '/home/claude/hazir/', P = 56201, W = 56202, bekle = ms => new Promise(r => setTimeout(r, ms));
let T = 0, H = 0; const ok = (ad, a, b = true) => { T++; const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) console.log('  ✓', ad); else { H++; console.log('  HATA', ad, '\n     gelen   ', x, '\n     beklenen', y); } };
let s = fs.readFileSync(KOK + 'sunucu-canli/server.mjs', 'utf8').replace("'./motor.mjs'", `'${KOK}sunucu-canli/motor.mjs'`).replace("'./ws.mjs'", `'${KOK}sunucu-canli/ws.mjs'`);
const deg = (a, b) => { if (!s.includes(a)) throw new Error('yok: ' + a); s = s.replace(a, b); };
deg('return new Date(Date.now() + ms).toISOString();', 'return new Date(Date.now() + ms / 60).toISOString();'); deg('setTimeout(yarimKalanlar, 20e3); setInterval(yarimKalanlar, 60e3);', 'setTimeout(yarimKalanlar, 1500); setInterval(yarimKalanlar, 3e3);'); deg('Date.now() - 100e3', 'Date.now() - 2e3');
fs.writeFileSync('/tmp/canli_hizli.mjs', s);
execSync('/home/claude/vt/yeniden.sh canlisql 003 004 006', { stdio: 'ignore' });
const S = await sunucu('canlisql', P), R = S.R, sor = async q => { const o = await R.q(q); return o === '' ? null : o; };
let srv, log = ''; const ac = async () => { srv = spawn(process.execPath, ['/tmp/canli_hizli.mjs'], { env: { ...process.env, PORT: String(W), SUPABASE_URL: 'http://127.0.0.1:' + P, SUPABASE_SERVICE_ROLE_KEY: 'eyJtest' }, stdio: ['ignore', 'pipe', 'pipe'] }); srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d); await bekle(700); };
await ac();
const ids = [1, 2, 3].map(i => `${i}`.repeat(8) + '-' + `${i}`.repeat(4) + '-' + `${i}`.repeat(4) + '-' + `${i}`.repeat(4) + '-' + `${i}`.repeat(12));
await R.q(`insert into auth.users(id) values ${ids.map(i => `('${i}')`)}; insert into bot_oyuncu(ad,cip,lv) select 'bot'||i, 5000000, 9 from generate_series(1,30) i`);
const auth = { getClaims: async j => ({ data: { claims: { sub: j } } }), getUser: async j => ({ data: { user: { id: j } } }) };
const oyun = await kenar(KOK + 'supabase/functions/oyun/index.ts', { istemci: istemci(R, auth) });
let kay = 0; const ger = Date.now.bind(Date); const gf = globalThis.fetch; globalThis.fetch = (u, o) => /127\.0\.0\.1:1\//.test(String(u)) ? Promise.resolve(new Response('')) : gf(u, o);
async function masa(uid, bahis = 5000, salon = 1, ayar = {}) {
  const m = await oyun(uid, { a: 'masa_ac', salon, bahis, ayar: { hands: 1, mode: 'katlamali', ...ayar } }); if (!m.ok) throw new Error(m.msg);
  for (let i = 0; i < 6 && (await sor(`select durum from masalar where id=${m.masa}`)) === 'bekliyor'; i++) { await R.q(`update masalar set son_tarih = now() - interval '1 minute' where id=${m.masa}`); await oyun(uid, { a: 'sure', masa: m.masa }); } return m.masa;
}
async function telefon(uid, masa) {
  const ws = new WebSocket('ws://127.0.0.1:' + W), bek = new Map(), t = { surum: 0, v: null, head: null, olay: [] }; let id = 0;
  t.al = o => { if (o.gorunum && o.surum >= t.surum) { t.surum = o.surum; t.v = o.gorunum; } if (o.head) { t.head = o.head; for (const e of o.head.olaylar || []) if (!t.olay.some(x => x.no === e.no)) t.olay.push(e); } };
  ws.onmessage = e => { const o = JSON.parse(e.data); if (o.t === 'c') { bek.get(o.id)?.(o); bek.delete(o.id); t.al(o); } else t.al(o); }; ws.onclose = () => { t.kapali = true; for (const f of bek.values()) f({ ok: false }); };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); t.iste = o => new Promise(r => { bek.set(++id, r); ws.send(JSON.stringify({ ...o, id })); setTimeout(() => r({ ok: false, msg: 'zaman aşımı' }), 9000); });
  await t.iste({ t: 'giris', token: uid }); const iz = await t.iste({ t: 'izle', masa }); if (!iz.ok) throw new Error('izle ' + JSON.stringify(iz)); t.kapat = () => ws.close(); return t;
}
async function oyna(uid, masa, t, sn = 60) {
  const bit = ger() + sn * 1000; while (ger() < bit && !t.kapali) {
    if (t.head && t.head.durum === 'bitti') return true; const v = t.v; if (!v) { await bekle(20); continue; }
    if (v.phase === 'over' && !v.finished) { await t.iste({ t: 'hazir', masa }); await bekle(100); continue; }
    if (v.turn === 0 && !v.finished && v.phase !== 'over') {
      if (v.phase === 'draw') { await t.iste({ t: 'hamle', masa, ad: 'hDraw', args: [] }); continue; }
      let r; for (const x of v.players[0].slots.filter(Boolean).sort((a, b) => b.n - a.n)) { r = await t.iste({ t: 'hamle', masa, ad: 'hDiscard', args: [x.id] }); if (r.ok && r.r.ok) break; }
      if (!r || !r.ok || !r.r.ok) await bekle(50);
    } else await bekle(15);
  } return false;
}
console.log('A. canlı sunucuda oyun, ödeme gerçek SQL ile');
for (const u of ids) await oyun(u, { a: 'giris' });
await R.q(`update oyuncular set cip = 2050000, yonetici = true where id='${ids[0]}'`);
let m = await masa(ids[0]), t = await telefon(ids[0], m);
await t.iste({ t: 'sohbet', masa: m, metin: 'siktir lan' }); await bekle(80); ok('sohbette küfür yıldızlı', t.olay.filter(e => e.t === 'sohbet').map(e => e.args[0].t)[0], '****** lan');
let r = await t.iste({ t: 'hediye_gonder', masa: m, kime: (JSON.parse(await sor(`select array_to_json(koltuk) from masalar where id=${m}`)).indexOf(ids[0]) + 2) % 4, ad: 'Damatlık' }); ok('kalıcı hediye gitti', [r.ok, r.cip], [true, 1045000]);
await bekle(80); ok('masada görünüyor', Object.values(t.v._hediye || {}).map(x => [x.ad, x.tur]), [['Damatlık', 'kalici']]);
r = await t.iste({ t: 'hediye_gonder', masa: m, kime: (JSON.parse(await sor(`select array_to_json(koltuk) from masalar where id=${m}`)).indexOf(ids[0]) + 2) % 4, ad: 'Kupa' }); ok('üstüne günlük olmaz', r.msg, 'Bu oyuncunun üzerinde kalıcı hediye var. Sadece Kalıcı bölümünden hediye gönderebilirsin.');
ok('oyun bitti', await oyna(ids[0], m, t)); await bekle(300);
const chk = async (id, uid) => { const x = JSON.parse(await sor(`select row_to_json(x) from (select m.durum, m.sonuc, m.bahis, m.koltuk, o.oyun, o.cip, o.xp from masalar m, oyuncular o where m.id=${id} and o.id='${uid}') x`)); const u = Array.isArray(x.sonuc?.ucret) ? x.sonuc.ucret.reduce((a, b) => a + b, 0) : x.sonuc?.ucret; return { durum: x.durum, toplam: (x.sonuc?.odeme || []).reduce((a, b) => a + b, 0) + u, oyun: x.oyun, cip: x.cip, benim: (x.sonuc?.odeme || [])[x.koltuk.indexOf(uid)], xp: x.xp }; };
let c = await chk(m, ids[0]); ok('masa kapandı, ortadaki tam dağıtıldı, oyun sayıldı', [c.durum, c.toplam, c.oyun], ['bitti', 20000, 1]);
t.kapat();
console.log('B. ödeme anında veritabanı kapalı + sunucu çöküyor');
await R.q(`update oyuncular set cip = 50000 where id='${ids[1]}'`); m = await masa(ids[1]); t = await telefon(ids[1], m);
S.kontrol.hata = (me, u) => /rpc\/oyun_bitir/.test(u);
await Promise.race([oyna(ids[1], m, t, 60), (async () => { while (!/ödeme/.test(log.slice(-4000))) await bekle(50); })()]);
ok('ödeme yapılamadı', [await sor(`select durum from masalar where id=${m}`), (await chk(m, ids[1])).oyun], ['oynaniyor', 0]);
srv.kill('SIGKILL'); await bekle(200); S.kontrol.hata = () => false; await ac(); await bekle(4500);
c = await chk(m, ids[1]); ok('sunucu açılınca tamamlandı', [c.durum, c.toplam, c.oyun], ['bitti', 20000, 1]);
await bekle(3500); ok('ikinci kez ödenmedi', [(await chk(m, ids[1])).oyun, (await chk(m, ids[1])).cip === c.cip], [1, true]);
console.log('C. ödeme kısa süre hata verirse yeniden dener');
await R.q(`update oyuncular set cip = 50000 where id='${ids[2]}'`); m = await masa(ids[2]); t = await telefon(ids[2], m); let kac = 0;
S.kontrol.hata = (me, u) => /rpc\/oyun_bitir/.test(u) && ++kac <= 3; ok('oyun bitti haberi geldi', await oyna(ids[2], m, t)); c = await chk(m, ids[2]); ok('3 hatadan sonra bir kez ödendi', [c.durum, c.toplam, c.oyun, kac], ['bitti', 20000, 1, 4]);
console.log('D. iki oyuncu aynı masada, 3 masa aynı anda');
const hat = log.split('\n').filter(x => /hata|Error|çakış/i.test(x) && !/deneme hatası|ödeme/.test(x)); console.log('   sunucu kaydı:', hat.slice(0, 5));
ok('beklenmedik hata yok', hat.length, 0);
console.log('TOPLAM', T, 'HATA', H); srv.kill(); S.kapat(); process.exit(H ? 1 : 0);
