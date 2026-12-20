// Canlı bot testi: misafir hesap açar, Çaylaklar'da masa kurar; botların geliş sürelerini,
// adım adım (insan gibi) oynamasını ve sohbete cevabını ölçer. Sonunda masadan kalkar, hesabı siler.
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co', KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv', R = 'okey-canli.onrender.com';
const bekle = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await (await fetch(URL + '/auth/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' })).json();
  const tok = s.access_token;
  const edge = async (a, b) => (await fetch(URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ a, ...b }) })).json();
  const oku = async (p) => (await fetch(URL + '/rest/v1/' + p, { headers: { apikey: KEY, Authorization: 'Bearer ' + tok } })).json();
  const T0 = Date.now(), sn = () => ((Date.now() - T0) / 1000).toFixed(1) + 's';
  let masa = null;
  try {
    const g = await edge('giris', {}); console.log('giriş', g.ok, g.oyuncu && g.oyuncu.ad, 'çip', g.oyuncu && g.oyuncu.cip);
    const ac = await edge('masa_ac', { salon: 0, bahis: 1000, ayar: { hands: 1, team: false, mode: 'klasik', hard: false, pen: { okeyCal: true } } });
    console.log('masa_ac', JSON.stringify(ac)); masa = ac.masa; if (!masa) throw new Error('masa açılamadı');
    // botların gelişi: telefon gibi süre dolunca 'sure' ister
    let onceki = '', basladi = false;
    for (let k = 0; k < 60 && !basladi; k++) {
      const h = (await oku('masalar?select=durum,isim,son_tarih&id=eq.' + masa))[0];
      const imza = JSON.stringify(h.isim);
      if (imza !== onceki) { console.log(sn(), 'koltuklar', imza, 'durum', h.durum); onceki = imza; }
      if (h.durum === 'oynaniyor') { basladi = true; break; }
      if (h.son_tarih && Date.now() > Date.parse(h.son_tarih) + 800) await edge('sure', { masa });
      await bekle(1000);
    }
    if (!basladi) throw new Error('oyun başlamadı');
    // canlı sunucuya bağlan, izle, selam ver
    const ws = new WebSocket('wss://' + R);
    const bek = new Map(); let id = 0, sonEv = 0, sonSurum = 0, sonTur = null, sonZ = Date.now();
    const iste = (o) => new Promise(r => { const i = ++id; bek.set(i, r); ws.send(JSON.stringify({ ...o, id: i })); setTimeout(() => r(null), 6000); });
    const adimlar = [];
    ws.onmessage = (e) => {
      const j = JSON.parse(e.data);
      if (j.t === 'c' && bek.has(j.id)) { bek.get(j.id)(j); bek.delete(j.id); return; }
      if (j.t !== 'v') return;
      const v = j.gorunum || {}, turn = v.turn, ph = v.phase;
      if (j.surum !== sonSurum) {
        const dt = ((Date.now() - sonZ) / 1000).toFixed(1); sonZ = Date.now(); sonSurum = j.surum;
        adimlar.push({ dt: +dt, turn, ph });
      }
      for (const o of (j.head && j.head.olaylar) || []) {
        if (o.no <= sonEv) continue; sonEv = o.no;
        if (o.t === 'sohbet' || o.t === 'gift') console.log(sn(), 'OLAY', o.t, JSON.stringify(o.args));
      }
      if (turn !== sonTur) { sonTur = turn; }
    };
    await new Promise(r => ws.onopen = r);
    console.log('canlı giriş', JSON.stringify(await iste({ t: 'giris', token: tok })));
    console.log('izle', JSON.stringify(await iste({ t: 'izle', masa })));
    await bekle(1500);
    console.log(sn(), 'sohbet gönder', JSON.stringify(await iste({ t: 'sohbet', masa, metin: 'Selamlar' })));
    // 100 sn izle: ben oynamıyorum, sıram gelince süre dolar (sistem en küçük taşı atar)
    await bekle(100000);
    console.log('adım arası süreler (sn):', adimlar.map(a => a.dt + (a.turn === undefined ? '' : '@' + a.turn)).join(' '));
    console.log('bitti, kalkılıyor', JSON.stringify(await iste({ t: 'kalk', masa })));
    ws.close();
  } catch (e) { console.log('HATA', e.message); process.exitCode = 1; }
  finally {
    if (masa) await edge('kalk', { masa }).catch(() => {});
    await edge('hesap_sil', { onay: 'SİL' }).catch(() => {});
  }
})();
