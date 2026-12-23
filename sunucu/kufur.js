// Küfür süzgeci (sohbet, mesaj, isim). Aynı desenler ve kurallar veritabanında da var (supabase/migrations/004: kufur_temizle, kufur_var);
// ikisinin aynı sonucu verdiğini test/kufur.js denetler. Amaç: açık küfrü yakalamak, masum kelimeye dokunmamak
// ("eksiktir", "sıkıldım", "götür", "yaramaz" serbest). Desenler sadeleştirilmiş kelimeye uygulanır: küçük harf, rakamla
// yazılan harfler geri çevrilmiş, noktalama atılmış, 3 ve üstü tekrar teke inmiş.
const KUFUR = [
  '^s+i+k+(tir|tır|tur)[a-zçğıöşü]*$', '^h?a?[sz]*s+i+k+tir[a-zçğıöşü]*$',
  '^s+i+k+(er|ey|iyo|iyim|ic(em|ez)|ice[mz]|ece[gğkmz]|em|en|ene|ik|im|imi|ime|imde|ini|ine|iş|iser|isel|işiyo|ti[gğkmr]|tim|tin|tiler|miş|mek|me|se[mnk]|e)[a-zçğıöşü]*$',
  '^s+i+k+[ei]?$', '^si?kti?r(git|lan)?$', '(sikeyim|sikerim|sikiyim|sikicem|sikecem|sikerler|dalyarak|motherfuck)',
  '^(amk|amq|aq|amk[a-zçğıöşü]*)$', '^am[ıi]nako[a-zçğıöşü]*$', '^amın[aı]$', '^am[cç][ıiuü][kgğ][a-zçğıöşü]*$',
  '(orospu|orosbu|oruspu|orusbu)', '^o[çc](lar|ları|sun)?$', '^pi[çc](ler|lik|in|i|e|sin|siniz|leri|lerin|kurusu)?$',
  '^göt(ü|ün|ünü|üne|ünden|ünüze|ten|ler|lek|lük|oş|veren)?$', '^got(unu|une|lek|os|veren)$', '^g[öo]tveren[a-zçğıöşü]*$',
  '^yar+a[kğg][a-zçğıöşü]*$', '^yarram[a-zçğıöşü]*$', '^ta[şs]+a[kğg](ı|i|ım|im|ını|ini|lar|lar[ıi]|l[ıi]|s[ıi]z)?$',
  '^(ibne|ipne|gavat|kavat|pezeven[kg]|kahpe|kahbe|kaltak|s[üu]rt[üu]k|fahi[şs]e|yav[şs]ak|kanc[ıi]k|o[ğg]lanc[ıi]|[şs]erefsiz|domal)[a-zçğıöşü]*$',
  '^pu[şs]t(lar|luk|un|u)?$', '^bok(u|un|unu|una|lu|tan|yiyen|yeme|ye)?$', '^s[ıi][çc](ar[ıi]m|ay[ıi]m|t[ıi][mnkr]?)$',
  '^(fuck|fck|bitch|asshole|dickhead|pussy|cunt|nigger|nigga|faggot)[a-zçğıöşü]*$', '^fuk(yu|u)?$',
];
const KUFUR_MASUM = '^(sikke|siklet|siklon|sikayet|sikinti|sikil|sikis[tiı]|sikisik)';
const KUFUR_R = KUFUR.map(x => new RegExp(x)), KUFUR_MASUM_R = new RegExp(KUFUR_MASUM);
const KUFUR_RAKAM = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
function kufurSade(k) {
  let s = String(k).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
  if (/[a-zçğıöşü]/.test(s)) s = s.replace(/[013457@$]/g, c => KUFUR_RAKAM[c]);
  return s.replace(/[^a-zçğıöşü]/g, '').replace(/(.)\1{2,}/g, '$1');
}
const kufurMu = s => !!s && !KUFUR_MASUM_R.test(s) && KUFUR_R.some(r => r.test(s));
// yazıdaki küfürlü kelimeleri yıldızlar
function kufurTemizle(metin) {
  const p = String(metin).match(/\s+|\S+/g) || [], kel = [], boz = new Set();
  p.forEach((x, i) => { if (/\S/.test(x)) kel.push(i); });
  const s = kel.map(i => kufurSade(p[i]));
  kel.forEach((i, n) => {
    if (kufurMu(s[n]) || p[i].split(/[.,;:!?/_-]+/).some(y => y.length > 2 && kufurMu(kufurSade(y)))) boz.add(i);
    if (n + 1 < kel.length && /^am[ıi]n[aıi]$/.test(s[n]) && /^(ko[dyi]|s+i+k)/.test(s[n + 1])) { boz.add(i); boz.add(kel[n + 1]); }   // "amina koyim"
  });
  for (let n = 0; n < kel.length;) {   // "s i k t i r" gibi harf harf yazılan
    let m = n; while (m < kel.length && s[m].length === 1) m++;
    if (m - n >= 3 && kufurMu(kufurSade(s.slice(n, m).join('')))) for (let q = n; q < m; q++) boz.add(kel[q]);
    n = Math.max(m, n + 1);
  }
  for (const i of boz) p[i] = '*'.repeat(Math.min(8, p[i].length));
  return p.join('');
}
// isim için: yıldızlanacak bir şey var mı ya da boşluksuz okununca küfür mü
const kufurVar = metin => kufurTemizle(metin) !== String(metin) || kufurMu(kufurSade(String(metin).replace(/[\s._-]+/g, '')));
if (typeof module !== 'undefined' && module.exports) module.exports = { KUFUR, KUFUR_MASUM, kufurTemizle, kufurVar, kufurSade };
