// Oyuncu bildirme formu: sebep seç → istersen ne olduğunu yaz → Gönder. Arkadaşlar penceresi ve masa aynı formu kullanır.
import React, { useState } from 'react';
import { View, TextInput } from 'react-native';
import { Text, kutuYazi } from './Yazi';
import { RENK } from './renk';

export const NOT_UZUN = 200;
const SORU = [[/Hile/, 'Nasıl hile yaptı? (istersen yaz)'], [/Küfür/, 'Ne yazdı? (istersen yaz)'], [/Taciz/, 'Nasıl rahatsız etti? (istersen yaz)'], [/Dolandır/, 'Ne istedi, ne söyledi? (istersen yaz)'],
  [/Uygunsuz/, 'Neresi uygunsuz? (istersen yaz)'], [/uzatıyor/, 'Nasıl uzatıyor? (istersen yaz)'], [/Diğer/, 'Ne olduğunu kısaca yaz']];
export const notSoru = s => (SORU.find(x => x[0].test(s || '')) || [0, 'Önce yukarıdan sebebi seç'])[1];
// boşsa '' döner; satır başları tek boşluğa iner
export const notTemiz = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, NOT_UZUN);
export const notEksik = (sebep, not) => (!sebep ? 'Önce sebebi seç.' : sebep === 'Diğer' && notTemiz(not).length < 3 ? '"Diğer" seçtin, ne olduğunu kısaca yaz.' : null);
// sunucuya giden açıklama: oyuncunun notu ve (masada) karşı tarafın yazdıkları
export const aciklamaYap = (not, sohbet) => { const n = notTemiz(not); return n ? 'Oyuncunun notu: ' + n + (sohbet ? '\nMasada yazdıkları: ' + sohbet : '') : sohbet || null; };

// Dugme: pencerenin kendi düğmesi ({ label, pri, onPress, disabled, w }). dar: klavye açıkken yalnız kutu ve düğmeler kalsın. alta: kutu pencerenin dibinde dursun
export default function BildirForm({ u, aciklama, sebepler, Dugme, onGonder, onVazgec, ek, dar, alta }) {
  const [sebep, setSebep] = useState(null), [not, setNot] = useState(''), [hata, setHata] = useState(null), [bek, setBek] = useState(false);
  const gonder = async () => {
    if (bek) return;
    const e = notEksik(sebep, not); if (e) { setHata(e); return; }
    setBek(true); setHata(null);
    const r = await onGonder(sebep, notTemiz(not));   // hata yazısı dönerse form açık kalır, yazılan kaybolmaz
    if (r) { setHata(r); setBek(false); }
  };
  return (
    <View style={{ flex: alta ? 1 : undefined, alignSelf: 'stretch', alignItems: 'center', gap: 1 * u }}>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: hata ? RENK.sari : RENK.metinSoluk, fontWeight: hata ? '900' : 'normal', fontSize: 2.3 * u, textAlign: 'center' }}>{hata || (dar && sebep ? 'Sebep: ' + sebep : aciklama)}</Text>
      {dar ? null : <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 1 * u, maxWidth: 94 * u }}>
        {sebepler.map(w => <Dugme u={u} key={w} label={w} pri={sebep === w} onPress={() => { setSebep(w); setHata(null); }} />)}
      </View>}
      {dar ? null : ek || null}
      {alta ? <View style={{ flex: 1 }} /> : null}
      <View style={{ flexDirection: 'row', alignSelf: 'stretch', alignItems: 'stretch', gap: 1.2 * u, height: 14 * u }}>
        <View style={{ flex: 1, borderRadius: 1.4 * u, borderWidth: Math.max(2, 0.4 * u), borderColor: RENK.cerceve, backgroundColor: RENK.zemin }}>
          {not ? null : <Text pointerEvents="none" allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ position: 'absolute', left: 1.4 * u, right: 1.4 * u, top: 1.2 * u, color: '#a48c6a', fontSize: 2.6 * u }}>{notSoru(sebep)}</Text>}
          <TextInput value={not} onChangeText={t => { setNot(t.slice(0, NOT_UZUN)); if (hata) setHata(null); }} multiline maxLength={NOT_UZUN} returnKeyType="done" blurOnSubmit
            style={{ flex: 1, color: RENK.krem, fontSize: 2.6 * u, paddingLeft: 1.4 * u, paddingRight: 11 * u, paddingVertical: 1 * u, textAlignVertical: 'top', outlineStyle: 'none', ...kutuYazi() }} />
          <Text pointerEvents="none" allowFontScaling={false} style={{ position: 'absolute', right: 1.2 * u, bottom: 0.3 * u, color: not.length >= NOT_UZUN ? RENK.sari : RENK.sonuk, fontSize: 1.9 * u }}>{not.length} / {NOT_UZUN}</Text>
        </View>
        <View style={{ width: 22 * u, justifyContent: 'space-between' }}>
          <Dugme u={u} label={bek ? 'Gönderiliyor' : 'Gönder'} ana dis={!sebep} onPress={gonder} />
          <Dugme u={u} label="Vazgeç" onPress={onVazgec} />
        </View>
      </View>
    </View>
  );
}
