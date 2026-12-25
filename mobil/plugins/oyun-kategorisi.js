// Android 16 ve sonrası: büyük ekranlarda (tablet, katlanır telefon) "yalnız yatay" kilidi sadece OYUN diye işaretli uygulamalarda geçerli.
// İşaret olmazsa tablet dik tutulduğunda oyun da dik açılabiliyor. Bu eklenti pakete "bu bir oyun" işaretini koyar.
const { withAndroidManifest } = require('expo/config-plugins');
module.exports = function oyunKategorisi(config) {
  return withAndroidManifest(config, cfg => {
    const a = cfg.modResults.manifest.application;
    if (a && a[0]) a[0].$['android:appCategory'] = 'game';
    return cfg;
  });
};
