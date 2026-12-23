-- 23 Aralık 2026 denetiminde bulunan veritabanı düzeltmeleri.
-- Sıra önemli: bu dosya, yeni "satin-al" ve "oyun" fonksiyonlarından ÖNCE uygulanır (onlar buradaki işlemleri çağırır).

-- 1) SATIN ALMA: makbuz ve çip tek işlemde. Eskiden önce makbuz kaydediliyor, çip sonra ekleniyordu;
--    arada veritabanı takılırsa ikinci deneme "zaten eklenmiş" sanılıyor, çip hiç gelmiyordu.
alter table public.satin_alimlar add column if not exists oyuncu uuid;
alter table public.satin_alimlar add column if not exists hediye_kime uuid;
alter table public.satin_alimlar add column if not exists hediye_bot text;
alter table public.satin_alimlar add column if not exists hesaba boolean not null default false;   -- çip çevrimiçi hesaba mı eklendi (iade olursa oradan düşülür)
create or replace function public.satin_al_isle(p_id text, p_platform text, p_urun text, p_cip bigint, p_cihaz text, p_ortam text,
  p_uid uuid, p_online boolean, p_kime uuid, p_bot text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare eski satin_alimlar%rowtype; ark boolean := false; bakiye_ bigint;
begin
  -- alıcı yoksa ya da kendisiyse para boşa gitmesin: alana eklenir
  if p_kime is not null then
    ark := p_uid is not null and arkadas_mi(p_uid, p_kime);
    if p_kime = p_uid or not exists (select 1 from oyuncular where id = p_kime) then p_kime := null; ark := false; end if;
  end if;
  if p_kime is not null or not exists (select 1 from bot_oyuncu where ad = p_bot) then p_bot := null; end if;

  insert into satin_alimlar (id, platform, urun, cip, cihaz, ortam, oyuncu, hediye_kime, hediye_bot, hesaba)
    values (p_id, p_platform, p_urun, p_cip, p_cihaz, p_ortam, p_uid, p_kime, p_bot, p_uid is not null and coalesce(p_online, false)) on conflict (id) do nothing;
  if not found then   -- bu makbuz daha önce işlendi: aynı telefonsa yeniden onayla (çip ikinci kez eklenmez), başka telefonsa reddet
    select * into eski from satin_alimlar where id = p_id;
    if eski.cihaz is distinct from p_cihaz then return json_build_object('ok', false, 'msg', 'Bu satın alma daha önce kullanılmış'); end if;
    return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', p_cip, 'tekrar', true,
      'hediye', p_kime is not null or p_bot is not null, 'hesap', p_uid is not null and coalesce(p_online, false), 'bakiye', (select cip from oyuncular where id = p_uid));
  end if;

  if p_bot is not null then
    perform bot_cip(p_bot, p_cip);
    return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', p_cip, 'hediye', true, 'dogrudan', true);
  end if;
  if p_kime is not null then
    if ark then   -- arkadaş: "Topla" bekleyen hediyesine yazılır
      insert into cip_hediyeleri (kimden, kime, miktar, tur) values (p_uid, p_kime, p_cip, 'satin');
    else          -- arkadaş değil (oyun içi profilden): doğrudan hesabına geçer
      perform cip_degistir(p_kime, p_cip);
      insert into cip_hediyeleri (kimden, kime, miktar, tur, toplandi) values (p_uid, p_kime, p_cip, 'satin', now());
    end if;
    return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', p_cip, 'hediye', true, 'dogrudan', not ark);
  end if;
  if p_uid is not null and p_urun = 'isim_karti' then update oyuncular set isim_hakki = isim_hakki + 1 where id = p_uid; end if;
  if p_uid is not null and p_urun = 'kahvehane_3' then update oyuncular set kahvehane_hakki = kahvehane_hakki + 3 where id = p_uid; end if;
  if p_uid is not null and coalesce(p_online, false) and p_cip > 0 then
    bakiye_ := cip_degistir(p_uid, p_cip);
    return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', p_cip, 'hesap', true, 'bakiye', bakiye_);
  end if;
  return json_build_object('ok', true, 'id', p_id, 'urun', p_urun, 'cip', p_cip);
end $$;

-- 2) ÖDÜLLER: aynı anda gelen istekler sıraya girer (satır kilidi). Eskiden aynı anda çok istek ödülü kat kat veriyordu.
create or replace function public.gunluk_hediye_al(p_oyuncu uuid, p_miktar bigint[])
returns json language plpgsql security definer set search_path to 'public' as $$
declare r oyuncular%rowtype; t date := bugun(); g int; amt bigint;
begin
  select * into r from oyuncular where id = p_oyuncu for update;
  if not found then return json_build_object('ok', false, 'msg', 'Oyuncu yok.'); end if;
  if r.hediye_gun = t then return json_build_object('ok', false, 'msg', 'Bugünün hediyesini aldın.'); end if;
  g := case when r.hediye_gun = t - 1 then (r.hediye_seri % 7) + 1 else 1 end;
  amt := p_miktar[g];
  if amt is null then return json_build_object('ok', false, 'msg', 'Hediye bulunamadı.'); end if;
  update oyuncular set hediye_gun = t, hediye_seri = g, cip = cip + amt where id = p_oyuncu returning cip into r.cip;
  return json_build_object('ok', true, 'gun', g, 'amt', amt, 'cip', r.cip);
end $$;

create or replace function public.cip_gonder(kime_ uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); son timestamptz;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if not arkadas_mi(me, kime_) then return json_build_object('ok', false, 'msg', 'Sadece arkadaşlarına çip gönderebilirsin.'); end if;
  perform 1 from oyuncular where id = me for update;   -- aynı anda gelen ikinci istek burada bekler
  select max(olusturma) into son from cip_hediyeleri where kimden = me and kime = kime_ and tur = 'gunluk';
  if son is not null and son > now() - interval '24 hours' then
    return json_build_object('ok', false, 'msg', 'Bu arkadaşına bugün zaten çip gönderdin. ' || ceil(extract(epoch from (son + interval '24 hours' - now())) / 3600)::int || ' saat sonra tekrar gönderebilirsin.');
  end if;
  insert into cip_hediyeleri (kimden, kime, miktar, tur) values (me, kime_, 500, 'gunluk');
  return json_build_object('ok', true, 'msg', '500 hediye çip gönderildi.');
end $$;

create or replace function public.cip_gonder_hepsi()
returns json language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); n int := 0; f record;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  perform 1 from oyuncular where id = me for update;
  for f in select case when kimden = me then kime else kimden end as o from arkadaslar where durum = 'kabul' and me in (kimden, kime) loop
    if not exists (select 1 from cip_hediyeleri where kimden = me and kime = f.o and tur = 'gunluk' and olusturma > now() - interval '24 hours') then
      insert into cip_hediyeleri (kimden, kime, miktar, tur) values (me, f.o, 500, 'gunluk'); n := n + 1;
    end if;
  end loop;
  return json_build_object('ok', n > 0, 'n', n, 'msg', case when n > 0 then n || ' arkadaşına 500''er hediye çip gönderildi.' else 'Bugün bütün arkadaşlarına zaten gönderdin.' end);
end $$;

CREATE OR REPLACE FUNCTION public.gorev_kontrol(p uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t record; k int; v bigint; o record; msgs jsonb := '[]'::jsonb; tur int := 0; degisti boolean := true; xp_ bigint;
  g date := bugun(); d record; tum int; roman text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X'];
begin
  perform 1 from oyuncular where id = p for update;   -- aynı anda iki sayım aynı ödülü iki kez vermesin
  while degisti and tur < 6 loop
    degisti := false; tur := tur + 1;
    select xp into xp_ from oyuncular where id = p; if not found then return msgs; end if;
    for t in select * from gorev_tanim loop
      select coalesce((select asama from gorev_asama where oyuncu = p and gorev = t.id), 0) into k;
      if k >= array_length(t.hedefler, 1) then continue; end if;
      v := case t.sayac
        when 'level' then gorev_lv(xp_)
        when 'friends' then (select count(*) from arkadaslar where durum = 'kabul' and (kimden = p or kime = p))
        else coalesce((select deger from gorev_sayac where oyuncu = p and anahtar = t.sayac), 0) end;
      while k < array_length(t.hedefler, 1) and v >= t.hedefler[k + 1] loop
        select * into o from gorev_odul(t.zorluk, k);
        k := k + 1;
        update oyuncular set cip = cip + o.cip, xp = xp + o.dp where id = p;
        msgs := msgs || jsonb_build_object('t', 'Görev: ' || t.ad || ' ' || roman[k] || ' tamamlandı', 'cip', o.cip, 'dp', o.dp);
        degisti := true;
      end loop;
      insert into gorev_asama (oyuncu, gorev, asama) values (p, t.id, k) on conflict (oyuncu, gorev) do update set asama = excluded.asama where gorev_asama.asama < excluded.asama;
    end loop;
  end loop;
  for d in select gt.* from gunluk_tanim gt where gt.id = any(gunun_gorevleri(p, g)) loop
    if exists (select 1 from gunluk_tamam where oyuncu = p and gun = g and gorev = d.id) then continue; end if;
    if coalesce((select deger from gunluk_sayac where oyuncu = p and gun = g and anahtar = d.sayac), 0) >= d.hedef then
      insert into gunluk_tamam values (p, g, d.id);
      update oyuncular set cip = cip + 2000, xp = xp + 30 where id = p;
      msgs := msgs || jsonb_build_object('t', 'Günlük görev: ' || d.metin, 'cip', 2000, 'dp', 30);
    end if;
  end loop;
  select count(*) into tum from gunluk_tamam where oyuncu = p and gun = g and gorev like 'd\_%';
  if tum >= 3 and not exists (select 1 from gunluk_tamam where oyuncu = p and gun = g and gorev = 'hepsi') then
    insert into gunluk_tamam values (p, g, 'hepsi');
    update oyuncular set cip = cip + 5000, xp = xp + 50 where id = p;
    msgs := msgs || jsonb_build_object('t', 'Bugünün bütün görevleri tamam! Bonus', 'cip', 5000, 'dp', 50);
  end if;
  return msgs;
end $function$;

CREATE OR REPLACE FUNCTION public.cip_topla(kimden_ uuid DEFAULT NULL::uuid, yerel boolean DEFAULT false)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); top bigint := 0; adet int := 0; bugun int; h record; yeni bigint;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  perform 1 from oyuncular where id = me for update;
  select count(*) into bugun from cip_hediyeleri where kime = me and tur = 'gunluk' and toplandi > now() - interval '24 hours';
  for h in select * from cip_hediyeleri where kime = me and toplandi is null and (kimden_ is null or kimden = kimden_) order by id for update loop
    if h.tur = 'gunluk' then
      if bugun >= 40 then continue; end if;
      if not arkadas_mi(me, h.kimden) then continue; end if;
      bugun := bugun + 1;
    end if;
    update cip_hediyeleri set toplandi = now() where id = h.id;
    top := top + h.miktar; adet := adet + 1;
  end loop;
  if adet = 0 then return json_build_object('ok', false, 'msg', case when bugun >= 40 then 'Bugünlük hediye toplama sınırına ulaştın (40). Yarın tekrar dene.' else 'Toplanacak hediye yok.' end); end if;
  if not yerel then update oyuncular set cip = cip + top where id = me returning cip into yeni; end if;
  return json_build_object('ok', true, 'miktar', top, 'adet', adet, 'cip', yeni, 'msg', '+' || top || ' hediye çip eklendi!');
end $function$;

-- 3) LOBİ: hazır masaya tam o anda bir oyuncu oturduysa masa silinmesin, oyuncunun adı ezilmesin
CREATE OR REPLACE FUNCTION public.lobi_degis()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; k int; dolu int; ad text; yeni text[];
begin
  for m in select id, salon, bahis, isim as ad_dizi from masalar
           where durum = 'bekliyor' and not ozel and coalesce(array_length(array_remove(koltuk, null), 1), 0) = 0
  loop
    if random() < 0.12 then delete from masalar where id = m.id and durum = 'bekliyor' and coalesce(array_length(array_remove(koltuk, null), 1), 0) = 0; continue; end if;
    yeni := m.ad_dizi; dolu := coalesce(array_length(array_remove(yeni, null), 1), 0);
    if random() < 0.2 then
      k := 1 + floor(random() * 4)::int;
      if yeni[k] is null and dolu < 3 then ad := bot_sec(m.salon, yeni, m.bahis); if ad is not null then yeni[k] := ad; end if;
      elsif yeni[k] is not null and dolu > 1 then yeni[k] := null; end if;
      if yeni is distinct from m.ad_dizi then update masalar set isim = yeni where id = m.id and durum = 'bekliyor' and isim is not distinct from m.ad_dizi and coalesce(array_length(array_remove(koltuk, null), 1), 0) = 0; end if;
    end if;
  end loop;
end $function$;

-- 4) FOTOĞRAF: yalnız kendi yüklediği resim kaydedilebilir (başka sitenin adresi yazılamaz)
create or replace function public.foto_kaydet(adres text)
returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if adres is not null and adres !~ ('^https://auldmowasprpkdlbnhnj\.supabase\.co/storage/v1/object/public/profil/' || auth.uid()::text || '/foto\.jpg(\?v=[0-9]{1,16})?$') then
    return json_build_object('ok', false, 'msg', 'Geçersiz fotoğraf.');
  end if;
  update oyuncular set foto = adres where id = auth.uid();
  return json_build_object('ok', true);
end $$;

-- 5) ŞİKÂYETLER: oyuncuların "Bildir" kayıtları yöneticinin "Gelen Bildirimler" penceresinde görünür (şikâyetlerin numarası eksi)
create or replace function public.geri_bildirimler()
returns json language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from oyuncular where id = me and yonetici) then return null; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'ad', ad, 'tur', tur, 'metin', metin, 'surum', surum, 'cihaz', cihaz, 'durum', durum, 'zaman', zaman) order by zaman desc)
    from (
      select * from (
        select g.id, g.ad, g.tur, g.metin, g.surum, g.cihaz, g.durum, g.olusma as zaman from geri_bildirim g
        union all
        select -b.id, a.ad, 'sikayet', left('Şikâyet edilen: ' || coalesce(s.ad, '?') || E'\nSebep: ' || b.sebep
            || case when coalesce(b.aciklama, '') <> '' then E'\nMasada yazdıkları: ' || b.aciklama else '' end
            || coalesce((select E'\nSon mesajları: ' || string_agg(x->>'metin', ' | ') from (
                 select x from json_array_elements(coalesce(b.son_mesajlar, '[]'::json)) with ordinality t(x, n) where x->>'kimden' = b.bildirilen::text order by n desc limit 8) y), ''), 1500),
          null, null, b.durum, b.olusturma
        from bildirimler b left join oyuncular a on a.id = b.bildiren left join oyuncular s on s.id = b.bildirilen
      ) h order by zaman desc limit 100
    ) x), '[]'::json);
end $$;
create or replace function public.geri_bildirim_isaretle(id_ bigint, durum_ text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from oyuncular where id = me and yonetici) then return json_build_object('ok', false); end if;
  if durum_ not in ('yeni', 'okundu') then return json_build_object('ok', false); end if;
  if id_ < 0 then update bildirimler set durum = durum_ where id = -id_; else update geri_bildirim set durum = durum_ where id = id_; end if;
  return json_build_object('ok', true);
end $$;

-- 6) ÖZEL MASA: davet kodunu ve sohbeti yalnız masada oturanlar görür
drop policy if exists "herkes masalari gorur" on public.masalar;
drop policy if exists "masa okuma" on public.masalar;
create policy "masa okuma" on public.masalar for select to authenticated using (not ozel or (select auth.uid()) = any(koltuk));

-- 7) YETKİLER: oyunun kendisi hep girişli (misafir de girişli sayılır) çalışır; girişsiz çağrı kapatıldı
revoke execute on all functions in schema public from public, anon;
grant execute on function public.gorev_lv(bigint), public.gorev_odul(integer, integer), public.bugun() to authenticated;
revoke execute on function public.satin_al_isle(text, text, text, bigint, text, text, uuid, boolean, uuid, text) from authenticated;
revoke execute on function public.gunluk_hediye_al(uuid, bigint[]) from authenticated;
grant execute on function public.satin_al_isle(text, text, text, bigint, text, text, uuid, boolean, uuid, text), public.gunluk_hediye_al(uuid, bigint[]) to service_role;
