// Canlı kurtarma testi: yeni misafir hesapla 'kurtar' çağrılır, dönen e-posta/şifreyle giriş denenir
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co', KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const post = async (p, b, tok) => { const r = await fetch(URL + p, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(b) }); return [r.status, await r.json().catch(() => ({}))]; };
(async () => {
  const [, s] = await post('/auth/v1/signup', {});
  const [st, j] = await post('/functions/v1/oyun', { a: 'kurtar', kod: process.argv[2] }, s.access_token);
  console.log('kurtar', st, j.ok, j.msg || '');
  if (!j.ok) process.exit(1);
  const [st2, g] = await post('/auth/v1/token?grant_type=password', { email: j.email, password: j.sifre });
  console.log('giriş', st2, g.user && g.user.id, g.error_code || g.msg || '');
  if (!g.access_token) process.exit(1);
})();
