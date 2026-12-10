// Çevrimiçi gecikme ölçümü: 4 misafir hesap tek elli bir masada hızlıca oynar, her isteğin süresi ölçülür.
// Ölçülenler (ms): ağ (OPTIONS), veritabanı okuma (REST), taş çekme, taş atma, canlı bağlantı (WebSocket) gecikmesi.
// Kullanım: node test/gecikme.js [tur sayısı]
const R = require('./robot');
const GM = require('../mobil/src/game');
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co';
const KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const TUR = +process.argv[2] || 400;   // el bitene kadar oynar
const sleep = ms => new Promise(r => setTimeout(r, ms));
const now = () => performance.now();
const olc = {};
const kaydet = (ad, ms) => { (olc[ad] = olc[ad] || []).push(ms); };
const ozet = a => { const s = a.slice().sort((x, y) => x - y), q = p => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))]); return { n: s.length, ort: Math.round(s.reduce((x, y) => x + y, 0) / s.length), p50: q(0.5), p90: q(0.9), max: Math.round(s[s.length - 1]) }; };

async function misafir() {
  const r = await fetch(URL + '/auth/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
  const j = await r.json(); if (!j.access_token) throw new Error(JSON.stringify(j)); return { token: j.access_token, uid: j.user.id };
}
async function istek(u, body, ad) {
  const t0 = now();
  const r = await fetch(URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + u.token, 'Content-Type': 'application/json', 'x-region': 'eu-central-1' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, msg: 'HTTP ' + r.status }));
  if (ad) kaydet(ad, now() - t0);
  return j;
}
async function oku(u, yol, ad) { const t0 = now(); const r = await fetch(URL + '/rest/v1/' + yol, { headers: { apikey: KEY, Authorization: 'Bearer ' + u.token } }); const j = await r.json(); if (ad) kaydet(ad, now() - t0); return j; }

// canlı bağlantı: koltuk k'nın görünümü değişince zamanı kaydeder
function dinle(u, masa) {
  const ws = new WebSocket(URL.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + KEY + '&vsn=1.0.0');
  u.gelen = [];
  ws.onopen = () => {
    ws.send(JSON.stringify({ topic: 'realtime:masa-' + masa, event: 'phx_join', ref: '1', join_ref: '1', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'masa_gorunum', filter: 'masa=eq.' + masa }] }, access_token: u.token } }));
    u.hb = setInterval(() => { try { ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: 'h' })); } catch { /* */ } }, 20000);
  };
  ws.onmessage = m => {
    let o; try { o = JSON.parse(m.data); } catch { return; }
    if (o.event === 'broadcast' && o.payload && o.payload.event === 'surum') { u.hizli = u.hizli || []; u.hizli.push({ t: now(), surum: (o.payload.payload || {}).surum }); return; }
    if (o.event !== 'postgres_changes' || !o.payload || !o.payload.data) return;
    const rec = o.payload.data.record; if (rec && rec.oyuncu === u.uid) u.gelen.push({ t: now(), surum: rec.surum });
  };
  u.ws = ws;
}

(async () => {
  const U = [];
  for (let k = 0; k < 4; k++) { const u = await misafir(); const g = await istek(u, { a: 'giris' }); u.ad = g.oyuncu.ad; U.push(u); }
  console.log('Hesaplar:', U.map(u => u.ad).join(', '));
  // ısınma + ağ ölçümü
  for (let k = 0; k < 15; k++) {
    let t0 = now(); await fetch(URL + '/functions/v1/oyun', { method: 'OPTIONS' }); kaydet('ag_OPTIONS', now() - t0);
    await oku(U[0], 'oyuncular?select=cip', 'db_okuma_REST');
    await istek(U[0], { a: 'sure', masa: 0 }, 'sunucu_bos_istek');
  }
  const ac = await istek(U[0], { a: 'masa_ac', salon: 1, bahis: 10000, ayar: { hands: 1, team: false, mode: 'katlamasiz', hard: false, pen: {} } });
  if (!ac.ok) { console.log('Masa açılamadı:', ac.msg); process.exit(1); }
  const masa = ac.masa; console.log('Masa', masa);
  for (const u of U.slice(1)) { const o = await istek(u, { a: 'otur', masa }); if (!o.ok) { console.log('Oturamadı:', o.msg); process.exit(1); } }
  for (const u of U) dinle(u, masa);
  await sleep(3000);
  const view = async u => { const [row] = await oku(u, 'masa_gorunum?masa=eq.' + masa + '&select=gorunum,surum'); return row; };
  let tur = 0, hata = 0;
  while (tur < TUR) {
    let sira = null, v = null;
    for (const u of U) { const row = await view(u); if (row && row.gorunum.turn === 0 && row.gorunum.phase !== 'over') { sira = u; v = row.gorunum; break; } if (row && row.gorunum.phase === 'over') { tur = TUR; } }
    if (!sira) { await sleep(500); continue; }
    if (v.phase === 'draw') {
      const d = await istek(sira, { a: 'hamle', masa, ad: 'hDraw', args: ['deck'] }, 'tas_cekme');
      if (!d.ok || !d.r.ok) { hata++; console.log('çekemedi', d.msg || d.r.msg); await sleep(500); continue; }
      v = d.gorunum;
    }
    R.load(v);
    const t = R.chooseDiscard();
    const t0 = now();
    const r = await istek(sira, { a: 'hamle', masa, ad: 'hDiscard', args: [t.id], raf: R.raf() }, 'tas_atma');
    if (!r.ok || !r.r.ok) { hata++; console.log('atamadı', r.msg || r.r.msg); continue; }
    // diğer oyuncuların telefonuna canlı bağlantıyla ne kadar sürede ulaştı
    await sleep(1500);
    for (const u of U) if (u !== sira) { const e = u.gelen.find(x => x.surum >= r.surum); if (e) kaydet('canli_baglanti_diger_oyuncuya', e.t - t0); else kaydet('canli_baglanti_ulasmadi', 1);
      const hz = (u.hizli || []).find(x => x.surum >= r.surum); if (hz) kaydet('hizli_haber_diger_oyuncuya', hz.t - t0); else kaydet('hizli_haber_ulasmadi', 1); }
    tur++;
  }
  for (const u of U) { clearInterval(u.hb); try { u.ws.close(); } catch { /* */ } }
  console.log('\n===== SONUÇLAR (ms) =====');
  for (const [k, a] of Object.entries(olc)) console.log(k.padEnd(32), JSON.stringify(ozet(a)));
  console.log('hatalı hamle:', hata);
  require('fs').writeFileSync('gecikme_sonuc.json', JSON.stringify(Object.fromEntries(Object.entries(olc).map(([k, a]) => [k, ozet(a)])), null, 1));
  process.exit(0);
})().catch(e => { console.log('HATA', e.stack); process.exit(1); });
