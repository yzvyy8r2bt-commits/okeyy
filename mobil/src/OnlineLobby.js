// Çevrimiçi lobi (deneme): gerçek oyuncuların masaları sunucudan gelir.
// Masa aç, boş koltuğa otur, 4 kişi olunca oyun başlar. Çipler sunucuda tutulur.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Image, useWindowDimensions } from 'react-native';
import { Text } from './Yazi';
import { C, Btn, Toggle, Coin, NUM_FONT, Sheet, cyc, tone, KapatX } from './ui';
import { useGeri } from './geri';
import * as L from './lobby';
import * as N from './net';
import { DOKU } from './media';
import Liderlik from './Liderlik';

const fmt = n => L.chipFmt(n || 0);
const PENS = [['rekor', 'Rekorlu'], ['okeyCal', 'Okey çaldırma cezası'], ['herTas', 'Her taş cezası'], ['yanAc', 'Yandan açtırma cezası'], ['gosterge', 'Gösterge']];
const tags = a => [a.team ? 'Eşli' : 'Tek', a.hands + ' El', a.mode === 'katlamali' ? 'Katlamalı' : 'Katlamasız', a.hard ? 'Yardımsız' : 'Yardımlı'];

export default function OnlineLobby({ u, ins, onBack, onStart, set, initSalon, autoQuick }) {
  const WIN = useWindowDimensions();   // arka plan resmi tüm ekranı kaplasın
  const [me, setMe] = useState(null);
  const [err, setErr] = useState(null);
  const [salon, setSalon] = useState(Number.isInteger(initSalon) ? initSalon : 1);
  const [tables, setTables] = useState(null);
  const [seated, setSeated] = useState(null);     // oturduğum masa (bekleme)
  const [create, setCreate] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flt, setFlt] = useState({ hands: 'any', team: 'any', mode: 'any' });   // masa filtresi
  const [fltOpen, setFltOpen] = useState(false);
  const [prof, setProf] = useState(false);
  const [lid, setLid] = useState(false);
  const mt = useRef(null);
  const say = (m, bad) => { clearTimeout(mt.current); setMsg({ m, bad }); mt.current = setTimeout(() => setMsg(null), 3500); };
  useGeri(true, () => { if (!seated) onBack(); });   // Android geri tuşu

  // giriş: misafir hesap (ilk seferde açılır), oturduğun masa varsa oraya dön
  useEffect(() => {
    let dead = false;
    (async () => {
      const r = await N.login();
      if (dead) return;
      if (!r.ok) { setErr(r.msg || 'Sunucuya bağlanılamadı.'); return; }
      setMe(r.oyuncu);
      if (r.masa) setSeated(r.masa);
    })();
    return () => { dead = true; clearTimeout(mt.current); };
  }, []);
  const refreshMe = useCallback(async () => { const p = await N.me(); if (p) setMe(p); }, []);

  // masalar: 3 saniyede bir yenilenir
  useEffect(() => {
    if (!me) return;
    let dead = false;
    const load = async () => { const t = await N.tablesIn(salon); if (!dead && t) setTables(t); };
    load(); const id = setInterval(load, 3000);
    return () => { dead = true; clearInterval(id); };
  }, [me, salon]);

  // oturduğum masa: doldu mu, oyun başladı mı
  const [wait, setWait] = useState(null);
  useEffect(() => {
    if (!seated) { setWait(null); return; }
    let dead = false;
    const look = async () => {
      const h = await N.tableHead(seated);
      if (dead) return;
      if (h === null) return;   // cevap gelmedi: masa kapandı sanma
      if (!h) { setSeated(null); return; }
      setWait(h);
      // masa boş kalınca süre dolar: sunucu boş koltuklara bot oturtup oyunu başlatır
      if (h.durum === 'bekliyor' && h.son_tarih && Date.now() > N.telZaman(h.son_tarih) + 800) N.timeUp(seated);
      if (h.durum === 'oynaniyor') {
        const v = await N.myView(seated);
        if (!dead && v) onStart({ masa: h.id, seat: v.koltuk, view: v.gorunum, surum: v.surum, head: h });
      } else if (h.durum === 'bitti') setSeated(null);
    };
    look(); const id = setInterval(look, 1500);
    return () => { dead = true; clearInterval(id); };
  }, [seated]);

  const sit = async (t) => {
    if (busy) return; setBusy(true);
    const r = await N.sit(t.id);
    setBusy(false);
    if (!r.ok) { say(r.msg, true); return; }
    setSeated(t.id); refreshMe();
  };
  const leave = async () => {
    if (!seated || busy) return; setBusy(true);
    const r = await N.leave(seated);
    setBusy(false);
    if (!r.ok) { say(r.msg, true); return; }
    setSeated(null); refreshMe();
  };
  const gift = async () => {
    const r = await N.takeGift();
    if (!r.ok) { say(r.msg, true); return; }
    say(r.gun + '. gün hediyesi: +' + fmt(r.amt) + ' çip'); refreshMe();
  };
  // Hemen Oyna: bu salonda Hemen Oyna ayarlarına uyan, en kalabalık masaya otur; yoksa o ayarlarla masa aç
  const quick = async () => {
    if (busy || seated) return;
    const q = { hands: 'any', team: 'any', hard: 'any', mode: 'any', pen: {}, ...((set && set.qp) || {}) };
    const any = v => v === 'any' || v === undefined;
    const fit = t => (any(q.hands) || t.ayar.hands === q.hands) && (any(q.team) || !!t.ayar.team === q.team) && (any(q.mode) || t.ayar.mode === q.mode) && (any(q.hard) || !!t.ayar.hard === q.hard)
      && PENS.every(([k]) => any(q.pen[k]) || ((t.ayar.pen || {})[k] !== false) === q.pen[k]);
    const list = (tables || []).filter(t => fit(t) && t.isim.filter(Boolean).length < 4 && (me ? me.cip >= t.bahis : true)).sort((a, b) => b.isim.filter(Boolean).length - a.isim.filter(Boolean).length);
    if (list.length) { sit(list[0]); return; }
    const s0 = L.SALONS[salon], pen = {}; PENS.forEach(([k]) => { pen[k] = q.pen[k] === false ? false : true; });
    setBusy(true);
    const r = await N.createTable(salon, s0.min, { hands: any(q.hands) ? s0.hands[0] : (s0.hands.includes(q.hands) ? q.hands : s0.hands[0]), team: any(q.team) ? false : q.team, mode: any(q.mode) ? 'katlamali' : q.mode, hard: any(q.hard) ? false : q.hard, pen });
    setBusy(false);
    if (!r.ok) { say(r.msg, true); return; }
    setSeated(r.masa); refreshMe(); say('Uygun masa yoktu, senin için yeni masa açıldı.');
  };
  // lobiden Hemen Oyna ile gelindiyse masalar yüklenince bir kez otomatik otur
  const autoDone = useRef(false);
  useEffect(() => {
    if (!autoQuick || autoDone.current || !me || !tables || seated) return;
    autoDone.current = true; quick();
  }, [autoQuick, me, tables, seated]);
  const openCreate = () => {
    const s = L.SALONS[salon];
    setCreate({ bet: s.min, hands: s.hands[0], team: false, mode: 'katlamali', hard: false, pen: { rekor: true, okeyCal: true, herTas: true, yanAc: true, gosterge: true } });
  };
  const doCreate = async () => {
    if (busy) return; setBusy(true);
    const c = create;
    const r = await N.createTable(salon, c.bet, { hands: c.hands, team: c.team, mode: c.mode, hard: c.hard, pen: c.pen });
    setBusy(false);
    if (!r.ok) { say(r.msg, true); return; }
    setCreate(null); setSeated(r.masa); refreshMe();
  };

  const s = L.SALONS[salon];
  const padX = Math.max(ins.left, ins.right, 2 * u);
  if (err) return (
    <View style={[st.root, { alignItems: 'center', justifyContent: 'center', padding: 4 * u }]}>
      <Text allowFontScaling={false} style={{ color: C.bad, fontSize: 3.2 * u, fontWeight: '800', textAlign: 'center' }}>{err}</Text>
      <View style={{ flexDirection: 'row', gap: 2 * u, marginTop: 3 * u }}>
        <Btn u={u} pri label="Tekrar Dene" onPress={() => { setErr(null); N.login().then(r => (r.ok ? (setMe(r.oyuncu), r.masa && setSeated(r.masa)) : setErr(r.msg))); }} />
        <Btn u={u} label="Geri" onPress={onBack} />
      </View>
    </View>
  );
  return (
    <View style={[st.root, { paddingLeft: padX, paddingRight: padX, paddingTop: Math.max(ins.top, 1.4 * u) }]}>
      <Image pointerEvents="none" source={DOKU.lobi} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, width: WIN.width, height: WIN.height }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,8,2,0.28)' }} />
      {/* üst şerit */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.6 * u, minHeight: 8 * u }}>
        <Btn u={u} sm label="‹ Geri" onPress={onBack} />
        <Pressable onPress={() => me && setProf(true)}>
          <Text allowFontScaling={false} style={{ color: C.ink, fontWeight: '900', fontSize: 3 * u }}>{me ? me.ad : '…'}</Text>
          <Text allowFontScaling={false} style={{ color: '#7ef0b5', fontWeight: '800', fontSize: 1.9 * u }}>● ÇEVRİMİÇİ (DENEME){me ? '  ·  Seviye ' + L.levelInfo(me.xp || 0).lv : ''}</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <View style={[st.pill, { paddingHorizontal: 1.6 * u, height: 6.4 * u, borderRadius: 3.2 * u, gap: u }]}>
          <Coin s={3.2 * u} />
          <Text allowFontScaling={false} style={{ color: C.amber, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.2 * u }}>{me ? fmt(me.cip) : '…'}</Text>
        </View>
        <Btn u={u} sm label="Liderlik Tablosu" onPress={() => setLid(true)} />
        <Btn u={u} sm label="Günlük Hediye" onPress={gift} />
      </View>

      {/* salon seçimi */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 * u, marginTop: 1 * u, paddingVertical: 0.6 * u, borderRadius: 2 * u, backgroundColor: s.hue ? s.hue[1] + 'cc' : 'transparent', borderWidth: 1, borderColor: s.hue ? s.hue[0] : 'transparent' }}>
        <Btn u={u} sm label="◀" onPress={() => setSalon((salon + L.SALONS.length - 1) % L.SALONS.length)} />
        <View style={{ alignItems: 'center', minWidth: 40 * u }}>
          <Text allowFontScaling={false} style={{ color: C.amber, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 4 * u }}>{s.name}</Text>
          <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2 * u }}>Bahis {L.chipShort(s.min)} – {L.chipShort(s.max)}</Text>
        </View>
        <Btn u={u} sm label="▶" onPress={() => setSalon((salon + 1) % L.SALONS.length)} />
      </View>

      {/* masalar */}
      <ScrollView style={{ flex: 1, marginTop: 1.2 * u }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 1.4 * u, justifyContent: 'center', paddingBottom: 2 * u }}>
        {tables === null ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.6 * u, marginTop: 6 * u }}>Masalar yükleniyor…</Text> : null}
        {tables && !tables.length ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.6 * u, marginTop: 6 * u, textAlign: 'center' }}>Bu salonda bekleyen masa yok.{'\n'}"Masa Aç" ile ilk masayı sen aç.</Text> : null}
        {(tables || []).filter(t => (flt.hands === 'any' || t.ayar.hands === flt.hands) && (flt.team === 'any' || !!t.ayar.team === flt.team) && (flt.mode === 'any' || t.ayar.mode === flt.mode)).map(t => {
          const full = t.isim.filter(Boolean).length;
          return (
            <View key={t.id} style={[st.card, { width: '31%', borderRadius: 1.8 * u, padding: 1.4 * u }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u }}>
                <Coin s={2.6 * u} />
                <Text allowFontScaling={false} style={{ color: C.amber, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3 * u }}>{fmt(t.bahis)}</Text>
                <View style={{ flex: 1 }} />
                <Text allowFontScaling={false} style={{ color: C.ink, fontWeight: '800', fontSize: 2.4 * u }}>{full}/4</Text>
              </View>
              <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 1.9 * u, marginTop: 0.4 * u }}>{tags(t.ayar).join(' · ')}</Text>
              <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: '#7ef0b5', fontSize: 1.7 * u, marginTop: 0.3 * u }}>{PENS.filter(([k]) => t.ayar.pen && t.ayar.pen[k] !== false).map(([, n]) => n).join(' · ') || 'Cezasız'}</Text>
              <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: C.ink, fontSize: 2 * u, marginTop: 0.5 * u }}>{t.isim.filter(Boolean).join(', ')}</Text>
              <Btn u={u} sm pri label={seated === t.id ? 'Buradasın' : 'Otur'} disabled={!!seated || full >= 4} onPress={() => sit(t)} style={{ marginTop: 0.8 * u }} />
            </View>
          );
        })}
      </ScrollView>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 1.6 * u, paddingBottom: Math.max(ins.bottom, 1.4 * u) }}>
        <Btn u={u} pri label="Masa Aç" disabled={!!seated} onPress={openCreate} style={{ minWidth: 24 * u }} />
        <Btn u={u} pri label="Hemen Oyna" disabled={!!seated || !tables} onPress={quick} style={{ minWidth: 30 * u }} />
        <Btn u={u} label={'⚙ Masa Filtrele' + (flt.hands !== 'any' || flt.team !== 'any' || flt.mode !== 'any' ? ' •' : '')} onPress={() => setFltOpen(true)} style={{ minWidth: 26 * u }} />
      </View>

      {msg ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 11 * u, alignItems: 'center' }}><Text allowFontScaling={false} style={{ color: msg.bad ? '#ffd0cb' : '#d6ffe9', backgroundColor: 'rgba(0,0,0,0.8)', overflow: 'hidden', borderRadius: 1.4 * u, paddingHorizontal: 2 * u, paddingVertical: 1 * u, fontSize: 2.5 * u, fontWeight: '700' }}>{msg.m}</Text></View> : null}

      {/* bekleme: masaya oturdun */}
      <Sheet visible={!!seated}>
        <View style={st.bg}>
          <View style={[st.modal, { width: '60%', borderRadius: 2.4 * u, padding: 3 * u, alignItems: 'center' }]}>
            <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '900', fontSize: 4 * u }}>Masaya oturdun</Text>
            {wait ? <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.3 * u, marginTop: 0.6 * u }}>{(L.salonOf(wait.salon) || L.SALONS[0]).name} · {fmt(wait.bahis)} çip · {tags(wait.ayar).join(' · ')}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 2 * u, marginTop: 2.4 * u }}>
              {[0, 1, 2, 3].map(k => {
                const n = wait && wait.isim[k];
                return (
                  <View key={k} style={{ alignItems: 'center', width: 16 * u }}>
                    <View style={{ width: 7 * u, height: 7 * u, borderRadius: 3.5 * u, backgroundColor: n ? '#f29a32' : 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: n ? '#ffd27a' : 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
                      <Text allowFontScaling={false} style={{ color: n ? '#2d1800' : C.muted, fontWeight: '900', fontSize: 3.2 * u }}>{n ? n[0] : '?'}</Text>
                    </View>
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ color: n ? C.ink : C.muted, fontSize: 2 * u, marginTop: 0.6 * u }}>{n || 'Boş'}</Text>
                  </View>
                );
              })}
            </View>
            <Text allowFontScaling={false} style={{ color: C.ink, fontSize: 2.6 * u, marginTop: 2.4 * u, textAlign: 'center' }}>{wait ? 'Oyuncular bekleniyor: ' + wait.isim.filter(Boolean).length + '/4' : '…'}{'\n'}<Text style={{ color: C.muted, fontSize: 2.1 * u }}>4 kişi olunca oyun başlar ve bahis ortaya konur.</Text></Text>
            <Btn u={u} label="Masadan Kalk" onPress={leave} style={{ marginTop: 2.4 * u, minWidth: 30 * u }} />
          </View>
        </View>
      </Sheet>

      {/* masa filtrele */}
      <Sheet visible={fltOpen}>
        <View style={st.bg}>
          <View style={[st.modal, { width: '56%', borderRadius: 2.4 * u, padding: 2.6 * u, gap: 1.2 * u }]}>
            <KapatX u={u} onPress={() => setFltOpen(false)} />
            <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '900', fontSize: 4 * u, textAlign: 'center' }}>Masa Filtrele</Text>
            <Row u={u} label="El sayısı" val={flt.hands === 'any' ? 'Hepsi' : flt.hands + ' El'} onPrev={() => setFlt({ ...flt, hands: cyc(['any', ...s.hands], flt.hands, -1) })} onNext={() => setFlt({ ...flt, hands: cyc(['any', ...s.hands], flt.hands, 1) })} />
            <Row u={u} label="Tek / Eşli" val={flt.team === 'any' ? 'Hepsi' : flt.team ? 'Eşli' : 'Tek'} onPrev={() => setFlt({ ...flt, team: cyc([false, 'any', true], flt.team, -1) })} onNext={() => setFlt({ ...flt, team: cyc([false, 'any', true], flt.team, 1) })} />
            <Row u={u} label="Katlamalı / Katlamasız" val={flt.mode === 'any' ? 'Hepsi' : flt.mode === 'katlamali' ? 'Katlamalı' : 'Katlamasız'} onPrev={() => setFlt({ ...flt, mode: cyc(['katlamali', 'any', 'klasik'], flt.mode, -1) })} onNext={() => setFlt({ ...flt, mode: cyc(['katlamali', 'any', 'klasik'], flt.mode, 1) })} />
            <View style={{ flexDirection: 'row', gap: 1.4 * u, marginTop: 0.6 * u }}>
              <Btn u={u} pri label="Tamam" onPress={() => setFltOpen(false)} style={{ flex: 1 }} />
              <Btn u={u} label="Temizle" onPress={() => setFlt({ hands: 'any', team: 'any', mode: 'any' })} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Sheet>

      <Liderlik u={u} visible={lid} onClose={() => setLid(false)} />

      {/* profil */}
      <Sheet visible={prof && !!me}>
        <View style={st.bg}>
          {me ? (() => { const lv = L.levelInfo(me.xp || 0); return (
            <View style={[st.modal, { width: '50%', borderRadius: 2.4 * u, padding: 3 * u, alignItems: 'center', gap: 0.8 * u }]}>
              <KapatX u={u} onPress={() => setProf(false)} />
              <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '900', fontSize: 4 * u }}>{me.ad}</Text>
              <Text allowFontScaling={false} style={{ color: C.ink, fontSize: 2.8 * u, fontWeight: '800' }}>Seviye {lv.lv}</Text>
              <View style={{ width: '80%', height: 1.4 * u, borderRadius: u, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}><View style={{ width: Math.round(100 * lv.rest / lv.need) + '%', height: '100%', backgroundColor: C.good }} /></View>
              <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 2.1 * u }}>Sonraki seviyeye {lv.need - lv.rest} puan</Text>
              <View style={{ flexDirection: 'row', gap: 3 * u, marginTop: 1.4 * u }}>
                {[['Çip', fmt(me.cip)], ['Oyun', me.oyun || 0], ['Kazandığı', me.galibiyet || 0], ['Kazanma', me.oyun ? Math.round(100 * (me.galibiyet || 0) / me.oyun) + '%' : '—']].map(([k, v]) => (
                  <View key={k} style={{ alignItems: 'center' }}>
                    <Text allowFontScaling={false} style={{ color: C.ink, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 3.4 * u }}>{v}</Text>
                    <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 1.9 * u }}>{k}</Text>
                  </View>
                ))}
              </View>
              <Btn u={u} pri label="Kapat" onPress={() => setProf(false)} style={{ marginTop: 1.6 * u, minWidth: 24 * u }} />
            </View>); })() : null}
        </View>
      </Sheet>

      {/* masa aç */}
      <Sheet visible={!!create}>
        <View style={st.bg}>
          {create ? (
            <View style={[st.modal, { width: '84%', maxHeight: '96%', borderRadius: 2.4 * u, padding: 2.4 * u }]}>
              <KapatX u={u} onPress={() => setCreate(null)} />
              <Text allowFontScaling={false} style={{ color: C.amber, fontWeight: '900', fontSize: 4 * u, textAlign: 'center' }}>Masa Aç · {s.name}</Text>
              <View style={{ flexDirection: 'row', gap: 2 * u, marginTop: 1.2 * u }}>
                <View style={{ flex: 1, gap: 1 * u }}>
                  <Row u={u} label="Bahis" val={fmt(create.bet)} onPrev={() => setCreate({ ...create, bet: Math.max(s.min, create.bet - s.step) })} onNext={() => setCreate({ ...create, bet: Math.min(s.max, create.bet + s.step) })} />
                  <Row u={u} label="El sayısı" val={create.hands + ' El'} onPrev={() => setCreate({ ...create, hands: s.hands[(s.hands.indexOf(create.hands) + s.hands.length - 1) % s.hands.length] })} onNext={() => setCreate({ ...create, hands: s.hands[(s.hands.indexOf(create.hands) + 1) % s.hands.length] })} />
                  <Row u={u} label="Oyun" val={create.mode === 'katlamali' ? 'Katlamalı' : 'Katlamasız'} onPrev={() => setCreate({ ...create, mode: create.mode === 'katlamali' ? 'klasik' : 'katlamali' })} onNext={() => setCreate({ ...create, mode: create.mode === 'katlamali' ? 'klasik' : 'katlamali' })} />
                  <Row u={u} label="Biçim" val={create.team ? 'Eşli' : 'Tek'} onPrev={() => setCreate({ ...create, team: !create.team })} onNext={() => setCreate({ ...create, team: !create.team })} />
                  <Row u={u} label="Yardım" val={create.hard ? 'Yardımsız' : 'Yardımlı'} onPrev={() => setCreate({ ...create, hard: !create.hard })} onNext={() => setCreate({ ...create, hard: !create.hard })} />
                </View>
                <View style={{ flex: 1.2 }}>
                  {PENS.map(([k, n]) => (
                    <Toggle key={k} u={u} label={n} on={create.pen[k] !== false} onPress={() => {
                      const pen = { ...create.pen, [k]: create.pen[k] === false };
                      if (k === 'herTas' && pen.herTas) pen.yanAc = true;
                      if (k === 'yanAc' && !pen.yanAc) pen.herTas = false;
                      setCreate({ ...create, pen });
                    }} />
                  ))}
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 1.6 * u, marginTop: 1.4 * u }}>
                <Btn u={u} pri label="Masayı Aç ve Otur" onPress={doCreate} style={{ flex: 1.3 }} />
                <Btn u={u} label="Vazgeç" onPress={() => setCreate(null)} style={{ flex: 1 }} />
              </View>
            </View>
          ) : null}
        </View>
      </Sheet>
    </View>
  );
}

function Row({ u, label, val, onPrev, onNext }) {
  return (
    <View>
      <Text allowFontScaling={false} style={{ color: C.muted, fontSize: 1.9 * u, textAlign: 'center' }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 0.8 * u }}>
        <Btn u={u} sm label="‹" onPress={onPrev} style={{ width: 8 * u }} />
        <View style={[{ flex: 1, height: 6.6 * u, borderRadius: 1.2 * u, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' }, tone(val) && { backgroundColor: tone(val).bg, borderWidth: 2, borderColor: tone(val).bd }]}>
          <Text allowFontScaling={false} style={{ color: tone(val) ? tone(val).fg : C.ink, fontFamily: NUM_FONT, fontWeight: '800', fontSize: 2.8 * u }}>{val}</Text>
        </View>
        <Btn u={u} sm label="›" onPress={onNext} style={{ width: 8 * u }} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1a0b33' },
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(255,187,51,0.4)' },
  card: { backgroundColor: 'rgba(15,90,58,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  bg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  modal: { backgroundColor: '#241048', borderWidth: 1, borderColor: 'rgba(170,130,255,0.5)' },
});
