// İlk çip alışverişine özel 3 kat penceresi: günün bir oyunu bitip lobiye dönülünce çıkar (ne zaman çıkacağına LobbyScreen karar verir).
// Resim yazılarıyla birlikte hazır gelir (ChatGPT tasarımı); üstüne yalnız mağaza düğmesi konur. Resimde "3" yazdığı için sunucu 3 kat demedikçe gösterilmez.
import React from 'react';
import { View, Pressable, Image, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from './guvenli';
import { Sheet, KapatX, Btn, Frame9 } from './ui';
import { DOKU, MAGAZA } from './media';

const ZEMIN = 'rgba(12,5,2,0.78)';
export default function Firsat({ u, visible, onClose, onGit }) {
  const win = useWindowDimensions(), ins = useSafeAreaInsets();
  const g = 1.9 * u;   // çerçevenin altın kenarı: resim onun içine oturur
  const W = win.width - 2 * Math.max(ins.left, ins.right), H = win.height - 2 * Math.max(ins.top, ins.bottom);
  const h = Math.min(H * 0.88 - 2 * g, (W * 0.86 - 2 * g) / 1.5), w = h * 1.5;   // resim 3:2: hiçbir yanı kesilmez
  return (
    <Sheet visible={visible} zemin={ZEMIN}>
      <View style={{ flex: 1, backgroundColor: ZEMIN, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: w + 2 * g, height: h + 2 * g }}>
          <Frame9 src={DOKU.panel} k={5.5 * u} />
          <Pressable onPress={onGit} accessibilityLabel="İlk alışverişine özel 3 kat çip" style={{ position: 'absolute', left: g, top: g, width: w, height: h, borderRadius: 3.4 * u, overflow: 'hidden' }}>
            <Image source={MAGAZA.uckat} resizeMode="cover" style={{ width: w, height: h }} />
          </Pressable>
          {/* kurdelenin iki ucu arasındaki boşluk */}
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: g + h * 0.835, height: h * 0.165, alignItems: 'center', justifyContent: 'center' }}>
            <Btn u={u} pri label="Mağazaya Git" onPress={onGit} style={{ minWidth: 36 * u }} />
          </View>
          <KapatX u={u} onPress={onClose} />
        </View>
      </View>
    </Sheet>
  );
}
