// ORTAK GÖRÜNÜM LİSTESİ: renkler ve yazı boyları. Yeni ekran yazılırken yeni renk/boy uydurulmaz, buradan seçilir.
// (26 Aralık 2026: 195 renk 83 renge, 38 yazı boyu 16 boya indirildi; birbirinden ayırt edilemeyen tonlar tek renkte toplandı.)
export const RENK = {
  beyaz: '#fff',
  krem: '#fff3dc',
  siyah: '#000',
  altin: '#ffe39a',
  altinBaslik: '#ffd77a',
  koyuYazi: '#3a1d00',
  yesil: '#7ef0b5',
  metin: '#f3e2c0',
  metinSoluk: '#e8cfa0',
  kahveYazi: '#2b1a10',
  onay: '#8fe39a',
  kirmizi: '#ff8a7a',
  dayiBaslik: '#7a2e0e',
  zemin: '#1a0c06',
  pembe: '#ffb3a8',
  cerceve: '#e2b55a',
  turuncu: '#ffbb33',
  sari: '#ffc93c',
  ipucuYazi: '#8a7458',
  acikAltin: '#ffe9b8',
  sonuk: '#c9b089',
  balon: '#fffaf0',
  kiremit: '#a0522d',
  kutuIpucu: '#a88f6c',
};
// Yazı boyları (ekran birimi u ile çarpılır). En küçüğü ekranda hiçbir zaman 9 puntonun altına inmez (Yazi.js).
// 2 not · 2.2 açıklama · 2.4 metin · 2.6 liste · 2.8 düğme · 3 / 3.2 / 3.4 vurgulu satır · 3.6 / 4 ara başlık · 4.4 pencere başlığı · 5 ve üstü büyük sayı
export const BOY = [2, 2.2, 2.4, 2.6, 2.8, 3, 3.2, 3.4, 3.6, 4, 4.4, 5, 5.4, 7, 7.4, 9];
