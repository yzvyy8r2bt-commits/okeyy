// YALNIZ DENEME (telefon-no dalı): Google Play paketindeki gerçek Android parçalarıyla telefon kimliğini ölçer ve mağaza penceresini çizer. Sunucuya bağlanmaz, hesap açmaz.
import React, { useEffect, useState } from 'react';
import { View, useWindowDimensions, StatusBar } from 'react-native';
import { registerRootComponent } from 'expo';
import * as Font from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { YAZI, yaziDosya } from './src/Yazi';
import Magaza from './src/Magaza';
import { androidNo, telefonBilgisi, ilkAlimIsaretle } from './src/telefon';
const ozet = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
telefonBilgisi().then(async k => { await ilkAlimIsaretle(); const k2 = await telefonBilgisi(); console.log('OLCUM ' + JSON.stringify({ android: !!androidNo(), tur: k && k.slice(0, 2), uzunluk: k && k.length, ozet: ozet(k), ayni: k === k2 })); });
function Ic() { const { width, height } = useWindowDimensions(), u = Math.min(height / 100, width / 188); return <Magaza u={u} visible onClose={() => {}} fiyat={{}} alim={null} buy={() => {}} hediyeIcin={null} kat={3} />; }
function Kok() { const [ok, setOk] = useState(false); useEffect(() => { Font.loadAsync(yaziDosya).then(() => { YAZI.hazir = true; setOk(true); }).catch(() => setOk(true)); }, []); return <SafeAreaProvider><StatusBar hidden /><View style={{ flex: 1, backgroundColor: '#1a0c06' }}>{ok ? <Ic /> : null}</View></SafeAreaProvider>; }
registerRootComponent(Kok);
