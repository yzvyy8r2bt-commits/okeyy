// Canlı sunucu testi: oyun başlamadan (7 sn geri sayım) masadan kalkma. İki geçici misafir hesapla; bitince hesaplar silinir.
// A masa açar, B oturur, botlar gelir, masa dolar. A geri sayımda kalkar: ikisinin çipi geri gelmeli, koltuk boşalmalı, 9–10 sn sonra bot oturmalı. Sonra B de geri sayımda kalkar.
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co', KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const sleep = ms => new Promise(r => setTimeout(r, ms)), B0 = u => ({ apikey: KEY, 'Content-Type': 'application/json', ...(u ? { Authorization: 'Bearer ' + u.token } : {}) });
const misafir = async () => { const r = await fetch(URL + '/auth/v1/signup', { method: 'POST', headers: B0(), body: '{}' }); return { token: (await r.json()).access_token }; };
const istek = async (u, b) => { const r = await fetch(URL + '/functions/v1/oyun', { method: 'POST', headers: { ...B0(u), 'x-region': 'eu-central-1' }, body: JSON.stringify(b) }); try { return await r.json(); } catch { return { ok: false, msg: 'cevap yok' }; } };
const oku = async (u, y) => { const r = await fetch(URL + '/rest/v1/' + y, { headers: B0(u) }); return r.json(); };
let hata = 0; const bak = (k, m) => { console.log((k ? 'TAMAM ' : 'HATA  ') + m); if (!k) hata++; };
(async () => {
  const A = await misafir(), B = await misafir(); for (const u of [A, B]) { const g = await istek(u, { a: 'giris' }); u.id = g.oyuncu.id; u.cip0 = +g.oyuncu.cip; }
  const cip = async u => +((await oku(u, 'oyuncular?select=cip&id=eq.' + u.id))[0] || {}).cip, masa = async id => (await oku(B, 'masalar?select=id,durum,koltuk,isim,son_tarih,surum&id=eq.' + id))[0];
  const dolana = async (u, id, sn) => { let m; for (let i = 0; i < sn * 2; i++) { m = await masa(id); if (!m || m.durum !== 'bekliyor') return m; if (m.son_tarih && Date.now() > Date.parse(m.son_tarih) + 800) await istek(u, { a: 'sure', masa: id }); await sleep(500); } return m; };
  try {
    const o = await istek(A, { a: 'masa_ac', salon: 1, bahis: 12500, ayar: { hands: 1, mode: 'katlamali', team: false, hard: true, pen: {} } }); bak(o.ok, 'masa açıldı ' + (o.msg || '')); const s = await istek(B, { a: 'otur', masa: o.masa }); bak(s.ok, 'B oturdu ' + (s.msg || ''));
    let m = await dolana(A, o.masa, 60); bak(m && m.durum === 'oynaniyor', 'masa doldu, geri sayım başladı'); bak(await cip(A) === A.cip0 - 12500 && await cip(B) === B.cip0 - 12500, 'bahisler ortada'); const k = m.koltuk.indexOf(A.id), t0 = Date.now(), r = await istek(A, { a: 'kalk', masa: o.masa }); console.log('      kalkma cevabı', Date.now() - t0, 'ms', JSON.stringify(r));
    m = await masa(o.masa); bak(r.ok && r.iade === 12500 && await cip(A) === A.cip0, 'A kalktı, çipi geri geldi'); bak(await cip(B) === B.cip0, "B'nin bahsi de geri geldi"); bak(m.durum === 'bekliyor' && m.koltuk[k] === null && m.isim[k] === null, 'koltuk boş, bot girmedi');
    let gel = 0; for (let i = 0; i < 40 && !gel; i++) { m = await masa(o.masa); if (m.isim[k]) gel = (Date.now() - t0) / 1000; else { if (Date.now() > Date.parse(m.son_tarih) + 800) istek(B, { a: 'sure', masa: o.masa }).catch(() => null); await sleep(500); } } bak(gel >= 8.8 && gel <= 11.5, 'kimse gelmeyince ' + gel.toFixed(1) + ' sn sonra koltuk doldu' + (m.koltuk[k] ? ' (gerçek oyuncu)' : ' (bot)'));
    m = await dolana(B, o.masa, 20); bak(m && m.durum === 'oynaniyor' && await cip(B) === B.cip0 - 12500, 'oyun yeniden başladı, B yalnız bir bahis koydu'); const r2 = await istek(B, { a: 'kalk', masa: o.masa }); m = await masa(o.masa); bak(r2.ok && r2.iade === 12500 && await cip(B) === B.cip0, 'B de geri sayımda kalktı, çipi geldi, masa: ' + (m ? m.durum : 'yok'));
  } finally { for (const u of [A, B]) { const x = await istek(u, { a: 'hesap_sil', onay: 'SİL' }); bak(x.ok, 'deneme hesabı silindi ' + (x.msg || '')); } }
  console.log(hata ? hata + ' HATA' : 'HEPSİ TAMAM'); process.exit(hata ? 1 : 0);
})().catch(e => { console.log('HATA', e); process.exit(1); });
