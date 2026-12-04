// SADECE Snack/Expo Go denemesi için: Snack ses ve resim dosyalarını pakete koyamıyor,
// bu yüzden aynı dosyalar GitHub'dan yüklenir. Mağaza sürümü src/media.js'i kullanır.
const B = 'https://raw.githubusercontent.com/yzvyy8r2bt-commits/okeyy/main/mobil/assets/';
export const SFX = {};
for (const k of ['tap', 'place', 'draw', 'discard', 'open', 'penalty', 'win', 'okey', 'turn']) SFX[k] = { uri: B + 'sfx/' + k + '.wav' };
export const MUSIC = { uri: B + 'sfx/music.wav' };
export const GIFT_IMG = {};
for (const g of ['altin-kolye', 'altin-semaver', 'ayran', 'baklava', 'biberon', 'bordo-mavi-forma', 'boza', 'cay', 'cicek-buketi', 'damatlik', 'domates', 'dondurma', 'dort-yaprakli-yonca', 'elmas-bardakta-cay', 'elmas-okey-tasi', 'fotr-sapka', 'gazoz', 'gelinlik', 'gul', 'gunes-gozlugu', 'ihlamur', 'kahvehane-tapusu', 'kalp', 'kaplumbaga', 'kirmizi-beyaz-forma', 'kirmizi-yesil-forma', 'kol-saati', 'kumpir', 'kupa', 'limonata', 'lokum', 'luks-otomobil', 'luks-yat', 'madalya', 'maden-suyu', 'mendil', 'menengic-kahvesi', 'nazar-boncugu', 'palyaco', 'papyon', 'pirlanta', 'salep', 'salgam', 'salyangoz', 'sari-kirmizi-forma', 'sari-lacivert-forma', 'simit', 'siyah-beyaz-forma', 'tac', 'terlik', 'tespih', 'tost', 'turk-kahvesi', 'uyku', 'yesil-beyaz-forma', 'yildiz', 'yuzuk']) GIFT_IMG[g] = { uri: B + 'gifts/' + g + '.png' };
// Expo Go denemesi: geliştiricinin (senin) misafir adı
export const DEV_NAME = 'C331903';

export const DOKU = { cuha: { uri: B + 'doku/cuha.png' }, ahsap: { uri: B + 'doku/ahsap.png' }, masa: { uri: B + 'doku/masa_arka.jpg' }, lobi: { uri: B + 'doku/lobi_arka.jpg' }, cay: { uri: B + 'doku/cay.png' }, salon: [0, 1, 2, 3, 4].map(i => ({ uri: B + 'doku/salon' + i + '.png' })), logo: { uri: B + 'doku/logo.png' }, masaUst: { uri: B + 'doku/masa_ust.png' }, sus: Object.fromEntries(['cay', 'cip', 'zar', 'seker'].map(n => [n, { uri: B + 'doku/sus_' + n + '.png' }])), btn: { otur: { uri: B + 'doku/btn_otur.png' }, ok: { uri: B + 'doku/btn_ok.png' }, ...Object.fromEntries(['tur', 'ahsap', 'etiket'].map(n => [n, ['l', 'm', 'r'].map(k => ({ uri: B + 'doku/btn_' + n + '_' + k + '.png' }))])) }, ik: Object.fromEntries(['kronometre', 'hediye', 'ayar', 'kisiler', 'kupa', 'cip'].map(n => [n, { uri: B + 'doku/ik_' + n + '.png' }])) };
