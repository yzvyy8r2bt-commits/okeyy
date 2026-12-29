// Canlı sunucu: geçici misafir → dönüş anahtarı → oturumu bozulur → anahtarla aynı hesaba döner → silinir. Oyuncuların hesabına dokunmaz
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co', KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv'; let hata = 0;
const post = async (p, b, tok) => { const r = await fetch(URL + p, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(b) }); return [r.status, await r.json().catch(() => ({}))]; };
const oyun = (b, t) => post('/functions/v1/oyun', b, t), ok = (c, m, x) => { if (!c) hata++; console.log((c ? '✓ ' : 'HATA ') + m, c || x === undefined ? '' : JSON.stringify(x).slice(0, 200)); }, bekle = ms => new Promise(r => setTimeout(r, ms));
const [, s] = await post('/auth/v1/signup', {}), u = s.user.id;
const [, g] = await oyun({ a: 'giris' }, s.access_token); ok(g.ok, 'misafir girdi');
const [, a] = await oyun({ a: 'misafir_anahtar' }, s.access_token); ok(a.ok && a.gerek && /^[0-9a-f]{64}$/.test(a.anahtar || ''), 'dönüş anahtarı verildi', { ok: a.ok, msg: a.msg });
const yenile = r => post('/auth/v1/token?grant_type=refresh_token', { refresh_token: r });
const [, y1] = await yenile(s.refresh_token), [, y2] = await yenile(y1.refresh_token); await bekle(12000);
const [e1, e] = await yenile(s.refresh_token); ok(e1 === 400 && /refresh_token|session/.test(e.error_code || ''), 'eski oturum anahtarı reddedildi: ' + e.error_code);
const gec = async () => (await post('/auth/v1/signup', {}))[1];
{ const t = await gec(), [, d] = await oyun({ a: 'misafir_don', uid: u, anahtar: 'a'.repeat(64) }, t.access_token); ok(d.ok && d.don === false && !d.sifre, 'yanlış anahtar geçmez', d); const [st] = await yenile(t.refresh_token); ok(st === 400, 'geçici oturum silindi'); }
{ const t = await gec(), [, d] = await oyun({ a: 'misafir_don', uid: '00000000-0000-0000-0000-000000000001', anahtar: a.anahtar }, t.access_token); ok(d.ok && d.don === false, 'anahtar başka hesapta geçmez', d.don); }
{ const [st, d] = await oyun({ a: 'misafir_don', uid: u, anahtar: a.anahtar }); ok(st === 401 && !d.sifre, 'oturumsuz istek geçmez', st); }
const t = await gec(), [, d] = await oyun({ a: 'misafir_don', uid: u, anahtar: a.anahtar }, t.access_token); ok(d.ok && d.don, 'dönüş kabul edildi', { ok: d.ok, msg: d.msg });
const [, n] = await post('/auth/v1/token?grant_type=password', { email: d.email, password: d.sifre }); ok(n.user && n.user.id === u, 'AYNI hesaba girildi');
const [, g2] = await oyun({ a: 'giris' }, n.access_token); ok(g2.ok && g2.oyuncu.ad === g.oyuncu.ad && g2.oyuncu.cip === g.oyuncu.cip, 'adı ve çipi duruyor');
const [, dr] = await post('/rest/v1/rpc/hesap_durumu', {}, n.access_token); ok(dr && dr.eposta === null, 'oyuncuya yer tutucu e-posta görünmüyor', dr);
{ const [st, x] = await post('/rest/v1/misafir_anahtar?select=*', {}, n.access_token); ok(st >= 400, 'anahtar tablosu telefona kapalı: ' + st); }
const [, sil] = await oyun({ a: 'hesap_sil', onay: 'SİL' }, n.access_token); ok(sil.ok, 'deneme hesabı silindi');
{ const q = await gec(), [, z] = await oyun({ a: 'misafir_don', uid: u, anahtar: a.anahtar }, q.access_token); ok(z.ok && z.don === false, 'silinen hesabın anahtarı geçmez'); }
console.log(hata ? 'HATA ' + hata : 'CANLI MİSAFİR DÖNÜŞÜ SORUNSUZ'); process.exit(hata ? 1 : 0);
