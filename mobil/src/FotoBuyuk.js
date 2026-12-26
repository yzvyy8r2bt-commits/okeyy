// Profil fotoğrafını büyütme: profildeki fotoğrafa dokununca ekranın ortasında açılır, arkası gri olur.
// X'e, gri boşluğa ya da Android'in geri tuşuna basınca kapanır. Fotoğrafı olmayan oyuncuda (harfli resim) dokunma bir şey yapmaz.
import { RENK } from './renk';
import React, { useEffect, useRef, useState } from 'react';
import { View, Image, Pressable, Animated, Easing, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from './guvenli';
import { KapatX } from './ui';
import { HazirAvatar, avatarNo } from './Avatar';

let ac = null;
export const fotoBuyut = (uri) => { if (uri && ac) ac(uri); };

// fotoğrafı dokunulur yapar; fotoğraf yoksa içindekini olduğu gibi gösterir
export function FotoBas({ uri, children }) {
  return uri ? <Pressable onPress={() => fotoBuyut(uri)} hitSlop={6} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>{children}</Pressable> : children;
}

// uygulamanın en üst katmanında bir kez durur (App.js)
export function FotoBuyuk() {
  const [uri, setUri] = useState(null);
  const { width: W, height: H } = useWindowDimensions(), ins = useSafeAreaInsets();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { ac = setUri; return () => { if (ac === setUri) ac = null; }; }, []);
  useEffect(() => {
    if (!uri) return;
    a.setValue(0); Animated.timing(a, { toValue: 1, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [uri]);
  if (!uri) return null;
  const u = Math.min(Math.min(W, H) / 100, (Math.max(W, H) - ins.left - ins.right) / 188);
  const s = Math.round(Math.min(W * 0.46, H * 0.76)), kapat = () => setUri(null);   // ekranın yarısından biraz az
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 2000, elevation: 200, opacity: a }]}>
      <Pressable onPress={kapat} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(74,74,78,0.9)', alignItems: 'center', justifyContent: 'center' }]}>
        <Animated.View style={{ width: s, height: s, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
          <Pressable onPress={() => {}} style={{ flex: 1, borderRadius: 3 * u, borderWidth: 0.7 * u, borderColor: '#f3c24f', backgroundColor: RENK.zemin, overflow: 'hidden' }}>
            {avatarNo(uri) ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: s * 0.08 }}><HazirAvatar no={avatarNo(uri)} s={s * 0.68} /></View>
              : <Image source={{ uri }} resizeMode="cover" style={{ width: '100%', height: '100%' }} />}
          </Pressable>
          <KapatX u={u} onPress={kapat} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
