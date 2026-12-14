// Canlı sunucu testi: Kendi Kahvehanen + arkadaşlık + davet (gerçek Supabase'de, iki misafir hesapla).
// A masa kurar (kod alır), B'yi arkadaş ekler, B kabul eder, A davet gönderir, B davetini görür ve kodla katılır,
// A boş yerlere bot ekler → oyun başlamalı (çipsiz), A'nın masa hakkı 1 düşmeli. Sonra ikisi de kalkar (yerlerine bot).
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co';
const KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function misafir() { const r = await fetch(URL + '/auth/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' }); const j = await r.json(); return { token: j.access_token }; }
async function istek(u, body) { const r = await fetch(URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + u.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); try { return await r.json(); } catch { return { ok: false, msg: 'HTTP ' + r.status }; } }
async function rpc(u, ad, body) { const r = await fetch(URL + '/rest/v1/rpc/' + ad, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + u.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); return r.json().catch(() => null); }
async function oku(u, yol) { const r = await fetch(URL + '/rest/v1/' + yol, { headers: { apikey: KEY, Authorization: 'Bearer ' + u.token } }); return r.json(); }
let hata = 0; const bak = (kosul, msg) => { console.log((kosul ? 'TAMAM ' : 'HATA  ') + msg); if (!kosul) hata++; };
(async () => {
  const A = await misafir(), B = await misafir();
  const ga = await istek(A, { a: 'giris' }), gb = await istek(B, { a: 'giris' });
  A.ad = ga.oyuncu.ad; B.ad = gb.oyuncu.ad; A.id = ga.oyuncu.id; B.id = gb.oyuncu.id;
  bak(ga.oyuncu.kahvehane_hakki === 1, 'yeni hesabın 1 hediye masa hakkı var (' + ga.oyuncu.kahvehane_hakki + ')');
  const ac = await istek(A, { a: 'masa_ac', salon: 7, bahis: 0, ayar: { hands: 3, team: false, mode: 'klasik', hard: false, pen: { herTas: false, yanAc: true, rekor: true, okeyCal: true, gosterge: true } } });
  bak(ac.ok && /^[A-Z0-9]{5}$/.test(ac.kod || ''), 'masa kuruldu, kod ' + ac.kod + ' ' + (ac.msg || ''));
  const liste = await oku(B, 'masalar?select=id&durum=eq.bekliyor&ozel=eq.false&id=eq.' + ac.masa);
  bak(Array.isArray(liste) && !liste.length, 'özel masa genel listede görünmüyor');
  const kodsuz = await istek(B, { a: 'otur', masa: ac.masa });
  bak(!kodsuz.ok, 'kodsuz oturulamıyor: ' + kodsuz.msg);
  const e1 = await rpc(A, 'arkadas_istek', { ad_: B.ad }); bak(e1 && e1.ok, 'arkadaşlık isteği: ' + (e1 && e1.msg));
  const lb = await rpc(B, 'arkadaslarim'); const ist = (lb || []).find(x => x.ad === A.ad);
  bak(ist && ist.durum === 'istek' && ist.gelen, 'B isteği görüyor');
  await rpc(B, 'arkadas_cevap', { id_: ist.id, kabul: true });
  const la = await rpc(A, 'arkadaslarim'); bak((la || []).some(x => x.ad === B.ad && x.durum === 'kabul'), 'artık arkadaşlar');
  const d = await rpc(A, 'davet_gonder', { kime_: B.id, masa_: ac.masa }); bak(d && d.ok, 'davet gönderildi: ' + (d && d.msg));
  const dv = await rpc(B, 'davetlerim'); bak((dv || []).some(x => x.kod === ac.kod && x.kimden === A.ad), 'B daveti görüyor');
  const k = await istek(B, { a: 'koda_katil', kod: ac.kod.toLowerCase() }); bak(k.ok && k.masa === ac.masa, 'B kodla katıldı (koltuk ' + k.koltuk + ') ' + (k.msg || ''));
  const yb = await istek(B, { a: 'bot_ekle', masa: ac.masa }); bak(!yb.ok, 'B bot ekleyemez (kurucu değil)');
  const be = await istek(A, { a: 'bot_ekle', masa: ac.masa }); bak(be.ok && be.eklenen === 2, 'A 2 bot ekledi');
  await sleep(1500);
  const m = (await oku(A, 'masalar?select=durum,bahis,isim,ozel&id=eq.' + ac.masa))[0];
  bak(m && m.durum === 'oynaniyor', 'oyun başladı: ' + JSON.stringify(m));
  const pa = (await oku(A, 'oyuncular?select=kahvehane_hakki,cip&id=eq.' + A.id))[0];
  bak(pa && pa.kahvehane_hakki === 0 && pa.cip === ga.oyuncu.cip, 'A hakkı 0, çipi değişmedi (' + JSON.stringify(pa) + ')');
  const ac2 = await istek(B, { a: 'masa_ac', salon: 7, bahis: 0, ayar: {} });
  bak(!ac2.ok, 'masadayken ikinci masa kurulamıyor: ' + ac2.msg);
  const dv2 = await rpc(B, 'davetlerim'); bak(Array.isArray(dv2) && !dv2.length, 'oyun başlayınca davet kapandı');
  await istek(A, { a: 'kalk', masa: ac.masa }); await istek(B, { a: 'kalk', masa: ac.masa });
  const m2 = (await oku(A, 'masalar?select=durum&id=eq.' + ac.masa))[0];
  bak(m2 && m2.durum === 'bitti', 'herkes kalkınca masa kapandı');
  const ac3 = await istek(A, { a: 'masa_ac', salon: 7, bahis: 0, ayar: {} });
  bak(!ac3.ok && /hakkın kalmadı/.test(ac3.msg || ''), 'hak bitince masa kurulamıyor: ' + ac3.msg);
  console.log(hata ? 'HATA SAYISI ' + hata : 'KAHVEHANE CANLI TESTİ SORUNSUZ');
  process.exit(hata ? 1 : 0);
})();
