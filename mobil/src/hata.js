// Çökme kaydı: oyun hata verirse kısa bir not yöneticinin "Gelen Bildirimler"ine düşer; oyuncu da boş ekran yerine "Yeniden Dene" görür.
// Nota oyuncunun yazdıkları konmaz: yalnız hatanın metni, kodda nerede olduğu ve o anki ekran. Aynı hata günde bir kez, en fazla 3 not gider.
import React from 'react';
import { View, Text, Pressable, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as N from './net';
import { surumYazi, restartNow } from './updater';

const KEY = 'okey101.hatalar', GUNDE = 3;
let ekran = '', sira = Promise.resolve();
export const hataEkran = ad => { ekran = ad || ''; };

async function oku() { try { return JSON.parse((await AsyncStorage.getItem(KEY)) || '{}') || {}; } catch { return {}; } }
export function hataMetni(e, nerede) {
  const ad = String((e && e.message) || e || 'bilinmeyen hata');
  const yol = String((e && e.stack) || '').split('\n').filter(x => /:\d+/.test(x)).slice(0, 4)
    .map(x => { const f = x.match(/^\s*(?:at\s+)?([\w.$<>]+)/), k = x.match(/:(\d+(?::\d+)?)\)?\s*$/); return (f ? f[1] : '?') + (k ? ':' + k[1] : ''); }).join(' < ');
  return ('[otomatik] ' + nerede + (ekran ? ', ' + ekran + ' ekranı' : '') + ': ' + ad + (yol ? '\n' + yol : '')).slice(0, 900);
}
export function hataKaydet(e, nerede) {
  let m, ozet; try { m = hataMetni(e, nerede); ozet = (nerede + String((e && e.message) || e)).slice(0, 120); } catch { return sira; }
  sira = sira.then(async () => {
    const k = await oku(), gun = new Date().toISOString().slice(0, 10);
    if (k.gun !== gun) { k.gun = gun; k.giden = []; }
    if (k.giden.includes(ozet) || k.giden.length >= GUNDE) return;
    k.giden.push(ozet); k.bekleyen = [...(k.bekleyen || []), { m, s: surumYazi() }].slice(-5);
    await AsyncStorage.setItem(KEY, JSON.stringify(k));
  }).catch(() => {});
  return sira;
}
// bekleyen notları gönderir (açılışta ve hatadan sonra); gitmeyen sonraki açılışta yine denenir
export function hataGonder() {
  sira = sira.then(async () => {
    const k = await oku(); if (!k.bekleyen || !k.bekleyen.length) return;
    const kalan = [];
    for (const x of k.bekleyen) { const r = await N.geriBildirim('hata', x.m, x.s, Platform.OS + ' ' + (Platform.Version || '')); if (!(r && r.ok)) kalan.push(x); }
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...(await oku()), bekleyen: kalan }));
  }).catch(() => {});
  return sira;
}
// ekran dışındaki hatalar: önce not kaydedilir, sonra telefonun kendi davranışı sürer
export function hataDinle(EU = global.ErrorUtils) {
  if (!EU || !EU.getGlobalHandler || (typeof __DEV__ !== 'undefined' && __DEV__)) return;
  const once = EU.getGlobalHandler();
  EU.setGlobalHandler((e, olumcul) => {
    const p = hataKaydet(e, olumcul ? 'Çökme' : 'Hata');
    if (!olumcul) { hataGonder(); if (once) once(e, olumcul); return; }
    let bitti = false; const bit = () => { if (!bitti) { bitti = true; if (once) once(e, olumcul); } };
    p.then(bit, bit); setTimeout(bit, 800);
  });
}
// ekran çizilirken hata olursa: boş ekran yerine bu görünür
export class HataKutusu extends React.Component {
  constructor(p) { super(p); this.state = { hata: null, tur: 0 }; }
  static getDerivedStateFromError(e) { return { hata: e || new Error('?') }; }
  componentDidCatch(e) { hataKaydet(e, 'Ekran hatası').then(hataGonder); }
  yeniden = () => {   // ilk seferde ekran baştan kurulur, yine olursa oyun yeniden başlatılır (süren online oyuna geri dönülür)
    const tur = this.state.tur + 1;
    if (tur >= 2) restartNow().catch(() => {});
    this.setState({ hata: null, tur });
  };
  render() {
    if (!this.state.hata) return <React.Fragment key={this.state.tur}>{this.props.children}</React.Fragment>;
    return (
      <View style={{ flex: 1, backgroundColor: '#1a0c06', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text allowFontScaling={false} style={{ color: '#ffc93c', fontWeight: '900', fontSize: 24 }}>Bir sorun oldu</Text>
        <Text allowFontScaling={false} style={{ color: '#fff3dc', fontSize: 16, lineHeight: 23, textAlign: 'center', marginTop: 10, maxWidth: 460 }}>Hata bize kendiliğinden bildirildi. Düğmeye basınca oyun yeniden açılır, süren online oyunun varsa masana geri dönersin.</Text>
        <Pressable onPress={this.yeniden} style={{ marginTop: 20, paddingVertical: 13, paddingHorizontal: 34, borderRadius: 14, backgroundColor: '#f7a624' }}>
          <Text allowFontScaling={false} style={{ color: '#2d1800', fontWeight: '900', fontSize: 18 }}>Yeniden Dene</Text>
        </Pressable>
      </View>
    );
  }
}
