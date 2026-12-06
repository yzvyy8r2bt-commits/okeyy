// Test robotu 3: oyunu tarayıcıda farklı telefon boyutlarında açar, insan koltuğunda oynar,
// ekran görüntüsü alır ve taşan / dikey uzayan / ekrandan çıkan yazıları arar.
// Kullanım: node test/ekran.js http://localhost:8080 cikti_klasoru
const { chromium } = require('playwright');
const fs = require('fs');
const URL = process.argv[2] || 'http://localhost:8080', OUT = process.argv[3] || 'ekran';
fs.mkdirSync(OUT, { recursive: true });
const PHONES = [
  ['iphone15', 852, 393], ['iphone_se', 667, 375], ['android_dar', 732, 360], ['android_uzun', 915, 412], ['android_kisa', 640, 360],
];
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];
// sayfada çalışan kontrol: sorunlu öğeleri döndürür
const AUDIT = () => {
  const vw = innerWidth, vh = innerHeight, out = [];
  const els = [...document.querySelectorAll('div,span')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  for (const e of els) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const fs = parseFloat(cs.fontSize) || 12, txt = e.textContent.trim();
    let sc = e.parentElement, inScroll = false;
    while (sc) { const o = getComputedStyle(sc); if (/(auto|scroll)/.test(o.overflowY + o.overflowX)) { inScroll = true; break; } sc = sc.parentElement; }
    if (txt.length >= 4 && r.height > fs * 3.2 && r.width < fs * 2.2) out.push('DİKEY YAZI: "' + txt.slice(0, 30) + '"');
    if (!inScroll && (r.right > vw + 3 || r.left < -3)) out.push('EKRAN DIŞI (yan): "' + txt.slice(0, 30) + '" ' + Math.round(r.left) + '..' + Math.round(r.right) + ' / ' + vw);
    if (!inScroll && (r.bottom > vh + 3 || r.top < -3)) out.push('EKRAN DIŞI (alt/üst): "' + txt.slice(0, 30) + '"');
    if (txt.length >= 3 && e.scrollWidth > e.clientWidth + 2 && cs.overflow !== 'visible') out.push((/ellipsis/.test(cs.textOverflow) ? 'KESİLEN YAZI (…): "' : 'SIĞMAYAN YAZI: "') + txt.slice(0, 30) + '"');
  }
  return [...new Set(out)];
};
// sayfada çalışan insan oyuncu (fuzz.js'teki mantığın sade hâli)
const STEP = (seed) => {
  const GM = window.__R.GM, G = GM.getG(); if (!G || G.turn !== 0 || G.phase === 'over') return 'bekle';
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(R() * a.length)];
  const P = G.players[0], hand = () => P.slots.filter(Boolean);
  if (G.phase === 'draw') { GM.hDraw(R() < 0.25 ? 'side' : 'deck'); return 'çekti'; }
  const k = P.opened ? (P.openKind === 'cift' ? 'cift' : 'seri') : pick(['seri', 'cift']);
  GM.hArrange(k);
  if (!P.opened) GM.hOpen(k, false); else { if (k === 'cift') GM.hProcessPairs(); else GM.hLay(); GM.hProcessAll(); }
  if (P.sideTile && !P.sideUsed) GM.hReturnSide();
  if (G.phase === 'draw') GM.hDraw('deck');
  for (let i = 0; i < 4 && G.turn === 0 && G.phase === 'discard'; i++) { const h = hand(); if (h.length) GM.hDiscard(pick(h).id); }
  GM.H.render();
  return 'oynadı';
};
(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const [nm, w, h] of PHONES) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
    const errs = []; page.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error') errs.push('konsol: ' + m.text().slice(0, 300)); });
    await page.goto(URL);
    try { await page.waitForFunction(() => window.__R, null, { timeout: 45000 }); }
    catch (e) { await page.screenshot({ path: `${OUT}/${nm}_acilmadi.jpg`, type: 'jpeg' }); console.log('AÇILMADI', nm, errs.join('\n')); fs.writeFileSync(`${OUT}/rapor.txt`, 'AÇILMADI\n' + errs.join('\n')); process.exit(1); }
    await page.evaluate(() => window.__R.skip()); await page.waitForTimeout(1500);
    const shot = async (tag) => {
      await page.waitForTimeout(350);
      const f = `${OUT}/${nm}_${tag}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 70 });
      const bad = await page.evaluate(AUDIT); bad.forEach(b => report.push(`${nm} · ${tag} · ${b}`));
    };
    if (nm === PHONES[0][0]) {   // denetimin kendisi çalışıyor mu? bilerek bozuk bir yazı koyup bakılır
      const ok = await page.evaluate((A) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:10px;top:10px;width:9px;font-size:14px'; d.textContent = 'Toplam 0 Bu el ceza'; document.body.appendChild(d); const r = eval('(' + A + ')')(); d.remove(); return r.some(x => x.startsWith('DİKEY')); }, AUDIT.toString());
      console.log('Denetim kendini sınadı:', ok ? 'ÇALIŞIYOR' : 'ÇALIŞMIYOR'); if (!ok) report.push('DENETİM ÇALIŞMIYOR');
    }
    await shot('giris');
    await page.evaluate(() => { window.__R.L.MODE.offline = false; window.__R.setScreen('lobby'); }); await page.waitForTimeout(800);
    await page.evaluate(() => { window.__R.egitimGec(); window.__R.setScreen('login'); }); await page.waitForTimeout(300);
    await page.evaluate(() => window.__R.setScreen('lobby')); await page.waitForTimeout(800);
    await shot('lobi');
    for (const t of ['Müdavim', 'Masalara bak']) { const b = page.getByText(t).first(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(600); } }
    await shot('masalar');
    for (const [btn, tag] of [['Masa Filtrele', 'filtre'], ['Masa Aç', 'masa_ac']]) {
      const b = page.getByText(btn).first();
      if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(700); await shot(tag); await page.keyboard.press('Escape'); }
      const kapat = page.getByText(/^(Masaları Göster.*|Vazgeç|Kapat)$/).first(); if (await kapat.count()) await kapat.click().catch(() => {});
      await page.waitForTimeout(400);
    }
    // oyunlar: farklı modlarda birkaç el oyna
    for (let g = 0; g < 4; g++) {
      const cfg = { mode: g % 2 ? 'katlamali' : 'klasik', team: g >= 2, hands: 4, hard: g === 3,
        pen: Object.fromEntries(PENS.map(p => [p, true])) };
      await page.evaluate(c => window.__R.play(c), cfg); await page.waitForTimeout(1200);
      for (let i = 0; i < 110; i++) {
        const st = await page.evaluate(STEP, 1000 + g * 977 + i * 13).catch(e => 'hata ' + e.message);
        if (i % 12 === 0 || st === 'oynadı' && i % 5 === 0) await shot(`oyun${g}_${String(i).padStart(3, '0')}`);
        const over = await page.evaluate(() => { const G = window.__R.GM.getG(); return G.phase === 'over'; });
        if (over) {
          await shot(`oyun${g}_el_sonu_${i}`);
          const b = page.getByText(/^(Sonraki El|Sonucu Gör)/).first(); if (await b.count()) await b.click().catch(() => {});
          await page.waitForTimeout(900);
          if (await page.getByText(/Tekrar|Lobiye|Masadan/).count()) { await shot(`oyun${g}_sonuc`); break; }
        }
        await page.waitForTimeout(250);
      }
    }
    errs.forEach(e => report.push(`${nm} · JS HATASI · ${e}`));
    await page.close();
  }
  await browser.close();
  const uniq = [...new Set(report)];
  fs.writeFileSync(`${OUT}/rapor.txt`, uniq.join('\n') + '\n');
  console.log(uniq.length ? 'EKRAN SORUNLARI:\n' + uniq.slice(0, 80).join('\n') : 'EKRAN SORUNU BULUNMADI');
})();
