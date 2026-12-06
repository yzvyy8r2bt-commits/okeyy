// İlk açılışta kahvehane amcası ceza modlarını anlatır (her sayfada başka bir el hareketi)
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, Animated, Modal, useWindowDimensions } from 'react-native';
import { Btn, NUM_FONT } from './ui';
import { DOKU, AMCA } from './media';

export const SAYFALAR = [
  { poz: 'selam', baslik: 'Hoş geldin evlat!', metin: 'Ben bu kahvenin emektarıyım. Bizim masalarda 101 cezalı oynanır. Oturmadan önce ceza modlarını bir anlatayım, sonra keyfine bak.' },
  { poz: 'rekor', baslik: 'Rekorlu', metin: 'Büyük açana ödül var! 151–160 puanla seri ya da 7 çiftle açarsan −101, 161 ve üstüyle ya da 8 ve üstü çiftle açarsan −202 kazanırsın. Senden yüksek açan çıkarsa ödül ona geçer.', ornek: '155 ile açtın → −101 senin!' },
  { poz: 'yandan', baslik: 'Yandan açma cezalı', metin: 'Attığın taşı yandaki oyuncu alır da o taşla elini açarsa, sana taşın sayısının 10 katı ceza yazılır. Çift açarsa 20 katı.', ornek: '7 attın, onunla seri açtı → +70 ceza' },
  { poz: 'hertas', baslik: 'Her taş cezalı', metin: 'Eli açık bir oyuncu attığın taşı alıp yeni per ya da çift indirirse, sana taşın sayısının 10 katı ceza yazılır (çiftte 20 katı). Bu mod açıkken yandan açma cezası da açıktır.', ornek: '5 attın, onunla per indirdi → +50 ceza' },
  { poz: 'okey', baslik: 'Okey çalma cezası', metin: 'Perde bıraktığın okeyi başka biri gerçek taşı koyup alırsa sana +101 ceza yazılır. Kendi okeyini sen alırsan ya da eşin alırsa ceza yok.', ornek: 'Okeyli per indirirken iki kez düşün!' },
  { poz: 'gosterge', baslik: 'Gösterge', metin: 'Ortadaki göstergenin eşi sendeyse, el başında ilk taşı çekmeden o taşa basılı tut ve "Gösterge bende" de. Gösterge çiftte joker gibi olur. 4 el ve üstü oyunlarda göstergenin 10 katı puanından silinir.', ornek: 'Gösterge 4 → −40 puan' },
  { poz: 'yardim', baslik: 'Yardımlı – Yardımsız', metin: 'Yardımlı masada per çizgileri, açış puanın ve "Tümünü İşle" gibi kolaylıklar var. Yardımsızda hiçbiri yok; her şeyi kendin hesaplarsın.', ornek: 'Yeni başlıyorsan yardımlı masaya otur.' },
  { poz: 'katla', baslik: 'Katlamalı – Katlamasız', metin: 'Katlamasızda elini açmak için 101 puan ya da 5 çift yeter. Katlamalıda masadaki en yüksek açılışı geçmen gerekir: seri puanı ya da çift sayısı. Eşli oyunda eşinin açılışı sayılmaz.', ornek: 'Biri 110 açtıysa sen en az 111 açmalısın.' },
  { poz: 'bitis', baslik: 'Hepsi bu kadar!', metin: 'Bir şeyi unutursan lobideki "Ceza Modları Bilgisi"ne bak. Hadi, çayını al da masaya otur. Bol şans!' },
];

export default function Egitim({ visible, onClose }) {
  const { width: W, height: H } = useWindowDimensions();
  const u = Math.min(H / 100, W / 188);
  const [i, setI] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (visible) setI(0); }, [visible]);
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [i, visible]);
  if (!visible) return null;
  const s = SAYFALAR[i], son = i === SAYFALAR.length - 1;
  const ah = H * 0.86;   // amcanın boyu
  return (
    <Modal visible transparent animationType="fade" supportedOrientations={['landscape', 'landscape-left', 'landscape-right']} onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#1a0c06' }}>
        <Image source={DOKU.acilis} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: W, height: H }} />
        <View style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, backgroundColor: 'rgba(10,4,0,0.55)' }} />
        {/* amca: sağda, her sayfada başka poz */}
        <Animated.View style={{ position: 'absolute', right: W * 0.04, bottom: 0, height: ah, width: ah * 0.8, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [3 * u, 0] }) }] }}>
          <Image source={AMCA[s.poz]} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
        </Animated.View>
        {/* konuşma balonu */}
        <Animated.View style={{ position: 'absolute', left: W * 0.07, top: H * 0.1, width: Math.min(W * 0.5, 98 * u), opacity: fade }}>
          <View style={{ backgroundColor: '#fffaf0', borderRadius: 4 * u, paddingVertical: 3 * u, paddingHorizontal: 4 * u, borderWidth: 0.5 * u, borderColor: '#e2b55a', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 10, elevation: 8 }}>
            <Text allowFontScaling={false} style={{ color: '#7a2e0e', fontFamily: NUM_FONT, fontWeight: '900', fontSize: 5 * u, marginBottom: 1.2 * u }}>{s.baslik}</Text>
            <Text allowFontScaling={false} style={{ color: '#2b1a10', fontWeight: '700', fontSize: 3.1 * u, lineHeight: 4.4 * u }}>{s.metin}</Text>
            {s.ornek ? (
              <View style={{ marginTop: 1.8 * u, alignSelf: 'flex-start', backgroundColor: '#fde9c2', borderRadius: 2 * u, paddingVertical: 1 * u, paddingHorizontal: 2 * u, borderWidth: 0.3 * u, borderColor: '#e2b55a' }}>
                <Text allowFontScaling={false} style={{ color: '#7a2e0e', fontWeight: '900', fontSize: 2.8 * u }}>{s.ornek}</Text>
              </View>
            ) : null}
          </View>
          {/* balonun amcaya bakan ucu */}
          <View style={{ position: 'absolute', right: -2.6 * u, top: 8 * u, width: 0, height: 0, borderTopWidth: 2.6 * u, borderBottomWidth: 2.6 * u, borderLeftWidth: 3.2 * u, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#fffaf0' }} />
        </Animated.View>
        {/* alt: sayfa noktaları ve düğmeler */}
        <View style={{ position: 'absolute', left: W * 0.07, bottom: H * 0.07, width: Math.min(W * 0.5, 98 * u), flexDirection: 'row', alignItems: 'center', gap: 1.6 * u }}>
          {!son ? <Btn u={u} label="Geç" onPress={onClose} style={{ minWidth: 18 * u }} /> : null}
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 0.9 * u }}>
            {SAYFALAR.map((_, k) => (
              <Pressable key={k} onPress={() => setI(k)} hitSlop={8} style={{ width: (k === i ? 3.4 : 1.6) * u, height: 1.6 * u, borderRadius: u, backgroundColor: k === i ? '#ffc93c' : 'rgba(255,255,255,0.4)' }} />
            ))}
          </View>
          {i > 0 && !son ? <Btn u={u} label="Geri" onPress={() => setI(i - 1)} style={{ minWidth: 16 * u }} /> : null}
          <Btn u={u} pri label={son ? 'Hadi oyuna!' : 'Devam'} onPress={() => (son ? onClose() : setI(i + 1))} style={{ minWidth: 22 * u }} />
        </View>
      </View>
    </Modal>
  );
}
