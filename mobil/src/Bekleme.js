// Online masa bekleme ekranı: masaya oturunca doğrudan masa görünür (oyun ekranı gibi).
// Boş koltuklarda "DAVET ET", ortada masa bilgisi ve bekleme durumu, solda "MASADAN AYRIL".
// "Davet Et"e basınca sağdan panel açılır: Arkadaşlarım / Lobidekiler.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Image, Share } from 'react-native';
import { C, Btn, Coin, NUM_FONT, Frame9, KapatX, tone } from './ui';
import * as L from './lobby';
import * as N from './net';
import { DOKU } from './media';

const GOLD = '#ffe39a';

function Yuz({ u, ad, foto, size }) {
  const s = size * u;
  return (
    <View style={{ width: s, height: s, borderRadius: s, backgroundColor: '#f7a624', alignItems: 'center', justifyContent: 'center', borderWidth: 0.4 * u, borderColor: GOLD, overflow: 'hidden' }}>
      {foto ? <Image source={{ uri: foto }} style={{ width: s, height: s }} /> : <Text allowFontScaling={false} style={{ color: '#3a1d00', fontWeight: '900', fontSize: s * 0.48 }}>{String(ad || '?').charAt(0).toLocaleUpperCase('tr-TR')}</Text>}
    </View>
  );
}
const once = (t) => {
  if (!t) return '';
  const dk = Math.floor((Date.now() - Date.parse(t)) / 60000);
  if (dk < 3) return 'Çevrimiçi';
  if (dk < 60) return dk + ' dk önce';
  if (dk < 1440) return Math.floor(dk / 60) + ' saat önce';
  return Math.floor(dk / 1440) + ' gün önce';
};

export default function Bekleme({ u, ins, win, masa, t: t0, ben, onStart, onLeave }) {
  const [h, setH] = useState(null);
  const [panel, setPanel] = useState(null);       // 'ark' | 'lobi' | null
  const [list, setList] = useState(null);
  const [gonderildi, setGonderildi] = useState({});
  const [msg, setMsg] = useState(null);
  const [, tick] = useState(0);
  const [uid, setUid] = useState(ben || null);
  const dead = useRef(false);
  const say = (m, bad) => { setMsg({ m, bad }); setTimeout(() => setMsg(x => (x && x.m === m ? null : x)), 2600); };

  useEffect(() => {
    dead.current = false;
    if (!uid) N.me().then(p => { if (!dead.current && p) setUid(p.id); }).catch(() => {});
    N.buradayim();
    const bak = async () => {
      const x = await N.tableHead(masa);
      if (dead.current) return;
      if (!x || x.durum === 'bitti') { onLeave(x ? 'Masa kapandı.' : 'Masa kapandı.'); return; }
      if (x.durum === 'oynaniyor') {
        const v = await N.myView(masa);
        if (!dead.current && v) { dead.current = true; onStart({ masa: x.id, seat: v.koltuk, view: v.gorunum, surum: v.surum, head: x }); }
        return;
      }
      setH(x);
      if (x.son_tarih && Date.now() > Date.parse(x.son_tarih) + 800) N.timeUp(masa);
    };
    bak();
    const a = setInterval(bak, 1500), b = setInterval(() => tick(k => k + 1), 500), c = setInterval(() => N.buradayim(), 90000);
    return () => { dead.current = true; clearInterval(a); clearInterval(b); clearInterval(c); };
  }, [masa]);

  useEffect(() => {
    if (!panel) return;
    let d = false;
    setList(null);
    const yukle = async () => {
      const r = panel === 'ark' ? await N.arkadaslar() : await N.lobidekiler();
      if (!d) setList(Array.isArray(r) ? (panel === 'ark' ? r.filter(a => a.durum === 'kabul') : r) : []);
    };
    yukle(); const id = setInterval(yukle, 8000);
    return () => { d = true; clearInterval(id); };
  }, [panel]);

  const a = (h && h.ayar) || {};
  const t = h ? { salon: h.salon, bet: h.bahis, hands: a.hands, team: !!a.team, mode: a.mode, hard: !!a.hard, pen: { ...(a.pen || {}) } } : t0;
  const ozel = !!(h && h.ozel), kurucu = h && h.kurucu && h.kurucu === uid;
  const benK = h && uid ? h.koltuk.indexOf(uid) : 0;
  const koltukAt = (rel) => (Math.max(0, benK) + rel) % 4;   // 0 ben (alt), 1 sağ, 2 üst, 3 sol
  const left = h && h.son_tarih ? Math.max(0, Math.ceil((Date.parse(h.son_tarih) - Date.now()) / 1000)) : null;

  const kalk = async () => {
    dead.current = true;
    const r = await N.leave(masa).catch(() => null);
    onLeave(r && r.kapandi ? 'Kahvehaneni kapattın.' : 'Masadan kalktın, çipin gitmedi.');
  };
  const davetEt = async (kisi) => {
    const r = await N.davetGonder(kisi.oyuncu, masa);
    if (r && r.ok) setGonderildi(g => ({ ...g, [kisi.oyuncu]: true }));
    say((r && r.msg) || 'Bağlantı sorunu.', !(r && r.ok));
  };

  // koltuk: oturan varsa yüzü ve adı, boşsa "DAVET ET"
  const Koltuk = ({ rel, style, dikey }) => {
    const k = koltukAt(rel), ad = h ? h.isim[k] : (rel === 0 ? '…' : null);
    if (ad) return (
      <View style={[{ alignItems: 'center', gap: 0.6 * u }, style]}>
        <Yuz u={u} ad={ad} size={rel === 0 ? 7 : 6} />
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ maxWidth: 18 * u, color: '#fff', fontWeight: '900', fontSize: 2.6 * u, textShadowColor: '#000', textShadowRadius: 3 }}>{ad}</Text>
      </View>
    );
    return (
      <Pressable onPress={() => setPanel(p => p || 'ark')} style={({ pressed }) => [{ alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,10,4,0.85)', borderWidth: 0.35 * u, borderColor: GOLD, borderRadius: 1.6 * u, transform: [{ scale: pressed ? 0.95 : 1 }] },
        dikey ? { width: 8 * u, height: 34 * u, gap: 0.4 * u, paddingVertical: 1 * u } : { flexDirection: 'row', paddingHorizontal: 2.4 * u, height: 7 * u, gap: 1 * u }, style]}>
        <Text allowFontScaling={false} style={{ color: GOLD, fontWeight: '900', fontSize: 4.4 * u, lineHeight: 4.8 * u }}>+</Text>
        {dikey ? 'DAVET ET'.split('').map((c, j) => <Text key={j} allowFontScaling={false} style={{ color: '#fff', fontWeight: '900', fontSize: 2.2 * u, lineHeight: 2.5 * u }}>{c}</Text>)
          : <Text allowFontScaling={false} style={{ color: '#fff', fontWeight: '900', fontSize: 2.8 * u }}>DAVET ET</Text>}
      </Pressable>
    );
  };

  const W = win.width, H = win.height;
  return (
    <View style={{ flex: 1, backgroundColor: '#1a0c04' }}>
      <Image pointerEvents="none" source={DOKU.masa} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: W, height: H }} />
      {/* yeşil masa */}
      <View pointerEvents="none" style={{ position: 'absolute', left: ins.left + 18 * u, right: ins.right + 18 * u, top: 11 * u, bottom: 16 * u, borderRadius: 3 * u, overflow: 'hidden', borderWidth: 0.6 * u, borderColor: '#7a4a1c' }}>
        <Image source={DOKU.cuha} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
      </View>

      {/* koltuklar */}
      <Koltuk rel={2} style={{ position: 'absolute', top: 1.6 * u, alignSelf: 'center' }} />
      <Koltuk rel={3} dikey style={{ position: 'absolute', left: ins.left + 4 * u, top: H / 2 - 17 * u }} />
      <Koltuk rel={1} dikey style={{ position: 'absolute', right: ins.right + 4 * u, top: H / 2 - 17 * u }} />
      <Koltuk rel={0} style={{ position: 'absolute', bottom: 2 * u + ins.bottom, alignSelf: 'center' }} />

      {/* masadan ayrıl */}
      <Pressable onPress={kalk} style={({ pressed }) => ({ position: 'absolute', left: ins.left + 22 * u, top: H / 2 - 9 * u, width: 18 * u, height: 18 * u, borderRadius: 9 * u, backgroundColor: pressed ? '#9e1f17' : '#c8291e', borderWidth: 0.8 * u, borderColor: '#ffd36b', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 10, zIndex: 20 })}>
        <Text allowFontScaling={false} style={{ color: '#fff', fontWeight: '900', fontSize: 3 * u, textAlign: 'center', lineHeight: 3.4 * u }}>{ozel && kurucu ? 'KAHVEYİ\nKAPAT' : 'MASADAN\nAYRIL'}</Text>
      </Pressable>

      {/* orta panel: masa bilgisi ve bekleme */}
      <View style={{ position: 'absolute', left: ins.left + 44 * u, right: ins.right + 22 * u, top: H / 2 - 20 * u, minHeight: 40 * u, paddingVertical: 2 * u, paddingHorizontal: 3 * u, alignItems: 'center', gap: 1 * u }}>
        <Frame9 src={DOKU.panel} k={5 * u} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1 * u, backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 1.6 * u, paddingHorizontal: 2.4 * u, paddingVertical: 0.4 * u }}>
          {ozel || !t.bet ? <Text allowFontScaling={false} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4 * u }}>{ozel ? 'Kendi Kahvehanen · Çipsiz' : 'Çipsiz'}</Text>
            : <><Coin s={4.2 * u} /><Text allowFontScaling={false} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u }}>{L.chipFmt(t.bet)}</Text></>}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.8 * u }}>
          {L.tableTags(t).map(x => (
            <Text key={x} allowFontScaling={false} style={{ fontSize: 2.6 * u, fontWeight: '900', color: '#fff', backgroundColor: tone(x) ? tone(x).bg : 'rgba(0,0,0,0.5)', borderWidth: 0.2 * u, borderColor: tone(x) ? tone(x).bd : 'rgba(255,255,255,0.3)', borderRadius: 1 * u, paddingHorizontal: 1.4 * u, paddingVertical: 0.3 * u, overflow: 'hidden' }}>{x}</Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.6 * u }}>
          {L.modeList(t.pen || {}).map(([n, on]) => (
            <Text key={n} allowFontScaling={false} style={{ fontSize: 2 * u, fontWeight: '800', color: '#fff', backgroundColor: on ? 'rgba(31,138,76,0.92)' : 'rgba(179,38,30,0.92)', borderRadius: 0.8 * u, paddingHorizontal: 1 * u, paddingVertical: 0.2 * u, overflow: 'hidden' }}>{(on ? '✓ ' : '✕ ') + n}</Text>
          ))}
        </View>
        {ozel ? (
          <View style={{ alignItems: 'center', gap: 0.6 * u }}>
            <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u, fontWeight: '800' }}>DAVET KODU</Text>
            <Text allowFontScaling={false} selectable style={{ fontFamily: NUM_FONT, fontWeight: '900', fontSize: 6 * u, letterSpacing: 1 * u, color: GOLD }}>{h && h.kod}</Text>
            <View style={{ flexDirection: 'row', gap: 1 * u }}>
              <Btn u={u} pri sm label="Kodu Paylaş" onPress={() => Share.share({ message: 'Kahve Usulü 101 Okey\'de kahvehaneme gel! Oyunda "Kendi Kahvehanen" > "Koda Katıl" deyip şu kodu yaz: ' + (h && h.kod) }).catch(() => {})} />
              {kurucu ? <Btn u={u} wood sm label="Boş Yerlere Bot" onPress={async () => { const r = await N.botEkle(masa, 3); if (!r || !r.ok) say((r && r.msg) || 'Bağlantı sorunu.', true); }} /> : null}
            </View>
          </View>
        ) : <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.2 * u, fontWeight: '700', textAlign: 'center' }}>Masa ücreti, %7 oranında kazanan oyuncudan alınır. Bahis oyun başlayınca ortaya konur.</Text>}
        <View style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 1.4 * u, paddingHorizontal: 2.4 * u, paddingVertical: 0.8 * u }}>
          <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: '#fff', fontWeight: '900', fontSize: 2.8 * u, textAlign: 'center' }}>
            {left !== null ? 'Diğer oyuncular bekleniyor… ' + left + ' sn içinde kimse gelmezse boş yerlere bot oturur.' : 'Diğer oyuncuların katılması bekleniyor…'}
          </Text>
        </View>
      </View>

      {/* davet paneli */}
      {panel ? (
        <View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: Math.min(W * 0.58, 120 * u), backgroundColor: 'rgba(16,8,3,0.97)', borderLeftWidth: 0.5 * u, borderColor: GOLD, paddingTop: 1.4 * u + ins.top, paddingRight: ins.right + 1.6 * u, paddingLeft: 1.6 * u, zIndex: 50, elevation: 50 }}>
          <View style={{ flexDirection: 'row', gap: 1 * u, alignItems: 'center', marginBottom: 1 * u }}>
            {[['ark', 'Arkadaşlarım'], ['lobi', 'Lobidekiler']].map(([k, ad]) => (
              <Pressable key={k} onPress={() => setPanel(k)} style={{ flex: 1, alignItems: 'center', paddingVertical: 1.1 * u, borderRadius: 1.2 * u, backgroundColor: panel === k ? GOLD : 'rgba(255,255,255,0.08)', borderWidth: 0.25 * u, borderColor: GOLD }}>
                <Text allowFontScaling={false} style={{ color: panel === k ? '#3a1d00' : '#fff', fontWeight: '900', fontSize: 2.8 * u }}>{ad}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => setPanel(null)} style={{ width: 7 * u, height: 7 * u, borderRadius: 3.5 * u, backgroundColor: '#c8291e', borderWidth: 0.4 * u, borderColor: '#ffd36b', alignItems: 'center', justifyContent: 'center' }}>
              <Text allowFontScaling={false} style={{ color: '#fff', fontWeight: '900', fontSize: 3.6 * u }}>✕</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 3 * u + ins.bottom }}>
            {list === null ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.4 * u, textAlign: 'center', marginTop: 3 * u }}>Yükleniyor…</Text>
              : !list.length ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.4 * u, textAlign: 'center', marginTop: 3 * u }}>{panel === 'ark' ? 'Henüz arkadaşın yok. Lobideki "Arkadaşlar" düğmesinden kullanıcı adıyla ekleyebilirsin.' : 'Şu an lobide başka oyuncu yok.'}</Text>
              : list.map(k => (
                <View key={k.oyuncu} style={{ flexDirection: 'row', alignItems: 'center', gap: 1.4 * u, paddingVertical: 1 * u, borderBottomWidth: 0.15 * u, borderColor: 'rgba(255,255,255,0.12)' }}>
                  <Yuz u={u} ad={k.ad} foto={k.foto} size={6} />
                  <View style={{ flex: 1 }}>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: '#fff', fontWeight: '900', fontSize: 3 * u }}>{k.ad}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.6 * u }}><Coin s={2.4 * u} /><Text allowFontScaling={false} style={{ color: GOLD, fontWeight: '900', fontSize: 2.4 * u }}>{L.chipFmt(k.cip || 0)}</Text></View>
                    <Text allowFontScaling={false} style={{ color: once(k.son) === 'Çevrimiçi' ? '#7ef0a0' : '#9fb3d9', fontSize: 2.1 * u, fontWeight: '800' }}>{once(k.son) || 'Çevrimdışı'}</Text>
                  </View>
                  <Btn u={u} pri label={gonderildi[k.oyuncu] ? 'Gönderildi' : 'DAVET ET'} disabled={!!gonderildi[k.oyuncu]} onPress={() => davetEt(k)} style={{ minWidth: 20 * u, minHeight: 6.6 * u }} />
                </View>
              ))}
          </ScrollView>
        </View>
      ) : null}

      {msg ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 9 * u, alignSelf: 'center', backgroundColor: msg.bad ? 'rgba(160,30,20,0.95)' : 'rgba(20,90,50,0.95)', borderRadius: 2 * u, paddingVertical: 1.4 * u, paddingHorizontal: 3 * u, zIndex: 80, elevation: 80 }}>
          <Text allowFontScaling={false} style={{ color: '#fff', fontSize: 3 * u, fontWeight: '800', textAlign: 'center' }}>{msg.m}</Text>
        </View>
      ) : null}
    </View>
  );
}
