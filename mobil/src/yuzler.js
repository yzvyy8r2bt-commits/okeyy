// Profil resimleri: isim → resim adresi (her isim bir kez sorulur, 5 dakikada bir tazelenir) ve hazır avatar listesi.
const M = new Map();
export const yuz = ad => { const x = M.get(ad); return (x && x.f) || null; };
export const yuzYaz = (ad, foto) => { if (ad) M.set(ad, { f: foto || null, t: Date.now() }); };
export const yuzEski = ad => { const x = M.get(ad); return !x || Date.now() - x.t > 300e3; };

// Hazır avatarlar: resimler sitede durur (kahveusulu101.com/avatar). [sekme adı, resim numaraları]
export const AVATARLAR = require('./avatarlar.json');
const KOK = 'https://kahveusulu101.com/avatar/';
export const avatarVar = () => AVATARLAR.some(([, l]) => l.length);
export const avatarAdres = no => KOK + no + '.jpg';
export const avatarKucuk = no => KOK + 'k/' + no + '.jpg';
export const avatarNo = adres => (adres && adres.startsWith(KOK) ? adres.slice(KOK.length).replace('.jpg', '') : null);
