// Giriş ekranı: açılıştaki kahvehane, logo ve Apple / E-posta / Misafir düğmeleri.
import { RENK } from './renk';
import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, TextInput, Platform, Image, useWindowDimensions } from 'react-native';
import * as N from './net';
import * as L from './lobby';
import { appleVar, appleJeton } from './apple';
import { restartNow } from './updater';
import { Text, kutuYazi } from './Yazi';
import { NUM_FONT, Skin, Frame9, KapatX, Bildirim, Baslik } from './ui';
import { DOKU } from './media';
import { tick, bump } from './feel';
import { FEATURES } from './config';
import { useGeriSay, KOD_ARA } from './say';

// giriş düğmesi: Apple siyah (Apple'ın kuralı), diğerleri oyunun ahşap ve altın düğmeleri
function LoginBtn({ u, tur, icon, label, onPress }) {
  const apple = tur === 'apple', altin = tur === 'altin';
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, maxWidth: 62 * u, height: 11 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1.4 * u, paddingHorizontal: 4 * u, opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.97 : 1 }],
      ...(apple ? { backgroundColor: RENK.siyah, borderRadius: 5.5 * u, borderWidth: 0.45 * u, borderColor: '#f3c24f' } : {}) })}>
      {apple ? null : <Skin src={altin ? DOKU.ark.btn1 : DOKU.ark.btn2} cr={0.53} />}
      {icon ? <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: (apple ? 5 : 4.4) * u, marginTop: apple ? -0.5 * u : 0 }}>{icon}</Text> : null}
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flexShrink: 1, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.6 * u, color: altin ? RENK.koyuYazi : RENK.krem, textShadowColor: altin ? 'transparent' : 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}>{label}</Text>
    </Pressable>
  );
}

export default function LoginScreen({ u, ins, onGuest, onOffline, onHelp, onGizlilik, onHesap }) {
  const [msg, setMsg] = useState(null);
  const t = useRef(null);
  useEffect(() => () => clearTimeout(t.current), []);
  const [apple, setApple] = useState(false);
  useEffect(() => { appleVar().then(setApple); }, []);
  const [kodBekle, kodSay] = useGeriSay();   // yeni kod istemeye kalan saniye
  const [ep, setEp] = useState(null);   // e-posta formu: { email, sifre, msg, bekle }
  const goster = (m) => { clearTimeout(t.current); setMsg(m); t.current = setTimeout(() => setMsg(null), 4000); };
  // hesaba girildi: bir dahaki açılışta giriş ekranı çıkmasın, doğrudan bu hesapla lobi açılsın
  const yenidenAc = () => { try { onHesap && onHesap(); } catch (e) { /* yok */ } setTimeout(() => { if (Platform.OS === 'web') { try { window.location.reload(); } catch (e) {} } else restartNow(); }, 700); };
  const appleGir = async () => {
    tick();
    try {
      const j = await appleJeton(); if (!j) return;
      goster('Apple ile giriş yapılıyor…');
      const degisti = await N.appleIle(j, false);
      if (degisti) { goster('Hesabına giriş yapıldı, oyun açılıyor…'); yenidenAc(); } else onGuest();
    } catch (e) { goster(e.message || 'Apple girişi yapılamadı.'); }
  };
  // misafir girişi: telefonda e-postalı hesap açıksa yeni bir misafir hesaba geçilir
  const girilen = useRef(false);
  const misafir = async () => {
    if (girilen.current) return; girilen.current = true;   // art arda basınca iki hesap açılmasın
    bump();
    try {
      const degisti = await N.misafirHazirla();
      if (degisti) { const w = L.wallet(); w.onl = null; L.yoneticiAyarla(false); L.saveWallet(); }
      if (degisti === 'eski') { goster('Eski hesabın açılamadı, sana yeni bir misafir hesabı açıldı.'); await new Promise(r => setTimeout(r, 2600)); }
    } catch (e) { /* sunucuya ulaşılamadı: mevcut oturumla devam */ }
    girilen.current = false;
    onGuest();
  };
  const kodIste = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((ep.email || '').trim())) { setEp(k => ({ ...k, msg: 'E-posta adresini yaz.' })); return; }
    setEp(k => ({ ...k, bekle: true, msg: '' }));
    try { await N.epostaKodGonder(ep.email); kodSay(KOD_ARA); setEp(k => ({ ...k, bekle: false, kodVar: true, kod: '', msg: 'E-postana giriş kodu gönderdik. Gelmezse gereksiz (spam) klasörüne bak.' })); }
    catch (e) { if (e.bekle) kodSay(e.bekle); setEp(k => ({ ...k, bekle: false, msg: e.message, ...(e.bekle ? { kodVar: true } : {}), ...(e.hesapYok ? { yok: true, kodVar: false, msg: 'Bu e-postayla kayıtlı hesap yok. Yeniysen hemen oynamaya başla; e-postanı sonra Ayarlar › Hesabını Koru bölümünden bağlarsın.' } : {}) })); }
  };
  const kodGir = async () => {
    if ((ep.kod || '').length < 6) { setEp(k => ({ ...k, msg: 'E-postana gelen kodu yaz.' })); return; }
    setEp(k => ({ ...k, bekle: true, msg: '' }));
    try { await N.epostaKodDogrula(ep.email, ep.kod); setEp(k => ({ ...k, bekle: false, tamam: true, msg: 'Giriş yapıldı, oyun açılıyor…' })); yenidenAc(); }
    catch (e) { setEp(k => ({ ...k, bekle: false, msg: e.message })); }
  };

  const padX = Math.max(ins.left, ins.right, 3 * u);
  const win = useWindowDimensions();
  const L_S = Math.min(62 * u, win.height - 32 * u);   // oyunun tek logosu: Dayı ve 1-0-1 taşları; altta düğmelere yer kalır

  return (
    <View style={styles.root}>
      {/* açılış ekranıyla aynı kahvehane */}
      <Image pointerEvents="none" source={DOKU.acilis} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: win.width, height: win.height }} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,4,0,0.4)' }]} />

      {/* yardım */}
      <Pressable onPress={onHelp} hitSlop={10} style={({ pressed }) => ({ position: 'absolute', zIndex: 5, top: Math.max(ins.top, 2.4 * u), right: padX + 1 * u, width: 9.4 * u, height: 9.4 * u, borderRadius: 4.7 * u, backgroundColor: RENK.koyuYazi, borderWidth: 0.6 * u, borderColor: '#f3b33d', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.93 : 1 }] })}>
        <Text allowFontScaling={false} style={{ color: RENK.altinBaslik, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 5.4 * u }}>?</Text>
      </Pressable>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 25 * u }}>
        <Image source={DOKU.logoDayi} resizeMode="contain" style={{ width: L_S, height: L_S }} />
      </View>

      <View style={{ position: 'absolute', left: padX + 4 * u, right: padX + 4 * u, bottom: Math.max(ins.bottom, 2 * u) + 7.4 * u, flexDirection: 'row', justifyContent: 'center', gap: 2.4 * u }}>
        {FEATURES.onlineLogin && apple ? <LoginBtn u={u} tur="apple" icon={'\uF8FF'} label="Apple ile Giriş Yap" onPress={appleGir} /> : null}
        {FEATURES.onlineLogin ? <LoginBtn u={u} icon="@" label="E-posta ile Giriş" onPress={() => { tick(); setEp({ email: '' }); }} /> : null}
        <LoginBtn u={u} tur="altin" label="Misafir Girişi" onPress={misafir} />
      </View>
      {/* internetsiz oyun: altta küçük yazı */}
      <Pressable onPress={() => { bump(); onOffline(); }} hitSlop={10} style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(ins.bottom, 2 * u) + 1.4 * u, alignItems: 'center' }}>
        <Text allowFontScaling={false} style={{ color: RENK.acikAltin, fontWeight: '800', fontSize: 2.6 * u, textShadowColor: RENK.siyah, textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } }}>İnternetin yok mu? <Text style={{ color: RENK.sari, textDecorationLine: 'underline' }}>Çevrimdışı oyna</Text></Text>
      </Pressable>
      {/* gizlilik metni: sağ altta küçük yazı */}
      <Pressable onPress={() => { tick(); onGizlilik && onGizlilik(); }} hitSlop={10} style={{ position: 'absolute', right: padX + 2 * u, bottom: Math.max(ins.bottom, 2 * u) + 1.4 * u }}>
        <Text allowFontScaling={false} style={{ color: RENK.sari, fontWeight: '800', fontSize: 2.6 * u, textDecorationLine: 'underline', textShadowColor: RENK.siyah, textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } }}>Gizlilik</Text>
      </Pressable>

      <Bildirim u={u} ins={ins} msg={msg} tur="uyari" />
      {ep ? (
        <View style={{ position: 'absolute', zIndex: 10, left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'flex-start', paddingTop: Math.max(ins.top, 4 * u) }}>
          <View style={{ width: 104 * u, maxWidth: '86%', padding: 3.4 * u, alignItems: 'center' }}>
            <Frame9 src={DOKU.panel} k={5.5 * u} />
            <KapatX u={u} onPress={() => setEp(null)} />
            <Baslik u={u}>E-posta ile Giriş</Baslik>
            <Text allowFontScaling={false} style={{ color: RENK.metinSoluk, fontSize: 2.4 * u, lineHeight: 3.1 * u, textAlign: 'center', marginTop: 0.6 * u }}>Hesabını Ayarlar › Hesabını Koru bölümünden e-postana bağladıysan buradan girersin. Şifre yok, e-postana kod gelir.</Text>
            {(ep.kodVar ? [['email', 'E-posta', false], ['kod', 'E-postana gelen kod', false]] : [['email', 'E-posta', false]]).map(([k, ph, gizli]) => (
              <View key={k} style={{ marginTop: 1.4 * u, alignSelf: 'stretch', height: 8 * u, borderRadius: 1.4 * u, borderWidth: Math.max(1.5, 0.3 * u), borderColor: '#e0a63a', backgroundColor: 'rgba(12,5,2,0.75)' }}>
                <TextInput value={ep[k]} onChangeText={v => setEp(e => ({ ...e, [k]: v, ...(k === 'email' ? { yok: false } : {}) }))} placeholder={ph} placeholderTextColor="#a88f6c" secureTextEntry={gizli}
                  autoCapitalize="none" autoCorrect={false} keyboardType={k === 'email' ? 'email-address' : k === 'kod' ? 'number-pad' : 'default'} returnKeyType={k === 'email' ? 'next' : 'go'} onSubmitEditing={k === 'kod' ? kodGir : k === 'email' && !ep.kodVar ? kodIste : undefined}
                  style={{ flex: 1, color: RENK.beyaz, fontSize: 3 * u, paddingHorizontal: 1.6 * u, outlineStyle: 'none', ...kutuYazi() }} />
              </View>
            ))}
            {ep.msg ? <Text allowFontScaling={false} style={{ color: ep.tamam ? RENK.onay : '#ff9b8a', fontSize: 2.4 * u, marginTop: u, textAlign: 'center' }}>{ep.msg}</Text> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 2 * u, marginTop: 1.8 * u }}>
              {[ep.yok ? [true, 'Hemen Oyna', () => { setEp(null); misafir(); }] : [true, ep.bekle ? 'Bekle…' : ep.kodVar ? 'Giriş' : 'Kod Gönder', () => { if (!ep.bekle && !ep.tamam) (ep.kodVar ? kodGir() : kodIste()); }], [false, 'Vazgeç', () => setEp(null)]].map(([pri, ad, bas]) => (
                <Pressable key={String(pri)} onPress={bas} style={({ pressed }) => ({ height: 7.4 * u, minWidth: 28 * u, paddingHorizontal: 4 * u, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
                  <Skin src={pri ? DOKU.ark.btn1 : DOKU.ark.btn2} cr={0.53} />
                  <Text allowFontScaling={false} style={{ color: pri ? RENK.koyuYazi : RENK.krem, fontWeight: '900', fontSize: 3 * u }}>{ad}</Text>
                </Pressable>
              ))}
            </View>
            {ep.kodVar ? <Pressable disabled={kodBekle > 0} onPress={() => { if (!ep.bekle) kodIste(); }} style={{ marginTop: 1.4 * u }}>
              <Text allowFontScaling={false} style={{ color: kodBekle ? '#c9ab74' : RENK.altinBaslik, fontSize: 2.4 * u, textDecorationLine: kodBekle ? 'none' : 'underline' }}>{kodBekle ? 'Yeni kod ' + kodBekle + ' saniye sonra istenebilir' : 'Kodu tekrar gönder'}</Text>
            </Pressable> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: RENK.zemin, overflow: 'hidden' },
});
