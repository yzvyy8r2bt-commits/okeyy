// 19, 26, 27, 29, 31, 33: uygulama tarafı (web derlemesi + sahte sunucu)
import { ac, kapat, oyunuYap, masaYap, sayac, BOY } from './h.mjs';
const S = sayac(), bek = ms => new Promise(r => setTimeout(r, ms)); const sec = process.argv.slice(2), v = a => !sec.length || sec.includes(a);
const ben = o => ({ id: 'ben', ad: 'ismail', cip: 125000, xp: 1450, oyun: 63, galibiyet: 19, isim_hakki: 1, kahvehane_hakki: 2, hediye_gun: null, hediye_seri: 0, oyun_sure: 1500, pt_got: 1, foto: null, online_test: true, ...o });
const yeniOyuncu = o => ben({ koruma_odul: null, seviye_odul: 5, hediye: null, ...o });
const bagsiz = ad => ad === 'rpc/hesap_durumu' ? { eposta: null, dogrulandi: false, apple: false } : null;
if (v('odul')) {
  console.log('Birikmiş seviye ödülü'); let kez = 0;
  const p = await ac('and_kucuk', { bekle: 200, S: { me: yeniOyuncu(), yanit: ad => ad === 'rpc/haberlerim' ? { o: kez++ ? [] : [{ tur: 'seviye_birikmis', deger: 12, cip: 77000 }] } : null } });
  await bek(4200); const y = await p.yazi(); S.ok(/Birikmiş ödülün geldi!/.test(y) && /12\. seviyeye kadar/.test(y) && /\+77\.000 çip/.test(y), 'kart çıktı', y.slice(-400)); await p.cek('odul');
  await p.bas('Tamam'); await bek(500); S.ok(!/Birikmiş ödülün/.test(await p.yazi()), 'Tamam deyince kapandı'); S.ok(!p.hatalar.length, 'sayfa hatası yok', p.hatalar); await p.context().close();
}
if (v('koru')) {
  console.log('Hesabını koru hatırlatması');
  const p = await ac('i15', { bekle: 200, S: { me: yeniOyuncu(), yanit: bagsiz } }); await bek(4200); let y = await p.yazi();
  S.ok(/Hesabını koruyalım/.test(y) && /10\.000 çip hediye/.test(y), '5 oyundan fazla oynamış, bağlı değil: çıkar', y.slice(-300)); await p.cek('koru');
  await p.bas('Hesabımı Koru'); await bek(900); y = await p.yazi(); S.ok(/E-posta Bağla/.test(y), '"Hesabımı Koru" doğrudan bağlama penceresini açar', y.slice(-300)); await p.cek('koru2');
  await p.reload(); await p.waitForFunction(() => window.__R); await p.evaluate(() => { window.__R.egitimGec(); window.__R.skip(); }); await bek(5000); S.ok(!/Hesabını koruyalım/.test(await p.yazi()), 'ikinci açılışta yeniden çıkmaz'); await p.context().close();
  const q = await ac('and_kucuk', { bekle: 200, S: { me: yeniOyuncu({ oyun: 4 }), yanit: bagsiz } }); await bek(4200); S.ok(!/Hesabını koruyalım/.test(await q.yazi()), '4 oyunda çıkmaz'); await q.context().close();
  const r = await ac('and_kucuk', { bekle: 200, S: { me: yeniOyuncu(), yanit: ad => ad === 'rpc/hesap_durumu' ? { eposta: 'a@b.c', dogrulandi: true, apple: false } : null } }); await bek(4200); S.ok(!/Hesabını koruyalım/.test(await r.yazi()), 'e-postası bağlı olana çıkmaz'); await r.context().close();
}
if (v('hediye')) {
  console.log('Günlük ve kalıcı hediye'); const G = oyunuYap({ dur: g => g.handNo === 1 && g.turnNo > 9 && g.turn === 0 }); G._hediye = { 2: { ad: 'Damatlık', p: 1e6, tur: 'kalici' }, 3: { ad: 'Kupa', p: 50000, tur: 'gun' } };
  const m = masaYap(G); const p = await ac('and_kucuk', { bekle: 200, S: { me: yeniOyuncu({ cip: 3200000, oyun: 2 }), masa: m, canliUrl: 'wss://okey-canli.onrender.com', canliCevap: o => o.t === 'hediye_gonder' ? { cip: 2200000 } : {} } }); await bek(5200);
  await p.bas('Hediye', { n: 0 }); await bek(500); let y = await p.yazi(); S.ok(/Günlük/.test(y) && /Kalıcı/.test(y), 'sekmeler açık', y.slice(0, 500)); await p.cek('hed1');
  await p.bas('Kalıcı'); await bek(500); await p.cek('hed2'); await p.bas('Lüks Yat'); await bek(500); y = await p.yazi(); S.ok(/1\.000\.000 çipin gidecek/.test(y) && /Evet, gönder/.test(y), 'göndermeden önce soruyor', y.slice(0, 500)); await p.cek('hed3');
  S.ok(!(p.S.canliIs || []).some(o => o.t === 'hediye_gonder'), 'sorarken gitmedi'); await p.bas('Vazgeç'); await bek(300); S.ok(/Lüks Otomobil/.test(await p.yazi()), 'Vazgeç listeye döner');
  await p.bas('Lüks Yat'); await bek(400); await p.bas('Evet, gönder'); await bek(500); const g = (p.S.canliIs || []).filter(o => o.t === 'hediye_gonder'); S.ok(g.length === 1 && g[0].ad === 'Lüks Yat', 'bir kez gitti', g); S.ok(!p.hatalar.length, 'sayfa hatası yok', p.hatalar);
  await p.cek('hed4'); await p.context().close();
  const q = await ac('and_kucuk', { bekle: 200, S: { me: ben({ cip: 3200000, oyun: 2 }), masa: m } }); await bek(4200); await q.bas('Hediye', { n: 0 }); await bek(500); S.ok(/Kahvehane/.test(await q.yazi()), 'pencere açık');
  S.ok(!/Kalıcı/.test(await q.yazi()), 'sunucu hazır değilken sekmeler gizli'); await q.context().close();
}
if (v('seviye')) {
  console.log('Oyun sonunda seviye ödülü'); const G = oyunuYap({ dur: g => g.handNo === 1 && g.turnNo > 9 && g.turn === 0 }); const m = masaYap(G); let bitti = false, ver = 0;
  const p = await ac('and_kucuk', { bekle: 200, S: { me: yeniOyuncu({ oyun: 2 }), masa: m, yanit: ad => ad === 'rpc/haberlerim' ? { o: bitti && !ver++ ? [{ tur: 'seviye', deger: 13, cip: 13000 }] : [] } : null } }); await bek(5000);
  bitti = true; Object.assign(p.S.masa.bas, { durum: 'bitti', surum: 9, son_tarih: null, sonuc: { toplam: [20, 101, 88, 140], odeme: [13950, 0, 5000, 0], ucret: [1050, 0, 0, 0] } }); await bek(9000);
  const y = await p.yazi(); S.ok(/SEVİYE 13 · Seviye ödülü: \+13\.000 çip/.test(y), 'sonuç penceresinde yazıyor', y.slice(-500)); await p.cek('seviye'); S.ok(!p.hatalar.length, 'sayfa hatası yok', p.hatalar); await p.context().close();
}
if (v('hata')) {
  console.log('Çökme kaydı'); const bil = [];
  const p = await ac('and_kucuk', { bekle: 200, S: { me: yeniOyuncu({ oyun: 2 }), masa: masaYap(oyunuYap({ dur: g => g.handNo === 1 && g.turnNo > 9 && g.turn === 0 })), yanit: (ad, b) => { if (ad === 'rpc/geri_bildirim_gonder') { bil.push(b); return { ok: true, msg: 'x' }; } return null; } } }); await bek(3500);
  await bek(2000); await p.evaluate(() => { const GM = window.__R.GM; window.__eski = GM.getG; GM.getG = () => { throw new Error('deneme hatası'); }; }); await p.bas('Yazboz').catch(() => {}); await bek(1500);
  let y = await p.yazi(); S.ok(/Bir sorun oldu/.test(y) && /Yeniden Dene/.test(y), 'boş ekran yerine açıklama', y.slice(0, 200)); await p.cek('hata'); await bek(700);
  S.ok(bil.length === 1 && bil[0].tur_ === 'hata' && /^\[otomatik\] Ekran hatası, oyun ekranı: /.test(bil[0].metin_), 'yöneticiye bir not gitti', bil); console.log('    not:', bil[0] && bil[0].metin_);
  await p.evaluate(() => { window.__R.GM.getG = window.__eski; }); await p.bas('Yeniden Dene'); await p.waitForFunction(() => window.__R, null, { timeout: 9000 }); await p.evaluate(() => window.__R.skip()); await bek(4000); y = await p.yazi(); S.ok(!/Bir sorun oldu/.test(y) && y.length > 50, 'oyun yeniden açıldı', y.slice(0, 200)); await p.context().close();
}
console.log(S.hata ? 'SORUN ' + S.hata : 'YENİLER SORUNSUZ'); await kapat(); process.exit(S.hata ? 1 : 0);
