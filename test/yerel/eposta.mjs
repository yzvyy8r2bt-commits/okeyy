// Yeni e-posta bağlarken: kodlu mektup gitsin diye geçici kayıt hazırlanıyor mu (Supabase taklidiyle)
import { kenar } from './kenar.mjs';
let T = 0, H = 0; const ok = (ad, a, b = true) => { T++; const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) console.log('  ✓', ad); else { H++; console.log('  HATA', ad, '\n     gelen   ', x, '\n     beklenen', y); } };
const kayit = new Map([['eski@ornek.com', { id: 'u-eski', email: 'eski@ornek.com', email_confirmed_at: null }], ['tam@ornek.com', { id: 'u-tam', email: 'tam@ornek.com', email_confirmed_at: '2026-12-01' }]]), iz = [];
const bagli = { 'dolu@ornek.com': { uid: 'baska', dogrulandi: true }, 'benim@ornek.com': { uid: 'ben', dogrulandi: true } };
const sorgu = tablo => { let e = null; const q = { select: () => q, eq: () => q, in: () => q, order: () => q, limit: () => q, contains: () => q, ilike: (k, v) => { e = v; return q; }, maybeSingle: async () => ({ data: tablo === 'hesap_eposta' ? bagli[e] || null : null }), then: f => Promise.resolve({ data: [] }).then(f) }; return q; };
let patla = false;
const auth = { getClaims: async j => ({ data: { claims: { sub: j } } }), getUser: async j => ({ data: { user: { id: j } } }), admin: {
  createUser: async o => { iz.push(['ac', o.email, o.email_confirm]); if (patla) throw new Error('ağ yok'); if (kayit.has(o.email)) return { error: { message: 'email exists' } }; kayit.set(o.email, { id: 'y', email: o.email, email_confirmed_at: 'şimdi' }); return { error: null }; },
  updateUserById: async (id, o) => { iz.push(['guncelle', id, o.email_confirm]); return { error: null }; } } };
const oyun = await kenar('/home/claude/hazir/supabase/functions/oyun/index.ts', { istemci: { from: sorgu, rpc: async () => ({ data: null }), auth } });
globalThis.fetch = async u => { const f = decodeURIComponent((String(u).match(/filter=([^&]*)/) || [])[1] || ''); iz.push(['ara', f]); return new Response(JSON.stringify({ users: [...kayit.values()].filter(x => x.email.includes(f)) })); };
const iste = async (uid, email) => { iz.length = 0; const r = await oyun(uid, { a: 'eposta_kod_iste', email }); return [r.ok, r.msg || '', iz.slice()]; };
ok('yeni e-posta: geçici kayıt açılır', await iste('ben', ' Yeni@Ornek.com '), [true, '', [['ac', 'yeni@ornek.com', true]]]);
ok('yarım kalmış eski kayıt: onaylı sayılır, kodlu mektup gider', await iste('ben', 'eski@ornek.com'), [true, '', [['ac', 'eski@ornek.com', true], ['ara', 'eski@ornek.com'], ['guncelle', 'u-eski', true]]]);
ok('zaten hazır kayda dokunulmaz', await iste('ben', 'tam@ornek.com'), [true, '', [['ac', 'tam@ornek.com', true], ['ara', 'tam@ornek.com']]]);
ok('başkasının e-postası bağlanmaz', await iste('ben', 'dolu@ornek.com'), [false, 'Bu e-posta başka bir hesaba bağlı.', []]);
ok('geçersiz adres', (await iste('ben', 'olmaz')).slice(0, 2), [false, 'Geçerli bir e-posta yaz.']);
patla = true; ok('Supabase cevap vermezse eskisi gibi sürer', (await iste('ben', 'x@ornek.com')).slice(0, 2), [true, '']); patla = false;
for (let i = 0; i < 4; i++) await iste('ben', 'a' + i + '@ornek.com');
ok('saatte 8 istekten sonra durur', await iste('ben', 'son@ornek.com'), [false, 'Çok sık kod istendi. Bir saat sonra tekrar dene.', []]);
ok('başka oyuncu etkilenmez', (await iste('diger', 'son@ornek.com')).slice(0, 2), [true, '']);
console.log('TOPLAM', T, 'HATA', H); process.exit(H ? 1 : 0);
