// Profil resimleri: isim → resim adresi (her isim bir kez sorulur, 5 dakikada bir tazelenir).
const M = new Map();
export const yuz = ad => { const x = M.get(ad); return (x && x.f) || null; };
export const yuzYaz = (ad, foto) => { if (ad) M.set(ad, { f: foto || null, t: Date.now() }); };
export const yuzEski = ad => { const x = M.get(ad); return !x || Date.now() - x.t > 300e3; };
