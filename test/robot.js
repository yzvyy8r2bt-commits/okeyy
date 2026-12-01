// Robot oyuncular (sadece deneme için): bekleyen bir masaya oturur, sırası gelince taş çekip atar.
// Kullanım: node test/robot.js <salon> <kaç robot> [masa no]
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co';
const KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const SALON = +process.argv[2] || 1, KAC = Math.min(3, +process.argv[3] || 2), MASA = +process.argv[4] || 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function misafir() {
  const r = await fetch(URL + '/auth/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
  const j = await r.json(); if (!j.access_token) throw new Error(JSON.stringify(j)); return { token: j.access_token };
}
async function istek(u, body) {
  const r = await fetch(URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + u.token, 'Content-Type': 'application/json', 'x-region': 'eu-central-1' }, body: JSON.stringify(body) });
  try { return await r.json(); } catch { return { ok: false, msg: 'HTTP ' + r.status }; }
}
async function oku(u, yol) { const r = await fetch(URL + '/rest/v1/' + yol, { headers: { apikey: KEY, Authorization: 'Bearer ' + u.token } }); return r.json(); }
(async () => {
  const R = [];
  for (let k = 0; k < KAC; k++) { const u = await misafir(); const g = await istek(u, { a: 'giris' }); u.ad = g.oyuncu.ad; R.push(u); }
  console.log('Robotlar:', R.map(r => r.ad).join(', '));
  // masa bul: verilen masa ya da salondaki en yeni bekleyen masa (10 dakika bekler)
  let masa = MASA;
  for (let t = 0; !masa && t < 200; t++) {
    const l = await oku(R[0], 'masalar?select=id,isim&durum=eq.bekliyor&salon=eq.' + SALON + '&order=id.desc&limit=5');
    const m = (l || []).find(x => x.isim.filter(Boolean).length >= 1 && x.isim.filter(Boolean).length + KAC <= 4) || (l || [])[0];
    if (m) masa = m.id; else { if (t % 10 === 0) console.log('Bekleyen masa yok, bekliyorum…'); await sleep(3000); }
  }
  if (!masa) { console.log('Masa bulunamadı.'); return; }
  for (const u of R) { const o = await istek(u, { a: 'otur', masa }); console.log(u.ad, o.ok ? 'oturdu (koltuk ' + o.koltuk + ')' : o.msg); }
  const bas = Date.now();
  while (Date.now() - bas < 45 * 60e3) {
    const [m] = await oku(R[0], 'masalar?id=eq.' + masa + '&select=durum,isim');
    if (!m) { console.log('Masa silindi.'); return; }
    if (m.durum === 'bitti') { console.log('Oyun bitti.'); return; }
    if (m.durum === 'bekliyor') { await sleep(2000); continue; }
    for (const u of R) {
      const [row] = await oku(u, 'masa_gorunum?masa=eq.' + masa + '&select=gorunum');
      if (!row) continue;
      const v = row.gorunum;
      if (v.phase === 'over' || v.turn !== 0) continue;
      await sleep(1500 + Math.random() * 2000);
      if (v.phase === 'draw') { const r = await istek(u, { a: 'hamle', masa, ad: 'hDraw', args: ['deck'] }); if (!r.ok) console.log(u.ad, 'çekemedi:', r.msg); }
      const [row2] = await oku(u, 'masa_gorunum?masa=eq.' + masa + '&select=gorunum');
      const v2 = row2.gorunum; if (v2.phase !== 'discard' || v2.turn !== 0) continue;
      const el = v2.players[0].slots.filter(Boolean);
      const t = el.find(x => x.id === v2.freshId && !x.wild) || el.filter(x => !x.wild).sort((a, b) => b.n - a.n)[0] || el[0];
      const r = await istek(u, { a: 'hamle', masa, ad: 'hDiscard', args: [t.id] });
      if (!r.ok) console.log(u.ad, 'atamadı:', r.msg);
    }
    await sleep(1000);
  }
})().catch(e => console.log('HATA', e.message));
