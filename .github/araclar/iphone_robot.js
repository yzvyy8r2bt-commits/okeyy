// YALNIZ SANAL TELEFON DENEMESİ: uygulamanın içinde gezen robot (gerçek uygulamaya girmez; iphone-tur.yml derlemeden önce ekler)
const bek = ms => new Promise(r => setTimeout(r, ms)), R = () => global.__R;
const metin = c => (c === null || c === undefined || typeof c === 'boolean' ? '' : Array.isArray(c) ? c.map(metin).join('') : typeof c === 'object' ? (c.props ? metin(c.props.children) : '') : String(c));
function gez(fn) { for (const r of global.__KOKLER || []) { const k = r.current; if (k) (function g(f) { for (; f; f = f.sibling) { fn(f); if (f.child) g(f.child); } })(k.child); } }
function basan(f) { while (f) { const p = f.memoizedProps; if (p && typeof p.onPress === 'function' && !p.disabled) return p; f = f.return; } return null; }
function bul(y) { const L = []; gez(f => { const p = f.memoizedProps; if (!p || typeof p !== 'object' || p.children === undefined) return; const m = metin(p.children).trim(); if (typeof y === 'string' ? m === y : y.test(m)) L.push(f); }); return L; }
const olay = { nativeEvent: { locationX: 5, locationY: 5, pageX: 5, pageY: 5 }, stopPropagation() {}, preventDefault() {}, persist() {} };
function bas(y) { const L = bul(y); for (let k = L.length - 1; k >= 0; k--) { const p = basan(L[k]); if (p) { try { p.onPress(olay); } catch (e) { console.log('ROBOT hata', String(y), e.message); } return true; } } console.log('ROBOT yok', String(y)); return false; }
function simgeler() { const g = new Set(), L = []; gez(f => { const p = f.memoizedProps; if (p && typeof p.onPress === 'function' && !g.has(p.onPress) && !metin(p.children).trim() && !p.label) { let ust = f.return, ic = false; while (ust) { const q = ust.memoizedProps; if (q && typeof q.onPress === 'function' && (q.label || metin(q.children).trim())) ic = true; ust = ust.return; } if (!ic) { g.add(p.onPress); L.push(p); } } }); return L; }
async function bekle(y, sn) { for (let k = 0; k < sn * 2; k++) { if (bul(y).length) return true; await bek(500); } return false; }
async function oyna(sn) { const b = Date.now() + sn * 1000; while (Date.now() < b) { try { const g = R().GM.getG(); if (g && !g.finished && g.turn === 0 && g.phase !== 'over') { if (g.phase === 'draw') R().act('hDraw', 'deck'); else { const S = g.players[0].slots.filter(t => t && !t.wild && t.id > 0); if (S.length) R().act('hDiscard', S[Math.floor(Math.random() * S.length)].id); } } } catch (e) { console.log('ROBOT oyun', e.message); } await bek(900); } }
const geri = async () => { try { R().geri(); } catch (e) { /* yok */ } await bek(900); };
async function tur() {
  await bekle('Misafir Girişi', 60); await bek(3500); bas('Misafir Girişi'); await bekle(/^(Geç|Hemen Oyna)$/, 40); await bek(4000); for (const t of ['Geç', 'Sonra', 'Tamam']) if (bul(t).length) { bas(t); await bek(1500); } await bek(3000);
  const n = simgeler().length; console.log('ROBOT simge', n); for (let k = 0; k < Math.min(n, 9); k++) { const s = simgeler()[k]; if (!s) break; try { s.onPress(olay); } catch (e) { console.log('ROBOT simge hata', k, e.message); } await bek(3600); await geri(); }
  bas(/^Seviye/); await bek(3000); bas('Fotoğraf Değiştir'); await bek(3500); bas('Avatar Seç'); await bek(4000); bas('Kadın'); await bek(3500); await geri(); await geri(); await geri(); await bek(1500);
  bas('Ceza/Ödül Bilgisi'); await bek(3500); await geri(); await bek(1500);
  bas('Çaycılar'); await bek(4500); if (bul('Masa Filtrele').length) { bas('Masa Filtrele'); await bek(3000); await geri(); } if (bul('Masa Aç').length) { bas('Masa Aç'); await bek(3000); await geri(); } bas(/Salonlar$/); await bek(2000);
  bas('Kendi Kahvehanen'); await bek(3000); bas('Masa Kur'); await bek(3500); bas('Kahvehaneni Kur'); await bek(6000); bas('Boş Yerlere Bot'); await bek(12000);
  await oyna(22); for (const t of ['Sohbet', 'Yazboz', 'Ayarlar', 'Hediye']) { bas(t); await bek(3200); await geri(); } await oyna(45); bas(/^Cezalarım/); await bek(3000); await geri(); await oyna(10);
  bas('Ayarlar'); await bek(1500); bas('Masadan Kalk'); await bek(6000); bas('Tamam'); await bek(1500); bas('Ceza/Ödül Eğitimleri'); await bek(9000); console.log('ROBOT bitti');
}
setTimeout(() => tur().catch(e => console.log('ROBOT durdu', e.message)), 1500);
