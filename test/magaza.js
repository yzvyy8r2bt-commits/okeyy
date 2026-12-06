// Mağaza resimleri: oyunu App Store 6.9" yatay boyutunda (956x440 @3x = 2868x1320) açar,
// lobi, salon, masa aç ve oyun anlarından ekran görüntüsü alır.
// Kullanım: node test/magaza.js http://localhost:8080 magaza
const { chromium } = require('playwright');
const fs = require('fs');
const URL = process.argv[2] || 'http://localhost:8080', OUT = process.argv[3] || 'magaza';
fs.mkdirSync(OUT, { recursive: true });
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];
// insan koltuğu: elini açmaya çalışır, açamazsa düşük taş atar
const STEP = (seed) => {
  const GM = window.__R.GM, G = GM.getG(); if (!G || G.turn !== 0 || G.phase === 'over') return 'bekle';
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const P = G.players[0], hand = () => P.slots.filter(Boolean);
  if (G.phase === 'draw') { GM.hDraw('deck'); return 'çekti'; }
  const k = P.opened ? (P.openKind === 'cift' ? 'cift' : 'seri') : (R() < 0.5 ? 'seri' : 'cift');
  GM.hArrange(k);
  if (!P.opened) GM.hOpen(k, false); else { if (k === 'cift') GM.hProcessPairs(); else GM.hLay(); GM.hProcessAll(); }
  if (P.sideTile && !P.sideUsed) GM.hReturnSide();
  if (G.phase === 'draw') GM.hDraw('deck');
  GM.hArrange(P.opened && P.openKind === 'cift' ? 'cift' : 'seri');
  for (let i = 0; i < 4 && G.turn === 0 && G.phase === 'discard'; i++) {
    const h = hand().filter(t => !t.wild).sort((a, b) => a.n - b.n); if (h.length) GM.hDiscard(h[0].id);
  }
  GM.H.render();
  return 'oynadı';
};
(async () => {
  const browser = await chromium.launch();
  const [VW, VH] = (process.env.BOYUT || '956x440').split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: VW || 956, height: VH || 440 }, deviceScaleFactor: 3, hasTouch: true });
  const errs = []; page.on('pageerror', e => errs.push(String(e && e.stack || e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); process.on('exit', () => require('fs').writeFileSync(OUT + '/hatalar.txt', errs.join('\n---\n')));
  await page.goto(URL);
  await page.waitForFunction(() => window.__R, null, { timeout: 45000 });
  let n = 0;
  const shot = async (tag) => { await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${String(++n).padStart(3, '0')}_${tag}.png` }); };
  await page.waitForTimeout(400); await shot('acilis');
  await page.evaluate(() => window.__R.skip()); await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__R.L.MODE.offline = false; window.__R.setScreen('lobby'); }); await page.waitForTimeout(1200);
  // ---- zorunlu eğitim: ekran resimleri + kilit/ilerleme denemesi ----
  { const fs = require('fs'); const rap = []; const var_ = async (t) => (await page.getByText(t, { exact: false }).count()) > 0;
    const tik = async (t, ex = true) => { const b = page.getByText(t, { exact: ex }).last(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(700); return true; } return false; };
    await shot('egitim_liste');
    rap.push('ilk girişte eğitim açıldı: ' + (await var_('Hoş geldin evlat')));
    await tik('Sonra devam ederim');
    await tik('Hemen Oyna');
    rap.push('eğitim bitmeden Hemen Oyna → eğitim geri açıldı: ' + (await var_('Hoş geldin evlat')));
    await tik('Rekorlu'); await shot('egitim_ders1');
    await tik('Devam'); await shot('egitim_sec');
    await tik('İndir'); rap.push('taş seçmeden İndir pasif (ilerlemedi): ' + (await var_('151 ile 160')));
    // eldeki taşlar ıstakanın son satırında: aynı sayıdan en alttakini seç
    const tas = async (n) => { const b = page.getByText(n, { exact: true }).last(); await b.click().catch(() => {}); await page.waitForTimeout(250); };
    for (const n of ['10', '11', '12']) await tas(n);
    await tik('İndir'); rap.push('yanlış per (173) yakalandı: ' + (await var_('161 ve üstü'))); await shot('egitim_yanlis');
    for (const n of ['10', '11', '12']) await tas(n);   // seçimi kaldır
    for (const n of ['4', '5', '6']) await tas(n);
    await tik('İndir'); rap.push('doğru per (155) kabul edildi: ' + (await var_('Aferin'))); await shot('egitim_dogru');
    await tik('Devam');
    await tik('−101'); rap.push('yanlış şık yakalandı: ' + (await var_('Olmadı evlat')));
    await tik('−202'); rap.push('doğru şık kabul edildi: ' + (await var_('Doğru!')));
    await tik('Devam'); await tik('−101'); await tik('Devam'); await tik('−202'); await tik('Devam');
    await tik("Mehmet'e geçti", false); await tik('Devam'); await shot('egitim_ders_sonu');
    await tik('Dersi bitir ✓');
    rap.push('1. ders bitti, listede işaretli: ' + (await var_('✓')));
    await tik('Yandan açma'); await tik('Devam');   // 2. derse başla, yarıda bırak
    // sayfayı yenile: ilerleme korunmalı
    await page.reload(); await page.waitForFunction(() => window.__R, null, { timeout: 45000 });
    await page.evaluate(() => window.__R.skip()); await page.waitForTimeout(1200);
    await page.evaluate(() => { window.__R.L.MODE.offline = false; window.__R.setScreen('lobby'); }); await page.waitForTimeout(1500);
    rap.push('yeniden açınca eğitim yine zorunlu: ' + (await var_('Hoş geldin evlat') || await var_('kırmızı 7')));
    rap.push('kaldığı yer korundu (2. dersin 2. adımı): ' + (await var_('kırmızı 7')));
    await tik('‹ Dersler'); rap.push('biten ders yeniden açınca da işaretli: ' + (await var_('✓')));
    await tik('Sonra devam ederim'); await tik('Masalara bak', false); await tik('Masa Aç'); rap.push('eğitim bitmeden Masa Aç kilitli: ' + (await var_('Hoş geldin evlat') || await var_('kırmızı 7'))); await shot('kilit');
    await tik('‹ Dersler'); await tik('Sonra devam ederim'); const otur = page.getByText('OTUR', { exact: true }).first(); if (await otur.count()) { await otur.click().catch(() => {}); await page.waitForTimeout(700); } rap.push('eğitim bitmeden OTUR kilitli: ' + (await var_('Hoş geldin evlat') || await var_('kırmızı 7')));
    // ---- final sınavı: 2 yanlışla kalmalı, sonra hepsi doğruyla geçmeli ----
    const sinavaGir = async () => { await page.evaluate(() => { const w = window.__R.L.wallet(); w.egt = { bitti: ['rekor', 'yandan', 'hertas', 'okey', 'gosterge', 'yardim', 'katla'], ders: null, adim: 0 }; window.__R.setScreen('login'); }); await page.waitForTimeout(400); await page.evaluate(() => window.__R.setScreen('lobby')); await page.waitForTimeout(1200); await tik('FİNAL SINAVI'); };
    const sinav = async (hata) => {
      for (const n of ['3', '4', '5']) await tas(n); await tik('İndir'); await tik('Devam');
      if (hata) await tik('+80'); await tik('+160'); await tik('Devam');
      if (hata) await tik('DESTE (ÇEK)'); await page.getByText('7', { exact: true }).last().click({ delay: 900 }).catch(() => {}); await page.waitForTimeout(600); await tik('Devam');
      await tik('126'); await tik('Devam'); await tik('+101'); await tik('Devam'); await tik('+60'); await tik('Devam'); await tik('Ben hesaplarım'); await tik('Sınavı bitir');
    };
    await sinavaGir(); await shot('sinav'); await sinav(true); await shot('sinav_kaldi');
    rap.push('2 yanlışla sınavdan kaldı: ' + (await var_('Biraz daha çalışalım')));
    rap.push('kalınca kilit sürüyor: ' + !(await page.evaluate(() => window.__R.L.wallet().egitim)));
    rap.push('yanlış konuların dersleri yeniden açıldı: ' + (await page.evaluate(() => JSON.stringify(window.__R.L.wallet().egt.bitti))));
    await sinavaGir(); await sinav(false); await shot('sinav_gecti');
    rap.push('hepsi doğruyla geçti: ' + (await var_('Eğitim tamamlandı')));
    rap.push('kilit kalktı (kalıcı): ' + (await page.evaluate(() => window.__R.L.wallet().egitim)));
    await tik('Oyuna Başla'); rap.push('Oyuna Başla lobiye döndü: ' + !(await var_('Eğitim tamamlandı')));
    await shot('egitim_devam');
    fs.writeFileSync(OUT + '/egitim_test.txt', rap.join('\n'));
    await page.evaluate(() => { window.__R.egitimGec(); window.__R.L.saveWallet(); window.__R.setScreen('login'); }); await page.waitForTimeout(600);
    await page.evaluate(() => window.__R.setScreen('lobby')); await page.waitForTimeout(1200);
  }
  await shot('lobi');
  { const p = page.getByText(/^Seviye \d+$/).first(); if (await p.count()) { await p.click().catch(() => {}); await page.waitForTimeout(900); const g = page.getByText('Görevler', { exact: true }).first(); if (await g.count()) { await g.click().catch(() => {}); await page.waitForTimeout(1200); } await shot('gorevler'); const k = page.getByText('Kapat', { exact: true }).last(); if (await k.count()) await k.click().catch(() => {}); await page.waitForTimeout(600); } }
  { const b = page.getByText('+', { exact: true }).first(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(1200); await shot('magaza'); const k = page.getByText('Kapat', { exact: true }).last(); if (await k.count()) await k.click().catch(() => {}); await page.waitForTimeout(600); } }
  for (const t of ['Müdavim', 'Masalara bak']) { const b = page.getByText(t).first(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(900); } }
  await shot('salon');
  for (const [btn, tag] of [['Masa Aç', 'masa_ac'], ['Masa Filtrele', 'filtre'], ['Ceza Modları Bilgisi', 'ceza_bilgi']]) {
    const b = page.getByText(btn).first();
    if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(900); await shot(tag); await page.keyboard.press('Escape'); }
    const kapat = page.getByText(/^(Masaları Göster.*|Vazgeç|Kapat|Tamam)$/).first(); if (await kapat.count()) await kapat.click().catch(() => {});
    await page.waitForTimeout(500);
  }
  for (let g = 0; g < 3; g++) {
    const cfg = { mode: g === 1 ? 'katlamali' : 'klasik', team: g === 2, hands: 2, hard: false,
      pen: Object.fromEntries(PENS.map(p => [p, true])) };
    await page.evaluate(c => window.__R.play(c), cfg); await page.waitForTimeout(1500);
    await shot(`oyun${g}_basla`);
    if (g === 0) for (const cat of [null, 'Kalıcı']) {
      const h = page.getByText('Hediye').first(); if (await h.count()) { await h.click().catch(() => {}); await page.waitForTimeout(900);
        if (cat) { const c = page.getByText(cat, { exact: true }).first(); if (await c.count()) { await c.click().catch(() => {}); await page.waitForTimeout(700); } }
        await shot('hediye' + (cat ? '_kalici' : '')); const k = page.getByText('Kapat', { exact: true }).last(); if (await k.count()) await k.click().catch(() => {}); await page.waitForTimeout(600); }
    }
    for (let i = 0; i < 160; i++) {
      await page.evaluate(STEP, 1000 + g * 977 + i * 13).catch(() => 'hata');
      const st = await page.evaluate(() => { const G = window.__R.GM.getG(); return { over: G.phase === 'over', op: G.players.filter(p => p.opened).length, me: G.players[0].opened, t: G.turn, ph: G.phase }; });
      if (!st.over && st.t === 0 && st.ph === 'draw' && (st.op >= 2 || i % 20 === 0)) await shot(`oyun${g}_${String(i).padStart(3, '0')}_acan${st.op}${st.me ? '_ben' : ''}`);
      if (st.over) {
        await shot(`oyun${g}_el_sonu`);
        const b = page.getByText(/^(Sonraki El|Sonucu Gör)/).first(); if (await b.count()) await b.click().catch(() => {});
        await page.waitForTimeout(1200);
        if (await page.getByText(/Tekrar|Lobiye|Masadan/).count()) { await shot(`oyun${g}_sonuc`); break; }
      }
      await page.waitForTimeout(300);
    }
  }
  await browser.close();
  console.log('çekilen resim:', n);
})();
