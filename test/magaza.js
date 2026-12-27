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
  await shot('lobi');
  try {   // Kendi Kahvehanen: masa kur → bekleme masası → davet paneli
    const bas = async (t, dy = 0) => { const el = (typeof t === 'string' ? page.getByText(t, { exact: true }) : page.getByText(t)).last(); if (!(await el.count())) return false; const bb = await el.boundingBox(); if (!bb) return false; await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2 + dy); return true; };
    await page.evaluate(() => window.__R.setScreen('online')); await page.waitForTimeout(5000);   // online hesabı oluşsun (giriş)
    await page.evaluate(() => { window.__R.L.MODE.offline = false; window.__R.setScreen('lobby'); }); await page.waitForTimeout(2500);
    if (await bas(/Arkadaşlar$/)) { await page.waitForTimeout(3000); await shot('arkadaslar');
      await page.keyboard.press('Escape').catch(() => {}); await bas('✕'); await page.waitForTimeout(800); }
    if (await bas('Kendi Kahvehanen', -40)) { await page.waitForTimeout(1500); await shot('kahve_panel');
      if (await bas('Masa Kur')) { await page.waitForTimeout(1200); await shot('kahve_kur');
        if (await bas('Kahvehaneni Kur')) { await page.waitForTimeout(1200); await shot('kahve_kur_sonra'); await page.waitForTimeout(6000); await shot('bekleme_masasi');
          if (await bas('DAVET ET')) { await page.waitForTimeout(3500); await shot('davet_arkadas');
            if (await bas('Lobidekiler')) { await page.waitForTimeout(3500); await shot('davet_lobi'); }
            await bas('✕'); await page.waitForTimeout(800); }
          await bas(/KAPAT|AYRIL/); await page.waitForTimeout(2500); } } }
    await page.evaluate(() => { window.__R.L.MODE.offline = false; window.__R.setScreen('lobby'); }); await page.waitForTimeout(1500);
  } catch (e) { console.log('kahvehane', e.message); }
  try {   // liderlik tablosu (çevrimiçi lobi)
    await page.evaluate(() => window.__R.setScreen('online')); await page.waitForTimeout(6000);
    const lb = page.getByText('Liderlik Tablosu', { exact: true }).first();
    if (await lb.count()) { await lb.click().catch(() => {}); await page.waitForTimeout(4000); await shot('liderlik_cip');
      const sv = page.getByText('SEVİYE', { exact: true }).first(); if (await sv.count()) { await sv.click().catch(() => {}); await page.waitForTimeout(3500); await shot('liderlik_seviye'); } }
    await page.evaluate(() => { window.__R.L.MODE.offline = false; window.__R.setScreen('lobby'); }); await page.waitForTimeout(1500);
  } catch (e) { console.log('liderlik', e.message); }
  { const a = page.getByText('Ayarlar', { exact: true }).first(); if (await a.count()) { await a.click().catch(() => {}); await page.waitForTimeout(1200); await shot('ayarlar');
      const h = page.getByText('🐞 Hata / Öneri Bildir', { exact: true }).first(); if (await h.count()) { await h.click().catch(() => {}); await page.waitForTimeout(900); await shot('hata_oneri'); const v = page.getByText('Vazgeç', { exact: true }).last(); if (await v.count()) await v.click().catch(() => {}); }
      const t = page.getByText('Tamam', { exact: true }).last(); if (await t.count()) await t.click().catch(() => {}); await page.waitForTimeout(600); } }
  { const b = page.getByText(/^Günlük Hediye/).first(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(1000); await shot('gunluk'); const k = page.getByText('Kapat', { exact: true }).last(); if (await k.count()) await k.click().catch(() => {}); await page.waitForTimeout(600); } }
  // ---- ceza eğitimleri: gerçek masada 7 ders (hamleler oyun motoruyla yapılır) ----
  { const fs = require('fs'); const rap = []; const var_ = async (t) => (await page.getByText(t, { exact: false }).count()) > 0;
    const tik = async (t) => { const b = page.getByText(t, { exact: true }).last(); if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(900); return true; } return false; };
    const ev = (f, a) => page.evaluate(f, a);
    const R = `const GM = window.__R.GM, g = GM.getG(), P = g.players[0], s = P.slots; const find = (c, n) => s.findIndex(t => t && t.c === c && t.n === n); if (window.__hata) return;`;
    await tik('Ceza Eğitimleri'); await page.waitForTimeout(800); await shot('ders1_bas');
    rap.push('1. ders açıldı: ' + (await var_('desteye dokunup')));
    await ev(new Function(R + `GM.hDraw('deck'); GM.H.render();`)); await page.waitForTimeout(1200); await shot('ders1_cekti');
    // büyük duyurular: her mod tek tek
    const DUYURULAR = [
      ['ceza', "g.players[2].name + ' CEZA YEDİ', 'Her taş ceza (9×10) · +90', 'bad', { i: 2 }"],
      ['islek', "g.players[1].name + ' İŞLEK TAŞ ATTI', '+101 ceza', 'bad', { i: 1 }"],
      ['islek_okey', "g.players[3].name + ' İŞLEK TAŞ ATTI', 'Okey · +101 ceza', 'bad', { i: 3 }"],
      ['yanlis_acma', "g.players[0].name + ' ELİNİ YANLIŞ AÇTI', '+101 ceza', 'bad', { i: 0 }"],
      ['rekor', "g.players[1].name + ' REKOR KIRDI!', '161 puan · −202', 'rekor', { i: 1 }"],
      ['odul', "g.players[0].name + ' ÖDÜL ALDI', 'Rekor ödülü · −101', 'gold', { i: 0 }"],
      ['elden', "g.players[2].name + ' ELDEN BİTTİ!', 'Puanlar ×2', 'gold', { i: 2 }"],
      ['okey_elden', "g.players[0].name + ' OKEYLE ELDEN BİTTİ!', 'Puanlar ×4', 'gold', { i: 0 }"],
      ['okey_bitti', "g.players[3].name + ' OKEY ATARAK BİTTİ!', 'Puanlar ×2', 'gold', { i: 3 }"],
      ['cift_bitti', "g.players[1].name + ' ÇİFTLE BİTTİ!', 'Rakiplerin puanı ×2', 'gold', { i: 1 }"],
    ];
    for (const [ad, arg] of DUYURULAR) {
      await ev(new Function(R + `const e = g.cfg.egitim; g.cfg.egitim = false; GM.H.banner(${arg}); g.cfg.egitim = e;`));
      await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${String(++n).padStart(3, '0')}_duyuru_${ad}.png` });
      await page.waitForTimeout(1700);
    }
    // rakip taş hareketi: sağdaki taş atar (süzülür), karşıdaki desteden çeker
    await ev(new Function(R + `const Q = g.players[1]; const t = Q.hand[0]; Q.hand.splice(0, 1); Q.discards.push(t); GM.H.render();`)); await page.waitForTimeout(120); await page.screenshot({ path: `${OUT}/${String(++n).padStart(3, '0')}_ucan_atis.png` }); fs.writeFileSync(OUT + '/ucan_dbg.txt', String(await page.evaluate(() => window.__ucanDbg && window.__ucanDbg())));
    await page.waitForTimeout(900); await shot('ucan_atis_bitti');
    await ev(new Function(R + `const Q = g.players[2]; Q.hand.push(g.deck.pop()); g.turn = 2; g.phase = 'discard'; GM.H.render();`)); await page.waitForTimeout(120); await page.screenshot({ path: `${OUT}/${String(++n).padStart(3, '0')}_ucan_cekis.png` }); fs.appendFileSync(OUT + '/ucan_dbg.txt', '\n' + String(await page.evaluate(() => window.__ucanDbg && window.__ucanDbg())));
    await ev(new Function(R + `g.turn = 0; g.phase = 'discard'; GM.H.render();`)); await page.waitForTimeout(600);
    await ev(new Function(R + `GM.hMove(find(3, 6), 20); GM.H.render();`)); await page.waitForTimeout(1200);
    await ev(new Function(R + `GM.hOpen('seri', true); GM.H.render();`)); await page.waitForTimeout(1800); await shot('ders1_son');
    rap.push('rekor −101 anlatıldı: ' + (await var_('Rekor! 155')));
    const dersler = [
      ['ders2', R + `GM.hDiscard(s[find(0, 7)].id);`, '+70', 4500],
      ['ders3', R + `GM.hDiscard(s[find(2, 5)].id);`, '50 ceza', 4500],
      ['ders4', R + `GM.hOpen('seri', true); GM.H.render(); setTimeout(() => { const t = GM.getG().players[0].slots.find(Boolean); GM.hDiscard(t.id); }, 1500);`, '+101 ceza', 6500],
      ['ders5', R + `GM.announceGost(0); GM.H.render(); setTimeout(() => { const G2 = window.__R.GM; G2.hDraw('side'); const ss = G2.getG().players[0].slots; G2.hMove(ss.findIndex(t => t && t.c === 3 && t.n === 12), 13); G2.H.render(); setTimeout(() => { G2.hOpen('cift', true); G2.H.render(); }, 1500); }, 1500);`, 'ceza yazılmadı', 5000],
    ];
    for (const [ad, kod, bek, ms] of dersler) {
      if (!(await tik('Sonraki ders ›'))) { rap.push(ad + ': önceki ders bitmedi'); break; } await page.waitForTimeout(800); await shot(ad + '_bas');
      await ev(new Function(kod)); await page.waitForTimeout(ms); await shot(ad + '_son');
      rap.push(ad + ' sonuç görüldü (' + bek + '): ' + (await var_(bek)));
    }
    await tik('Eğitimi bitir'); rap.push('eğitim bitti, lobiye dönüldü: ' + (await var_('Hemen Oyna')));
    fs.writeFileSync(OUT + '/egitim_test.txt', rap.join('\n'));
  }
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
    const cfg = { mode: g >= 1 ? 'katlamali' : 'klasik', team: g === 2, cipli: g === 1, hands: 2, hard: false,
      pen: Object.fromEntries(PENS.map(p => [p, g !== 0 || (p !== 'herTas' && p !== 'okeyCal')])) };
    if (g === 2) { const l = page.getByText('Lobiye Dön', { exact: true }).last(); if (await l.count()) { await l.click().catch(() => {}); await page.waitForTimeout(1200); } }
    await page.evaluate(c => window.__R.play(c), cfg); await page.waitForTimeout(g === 2 ? 900 : 1500);
    await shot(`oyun${g}_basla`);
    if (g === 2) { await page.waitForTimeout(3600); await shot('oyun2_sonra'); }
    if (g === 0) for (const cat of [null, 'Kalıcı']) {
      const h = page.getByText('Hediye').first(); if (await h.count()) { await h.click().catch(() => {}); await page.waitForTimeout(900);
        if (cat) { const c = page.getByText(cat, { exact: true }).first(); if (await c.count()) { await c.click().catch(() => {}); await page.waitForTimeout(700); } }
        await shot('hediye' + (cat ? '_kalici' : '')); const k = page.getByText('Kapat', { exact: true }).last(); if (await k.count()) await k.click().catch(() => {}); await page.waitForTimeout(600); }
    }
    for (let i = 0; i < 160; i++) {
      await page.evaluate(STEP, 1000 + g * 977 + i * 13).catch(() => 'hata');
      if (g === 2 && i === 1) {   // seri perlerin alt alta dizilişi (örnek perler)
        await page.evaluate(() => {
          const G = window.__R.GM.getG(); let id = 90000;
          const per = (o, c, a, b) => { const it = []; for (let n = a; n <= b; n++) { const t = { id: id++, c, n }; it.push({ t, c, n, by: o }); } G.table.push({ id: G.meldSeq++, owner: o, kind: 'series', type: 'run', items: it, ornek: true }); };
          per(0, 0, 3, 6); per(0, 2, 9, 12); per(1, 1, 5, 8); per(1, 3, 10, 13); per(1, 0, 1, 3); per(2, 2, 4, 7); per(3, 3, 2, 5); per(3, 1, 9, 11);
        });
        await page.waitForTimeout(2500); await shot('seri_dizilim');
        await page.evaluate(() => { const G = window.__R.GM.getG(); G.table = G.table.filter(m => !m.ornek); });
      }
      if (g === 0 && i === 1) {   // Cezalarım / Ödüllerim penceresi
        const b = page.getByText(/^Cezalarım/).first();
        if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(900); await shot('cezalarim'); const k = page.getByText('Kapat', { exact: true }).last(); await k.click().catch(() => {}); await page.waitForTimeout(500); }
      }
      if (g === 0 && i === 2) {   // sıra göstergesi: botun sırası; sıra bende: süre şeridi ve parlayan ıstaka
        const T = () => page.evaluate(() => { const G = window.__R.GM.getG(); return G.phase === 'over' ? -1 : G.turn; });
        for (let w = 0; w < 40 && (await T()) === 0; w++) await page.waitForTimeout(100);
        await page.waitForTimeout(250); await shot('sira_bot');
        await page.getByText('Yazboz', { exact: true }).first().click().catch(() => {});   // pencere açıkken sıra bana gelsin
        for (let w = 0; w < 200 && (await T()) !== 0; w++) await page.waitForTimeout(60);
        await page.waitForTimeout(450); await shot('sira_sende');
        await page.getByText('Kapat', { exact: true }).last().click().catch(() => {}); await page.waitForTimeout(400);
      }
      const st = await page.evaluate(() => { const G = window.__R.GM.getG(); return { over: G.phase === 'over', op: G.players.filter(p => p.opened).length, me: G.players[0].opened, t: G.turn, ph: G.phase }; });
      if (!st.over && st.t === 0 && st.ph === 'draw' && (st.op >= 2 || i % 20 === 0)) await shot(`oyun${g}_${String(i).padStart(3, '0')}_acan${st.op}${st.me ? '_ben' : ''}`);
      if (st.over) {
        await page.getByText(/^(Sonraki El|Sonucu Gör)/).first().waitFor({ timeout: 6000 }).catch(() => {});
        await shot(`oyun${g}_el_sonu`);
        const b = page.getByText(/^(Sonraki El|Sonucu Gör)/).first(); if (await b.count()) await b.click().catch(() => {});
        await page.waitForTimeout(1200);
        if (await page.getByText(/Tekrar|Lobiye|Masadan/).count()) { await shot(`oyun${g}_sonuc`); const y = page.getByText('Yazboz', { exact: true }).last(); if (await y.count()) { await y.click().catch(() => {}); await page.waitForTimeout(900); await shot(`oyun${g}_yazboz`); const k = page.getByText('Kapat', { exact: true }).last(); if (await k.count()) await k.click().catch(() => {}); await page.waitForTimeout(500); } break; }
      }
      await page.waitForTimeout(300);
    }
  }
  await browser.close();
  console.log('çekilen resim:', n);
})();
