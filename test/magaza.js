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
  // ---- ilk açılış eğitimi: baştan sona oynanır ----
  { const fs = require('fs'); const rap = []; const var_ = async (t) => (await page.getByText(t, { exact: false }).count()) > 0;
    const tik = async (t, ex = true) => { const b = page.getByText(t, { exact: ex }).last(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(700); return true; } return false; };
    rap.push('ilk girişte kendiliğinden açılmadı: ' + !(await var_('Hoş geldin evlat')));
    await shot('lobi_egitim_dugmesi'); await tik('Ceza Eğitimleri');
    rap.push('Ceza Eğitimleri düğmesiyle açıldı: ' + (await var_('Hoş geldin evlat')));
    const cek = ['egitim_selam', 'egitim_cek', 'egitim_indir', 'egitim_rekor', 'egitim_at', 'egitim_yandan'];
    for (let k = 0; k < 30; k++) {
      if (k < cek.length) await shot(cek[k]); else if (k === 12) await shot('egitim_gosterge');
      if (await var_('DOKUN, ÇEK')) { await tik('DOKUN, ÇEK'); await page.waitForTimeout(800); continue; }
      if (await var_("Kırmızı 7'yi at")) { await tik('7'); continue; }
      if (await var_("Mavi 5'i at")) { await tik('5'); continue; }
      if (await var_('basılı tut')) { await page.getByText('4', { exact: true }).last().click({ delay: 800 }).catch(() => {}); await page.waitForTimeout(700); continue; }
      if (await tik('İndir') || await tik('Aç')) continue;
      if (await var_('Hadi oyuna!')) { await shot('egitim_son'); await tik('Hadi oyuna!'); break; }
      if (!(await tik('Devam'))) { rap.push('takıldı: adım ' + k); break; }
    }
    rap.push('eğitim bitti, lobiye dönüldü: ' + !(await var_('Hadi oyuna!')));
    rap.push('bitti bilgisi kaydedildi: ' + (await page.evaluate(() => window.__R.L.wallet().egitim)));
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
