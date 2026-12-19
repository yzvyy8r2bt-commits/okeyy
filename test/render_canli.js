// Render canlı sunucusu: sağlık + WebSocket giriş (servis anahtarı doğru mu) + gecikme
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co', KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv', R = 'okey-canli.onrender.com';
(async () => {
  const t0 = Date.now(); const h = await (await fetch('https://' + R + '/')).json(); console.log('saglik', JSON.stringify(h), Date.now() - t0, 'ms');
  const s = await (await fetch(URL + '/auth/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' })).json();
  const ws = new WebSocket('wss://' + R);
  const bek = new Map(); let id = 0;
  const iste = (o) => new Promise(r => { const i = ++id; bek.set(i, r); ws.send(JSON.stringify({ ...o, id: i })); setTimeout(() => r(null), 5000); });
  ws.onmessage = (e) => { const j = JSON.parse(e.data); if (j.t === 'c' && bek.has(j.id)) { bek.get(j.id)(j); bek.delete(j.id); } if (j.t === 'pong' && bek.has(j.id)) { bek.get(j.id)(j); bek.delete(j.id); } };
  await new Promise(r => ws.onopen = r);
  const g = await iste({ t: 'giris', token: s.access_token }); console.log('giris', JSON.stringify(g));
  const ps = []; for (let k = 0; k < 5; k++) { const a = Date.now(); await iste({ t: 'ping' }); ps.push(Date.now() - a); }
  console.log('ping ms', ps.join(','));
  const m = await iste({ t: 'izle', masa: 999999 }); console.log('masa', JSON.stringify(m));
  ws.close();
  await fetch(URL + '/functions/v1/oyun', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ a: 'hesap_sil', onay: 'SİL' }) });
  if (!g || !g.ok) process.exit(1);
})();
