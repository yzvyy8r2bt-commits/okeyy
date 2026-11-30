// Apple 2.5.4: oyun arka planda ses çalmıyor; Info.plist'te "audio" arka plan modu olmasın.
// (Eklentiler ters sırayla işlendiği için listenin en başına konur, böylece en son çalışır.)
const { withInfoPlist } = require('expo/config-plugins');
module.exports = function arkaPlanSesiYok(config) {
  return withInfoPlist(config, cfg => {
    const m = (cfg.modResults.UIBackgroundModes || []).filter(x => x !== 'audio');
    if (m.length) cfg.modResults.UIBackgroundModes = m; else delete cfg.modResults.UIBackgroundModes;
    return cfg;
  });
};
