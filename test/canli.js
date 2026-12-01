// Canlı sunucu testi: 4 misafir oyuncu açar, masa kurar, oyunu sunucu üzerinden baştan sona oynar.
// GitHub Actions'ta çalışır (node 20). Kullanım: node test/canli.js
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co';
const KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const BET = 10000, SALON = 1;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let hata = 0;
const kontrol = (sart, msg) => { console.log((sart ? '  ✓ ' : '  ✗ ') + msg); if (!sart) hata++; };
async function misafir() {
  const r = await fetch(URL + '/auth/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
  const j = await r.json();
  if (!j.access_token) throw new Error('misafir girişi olmadı: ' + JSON.stringify(j));
  return { token: j.access_token, id: j.user.id };
}
async function istek(u, body) {
  const r = await fetch(URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + u.token, 'Content-Type': 'application/json', 'x-region': 'eu-central-1' }, body: JSON.stringify(body) });
  const t = await r.text(); try { return JSON.parse(t); } catch { return { ok: false, msg: 'HTTP ' + r.status + ' ' + t.slice(0, 200) }; }
}
async function oku(u, yol) {
  const r = await fetch(URL + '/rest/v1/' + yol, { headers: { apikey: KEY, Authorization: 'Bearer ' + u.token } });
  return r.json();
}
(async () => {
  console.log('1) 4 misafir oyuncu');
  const U = [];
  for (let k = 0; k < 4; k++) { const u = await misafir(); const g = await istek(u, { a: 'giris' }); kontrol(g.ok && g.oyuncu && g.oyuncu.cip === 50000, 'oyuncu ' + k + ' girdi: ' + (g.oyuncu && g.oyuncu.ad) + ' ' + (g.oyuncu && g.oyuncu.cip) + (g.ok ? '' : ' ' + g.msg)); U.push(u); }
  const h = await istek(U[0], { a: 'hediye' }); kontrol(h.ok && h.amt === 10000, 'günlük hediye: ' + (h.amt || h.msg));
  const h2 = await istek(U[0], { a: 'hediye' }); kontrol(!h2.ok, 'ikinci hediye verilmedi: ' + h2.msg);
  console.log('2) masa aç, otur');
  const ac = await istek(U[0], { a: 'masa_ac', salon: SALON, bahis: BET, ayar: { hands: 1, mode: 'katlamali', pen: {} } });
  kontrol(ac.ok, 'masa açıldı: ' + (ac.masa || ac.msg));
  const masa = ac.masa;
  const ac2 = await istek(U[0], { a: 'masa_ac', salon: SALON, bahis: BET }); kontrol(!ac2.ok, 'ikinci masa açılamadı: ' + ac2.msg);
  for (let k = 1; k < 4; k++) { const o = await istek(U[k], { a: 'otur', masa }); kontrol(o.ok, 'oyuncu ' + k + ' oturdu koltuk ' + o.koltuk + (o.ok ? '' : ' ' + o.msg)); }
  if (!masa) throw new Error('masa yok');
  await sleep(1500);   // masa başlığı arka planda yazılır
  const [m0] = await oku(U[0], 'masalar?id=eq.' + masa + '&select=*');
  kontrol(m0 && m0.durum === 'oynaniyor', 'oyun başladı (' + (m0 && m0.durum) + ')');
  const ben = await oku(U[0], 'oyuncular?select=cip'); kontrol(ben[0] && ben[0].cip === 60000 - BET, 'bahis kesildi: ' + (ben[0] && ben[0].cip));
  console.log('3) gizlilik');
  const gor = await oku(U[0], 'masa_gorunum?masa=eq.' + masa + '&select=koltuk,gorunum');
  kontrol(gor.length === 1, 'oyuncu sadece kendi görünümünü okuyabiliyor (' + gor.length + ' satır)');
  const V = gor[0] && gor[0].gorunum;
  kontrol(V && V.players[0].slots && V.players[1].slots === null && V.players[1].hand.every(t => t.hidden), 'rakiplerin taşları gizli');
  kontrol(V && V.deck.every(t => t.hidden), 'deste gizli');
  const gz = await oku(U[0], 'masa_gizli?select=masa'); kontrol(Array.isArray(gz) && gz.length === 0, 'gizli oyun durumu okunamıyor');
  console.log('3b) hediye');
  { const hg = await istek(U[1], { a: 'hediye_gonder', masa, kime: 0, ad: 'Çay' });
    kontrol(hg.ok && hg.cip === 50000 - BET - 250, 'hediye gönderildi, çip düştü (' + (hg.cip || hg.msg) + ')');
    await sleep(1500);
    const [r0] = await oku(U[0], 'masa_gorunum?masa=eq.' + masa + '&select=gorunum');
    kontrol(r0 && r0.gorunum._hediye && r0.gorunum._hediye[0] && r0.gorunum._hediye[0].ad === 'Çay', 'hediye masada görünüyor');
    const hg2 = await istek(U[2], { a: 'hediye_gonder', masa, kime: 0, ad: 'Simit' });
    kontrol(!hg2.ok, 'aynı fiyattaki hediye üstüne gönderilemedi: ' + hg2.msg);
    U[1].hediye = 250; }
  console.log('4) canlı bağlantı + oyunu oyna');
  const canli = { gor: 0, bas: 0, baska: 0 };
  const ws = new WebSocket(URL.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + KEY + '&vsn=1.0.0');
  ws.onopen = () => ws.send(JSON.stringify({ topic: 'realtime:masa-' + masa, event: 'phx_join', ref: '1', join_ref: '1', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [
    { event: '*', schema: 'public', table: 'masa_gorunum', filter: 'masa=eq.' + masa }, { event: 'UPDATE', schema: 'public', table: 'masalar', filter: 'id=eq.' + masa }] }, access_token: U[0].token } }));
  ws.onmessage = (m) => { const o = JSON.parse(m.data); if (o.event !== 'postgres_changes') return; const d = o.payload.data; if (d.table === 'masalar') canli.bas++; else if (d.record.oyuncu === U[0].id) canli.gor++; else canli.baska++; };
  await sleep(2500);
  let adim = 0, sureDenendi = false;
  for (;;) {
    const [m] = await oku(U[0], 'masalar?id=eq.' + masa + '&select=durum,son_tarih');
    if (m.durum === 'bitti') break;
    if (++adim > 400) { kontrol(false, 'oyun 400 adımda bitmedi'); break; }
    // sırası gelen oyuncuyu bul
    let oynadi = false;
    for (let k = 0; k < 4 && !oynadi; k++) {
      const [row] = await oku(U[k], 'masa_gorunum?masa=eq.' + masa + '&select=gorunum');
      const v = row.gorunum;
      if (v.phase === 'over') { await sleep(1000); const s = await istek(U[k], { a: 'sure', masa }); oynadi = true; break; }
      if (v.turn !== 0) continue;
      oynadi = true;
      if (!sureDenendi && adim > 3) {   // bir kez süreyi bitir: sunucu kendisi oynamalı
        sureDenendi = true; const t0 = v.turnNo;
        await sleep(47000); for (let w = 0; w < 8; w++) { const [rr] = await oku(U[k], 'masa_gorunum?masa=eq.' + masa + '&select=gorunum'); if (rr.gorunum.turnNo !== t0) break; await sleep(2000); }   // zamanlayıcı (telefon sormadan) oynamalı
        const [r2] = await oku(U[k], 'masa_gorunum?masa=eq.' + masa + '&select=gorunum');
        kontrol(r2.gorunum.turnNo !== t0 || r2.gorunum.phase === 'over', 'süre bitince zamanlayıcı kendiliğinden oynadı');
        break;
      }
      if (v.phase === 'draw') { const r = await istek(U[k], { a: 'hamle', masa, ad: 'hDraw', args: ['deck'] }); if (!r.ok || !r.r.ok) { kontrol(false, 'çekme: ' + (r.msg || r.r.msg)); } }
      const [row2] = await oku(U[k], 'masa_gorunum?masa=eq.' + masa + '&select=gorunum');
      const v2 = row2.gorunum;
      if (v2.phase !== 'discard' || v2.turn !== 0) break;
      const el = v2.players[0].slots.filter(Boolean);
      const r = await istek(U[k], { a: 'hamle', masa, ad: 'hDiscard', args: [el[el.length - 1].id], raf: v2.players[0].slots.map(t => t ? t.id : null) });
      if (!r.ok) kontrol(false, 'atma: ' + r.msg);
    }
    if (!oynadi) await sleep(500);
  }
  ws.close();
  kontrol(canli.gor > 5 && canli.bas > 5, 'canlı bağlantı çalışıyor: kendi görünümü ' + canli.gor + ', masa ' + canli.bas + ' kez geldi');
  kontrol(canli.baska === 0, 'canlı bağlantıda başkasının görünümü gelmedi (' + canli.baska + ')');
  console.log('5) sonuç');
  const [mb] = await oku(U[0], 'masalar?id=eq.' + masa + '&select=durum,sonuc');
  kontrol(mb.durum === 'bitti', 'oyun bitti, ' + adim + ' adım · toplam ' + JSON.stringify(mb.sonuc && mb.sonuc.toplam) + ' · ödeme ' + JSON.stringify(mb.sonuc && mb.sonuc.odeme));
  let top = 0; for (const u of U) { const [p] = await oku(u, 'oyuncular?select=cip,oyun'); top += p.cip; }
  const pay = mb.sonuc ? mb.sonuc.odeme.reduce((a, b) => a + b, 0) : 0;
  kontrol(top === 4 * 50000 + 10000 - 4 * BET + pay - 250, 'çipler doğru dağıtıldı (toplam ' + top + ')');
  console.log(hata ? 'SORUN: ' + hata : 'SORUN YOK');
  process.exitCode = hata ? 1 : 0;
})().catch(e => { console.log('HATA: ' + e.message); process.exitCode = 1; });
