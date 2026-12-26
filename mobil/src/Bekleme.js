// Online masa bekleme ekranı: masaya oturunca doğrudan masa görünür (oyun ekranı gibi).
// Boş koltuklarda "DAVET ET", ortada masa bilgisi ve bekleme durumu, solda "MASADAN AYRIL".
// "Davet Et"e basınca sağdan panel açılır: Arkadaşlarım / Lobidekiler.
import { RENK } from './renk';
import { useEkranAcik } from './ekran';
import { useGeri } from './geri';
import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable, ScrollView, Image, Share } from 'react-native';
import { Text } from './Yazi';
import { C, Btn, Coin, NUM_FONT, Frame9, KapatX, tone, Bildirim, Sekmeler } from './ui';
import * as L from './lobby';
import * as N from './net';
import { yuz, yuzEski } from './yuzler';
import { HazirAvatar, avatarNo } from './Avatar';
import { DOKU } from './media';
import { sfx, sesHazirla } from './sound';
import { bump, buzz } from './feel';

const GOLD = RENK.altin;
const DAVET_ARA = 7000;   // aynı kişi 7 saniyede bir yeniden davet edilebilir

function Yuz({ u, ad, foto, size }) {
  const s = size * u, no = avatarNo(foto);
  if (no) return <HazirAvatar no={no} s={s} />;
  return (
    <View style={{ width: s, height: s, borderRadius: s, backgroundColor: '#f7a624', alignItems: 'center', justifyContent: 'center', borderWidth: 0.4 * u, borderColor: GOLD, overflow: 'hidden' }}>
      {foto ? <Image source={{ uri: foto }} style={{ width: s, height: s }} /> : <Text allowFontScaling={false} style={{ color: RENK.koyuYazi, fontWeight: '900', fontSize: s * 0.48 }}>{String(ad || '?').charAt(0).toLocaleUpperCase('tr-TR')}</Text>}
    </View>
  );
}
const once = (t) => {
  if (!t) return '';
  const dk = Math.floor((Date.now() - N.telZaman(t)) / 60000);
  if (dk < 3) return 'Çevrimiçi';
  if (dk < 60) return dk + ' dk önce';
  if (dk < 1440) return Math.floor(dk / 60) + ' saat önce';
  return Math.floor(dk / 1440) + ' gün önce';
};

export default function Bekleme({ u, ins, win, masa, t: t0, ben, onStart, onLeave }) {
  useEkranAcik('bekleme');
  const [h, setH] = useState(null);
  const [panel, setPanel] = useState(null);       // 'ark' | 'lobi' | null
  const [hedefK, setHedefK] = useState(null);     // davet edilen kişinin oturacağı koltuk (dokunulan DAVET ET)
  const [list, setList] = useState(null);
  const [gonderildi, setGonderildi] = useState({});   // kişi → davetin gittiği an; -1: bugün davet almak istemiyor
  const yolda = useRef(new Set());                     // cevabı beklenen davetler (çift dokunuş ikinci kez göndermesin)
  const [msg, setMsg] = useState(null);
  const [, tick] = useState(0);
  const [uid, setUid] = useState(ben || null);
  const dead = useRef(false);
  const [basla, setBasla] = useState(null);   // masa doldu: { at: oyunun başlayacağı an (yerel saat) }
  const baslaRef = useRef(null);
  const [gidiyor, setGidiyor] = useState(false);   // "Masadan kalk"a basıldı, sunucunun cevabı bekleniyor
  // masaya biri oturunca hafif, masa dolup oyun başlarken belirgin ses ve titreşim (telefona bakmıyor olabilirsin)
  const oturan = useRef(null);
  useEffect(() => {
    if (!h) return;
    const n = (h.isim || []).filter(Boolean).length;
    if (oturan.current !== null && n > oturan.current && !basla) { sfx('place'); bump(); }
    oturan.current = n;
  }, [h, basla]);
  useEffect(() => { if (basla) { sfx('turn'); buzz(); } }, [basla]);
  useEffect(() => { sesHazirla(); }, []);
  const say = (m, bad) => { setMsg({ m, bad }); setTimeout(() => setMsg(x => (x && x.m === m ? null : x)), 2600); };

  useEffect(() => {
    dead.current = false;
    if (!uid) N.me().then(p => { if (!dead.current && p) setUid(p.id); }).catch(() => {});
    N.buradayim();
    let mesgul = false;
    const bak = async () => {
      if (mesgul) return; mesgul = true;   // önceki soru cevaplanmadan yenisi gitmesin (sunucu yavaşken istekler yığılıyordu)
      let x; try { x = await N.tableHead(masa); } finally { mesgul = false; }
      if (dead.current) return;
      if (x === null) return;   // cevap gelmedi: masa kapandı sanma, bir saniye sonra yine sor
      if (!x || x.durum === 'bitti') { onLeave('Masa kapandı.'); return; }
      if (x.durum === 'oynaniyor') {
        // masa yeni dolduysa 7 sn geri sayım (masanın özellikleri ve oturanlar görünür), sonra oyun açılır
        if (!baslaRef.current) {
          const gecen = x.guncelleme ? Date.now() - N.telZaman(x.guncelleme) : 99999;
          const kalan = Math.min(7000, Math.max(0, 7000 - gecen));
          baslaRef.current = { at: Date.now() + kalan }; setH(x); setPanel(null);
          if (kalan > 300) { setBasla(baslaRef.current); return; }
        }
        if (Date.now() < baslaRef.current.at - 200) return;
        const v = await N.myView(masa);
        if (!dead.current && v) { dead.current = true; onStart({ masa: x.id, seat: v.koltuk, view: v.gorunum, surum: v.surum, head: x }); }
        return;
      }
      // geri sayımda biri kalktı: masa yeniden bekliyor, koltuk boş (bahisler geri verildi); dolunca geri sayım baştan başlar
      if (baslaRef.current) { baslaRef.current = null; setBasla(null); say('Bir oyuncu kalktı, yerine yeni oyuncu bekleniyor.', true); }
      setH(x);
      if (x.son_tarih && Date.now() > N.telZaman(x.son_tarih) + 800) N.timeUp(masa);
    };
    bak();
    const a = setInterval(bak, 1000), b = setInterval(() => tick(k => k + 1), 500), c = setInterval(() => N.buradayim(), 90000);
    return () => { dead.current = true; clearInterval(a); clearInterval(b); clearInterval(c); };
  }, [masa]);

  // masada oturanların profil resimleri (her isim bir kez sorulur)
  const yuzler = h ? h.isim.filter((x, k) => x && k !== (uid ? h.koltuk.indexOf(uid) : 0) && yuzEski(x)).join('|') : '';
  useEffect(() => { if (yuzler) Promise.all(yuzler.split('|').map(x => N.profil(x).catch(() => {}))).then(() => { if (!dead.current) tick(k => k + 1); }); }, [yuzler]);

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
  const left = h && h.son_tarih ? Math.max(0, Math.ceil((N.telZaman(h.son_tarih) - Date.now()) / 1000)) : null;

  // masadan kalk (beklerken de geri sayımda da): sormadan kalkar. Oyun başlamadığı için çip gitmez, koltuk boşalır.
  const kalk = async () => {
    if (dead.current) return;
    dead.current = true; setGidiyor(true);   // cevap gelene kadar masa açılmasın
    let r = null; for (let n = 0; n < 3 && !(r && r.ok); n++) { if (n) await new Promise(x => setTimeout(x, 400)); r = await N.leave(masa).catch(() => null); }
    if (!r || !r.ok) { dead.current = false; setGidiyor(false); say((r && r.msg) || 'Bağlantı sorunu, tekrar dene.', true); return; }
    onLeave(r.kapandi ? 'Kahvehaneni kapattın.' : ozel || !t.bet ? 'Masadan kalktın.' : r.iade ? 'Masadan kalktın, çipin geri verildi.'
      : r.bot ? 'Masadan kalktın. Oyun başladığı için ortaya koyduğun ' + L.chipFmt(t.bet) + ' çip geri gelmez.' : 'Masadan kalktın, çipin gitmedi.');
  };
  // Android geri tuşu: davet panelini kapatır; masadan kaldırmaz
  useGeri(true, () => { if (panel) setPanel(null); else say('Masadan ayrılmak için soldaki düğmeye bas.', true); });
  const davetEt = async (kisi) => {
    const kim = kisi.oyuncu || kisi.ad; if (yolda.current.has(kim)) return;
    yolda.current.add(kim);
    const r = await (kisi.bot ? N.botDavet(kisi.ad, masa, hedefK) : N.davetGonder(kisi.oyuncu, masa, hedefK)).catch(() => null);
    yolda.current.delete(kim); if (dead.current) return;
    if (r && (r.ok || r.kapali)) setGonderildi(g => ({ ...g, [kim]: r.kapali ? -1 : Date.now() }));
    say((r && r.msg) || 'Bağlantı sorunu.', !(r && r.ok));
  };

  // koltuk: oturan varsa yüzü ve adı, boşsa "DAVET ET" görseli (300x330)
  const SW = 15 * u, SH = SW * 330 / 300;
  // bileşen değil düz fonksiyon: her saniyelik yenilemede koltuk görseli baştan yüklenip sönüp yanmasın
  const koltuk = (rel, style) => {
    const k = koltukAt(rel), ad = h ? h.isim[k] : (rel === 0 ? '…' : null);
    if (ad) return (
      <View style={[{ alignItems: 'center', gap: 0.4 * u }, style]}>
        <View style={{ borderRadius: 9 * u, borderWidth: 0.7 * u, borderColor: '#f3c24f', shadowColor: RENK.siyah, shadowOpacity: 0.6, shadowRadius: 5, elevation: 8 }}>
          <Yuz u={u} ad={ad} foto={rel === 0 ? L.wallet().foto : yuz(ad)} size={rel === 0 ? 8 : 9} />
        </View>
        <View style={{ backgroundColor: 'rgba(30,12,4,0.9)', borderWidth: 0.3 * u, borderColor: '#f3c24f', borderRadius: 1.4 * u, paddingHorizontal: 1.6 * u, paddingVertical: 0.2 * u }}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ maxWidth: 18 * u, color: RENK.beyaz, fontWeight: '900', fontSize: 2.6 * u }}>{ad}</Text>
        </View>
      </View>
    );
    return (
      <Pressable onPress={() => { setHedefK(koltukAt(rel)); setPanel(p => p || 'ark'); }} style={({ pressed }) => [{ width: SW, height: SH, transform: [{ scale: pressed ? 0.93 : 1 }] }, style]}>
        <Image source={DOKU.bekle.davet} resizeMode="contain" style={{ width: SW, height: SH }} />
      </Pressable>
    );
  };

  const W = win.width, H = win.height;
  const BT = 19 * u;                                   // masadan ayrıl düğmesi
  const pL = ins.left + 2 * u + SW + 2 * u + BT + 1.5 * u, pR = ins.right + 2 * u + SW + 1.5 * u;
  const kenar = Math.max(pL, pR);                       // panel ekranın tam ortasında
  const pH = 60 * u, pW = Math.min(W - 2 * kenar, pH * 2.58);
  const pX = (W - pW) / 2;
  const kapat = ozel && kurucu;
  return (
    <View style={{ flex: 1, backgroundColor: RENK.zemin }}>
      <Image pointerEvents="none" source={DOKU.bekle.masa} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: W, height: H }} />

      {/* koltuklar (görseldeki sandalyelerin üstünde) */}
      {koltuk(2, { position: 'absolute', top: 0.5 * u, left: W / 2 - SW / 2 })}
      {koltuk(3, { position: 'absolute', left: ins.left + 2 * u, top: H / 2 - SH / 2 })}
      {koltuk(1, { position: 'absolute', right: ins.right + 2 * u, top: H / 2 - SH / 2 })}
      {koltuk(0, { position: 'absolute', bottom: 1.5 * u + ins.bottom, alignSelf: 'center' })}

      {/* oyun başlarken (geri sayım) masadan kalk; son saniyede düğme gizlenir (masa açılmak üzere) */}
      {basla && (gidiyor || basla.at - Date.now() > 1300) ? <Pressable onPress={kalk} style={({ pressed }) => ({ position: 'absolute', left: pX - BT - 1.5 * u, top: H / 2 - BT / 2, width: BT, height: BT, alignItems: 'center', justifyContent: 'center', opacity: gidiyor ? 0.55 : 1, transform: [{ scale: pressed ? 0.93 : 1 }], zIndex: 20 })}>
        <Image source={DOKU.bekle.ayrilBos} resizeMode="contain" style={{ position: 'absolute', width: BT, height: BT }} />
        <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 2.4 * u, textAlign: 'center', lineHeight: 3.15 * u, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 }}>{'MASADAN\nKALK'}</Text>
      </Pressable> : null}
      {/* masadan ayrıl / kahveyi kapat */}
      {basla ? null : <Pressable onPress={kalk} style={({ pressed }) => ({ position: 'absolute', left: pX - BT - 1.5 * u, top: H / 2 - BT / 2, width: BT, height: BT, alignItems: 'center', justifyContent: 'center', opacity: gidiyor ? 0.55 : 1, transform: [{ scale: pressed ? 0.93 : 1 }], zIndex: 20 })}>
        <Image source={kapat ? DOKU.bekle.ayrilBos : DOKU.bekle.ayril} resizeMode="contain" style={{ position: 'absolute', width: BT, height: BT }} />
        {kapat ? <Text allowFontScaling={false} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 2.4 * u, textAlign: 'center', lineHeight: 3.15 * u, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 }}>{'KAHVEYİ\nKAPAT'}</Text> : null}
      </Pressable>}

      {/* orta panel: masa bilgisi ve bekleme */}
      <View style={{ position: 'absolute', left: pX, width: pW, top: H / 2 - pH / 2, height: pH, paddingTop: pH * 0.18, paddingBottom: pH * 0.19, paddingHorizontal: pW * 0.06, alignItems: 'center', justifyContent: 'space-evenly' }}>
        <Image pointerEvents="none" source={DOKU.bekle.panel} resizeMode="stretch" style={{ position: 'absolute', top: 0, left: 0, width: pW, height: pH }} />
        {ozel || !t.bet ? <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4 * u, textShadowColor: RENK.siyah, textShadowRadius: 3 }}>{ozel ? 'Kendi Kahvehanen · Çipsiz' : 'Çipsiz'}</Text>
          : <View style={{ width: 9 * u * 3.2, height: 9 * u * 3.2 * 150 / 480, alignItems: 'center', justifyContent: 'center' }}>
              <Image source={DOKU.bekle.bahis} resizeMode="stretch" style={{ position: 'absolute', width: 9 * u * 3.2, height: 9 * u * 3.2 * 150 / 480 }} />
              <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ marginLeft: 9 * u, width: 9 * u * 3.2 - 11 * u, textAlign: 'center', color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 4.4 * u }}>{L.chipFmt(t.bet)}</Text>
            </View>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.8 * u }}>
          {L.tableTags(t).map(x => (
            <Text key={x} allowFontScaling={false} style={{ fontSize: 2.6 * u, fontWeight: '900', color: RENK.beyaz, backgroundColor: tone(x) ? tone(x).bg : 'rgba(0,0,0,0.5)', borderWidth: 0.2 * u, borderColor: tone(x) ? tone(x).bd : 'rgba(255,215,120,0.5)', borderRadius: 1 * u, paddingHorizontal: 1.4 * u, paddingVertical: 0.3 * u, overflow: 'hidden' }}>{x}</Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 0.6 * u }}>
          {L.modeList(t.pen || {}).map(([n, on]) => (
            <Text key={n} allowFontScaling={false} style={{ fontSize: 2 * u, fontWeight: '800', color: RENK.beyaz, backgroundColor: on ? 'rgba(31,138,76,0.92)' : 'rgba(179,38,30,0.92)', borderRadius: 0.8 * u, paddingHorizontal: 1 * u, paddingVertical: 0.2 * u, overflow: 'hidden' }}>{(on ? '✓ ' : '✕ ') + n}</Text>
          ))}
        </View>
        {basla ? null : ozel ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 * u }}>
            <View style={{ alignItems: 'center' }}>
              <Text allowFontScaling={false} style={{ color: '#e9c98a', fontSize: 2 * u, fontWeight: '800' }}>DAVET KODU</Text>
              <Text allowFontScaling={false} selectable style={{ fontFamily: NUM_FONT, fontWeight: '900', fontSize: 5.4 * u, letterSpacing: 0.8 * u, color: GOLD }}>{h && h.kod}</Text>
            </View>
            <View style={{ gap: 0.8 * u }}>
              <Btn u={u} pri sm label="Kodu Paylaş" onPress={() => Share.share({ message: 'Kahve Usulü 101 Okey\'de kahvehaneme gel! Oyunda "Kendi Kahvehanen" > "Koda Katıl" deyip şu kodu yaz: ' + (h && h.kod) }).catch(() => {})} />
              {kurucu ? <Btn u={u} wood sm label="Boş Yerlere Bot" onPress={async () => { const r = await N.botEkle(masa, 3); if (!r || !r.ok) say((r && r.msg) || 'Bağlantı sorunu.', true); }} /> : null}
            </View>
          </View>
        ) : <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: '#e9c98a', fontSize: 2.2 * u, fontWeight: '700', textAlign: 'center' }}>Masa ücreti, %7 oranında kazanan oyuncudan alınır. Bahis oyun başlayınca ortaya konur.</Text>}
        {basla ? (
          <View style={{ alignItems: 'center' }}>
            <Text allowFontScaling={false} style={{ color: RENK.yesil, fontWeight: '900', fontSize: 3 * u, textShadowColor: RENK.siyah, textShadowRadius: 3 }}>Masa doldu! Oyun başlıyor</Text>
            <Text allowFontScaling={false} style={{ color: GOLD, fontFamily: NUM_FONT, fontWeight: '900', fontSize: 9 * u, lineHeight: 10 * u, textShadowColor: RENK.siyah, textShadowRadius: 4 }}>{Math.max(1, Math.ceil((basla.at - Date.now()) / 1000))}</Text>
          </View>
        ) : <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 2.8 * u, textAlign: 'center', textShadowColor: RENK.siyah, textShadowRadius: 3 }}>
          {'Diğer oyuncuların katılması bekleniyor…'}
        </Text>}
      </View>

      {/* davet paneli */}
      {panel ? (
        <View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: Math.min(W * 0.58, 120 * u), backgroundColor: '#2a1107', overflow: 'hidden', paddingTop: 1.4 * u + ins.top, paddingRight: ins.right + 1.6 * u, paddingLeft: 3.6 * u, zIndex: 50, elevation: 50 }}>
          <Image source={DOKU.panel.c} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: '130%', height: '130%' }} />
          <Image source={DOKU.panel.l} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: 5.5 * u, height: H }} />
          {hedefK !== null ? <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: GOLD, fontWeight: '900', fontSize: 2.4 * u, textAlign: 'center', marginBottom: 0.8 * u }}>
            {'Davet ettiğin kişi ' + (['senin yerine', 'sağına', 'karşına', 'soluna'][(hedefK - Math.max(0, benK) + 4) % 4]) + ' oturacak'}
          </Text> : null}
          <View style={{ flexDirection: 'row', gap: 1 * u, alignItems: 'center', marginBottom: 1 * u }}>
            <Sekmeler u={u} list={[['ark', 'Arkadaşlarım'], ['lobi', 'Lobidekiler']]} sec={panel} onSec={setPanel} style={{ flex: 1 }} />
            <Pressable onPress={() => setPanel(null)} hitSlop={10} style={({ pressed }) => ({ width: 7.4 * u, height: 7.4 * u, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
              <Image source={DOKU.kapat} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 3 * u + ins.bottom }}>
            {list === null ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.4 * u, textAlign: 'center', marginTop: 3 * u }}>Yükleniyor…</Text>
              : !list.length ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.4 * u, textAlign: 'center', marginTop: 3 * u }}>{panel === 'ark' ? 'Henüz arkadaşın yok. Lobideki "Arkadaşlar" düğmesinden kullanıcı adıyla ekleyebilirsin.' : 'Şu an lobide başka oyuncu yok.'}</Text>
              : list.map(k => (
                <View key={k.oyuncu || k.ad} style={{ flexDirection: 'row', alignItems: 'center', gap: 1.4 * u, paddingVertical: 1 * u, borderBottomWidth: 0.15 * u, borderColor: 'rgba(255,255,255,0.12)' }}>
                  <Yuz u={u} ad={k.ad} foto={k.foto} size={6} />
                  <View style={{ flex: 1 }}>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: RENK.beyaz, fontWeight: '900', fontSize: 3 * u }}>{k.ad}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.6 * u }}><Coin s={2.4 * u} /><Text allowFontScaling={false} style={{ color: GOLD, fontWeight: '900', fontSize: 2.4 * u }}>{L.chipFmt(k.cip || 0)}</Text></View>
                    <Text allowFontScaling={false} style={{ color: once(k.son) === 'Çevrimiçi' ? RENK.yesil : RENK.sonuk, fontSize: 2.2 * u, fontWeight: '800' }}>{once(k.son) || 'Çevrimdışı'}</Text>
                  </View>
                  {(() => {   // gönderilince 7'den geriye sayar, sonra yeniden "DAVET ET" olur
                    const gz = gonderildi[k.oyuncu || k.ad], kal = gz > 0 ? Math.ceil((gz + DAVET_ARA - Date.now()) / 1000) : 0;
                    const dur = gz === -1 || kal > 0;   // beklerken ahşap düğme: yazı net okunsun
                    return <Btn u={u} pri={!dur} label={gz === -1 ? 'Davet Kapalı' : kal > 0 ? 'Gönderildi · ' + kal : 'DAVET ET'} disabled={dur} onPress={() => davetEt(k)} style={[{ width: 24 * u, minHeight: 6.6 * u }, dur && { opacity: 0.8 }]} />;
                  })()}
                </View>
              ))}
          </ScrollView>
        </View>
      ) : null}

      <Bildirim u={u} ins={ins} msg={msg && msg.m} bad={!!(msg && msg.bad)} sag={panel ? Math.min(W * 0.58, 120 * u) : 0} />
    </View>
  );
}
