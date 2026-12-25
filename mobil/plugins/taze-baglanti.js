// Android: internet gidip gelince ölü kalan bağlantıyı bırak.
// Android 7'de telefonun hazır tuttuğu HTTP/2 bağlantısı internet kesilince kapanmıyor; sonraki bütün istekler (bakiye, lobi, görevler) o ölü hatta
// gidip cevapsız kalıyordu. 10 sn'de bir yoklanan bağlantı cevap vermezse OkHttp onu bırakıp yenisini kurar.
const { withMainApplication } = require('expo/config-plugins');
const KOD = `
    com.facebook.react.modules.network.OkHttpClientProvider.setOkHttpClientFactory(object : com.facebook.react.modules.network.OkHttpClientFactory {
      override fun createNewNetworkModuleClient(): okhttp3.OkHttpClient =
        com.facebook.react.modules.network.OkHttpClientProvider.createClientBuilder(this@MainApplication)
          .pingInterval(10, java.util.concurrent.TimeUnit.SECONDS).build()
    })`;
module.exports = config => withMainApplication(config, c => {
  const s = c.modResults.contents;
  if (!s.includes('OkHttpClientFactory')) {
    if (!/super\.onCreate\(\)/.test(s)) throw new Error('taze-baglanti: MainApplication.onCreate bulunamadı');
    c.modResults.contents = s.replace(/super\.onCreate\(\)/, m => m + KOD);
  }
  return c;
});
