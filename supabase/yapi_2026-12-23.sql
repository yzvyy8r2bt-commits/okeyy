-- Canlı veritabanının 23 Aralık 2026 yapısı (oyuncu verisi yok). Üstüne supabase/migrations/003 ve 004 uygulanınca 24 Aralık hali olur.
-- Yerel denemede kullanılır (test/yerel/yeniden.sh); baştaki auth / net / cron bölümleri Supabase'in kendi parçalarının taklididir.
do $$ begin
 if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
 if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if; end $$;
create schema auth; create schema storage; create schema net; create schema cron; grant usage on schema public, auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, created_at timestamptz default now(), is_anonymous boolean default true, last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('test.uid', true), '')::uuid $f$;
set check_function_bodies = off;
create sequence if not exists public.arkadaslar_id_seq;
create sequence if not exists public.bildirimler_id_seq;
create sequence if not exists public.cip_hediyeleri_id_seq;
create sequence if not exists public.davetler_id_seq;
create sequence if not exists public.geri_bildirim_id_seq;
create sequence if not exists public.masalar_id_seq;
create sequence if not exists public.mesajlar_id_seq;
create table public.arkadaslar (
  "id" bigint default nextval('arkadaslar_id_seq'::regclass) not null,
  "kimden" uuid not null,
  "kime" uuid not null,
  "durum" text default 'istek'::text not null,
  "zaman" timestamp with time zone default now() not null
);
create table public.ayarlar (
  "ad" text not null,
  "deger" text
);
create table public.bildirimler (
  "id" bigint default nextval('bildirimler_id_seq'::regclass) not null,
  "bildiren" uuid not null,
  "bildirilen" uuid not null,
  "sebep" text not null,
  "aciklama" text,
  "son_mesajlar" json,
  "olusturma" timestamp with time zone default now() not null,
  "durum" text default 'yeni'::text not null
);
create table public.bot_adlari (
  "ad" text not null
);
create table public.bot_davetler (
  "masa" bigint not null,
  "ad" text not null,
  "koltuk" integer,
  "zaman" timestamp with time zone not null,
  "kabul" boolean not null
);
create table public.bot_istekler (
  "kimden" uuid not null,
  "bot" text not null,
  "zaman" timestamp with time zone default now() not null
);
create table public.bot_oyuncu (
  "ad" text not null,
  "cip" bigint not null,
  "xp" integer default 0 not null,
  "oyun" integer default 0 not null,
  "galibiyet" integer default 0 not null,
  "uye" timestamp with time zone default now() not null,
  "son" timestamp with time zone,
  "lv" integer
);
create table public.cip_hediyeleri (
  "id" bigint default nextval('cip_hediyeleri_id_seq'::regclass) not null,
  "kimden" uuid not null,
  "kime" uuid not null,
  "miktar" bigint not null,
  "tur" text default 'gunluk'::text not null,
  "olusturma" timestamp with time zone default now() not null,
  "toplandi" timestamp with time zone
);
create table public.davetler (
  "id" bigint default nextval('davetler_id_seq'::regclass) not null,
  "kimden" uuid not null,
  "kime" uuid not null,
  "masa" bigint not null,
  "kod" text,
  "zaman" timestamp with time zone default now() not null,
  "kapali" boolean default false not null,
  "koltuk" smallint
);
create table public.engeller (
  "engelleyen" uuid not null,
  "engellenen" uuid not null,
  "olusturma" timestamp with time zone default now() not null
);
create table public.geri_bildirim (
  "id" bigint default nextval('geri_bildirim_id_seq'::regclass) not null,
  "kimden" uuid,
  "ad" text,
  "tur" text not null,
  "metin" text not null,
  "surum" text,
  "cihaz" text,
  "durum" text default 'yeni'::text not null,
  "olusma" timestamp with time zone default now() not null
);
create table public.gizli_ayar (
  "ad" text not null,
  "deger" text not null
);
create table public.gorev_asama (
  "oyuncu" uuid not null,
  "gorev" text not null,
  "asama" integer default 0 not null
);
create table public.gorev_sayac (
  "oyuncu" uuid not null,
  "anahtar" text not null,
  "deger" bigint default 0 not null
);
create table public.gorev_tanim (
  "id" text not null,
  "sayac" text not null,
  "hedefler" bigint[] not null,
  "zorluk" integer not null,
  "ad" text not null
);
create table public.gunluk_sayac (
  "oyuncu" uuid not null,
  "gun" date not null,
  "anahtar" text not null,
  "deger" bigint default 0 not null
);
create table public.gunluk_tamam (
  "oyuncu" uuid not null,
  "gun" date not null,
  "gorev" text not null
);
create table public.gunluk_tanim (
  "id" text not null,
  "sayac" text not null,
  "hedef" integer not null,
  "metin" text not null
);
create table public.hesap_baglanti (
  "tur" text not null,
  "anahtar" text not null,
  "uid" uuid not null,
  "olusma" timestamp with time zone default now() not null
);
create table public.hesap_eposta (
  "uid" uuid not null,
  "email" text not null,
  "dogrulandi" boolean default false not null,
  "guncelleme" timestamp with time zone default now() not null
);
create table public.hesap_kurtarma (
  "kod" text not null,
  "uid" uuid not null,
  "olusma" timestamp with time zone default now() not null,
  "kullanildi" timestamp with time zone
);
create table public.masa_gizli (
  "masa" bigint not null,
  "durum" jsonb not null
);
create table public.masa_gorunum (
  "masa" bigint not null,
  "koltuk" integer not null,
  "oyuncu" uuid not null,
  "gorunum" jsonb not null,
  "surum" integer not null
);
create table public.masalar (
  "id" bigint default nextval('masalar_id_seq'::regclass) not null,
  "salon" integer not null,
  "bahis" bigint not null,
  "ayar" jsonb not null,
  "durum" text default 'bekliyor'::text not null,
  "koltuk" uuid[] default ARRAY[NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid] not null,
  "isim" text[] default ARRAY[NULL::text, NULL::text, NULL::text, NULL::text] not null,
  "surum" integer default 0 not null,
  "son_tarih" timestamp with time zone,
  "olaylar" jsonb default '[]'::jsonb not null,
  "olay_no" integer default 0 not null,
  "sonuc" jsonb,
  "olusturma" timestamp with time zone default now() not null,
  "guncelleme" timestamp with time zone default now() not null,
  "onceki" bigint,
  "ozel" boolean default false not null,
  "kod" text,
  "kurucu" uuid
);
create table public.mesajlar (
  "id" bigint default nextval('mesajlar_id_seq'::regclass) not null,
  "kimden" uuid not null,
  "kime" uuid not null,
  "metin" text not null,
  "olusturma" timestamp with time zone default now() not null,
  "okundu" boolean default false not null
);
create table public.oyuncular (
  "id" uuid not null,
  "ad" text not null,
  "cip" bigint default 50000 not null,
  "xp" integer default 0 not null,
  "hediye_gun" date,
  "hediye_seri" integer default 0 not null,
  "oyun" integer default 0 not null,
  "galibiyet" integer default 0 not null,
  "olusturma" timestamp with time zone default now() not null,
  "oyun_sure" integer default 0 not null,
  "pt_got" integer default 0 not null,
  "isim_hakki" integer default 1 not null,
  "foto" text,
  "online_test" boolean default true not null,
  "kahvehane_hakki" integer default 1 not null,
  "son_gorulme" timestamp with time zone,
  "yonetici" boolean default false not null
);
create table public.reklam_izleme (
  "islem" text not null,
  "oyuncu" uuid not null,
  "miktar" bigint not null,
  "zaman" timestamp with time zone default now() not null
);
create table public.satin_alimlar (
  "id" text not null,
  "platform" text not null,
  "urun" text not null,
  "cip" bigint not null,
  "cihaz" text not null,
  "ortam" text,
  "zaman" timestamp with time zone default now() not null
);
alter table public.arkadaslar add constraint "arkadaslar_pkey" PRIMARY KEY (id);
alter table public.ayarlar add constraint "ayarlar_pkey" PRIMARY KEY (ad);
alter table public.bildirimler add constraint "bildirimler_pkey" PRIMARY KEY (id);
alter table public.bot_adlari add constraint "bot_adlari_pkey" PRIMARY KEY (ad);
alter table public.bot_davetler add constraint "bot_davetler_pkey" PRIMARY KEY (masa, ad);
alter table public.bot_istekler add constraint "bot_istekler_pkey" PRIMARY KEY (kimden, bot);
alter table public.bot_oyuncu add constraint "bot_oyuncu_pkey" PRIMARY KEY (ad);
alter table public.cip_hediyeleri add constraint "cip_hediyeleri_pkey" PRIMARY KEY (id);
alter table public.davetler add constraint "davetler_pkey" PRIMARY KEY (id);
alter table public.engeller add constraint "engeller_pkey" PRIMARY KEY (engelleyen, engellenen);
alter table public.geri_bildirim add constraint "geri_bildirim_pkey" PRIMARY KEY (id);
alter table public.gizli_ayar add constraint "gizli_ayar_pkey" PRIMARY KEY (ad);
alter table public.gorev_asama add constraint "gorev_asama_pkey" PRIMARY KEY (oyuncu, gorev);
alter table public.gorev_sayac add constraint "gorev_sayac_pkey" PRIMARY KEY (oyuncu, anahtar);
alter table public.gorev_tanim add constraint "gorev_tanim_pkey" PRIMARY KEY (id);
alter table public.gunluk_sayac add constraint "gunluk_sayac_pkey" PRIMARY KEY (oyuncu, gun, anahtar);
alter table public.gunluk_tamam add constraint "gunluk_tamam_pkey" PRIMARY KEY (oyuncu, gun, gorev);
alter table public.gunluk_tanim add constraint "gunluk_tanim_pkey" PRIMARY KEY (id);
alter table public.hesap_baglanti add constraint "hesap_baglanti_pkey" PRIMARY KEY (tur, anahtar);
alter table public.hesap_eposta add constraint "hesap_eposta_pkey" PRIMARY KEY (uid);
alter table public.hesap_kurtarma add constraint "hesap_kurtarma_pkey" PRIMARY KEY (kod);
alter table public.masa_gizli add constraint "masa_gizli_pkey" PRIMARY KEY (masa);
alter table public.masa_gorunum add constraint "masa_gorunum_pkey" PRIMARY KEY (masa, koltuk);
alter table public.masalar add constraint "masalar_pkey" PRIMARY KEY (id);
alter table public.mesajlar add constraint "mesajlar_pkey" PRIMARY KEY (id);
alter table public.oyuncular add constraint "oyuncular_pkey" PRIMARY KEY (id);
alter table public.reklam_izleme add constraint "reklam_izleme_pkey" PRIMARY KEY (islem);
alter table public.satin_alimlar add constraint "satin_alimlar_pkey" PRIMARY KEY (id);
alter table public.arkadaslar add constraint "arkadaslar_kimden_kime_key" UNIQUE (kimden, kime);
alter table public.arkadaslar add constraint "arkadaslar_durum_check" CHECK ((durum = ANY (ARRAY['istek'::text, 'kabul'::text])));
alter table public.cip_hediyeleri add constraint "cip_hediyeleri_miktar_check" CHECK ((miktar > 0));
alter table public.davetler add constraint "davetler_koltuk_check" CHECK (((koltuk >= 0) AND (koltuk <= 3)));
alter table public.geri_bildirim add constraint "geri_bildirim_metin_check" CHECK (((char_length(metin) >= 3) AND (char_length(metin) <= 1500)));
alter table public.geri_bildirim add constraint "geri_bildirim_tur_check" CHECK ((tur = ANY (ARRAY['hata'::text, 'oneri'::text])));
alter table public.masalar add constraint "masalar_bahis_check" CHECK (((bahis > 0) OR (ozel AND (bahis = 0))));
alter table public.mesajlar add constraint "mesajlar_metin_check" CHECK (((char_length(metin) >= 1) AND (char_length(metin) <= 300)));
alter table public.oyuncular add constraint "oyuncular_cip_check" CHECK ((cip >= 0));
alter table public.arkadaslar add constraint "arkadaslar_kimden_fkey" FOREIGN KEY (kimden) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.arkadaslar add constraint "arkadaslar_kime_fkey" FOREIGN KEY (kime) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.bildirimler add constraint "bildirimler_bildiren_fkey" FOREIGN KEY (bildiren) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.bildirimler add constraint "bildirimler_bildirilen_fkey" FOREIGN KEY (bildirilen) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.cip_hediyeleri add constraint "cip_hediyeleri_kimden_fkey" FOREIGN KEY (kimden) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.cip_hediyeleri add constraint "cip_hediyeleri_kime_fkey" FOREIGN KEY (kime) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.davetler add constraint "davetler_kimden_fkey" FOREIGN KEY (kimden) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.davetler add constraint "davetler_kime_fkey" FOREIGN KEY (kime) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.engeller add constraint "engeller_engellenen_fkey" FOREIGN KEY (engellenen) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.engeller add constraint "engeller_engelleyen_fkey" FOREIGN KEY (engelleyen) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.geri_bildirim add constraint "geri_bildirim_kimden_fkey" FOREIGN KEY (kimden) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.gorev_asama add constraint "gorev_asama_oyuncu_fkey" FOREIGN KEY (oyuncu) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.gorev_sayac add constraint "gorev_sayac_oyuncu_fkey" FOREIGN KEY (oyuncu) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.gunluk_sayac add constraint "gunluk_sayac_oyuncu_fkey" FOREIGN KEY (oyuncu) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.gunluk_tamam add constraint "gunluk_tamam_oyuncu_fkey" FOREIGN KEY (oyuncu) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.hesap_baglanti add constraint "hesap_baglanti_uid_fkey" FOREIGN KEY (uid) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.hesap_eposta add constraint "hesap_eposta_uid_fkey" FOREIGN KEY (uid) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.hesap_kurtarma add constraint "hesap_kurtarma_uid_fkey" FOREIGN KEY (uid) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.masa_gizli add constraint "masa_gizli_masa_fkey" FOREIGN KEY (masa) REFERENCES masalar(id) ON DELETE CASCADE;
alter table public.masa_gorunum add constraint "masa_gorunum_masa_fkey" FOREIGN KEY (masa) REFERENCES masalar(id) ON DELETE CASCADE;
alter table public.mesajlar add constraint "mesajlar_kimden_fkey" FOREIGN KEY (kimden) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.mesajlar add constraint "mesajlar_kime_fkey" FOREIGN KEY (kime) REFERENCES oyuncular(id) ON DELETE CASCADE;
alter table public.oyuncular add constraint "oyuncular_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.reklam_izleme add constraint "reklam_izleme_oyuncu_fkey" FOREIGN KEY (oyuncu) REFERENCES oyuncular(id) ON DELETE CASCADE;
CREATE INDEX cip_hed_kimden ON public.cip_hediyeleri USING btree (kimden, kime, olusturma DESC);
CREATE INDEX cip_hed_kime ON public.cip_hediyeleri USING btree (kime) WHERE (toplandi IS NULL);
CREATE INDEX masa_gorunum_oyuncu ON public.masa_gorunum USING btree (oyuncu);
CREATE INDEX masalar_durum ON public.masalar USING btree (durum, salon);
CREATE UNIQUE INDEX masalar_kod_bekliyor ON public.masalar USING btree (kod) WHERE ((durum = 'bekliyor'::text) AND (kod IS NOT NULL));
CREATE INDEX masalar_koltuk_gin ON public.masalar USING gin (koltuk);
CREATE UNIQUE INDEX masalar_onceki_bekliyor ON public.masalar USING btree (onceki) WHERE ((durum = 'bekliyor'::text) AND (onceki IS NOT NULL));
CREATE INDEX mesaj_cift ON public.mesajlar USING btree (LEAST(kimden, kime), GREATEST(kimden, kime), id DESC);
CREATE INDEX mesaj_okunmamis ON public.mesajlar USING btree (kime) WHERE (NOT okundu);
CREATE UNIQUE INDEX oyuncular_ad_tekil ON public.oyuncular USING btree (lower(ad));
CREATE INDEX reklam_izleme_oyuncu ON public.reklam_izleme USING btree (oyuncu, zaman DESC);
CREATE OR REPLACE FUNCTION public.arkadas_cevap(id_ bigint, kabul boolean)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ben uuid := auth.uid();
begin
  if kabul then update arkadaslar set durum = 'kabul' where id = id_ and kime = ben and durum = 'istek';
  else delete from arkadaslar where id = id_ and kime = ben and durum = 'istek'; end if;
  return json_build_object('ok', true);
end $function$;
CREATE OR REPLACE FUNCTION public.arkadas_istek(ad_ text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ben uuid := auth.uid(); o record; var_ record;
begin
  if ben is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  select id, ad into o from oyuncular where lower(ad) = lower(trim(ad_));
  if o.id is null then
    select ad into o.ad from bot_oyuncu where lower(ad) = lower(trim(ad_));
    if o.ad is not null then
      if exists (select 1 from bot_istekler where kimden = ben and bot = o.ad) then return json_build_object('ok', false, 'msg', 'İsteğin zaten gönderildi.'); end if;
      insert into bot_istekler (kimden, bot) values (ben, o.ad);
      return json_build_object('ok', true, 'msg', o.ad || ' kişisine arkadaşlık isteği gönderildi.');
    end if;
    return json_build_object('ok', false, 'msg', 'Bu isimde bir oyuncu yok.');
  end if;
  if o.id = ben then return json_build_object('ok', false, 'msg', 'Kendini ekleyemezsin.'); end if;
  if exists (select 1 from engeller where engelleyen = o.id and engellenen = ben) then return json_build_object('ok', false, 'msg', 'Bu oyuncuya istek gönderemezsin.'); end if;
  -- engellediğin birini tekrar eklersen engel kalkar
  delete from engeller where engelleyen = ben and engellenen = o.id;
  select * into var_ from arkadaslar where (kimden = ben and kime = o.id) or (kimden = o.id and kime = ben);
  if var_.id is not null then
    if var_.durum = 'kabul' then return json_build_object('ok', false, 'msg', o.ad || ' zaten arkadaşın.'); end if;
    if var_.kimden = o.id then update arkadaslar set durum = 'kabul' where id = var_.id; return json_build_object('ok', true, 'msg', o.ad || ' artık arkadaşın.'); end if;
    return json_build_object('ok', false, 'msg', 'İsteğin zaten gönderildi.');
  end if;
  if (select count(*) from arkadaslar where kimden = ben or kime = ben) >= 200 then return json_build_object('ok', false, 'msg', 'Arkadaş listen dolu.'); end if;
  insert into arkadaslar (kimden, kime) values (ben, o.id);
  return json_build_object('ok', true, 'msg', o.ad || ' kişisine arkadaşlık isteği gönderildi.');
end $function$;
CREATE OR REPLACE FUNCTION public.arkadas_mi(a uuid, b uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from arkadaslar where durum = 'kabul' and ((kimden = a and kime = b) or (kimden = b and kime = a)));
$function$;
CREATE OR REPLACE FUNCTION public.arkadas_sil(id_ bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  delete from arkadaslar where id = id_ and auth.uid() in (kimden, kime);
  return json_build_object('ok', true);
end $function$;
CREATE OR REPLACE FUNCTION public.arkadaslarim()
 RETURNS json
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(json_build_object('id', a.id, 'oyuncu', o.id, 'ad', o.ad, 'foto', o.foto, 'cip', o.cip, 'son', o.son_gorulme, 'durum', a.durum,
    'gelen', a.kime = auth.uid(), 'cevrimici', o.son_gorulme > now() - interval '3 minutes',
    'xp', o.xp, 'oyun', o.oyun, 'galibiyet', o.galibiyet, 'uye', o.olusturma,
    'bekleyen', (select coalesce(sum(miktar), 0) from cip_hediyeleri h where h.kime = auth.uid() and h.kimden = o.id and h.toplandi is null),
    'gonderebilir', a.durum = 'kabul' and not exists (select 1 from cip_hediyeleri h where h.kimden = auth.uid() and h.kime = o.id and h.tur = 'gunluk' and h.olusturma > now() - interval '24 hours'),
    'okunmamis', (select count(*) from mesajlar m where m.kime = auth.uid() and m.kimden = o.id and not m.okundu))
    order by (o.son_gorulme > now() - interval '3 minutes') desc, o.son_gorulme desc nulls last), '[]'::json)
  from arkadaslar a join oyuncular o on o.id = case when a.kimden = auth.uid() then a.kime else a.kimden end
  where auth.uid() in (a.kimden, a.kime);
$function$;
CREATE OR REPLACE FUNCTION public.bot_cevrimici(ad_ text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select bot_masada(ad_) or abs(hashtext(ad_ || ':' || floor(extract(epoch from now()) / 300)::text)) % 100 < 8;
$function$;
CREATE OR REPLACE FUNCTION public.bot_cip(ad_ text, fark bigint)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ update bot_oyuncu set cip = greatest(0, cip + fark) where ad = ad_; $function$;
CREATE OR REPLACE FUNCTION public.bot_davet(ad_ text, masa_ bigint, koltuk_ integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m record; z timestamptz := now() + (4 + random() * 9) * interval '1 second'; bc bigint;
begin
  if auth.uid() is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  select * into m from masalar where id = masa_;
  if m.id is null or m.durum <> 'bekliyor' or not (auth.uid() = any(m.koltuk)) then return json_build_object('ok', false, 'msg', 'Masa bulunamadı.'); end if;
  select cip into bc from bot_oyuncu where ad = ad_;
  if bc is null then return json_build_object('ok', false, 'msg', 'Oyuncu bulunamadı.'); end if;
  if exists (select 1 from bot_davetler where masa = masa_ and ad = ad_) then return json_build_object('ok', false, 'msg', 'Bu oyuncuyu zaten davet ettin.'); end if;
  -- çipi masaya yetmeyen davetli gelmez (kabul etmez)
  insert into bot_davetler (masa, ad, koltuk, zaman, kabul) values (masa_, ad_, koltuk_, z, random() < 0.6 and (m.ozel or bc >= m.bahis));
  update masalar set son_tarih = least(coalesce(son_tarih, z), z) where id = masa_;
  return json_build_object('ok', true, 'msg', ad_ || ' masaya davet edildi.');
end $function$;
CREATE OR REPLACE FUNCTION public.bot_lv(ad_ text)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare h int := 0; i int; r int; q int;
begin
  for i in 1 .. char_length(ad_) loop h := (h * 31 + ascii(substr(ad_, i, 1))) % 997; end loop;
  r := h % 100; q := h / 100;
  return case when r < 35 then 1 + q % 4 when r < 70 then 3 + q % 5 when r < 90 then 6 + q % 7 else 12 + q % 10 end;
end $function$;
CREATE OR REPLACE FUNCTION public.bot_masada(ad_ text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from masalar m where m.durum in ('bekliyor','oynaniyor') and ad_ = any(m.isim));
$function$;
CREATE OR REPLACE FUNCTION public.bot_odeme(ad_ text, fark bigint, kazandi boolean)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update bot_oyuncu set cip = greatest(0, cip + fark), oyun = oyun + 1, galibiyet = galibiyet + (case when kazandi then 1 else 0 end),
    xp = least(xp + (case when kazandi then 50 else 20 end), 50 * coalesce(lv, bot_lv(ad)) * (coalesce(lv, bot_lv(ad)) + 1) - 1), son = now() where ad = ad_;
$function$;
CREATE OR REPLACE FUNCTION public.bot_sec(salon_ integer, haric text[] DEFAULT '{}'::text[], bahis_ bigint DEFAULT NULL::bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare lo bigint; hi bigint; a text; hr text[] := array_remove(coalesce(haric, '{}'), null); gerek bigint;
begin
  select l, h into lo, hi from (values (0,1000::bigint,25000::bigint),(1,5000,75000),(2,20000,250000),(3,75000,750000),(4,250000,5000000),(5,1000000,9e18::bigint),(6,25000000,9e18::bigint)) v(s,l,h) where s = salon_;
  gerek := greatest(coalesce(bahis_, 0), coalesce(lo, 0), 1);
  -- önce salonun çip aralığındaki, masa bahsine çipi yeten bot
  select b.ad into a from bot_oyuncu b
   where b.cip >= gerek and b.cip <= coalesce(hi, 9e18::bigint) and not (b.ad = any(hr))
     and b.ad not in (select z from masalar mm, unnest(mm.isim) z where mm.durum in ('bekliyor','oynaniyor') and z is not null)
   order by random() limit 1;
  -- yoksa çipi yeten herhangi bir bot (daha zengin); o da yoksa kimse oturmaz
  if a is null then
    select b.ad into a from bot_oyuncu b where b.cip >= gerek and not (b.ad = any(hr))
      and b.ad not in (select z from masalar mm, unnest(mm.isim) z where mm.durum in ('bekliyor','oynaniyor') and z is not null)
    order by random() limit 1;
  end if;
  return a;
end $function$;
CREATE OR REPLACE FUNCTION public.bot_seviye(ad_ text)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce((select lv from bot_oyuncu where ad = ad_), bot_lv(ad_));
$function$;
CREATE OR REPLACE FUNCTION public.bugun()
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$ select (now() at time zone 'Europe/Istanbul')::date $function$;
CREATE OR REPLACE FUNCTION public.buradayim()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update oyuncular set son_gorulme = now() where id = auth.uid();
$function$;
CREATE OR REPLACE FUNCTION public.cip_degistir(kim uuid, miktar bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare yeni bigint;
begin
  update oyuncular set cip = cip + miktar where id = kim and cip + miktar >= 0 returning cip into yeni;
  if yeni is null then raise exception 'yetersiz cip'; end if;
  return yeni;
end $function$;
CREATE OR REPLACE FUNCTION public.cip_gonder(kime_ uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); son timestamptz;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if not arkadas_mi(me, kime_) then return json_build_object('ok', false, 'msg', 'Sadece arkadaşlarına çip gönderebilirsin.'); end if;
  select max(olusturma) into son from cip_hediyeleri where kimden = me and kime = kime_ and tur = 'gunluk';
  if son is not null and son > now() - interval '24 hours' then
    return json_build_object('ok', false, 'msg', 'Bu arkadaşına bugün zaten çip gönderdin. ' || ceil(extract(epoch from (son + interval '24 hours' - now())) / 3600)::int || ' saat sonra tekrar gönderebilirsin.');
  end if;
  insert into cip_hediyeleri (kimden, kime, miktar, tur) values (me, kime_, 500, 'gunluk');
  return json_build_object('ok', true, 'msg', '500 hediye çip gönderildi.');
end $function$;
CREATE OR REPLACE FUNCTION public.cip_gonder_hepsi()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); n int := 0; f record;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  for f in select case when kimden = me then kime else kimden end as o from arkadaslar where durum = 'kabul' and me in (kimden, kime) loop
    if not exists (select 1 from cip_hediyeleri where kimden = me and kime = f.o and tur = 'gunluk' and olusturma > now() - interval '24 hours') then
      insert into cip_hediyeleri (kimden, kime, miktar, tur) values (me, f.o, 500, 'gunluk'); n := n + 1;
    end if;
  end loop;
  return json_build_object('ok', n > 0, 'n', n, 'msg', case when n > 0 then n || ' arkadaşına 500''er hediye çip gönderildi.' else 'Bugün bütün arkadaşlarına zaten gönderdin.' end);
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
CREATE OR REPLACE FUNCTION public.davet_gonder(kime_ uuid, masa_ bigint, koltuk_ smallint DEFAULT NULL::smallint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ben uuid := auth.uid(); m record; arkadas boolean; lobide boolean; k smallint := koltuk_;
begin
  select * into m from masalar where id = masa_;
  if m.id is null or m.durum <> 'bekliyor' or not (ben = any(m.koltuk)) then
    return json_build_object('ok', false, 'msg', 'Masa davet için uygun değil.'); end if;
  if exists (select 1 from engeller where engelleyen = kime_ and engellenen = ben) then
    return json_build_object('ok', false, 'msg', 'Bu oyuncuya davet gönderemezsin.'); end if;
  arkadas := exists (select 1 from arkadaslar where durum = 'kabul' and ((kimden = ben and kime = kime_) or (kimden = kime_ and kime = ben)));
  lobide := exists (select 1 from oyuncular where id = kime_ and son_gorulme > now() - interval '5 minutes');
  if not arkadas and not lobide then return json_build_object('ok', false, 'msg', 'Bu oyuncu şu an lobide değil.'); end if;
  if (select count(*) from davetler where kimden = ben and zaman > now() - interval '1 minute') >= 15 then
    return json_build_object('ok', false, 'msg', 'Çok fazla davet gönderdin, biraz bekle.'); end if;
  if k is not null and (m.koltuk[k + 1] is not null or m.isim[k + 1] is not null
      or exists (select 1 from davetler where masa = masa_ and koltuk = k and kime <> kime_ and not kapali and zaman > now() - interval '3 minutes')) then
    k := null; end if;
  if exists (select 1 from davetler where kimden = ben and kime = kime_ and masa = masa_ and not kapali) then
    update davetler set koltuk = coalesce(k, koltuk), zaman = now() where kimden = ben and kime = kime_ and masa = masa_ and not kapali;
    return json_build_object('ok', true, 'msg', 'Davet yenilendi.'); end if;
  insert into davetler (kimden, kime, masa, kod, koltuk) values (ben, kime_, masa_, m.kod, k);
  return json_build_object('ok', true, 'msg', 'Davet gönderildi.');
end $function$;
CREATE OR REPLACE FUNCTION public.davet_kapat(id_ bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update davetler set kapali = true where id = id_ and kime = auth.uid();
  return json_build_object('ok', true);
end $function$;
CREATE OR REPLACE FUNCTION public.davetlerim()
 RETURNS json
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(json_build_object('id', d.id, 'kimden', o.ad, 'masa', d.masa, 'kod', d.kod, 'ozel', m.ozel, 'bahis', m.bahis) order by d.zaman desc), '[]'::json)
  from davetler d join oyuncular o on o.id = d.kimden join masalar m on m.id = d.masa
  where d.kime = auth.uid() and not d.kapali and m.durum = 'bekliyor' and d.zaman > now() - interval '30 minutes';
$function$;
CREATE OR REPLACE FUNCTION public.foto_kaydet(adres text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if adres is not null and position('/storage/v1/object/public/profil/' || auth.uid()::text in adres) = 0 then
    return json_build_object('ok', false, 'msg', 'Geçersiz fotoğraf.');
  end if;
  update oyuncular set foto = adres where id = auth.uid();
  return json_build_object('ok', true);
end $function$;
CREATE OR REPLACE FUNCTION public.fotolar(ids uuid[])
 RETURNS TABLE(id uuid, foto text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select o.id, o.foto from oyuncular o where o.id = any(ids) and o.foto is not null
$function$;
CREATE OR REPLACE FUNCTION public.geri_bildirim_gonder(tur_ text, metin_ text, surum_ text DEFAULT NULL::text, cihaz_ text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); n int;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if tur_ not in ('hata','oneri') then return json_build_object('ok', false, 'msg', 'Tür hatalı.'); end if;
  if char_length(trim(coalesce(metin_,''))) < 3 then return json_build_object('ok', false, 'msg', 'Biraz daha ayrıntı yaz.'); end if;
  select count(*) into n from geri_bildirim where kimden = me and olusma > now() - interval '1 hour';
  if n >= 5 then return json_build_object('ok', false, 'msg', 'Bir saatte en fazla 5 bildirim gönderebilirsin.'); end if;
  insert into geri_bildirim(kimden, ad, tur, metin, surum, cihaz)
    values (me, (select ad from oyuncular where id = me), tur_, left(trim(metin_), 1500), left(surum_, 60), left(cihaz_, 60));
  return json_build_object('ok', true, 'msg', 'Teşekkürler! Bildirimin bize ulaştı.');
end $function$;
CREATE OR REPLACE FUNCTION public.geri_bildirim_isaretle(id_ bigint, durum_ text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from oyuncular where id = me and yonetici) then return json_build_object('ok', false); end if;
  update geri_bildirim set durum = durum_ where id = id_;
  return json_build_object('ok', true);
end $function$;
CREATE OR REPLACE FUNCTION public.geri_bildirimler()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from oyuncular where id = me and yonetici) then return null; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'ad', ad, 'tur', tur, 'metin', metin, 'surum', surum, 'cihaz', cihaz, 'durum', durum, 'zaman', olusma) order by id desc)
    from (select * from geri_bildirim order by id desc limit 100) x), '[]'::json);
end $function$;
CREATE OR REPLACE FUNCTION public.gorev_isle(p_oyuncu uuid, p_artis jsonb, p_kazandi boolean DEFAULT NULL::boolean, p_diger uuid[] DEFAULT NULL::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; n bigint; g date := bugun(); cur bigint;
begin
  if not exists (select 1 from oyuncular where id = p_oyuncu) then return '[]'::jsonb; end if;
  if p_diger is not null and exists (select 1 from arkadaslar a where a.durum = 'kabul'
       and ((a.kimden = p_oyuncu and a.kime = any(p_diger)) or (a.kime = p_oyuncu and a.kimden = any(p_diger)))) then
    p_artis := coalesce(p_artis, '{}'::jsonb) || jsonb_build_object('g_arkadas', 1);
  end if;
  for r in select key, value from jsonb_each(coalesce(p_artis, '{}'::jsonb)) loop
    begin n := (r.value #>> '{}')::bigint; exception when others then n := 0; end;
    if n is null or n <= 0 or length(r.key) > 40 then continue; end if;
    insert into gorev_sayac (oyuncu, anahtar, deger) values (p_oyuncu, r.key, n) on conflict (oyuncu, anahtar) do update set deger = gorev_sayac.deger + n;
    insert into gunluk_sayac (oyuncu, gun, anahtar, deger) values (p_oyuncu, g, r.key, n) on conflict (oyuncu, gun, anahtar) do update set deger = gunluk_sayac.deger + n;
  end loop;
  if p_kazandi is not null then
    if p_kazandi then
      insert into gorev_sayac values (p_oyuncu, 'streak_cur', 1) on conflict (oyuncu, anahtar) do update set deger = gorev_sayac.deger + 1 returning deger into cur;
      insert into gorev_sayac values (p_oyuncu, 'streak', cur) on conflict (oyuncu, anahtar) do update set deger = greatest(gorev_sayac.deger, excluded.deger);
    else
      insert into gorev_sayac values (p_oyuncu, 'streak_cur', 0) on conflict (oyuncu, anahtar) do update set deger = 0;
    end if;
  end if;
  return gorev_kontrol(p_oyuncu);
end $function$;
CREATE OR REPLACE FUNCTION public.gorev_kontrol(p uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t record; k int; v bigint; o record; msgs jsonb := '[]'::jsonb; tur int := 0; degisti boolean := true; xp_ bigint;
  g date := bugun(); d record; tum int; roman text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X'];
begin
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
CREATE OR REPLACE FUNCTION public.gorev_lv(xp_ bigint)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare lv int := 1; need bigint := 100; rest bigint := greatest(0, coalesce(xp_, 0));
begin while rest >= need loop rest := rest - need; lv := lv + 1; need := lv * 100; end loop; return lv; end $function$;
CREATE OR REPLACE FUNCTION public.gorev_odul(zorluk integer, k integer, OUT dp integer, OUT cip bigint)
 RETURNS record
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select (round((case zorluk when 1 then 20 when 2 then 40 else 80 end) * power(1.6, k) / 5) * 5)::int,
         (round((case zorluk when 1 then 1000 when 2 then 2500 else 5000 end) * power(1.8, k) / 500) * 500)::bigint;
$function$;
CREATE OR REPLACE FUNCTION public.gorevlerim()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p uuid := auth.uid(); g date := bugun(); m jsonb; xp_ bigint;
begin
  if p is null or not exists (select 1 from oyuncular where id = p) then return null; end if;
  m := gorev_kontrol(p);
  select xp into xp_ from oyuncular where id = p;
  return json_build_object(
    'c', coalesce((select jsonb_object_agg(anahtar, deger) from gorev_sayac where oyuncu = p), '{}'::jsonb)
         || jsonb_build_object('level', gorev_lv(xp_), 'friends', (select count(*) from arkadaslar where durum = 'kabul' and (kimden = p or kime = p))),
    'stage', coalesce((select jsonb_object_agg(gorev, asama) from gorev_asama where oyuncu = p), '{}'::jsonb),
    'gunluk', (select json_agg(json_build_object('id', d.id, 'metin', d.metin, 'hedef', d.hedef,
                 'deger', least(d.hedef, coalesce((select deger from gunluk_sayac s where s.oyuncu = p and s.gun = g and s.anahtar = d.sayac), 0)),
                 'tamam', exists (select 1 from gunluk_tamam x where x.oyuncu = p and x.gun = g and x.gorev = d.id)) order by d.id)
               from gunluk_tanim d where d.id = any(gunun_gorevleri(p, g))),
    'bonus', exists (select 1 from gunluk_tamam x where x.oyuncu = p and x.gun = g and x.gorev = 'hepsi'),
    'kalan', extract(epoch from ((g + 1)::timestamp at time zone 'Europe/Istanbul') - now())::int,
    'msgs', m);
end $function$;
CREATE OR REPLACE FUNCTION public.gorunum_yaz(p_masa bigint, p_surum integer, p_views jsonb, p_head jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v jsonb;
begin
  for v in select * from jsonb_array_elements(p_views) loop
    insert into masa_gorunum (masa, koltuk, oyuncu, gorunum, surum)
    values (p_masa, (v->>'koltuk')::int, (v->>'oyuncu')::uuid, v->'gorunum', p_surum)
    on conflict (masa, koltuk) do update set oyuncu = excluded.oyuncu, gorunum = excluded.gorunum, surum = excluded.surum
    where masa_gorunum.surum < excluded.surum;
  end loop;
  update masalar set
    surum = p_surum,
    olaylar = coalesce(p_head->'olaylar', olaylar),
    olay_no = coalesce((p_head->>'olay_no')::int, olay_no),
    son_tarih = (p_head->>'son_tarih')::timestamptz,
    durum = coalesce(p_head->>'durum', durum),
    guncelleme = now()
  where id = p_masa and surum < p_surum;
end $function$;
CREATE OR REPLACE FUNCTION public.guncelleme_zamani()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin new.guncelleme := now(); return new; end $function$;
CREATE OR REPLACE FUNCTION public.gunun_gorevleri(p uuid, g date)
 RETURNS text[]
 LANGUAGE sql
 STABLE
AS $function$
  select array_agg(id) from (
    select id from (select distinct on (sayac) id, md5(p::text || g::text || id) h from gunluk_tanim order by sayac, md5(p::text || g::text || id)) y
    order by h limit 3) x;
$function$;
CREATE OR REPLACE FUNCTION public.hesap_durumu()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
declare me uuid := auth.uid(); e text; d boolean;
begin
  if me is null then return null; end if;
  select email into e from auth.users where id = me;
  if e like '%@kurtarma.kahveokey.app' or e like '%@apple.kahveokey.app' then e := null; end if;
  select dogrulandi into d from hesap_eposta where uid = me and lower(email) = lower(coalesce(e, ''));
  return json_build_object('eposta', e, 'dogrulandi', coalesce(d, false), 'apple', exists (select 1 from hesap_baglanti where uid = me and tur = 'apple'));
end $function$;
CREATE OR REPLACE FUNCTION public.isim_degistir(yeni text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r oyuncular%rowtype; t text := btrim(coalesce(yeni, ''));
begin
  select * into r from oyuncular where id = auth.uid() for update;
  if not found then return json_build_object('ok', false, 'msg', 'Oyuncu bulunamadı.'); end if;
  if char_length(t) < 3 or char_length(t) > 14 then return json_build_object('ok', false, 'msg', 'İsim 3 ile 14 harf arasında olmalı.'); end if;
  if t !~ '^[A-Za-z0-9ÇĞİÖŞÜçğıöşü ._-]+$' then return json_build_object('ok', false, 'msg', 'İsimde sadece harf, rakam, boşluk, nokta, tire ve alt çizgi olabilir.'); end if;
  if lower(t) = lower(r.ad) then return json_build_object('ok', false, 'msg', 'Bu zaten senin ismin.'); end if;
  if exists (select 1 from bot_adlari where lower(ad) = lower(t)) then return json_build_object('ok', false, 'msg', 'Bu kullanıcı adı zaten kullanılıyor.', 'hak', r.isim_hakki); end if;
  if r.isim_hakki <= 0 then return json_build_object('ok', false, 'msg', 'İsim değiştirme hakkın kalmadı.', 'hak', 0); end if;
  if exists (select 1 from oyuncular where lower(ad) = lower(t) and id <> r.id) then
    return json_build_object('ok', false, 'msg', 'Bu kullanıcı adı zaten kullanılıyor.', 'hak', r.isim_hakki);
  end if;
  begin
    update oyuncular set ad = t, isim_hakki = isim_hakki - 1 where id = r.id;
  exception when unique_violation then
    return json_build_object('ok', false, 'msg', 'Bu kullanıcı adı zaten kullanılıyor.', 'hak', r.isim_hakki);
  end;
  return json_build_object('ok', true, 'ad', t, 'hak', r.isim_hakki - 1);
end $function$;
CREATE OR REPLACE FUNCTION public.liderlik(tur text DEFAULT 'cip'::text)
 RETURNS TABLE(sira bigint, ad text, cip bigint, xp bigint, ben boolean, oyuncu uuid, foto text, oyun integer, galibiyet integer, uye timestamp with time zone, son timestamp with time zone, cevrimici boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with h as (
    select o.id, o.ad::text ad, o.cip::bigint cip, o.xp::bigint xp, o.foto, o.oyun, o.galibiyet, o.olusturma uye, o.son_gorulme son from oyuncular o where coalesce(o.oyun, 0) > 0
    union all
    select null::uuid, b.ad, b.cip, b.xp::bigint, null::text, b.oyun, b.galibiyet, b.uye, case when bot_cevrimici(b.ad) then now() else b.son end from bot_oyuncu b
  ), s as (select h.*, row_number() over (order by case when tur = 'xp' then h.xp else h.cip end desc, h.uye) as sira from h)
  select s.sira, s.ad, s.cip, s.xp, coalesce(s.id = auth.uid(), false), s.id, s.foto, s.oyun, s.galibiyet, s.uye, s.son,
    coalesce(s.son > now() - interval '3 minutes', false)
  from s where s.sira <= 50 or s.id = auth.uid() order by s.sira;
$function$;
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
    if random() < 0.12 then delete from masalar where id = m.id; continue; end if;
    yeni := m.ad_dizi; dolu := coalesce(array_length(array_remove(yeni, null), 1), 0);
    if random() < 0.2 then
      k := 1 + floor(random() * 4)::int;
      if yeni[k] is null and dolu < 3 then ad := bot_sec(m.salon, yeni, m.bahis); if ad is not null then yeni[k] := ad; end if;
      elsif yeni[k] is not null and dolu > 1 then yeni[k] := null; end if;
      if yeni is distinct from m.ad_dizi then update masalar set isim = yeni where id = m.id; end if;
    end if;
  end loop;
end $function$;
CREATE OR REPLACE FUNCTION public.lobi_doldur()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  s record; n int; k int; bet bigint; steps int; h int; isim text[]; dolu int; idx int[]; j int;
  herTas boolean; yanAc boolean; kat boolean; pen jsonb; hedef int; ad text;
begin
  -- salona göre farklı sayıda hazır masa (her dakika ±1 oynar: hepsi aynı sayıda görünmez)
  for s in select * from (values
    (0, 1000::bigint, 10000::bigint, 1000::bigint, array[1], 11),
    (1, 5000, 30000, 2500, array[1], 14),
    (2, 20000, 100000, 10000, array[1,2], 12),
    (3, 75000, 300000, 25000, array[1,2,4], 9),
    (4, 250000, 1000000, 50000, array[1,2,4,8], 8),
    (5, 1000000, 25000000, 1000000, array[1,2,4,8], 6),
    (6, 25000000, 250000000, 25000000, array[1,2,4,8,12], 5)
  ) as t(salon, mn, mx, st, hs, taban) loop
    select count(*) into n from masalar where salon = s.salon and durum = 'bekliyor' and not ozel
      and coalesce(array_length(array_remove(koltuk, null), 1), 0) = 0;
    hedef := s.taban + floor(random() * 3)::int - 1;
    for k in 1 .. greatest(0, hedef - n) loop
      steps := ((s.mx - s.mn) / s.st)::int;
      bet := s.mn + s.st * floor(random() * (steps + 1) * (case when random() < 0.6 then 0.3 else 1 end))::bigint;
      bet := least(bet, s.mx);
      h := s.hs[1 + floor(random() * array_length(s.hs, 1))::int];
      isim := array[null, null, null, null]::text[];
      dolu := 1 + floor(random() * 3)::int;
      select array_agg(x order by random()) into idx from generate_series(1, 4) x;
      for j in 1 .. dolu loop ad := bot_sec(s.salon, isim, bet); if ad is not null then isim[idx[j]] := ad; end if; end loop;
      if array_length(array_remove(isim, null), 1) is null then continue; end if;
      -- modlar: %80 katlamalı; katlamalıda %50 her taş cezalı, %80 yandan açma cezalı; okey çalma hep; %60 yardımsız
      kat := random() < 0.8;
      if kat then herTas := random() < 0.5; yanAc := herTas or random() < 0.6;
      else herTas := random() < 0.4; yanAc := herTas or random() < 0.6; end if;
      pen := jsonb_build_object('rekor', true, 'okeyCal', true, 'herTas', herTas, 'yanAc', yanAc, 'gosterge', random() < 0.6);
      insert into masalar (salon, bahis, ayar, durum, koltuk, isim)
      values (s.salon, bet, jsonb_build_object('mode', case when kat then 'katlamali' else 'klasik' end, 'hands', h, 'team', random() < 0.25, 'hard', random() < 0.6, 'pen', pen),
              'bekliyor', array[null, null, null, null]::uuid[], isim);
    end loop;
  end loop;
end $function$;
CREATE OR REPLACE FUNCTION public.lobidekiler()
 RETURNS json
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(x order by x->>'son' desc), '[]'::json) from (
    select json_build_object('oyuncu', o.id, 'ad', o.ad, 'foto', o.foto, 'cip', o.cip, 'son', o.son_gorulme) x
    from oyuncular o
    where o.son_gorulme > now() - interval '3 minutes' and o.id <> auth.uid()
      and not exists (select 1 from masalar m where m.durum in ('bekliyor', 'oynaniyor') and o.id = any(m.koltuk))
    union all
    select json_build_object('oyuncu', null, 'bot', true, 'ad', b.ad, 'foto', null, 'cip', b.cip, 'son', now() - (abs(hashtext(b.ad)) % 170) * interval '1 second')
    from bot_oyuncu b
    where not bot_masada(b.ad) and abs(hashtext(b.ad || ':' || floor(extract(epoch from now()) / 300)::text)) % 100 < 8
  ) q limit 40;
$function$;
CREATE OR REPLACE FUNCTION public.mesaj_gonder(kime_ uuid, metin_ text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); m text := btrim(coalesce(metin_, '')); n int;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if not arkadas_mi(me, kime_) then return json_build_object('ok', false, 'msg', 'Sadece arkadaşlarına mesaj atabilirsin.'); end if;
  if m = '' then return json_build_object('ok', false, 'msg', 'Mesaj boş.'); end if;
  m := left(m, 300);
  select count(*) into n from mesajlar where kimden = me and olusturma > now() - interval '1 minute';
  if n >= 20 then return json_build_object('ok', false, 'msg', 'Çok hızlı mesaj atıyorsun, biraz bekle.'); end if;
  insert into mesajlar (kimden, kime, metin) values (me, kime_, m);
  return json_build_object('ok', true);
end $function$;
CREATE OR REPLACE FUNCTION public.mesajlar_al(kim_ uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); r json;
begin
  if me is null then return '[]'::json; end if;
  select coalesce(json_agg(json_build_object('id', id, 'ben', kimden = me, 'metin', metin, 'zaman', olusturma) order by id), '[]'::json) into r
  from (select * from mesajlar where (kimden = me and kime = kim_) or (kimden = kim_ and kime = me) order by id desc limit 60) x;
  update mesajlar set okundu = true where kime = me and kimden = kim_ and not okundu;
  return r;
end $function$;
CREATE OR REPLACE FUNCTION public.oyuncu_bildir(kim_ uuid, sebep_ text, aciklama_ text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); n int; son json;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if kim_ = me then return json_build_object('ok', false, 'msg', 'Kendini bildiremezsin.'); end if;
  select count(*) into n from bildirimler where bildiren = me and olusturma > now() - interval '1 day';
  if n >= 20 then return json_build_object('ok', false, 'msg', 'Bugün çok fazla bildirim yaptın.'); end if;
  -- inceleme için aradaki son 30 mesaj saklanır
  select coalesce(json_agg(json_build_object('kimden', kimden, 'metin', metin, 'zaman', olusturma) order by id), '[]'::json) into son
    from (select * from mesajlar where (kimden = me and kime = kim_) or (kimden = kim_ and kime = me) order by id desc limit 30) x;
  insert into bildirimler (bildiren, bildirilen, sebep, aciklama, son_mesajlar) values (me, kim_, left(coalesce(sebep_, 'diğer'), 40), left(aciklama_, 300), son);
  return json_build_object('ok', true, 'msg', 'Bildirimin alındı. İnceleyip gerekeni yapacağız, teşekkürler.');
end $function$;
CREATE OR REPLACE FUNCTION public.oyuncu_bildir_ad(ad_ text, sebep_ text, aciklama_ text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o uuid;
begin
  select id into o from oyuncular where lower(ad) = lower(trim(ad_)) limit 1;
  if o is null then return json_build_object('ok', true, 'msg', 'Bildirimin alındı.'); end if;   -- bot ya da bulunamayan: sessizce kabul
  return oyuncu_bildir(o, sebep_, aciklama_);
end $function$;
CREATE OR REPLACE FUNCTION public.oyuncu_engelle(kim_ uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid();
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if kim_ = me then return json_build_object('ok', false, 'msg', 'Kendini engelleyemezsin.'); end if;
  insert into engeller (engelleyen, engellenen) values (me, kim_) on conflict do nothing;
  delete from arkadaslar where (kimden = me and kime = kim_) or (kimden = kim_ and kime = me);
  delete from cip_hediyeleri where kimden = kim_ and kime = me and toplandi is null and tur = 'gunluk';
  return json_build_object('ok', true, 'msg', 'Oyuncu engellendi. Artık sana mesaj atamaz, arkadaşlık isteği gönderemez.');
end $function$;
CREATE OR REPLACE FUNCTION public.oyuncu_profili(ad_ text)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (select json_build_object('oyuncu', o.id, 'ad', o.ad, 'foto', o.foto, 'cip', o.cip, 'xp', o.xp, 'oyun', o.oyun, 'galibiyet', o.galibiyet,
      'uye', o.olusturma, 'son', o.son_gorulme, 'cevrimici', coalesce(o.son_gorulme > now() - interval '3 minutes', false))
     from oyuncular o where lower(o.ad) = lower(trim(ad_)) limit 1),
    (select json_build_object('oyuncu', null, 'ad', b.ad, 'foto', null, 'cip', b.cip, 'xp', b.xp, 'oyun', b.oyun, 'galibiyet', b.galibiyet,
      'uye', b.uye, 'son', case when bot_cevrimici(b.ad) then now() else b.son end, 'cevrimici', bot_cevrimici(b.ad))
     from bot_oyuncu b where lower(b.ad) = lower(trim(ad_)) limit 1));
$function$;
CREATE OR REPLACE FUNCTION public.pt_hedef(n integer)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select (array[60,600,1800,3600,7200,14400,25200,36000,43200,86400,129600,172800,345600,604800,1209600,2592000])[n + 1]
$function$;
CREATE OR REPLACE FUNCTION public.pt_miktar(n integer)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select (array[1000,2000,5000,10000,25000,50000,75000,100000,150000,250000,375000,500000,750000,1000000,2000000,5000000])[n + 1]::bigint
$function$;
CREATE OR REPLACE FUNCTION public.pt_say()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update oyuncular o set oyun_sure = least(o.oyun_sure + 60, pt_hedef(o.pt_got))
  where o.oyun_sure < pt_hedef(o.pt_got)
    and o.id in (select unnest(koltuk) from masalar where durum = 'oynaniyor');
$function$;
CREATE OR REPLACE FUNCTION public.reklam_durum()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select json_build_object('n', count(*), 'son', max(zaman), 'sinir', 5)
  from reklam_izleme where oyuncu = auth.uid() and (zaman at time zone 'Europe/Istanbul')::date = bugun();
$function$;
CREATE OR REPLACE FUNCTION public.reklam_odul(p_oyuncu uuid, p_islem text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bugun_ date := bugun(); n int; miktar bigint := 2500;
begin
  if not exists (select 1 from oyuncular where id = p_oyuncu) then return json_build_object('ok', false, 'msg', 'oyuncu yok'); end if;
  if exists (select 1 from reklam_izleme where islem = p_islem) then return json_build_object('ok', true, 'tekrar', true); end if;
  perform 1 from oyuncular where id = p_oyuncu for update;
  select count(*) into n from reklam_izleme where oyuncu = p_oyuncu and (zaman at time zone 'Europe/Istanbul')::date = bugun_;
  if n >= 10 then return json_build_object('ok', false, 'msg', 'gunluk sinir'); end if;
  insert into reklam_izleme (islem, oyuncu, miktar) values (p_islem, p_oyuncu, miktar);
  update oyuncular set cip = cip + miktar where id = p_oyuncu;
  return json_build_object('ok', true, 'miktar', miktar);
end $function$;
CREATE OR REPLACE FUNCTION public.sure_odul_al()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r oyuncular%rowtype; odul bigint; son boolean;
begin
  select * into r from oyuncular where id = auth.uid() for update;
  if not found then return json_build_object('ok', false, 'msg', 'Oyuncu bulunamadı.'); end if;
  if r.oyun_sure < pt_hedef(r.pt_got) then return json_build_object('ok', false, 'msg', 'Ödül henüz hazır değil.'); end if;
  odul := pt_miktar(r.pt_got);
  son := r.pt_got + 1 >= 16;
  update oyuncular set cip = cip + odul,
    pt_got = case when son then 0 else pt_got + 1 end,
    oyun_sure = case when son then 0 else oyun_sure end
  where id = r.id returning cip into r.cip;
  return json_build_object('ok', true, 'odul', odul, 'cip', r.cip);
end $function$;
revoke execute on function public.arkadas_cevap(id_ bigint, kabul boolean) from public;
grant execute on function public.arkadas_cevap(id_ bigint, kabul boolean) to authenticated;
grant execute on function public.arkadas_cevap(id_ bigint, kabul boolean) to service_role;
revoke execute on function public.arkadas_istek(ad_ text) from public;
grant execute on function public.arkadas_istek(ad_ text) to authenticated;
grant execute on function public.arkadas_istek(ad_ text) to service_role;
revoke execute on function public.arkadas_mi(a uuid, b uuid) from public;
grant execute on function public.arkadas_mi(a uuid, b uuid) to authenticated;
grant execute on function public.arkadas_mi(a uuid, b uuid) to service_role;
revoke execute on function public.arkadas_sil(id_ bigint) from public;
grant execute on function public.arkadas_sil(id_ bigint) to authenticated;
grant execute on function public.arkadas_sil(id_ bigint) to service_role;
revoke execute on function public.arkadaslarim() from public;
grant execute on function public.arkadaslarim() to authenticated;
grant execute on function public.arkadaslarim() to service_role;
grant execute on function public.bot_cevrimici(ad_ text) to anon;
grant execute on function public.bot_cevrimici(ad_ text) to authenticated;
grant execute on function public.bot_cevrimici(ad_ text) to service_role;
revoke execute on function public.bot_cip(ad_ text, fark bigint) from public;
grant execute on function public.bot_cip(ad_ text, fark bigint) to service_role;
grant execute on function public.bot_davet(ad_ text, masa_ bigint, koltuk_ integer) to anon;
grant execute on function public.bot_davet(ad_ text, masa_ bigint, koltuk_ integer) to authenticated;
grant execute on function public.bot_davet(ad_ text, masa_ bigint, koltuk_ integer) to service_role;
grant execute on function public.bot_lv(ad_ text) to anon;
grant execute on function public.bot_lv(ad_ text) to authenticated;
grant execute on function public.bot_lv(ad_ text) to service_role;
grant execute on function public.bot_masada(ad_ text) to anon;
grant execute on function public.bot_masada(ad_ text) to authenticated;
grant execute on function public.bot_masada(ad_ text) to service_role;
revoke execute on function public.bot_odeme(ad_ text, fark bigint, kazandi boolean) from public;
grant execute on function public.bot_odeme(ad_ text, fark bigint, kazandi boolean) to service_role;
grant execute on function public.bot_sec(salon_ integer, haric text[], bahis_ bigint) to anon;
grant execute on function public.bot_sec(salon_ integer, haric text[], bahis_ bigint) to authenticated;
grant execute on function public.bot_sec(salon_ integer, haric text[], bahis_ bigint) to service_role;
grant execute on function public.bot_seviye(ad_ text) to anon;
grant execute on function public.bot_seviye(ad_ text) to authenticated;
grant execute on function public.bot_seviye(ad_ text) to service_role;
grant execute on function public.bugun() to anon;
grant execute on function public.bugun() to authenticated;
grant execute on function public.bugun() to service_role;
revoke execute on function public.buradayim() from public;
grant execute on function public.buradayim() to authenticated;
grant execute on function public.buradayim() to service_role;
revoke execute on function public.cip_degistir(kim uuid, miktar bigint) from public;
grant execute on function public.cip_degistir(kim uuid, miktar bigint) to service_role;
grant execute on function public.cip_gonder(kime_ uuid) to authenticated;
grant execute on function public.cip_gonder(kime_ uuid) to service_role;
grant execute on function public.cip_gonder_hepsi() to authenticated;
grant execute on function public.cip_gonder_hepsi() to service_role;
grant execute on function public.cip_topla(kimden_ uuid, yerel boolean) to authenticated;
grant execute on function public.cip_topla(kimden_ uuid, yerel boolean) to service_role;
grant execute on function public.davet_gonder(kime_ uuid, masa_ bigint, koltuk_ smallint) to authenticated;
grant execute on function public.davet_gonder(kime_ uuid, masa_ bigint, koltuk_ smallint) to service_role;
revoke execute on function public.davet_kapat(id_ bigint) from public;
grant execute on function public.davet_kapat(id_ bigint) to authenticated;
grant execute on function public.davet_kapat(id_ bigint) to service_role;
revoke execute on function public.davetlerim() from public;
grant execute on function public.davetlerim() to authenticated;
grant execute on function public.davetlerim() to service_role;
revoke execute on function public.foto_kaydet(adres text) from public;
grant execute on function public.foto_kaydet(adres text) to authenticated;
grant execute on function public.foto_kaydet(adres text) to service_role;
grant execute on function public.fotolar(ids uuid[]) to anon;
grant execute on function public.fotolar(ids uuid[]) to authenticated;
grant execute on function public.fotolar(ids uuid[]) to service_role;
revoke execute on function public.geri_bildirim_gonder(tur_ text, metin_ text, surum_ text, cihaz_ text) from public;
grant execute on function public.geri_bildirim_gonder(tur_ text, metin_ text, surum_ text, cihaz_ text) to authenticated;
grant execute on function public.geri_bildirim_gonder(tur_ text, metin_ text, surum_ text, cihaz_ text) to service_role;
revoke execute on function public.geri_bildirim_isaretle(id_ bigint, durum_ text) from public;
grant execute on function public.geri_bildirim_isaretle(id_ bigint, durum_ text) to authenticated;
grant execute on function public.geri_bildirim_isaretle(id_ bigint, durum_ text) to service_role;
revoke execute on function public.geri_bildirimler() from public;
grant execute on function public.geri_bildirimler() to authenticated;
grant execute on function public.geri_bildirimler() to service_role;
revoke execute on function public.gorev_isle(p_oyuncu uuid, p_artis jsonb, p_kazandi boolean, p_diger uuid[]) from public;
grant execute on function public.gorev_isle(p_oyuncu uuid, p_artis jsonb, p_kazandi boolean, p_diger uuid[]) to service_role;
revoke execute on function public.gorev_kontrol(p uuid) from public;
grant execute on function public.gorev_kontrol(p uuid) to service_role;
grant execute on function public.gorev_lv(xp_ bigint) to anon;
grant execute on function public.gorev_lv(xp_ bigint) to authenticated;
grant execute on function public.gorev_lv(xp_ bigint) to service_role;
grant execute on function public.gorev_odul(zorluk integer, k integer) to anon;
grant execute on function public.gorev_odul(zorluk integer, k integer) to authenticated;
grant execute on function public.gorev_odul(zorluk integer, k integer) to service_role;
grant execute on function public.gorevlerim() to anon;
grant execute on function public.gorevlerim() to authenticated;
grant execute on function public.gorevlerim() to service_role;
revoke execute on function public.gorunum_yaz(p_masa bigint, p_surum integer, p_views jsonb, p_head jsonb) from public;
grant execute on function public.gorunum_yaz(p_masa bigint, p_surum integer, p_views jsonb, p_head jsonb) to service_role;
grant execute on function public.guncelleme_zamani() to anon;
grant execute on function public.guncelleme_zamani() to authenticated;
grant execute on function public.guncelleme_zamani() to service_role;
grant execute on function public.gunun_gorevleri(p uuid, g date) to anon;
grant execute on function public.gunun_gorevleri(p uuid, g date) to authenticated;
grant execute on function public.gunun_gorevleri(p uuid, g date) to service_role;
revoke execute on function public.hesap_durumu() from public;
grant execute on function public.hesap_durumu() to authenticated;
grant execute on function public.hesap_durumu() to service_role;
revoke execute on function public.isim_degistir(yeni text) from public;
grant execute on function public.isim_degistir(yeni text) to authenticated;
grant execute on function public.isim_degistir(yeni text) to service_role;
grant execute on function public.liderlik(tur text) to anon;
grant execute on function public.liderlik(tur text) to authenticated;
grant execute on function public.liderlik(tur text) to service_role;
revoke execute on function public.lobi_degis() from public;
grant execute on function public.lobi_degis() to service_role;
revoke execute on function public.lobi_doldur() from public;
grant execute on function public.lobi_doldur() to service_role;
revoke execute on function public.lobidekiler() from public;
grant execute on function public.lobidekiler() to authenticated;
grant execute on function public.lobidekiler() to service_role;
grant execute on function public.mesaj_gonder(kime_ uuid, metin_ text) to authenticated;
grant execute on function public.mesaj_gonder(kime_ uuid, metin_ text) to service_role;
grant execute on function public.mesajlar_al(kim_ uuid) to authenticated;
grant execute on function public.mesajlar_al(kim_ uuid) to service_role;
grant execute on function public.oyuncu_bildir(kim_ uuid, sebep_ text, aciklama_ text) to authenticated;
grant execute on function public.oyuncu_bildir(kim_ uuid, sebep_ text, aciklama_ text) to service_role;
grant execute on function public.oyuncu_bildir_ad(ad_ text, sebep_ text, aciklama_ text) to authenticated;
grant execute on function public.oyuncu_bildir_ad(ad_ text, sebep_ text, aciklama_ text) to service_role;
grant execute on function public.oyuncu_engelle(kim_ uuid) to authenticated;
grant execute on function public.oyuncu_engelle(kim_ uuid) to service_role;
grant execute on function public.oyuncu_profili(ad_ text) to authenticated;
grant execute on function public.oyuncu_profili(ad_ text) to service_role;
grant execute on function public.pt_hedef(n integer) to anon;
grant execute on function public.pt_hedef(n integer) to authenticated;
grant execute on function public.pt_hedef(n integer) to service_role;
grant execute on function public.pt_miktar(n integer) to anon;
grant execute on function public.pt_miktar(n integer) to authenticated;
grant execute on function public.pt_miktar(n integer) to service_role;
revoke execute on function public.pt_say() from public;
grant execute on function public.pt_say() to service_role;
grant execute on function public.reklam_durum() to anon;
grant execute on function public.reklam_durum() to authenticated;
grant execute on function public.reklam_durum() to service_role;
revoke execute on function public.reklam_odul(p_oyuncu uuid, p_islem text) from public;
grant execute on function public.reklam_odul(p_oyuncu uuid, p_islem text) to service_role;
revoke execute on function public.sure_odul_al() from public;
grant execute on function public.sure_odul_al() to authenticated;
grant execute on function public.sure_odul_al() to service_role;
CREATE TRIGGER masalar_guncelleme BEFORE UPDATE ON public.masalar FOR EACH ROW EXECUTE FUNCTION guncelleme_zamani();
alter table public.arkadaslar enable row level security;
alter table public.ayarlar enable row level security;
alter table public.bildirimler enable row level security;
alter table public.bot_adlari enable row level security;
alter table public.bot_davetler enable row level security;
alter table public.bot_istekler enable row level security;
alter table public.bot_oyuncu enable row level security;
alter table public.cip_hediyeleri enable row level security;
alter table public.davetler enable row level security;
alter table public.engeller enable row level security;
alter table public.geri_bildirim enable row level security;
alter table public.gizli_ayar enable row level security;
alter table public.gorev_asama enable row level security;
alter table public.gorev_sayac enable row level security;
alter table public.gorev_tanim enable row level security;
alter table public.gunluk_sayac enable row level security;
alter table public.gunluk_tamam enable row level security;
alter table public.gunluk_tanim enable row level security;
alter table public.hesap_baglanti enable row level security;
alter table public.hesap_eposta enable row level security;
alter table public.hesap_kurtarma enable row level security;
alter table public.masa_gizli enable row level security;
alter table public.masa_gorunum enable row level security;
alter table public.masalar enable row level security;
alter table public.mesajlar enable row level security;
alter table public.oyuncular enable row level security;
alter table public.reklam_izleme enable row level security;
alter table public.satin_alimlar enable row level security;
grant INSERT on public.cip_hediyeleri to anon;
grant SELECT on public.cip_hediyeleri to anon;
grant UPDATE on public.cip_hediyeleri to anon;
grant DELETE on public.cip_hediyeleri to anon;
grant TRUNCATE on public.cip_hediyeleri to anon;
grant REFERENCES on public.cip_hediyeleri to anon;
grant TRIGGER on public.cip_hediyeleri to anon;
grant INSERT on public.cip_hediyeleri to authenticated;
grant SELECT on public.cip_hediyeleri to authenticated;
grant UPDATE on public.cip_hediyeleri to authenticated;
grant DELETE on public.cip_hediyeleri to authenticated;
grant TRUNCATE on public.cip_hediyeleri to authenticated;
grant REFERENCES on public.cip_hediyeleri to authenticated;
grant TRIGGER on public.cip_hediyeleri to authenticated;
grant INSERT on public.mesajlar to anon;
grant SELECT on public.mesajlar to anon;
grant UPDATE on public.mesajlar to anon;
grant DELETE on public.mesajlar to anon;
grant TRUNCATE on public.mesajlar to anon;
grant REFERENCES on public.mesajlar to anon;
grant TRIGGER on public.mesajlar to anon;
grant INSERT on public.mesajlar to authenticated;
grant SELECT on public.mesajlar to authenticated;
grant UPDATE on public.mesajlar to authenticated;
grant DELETE on public.mesajlar to authenticated;
grant TRUNCATE on public.mesajlar to authenticated;
grant REFERENCES on public.mesajlar to authenticated;
grant TRIGGER on public.mesajlar to authenticated;
grant INSERT on public.reklam_izleme to anon;
grant SELECT on public.reklam_izleme to anon;
grant UPDATE on public.reklam_izleme to anon;
grant DELETE on public.reklam_izleme to anon;
grant TRUNCATE on public.reklam_izleme to anon;
grant REFERENCES on public.reklam_izleme to anon;
grant TRIGGER on public.reklam_izleme to anon;
grant INSERT on public.reklam_izleme to authenticated;
grant SELECT on public.reklam_izleme to authenticated;
grant UPDATE on public.reklam_izleme to authenticated;
grant DELETE on public.reklam_izleme to authenticated;
grant TRUNCATE on public.reklam_izleme to authenticated;
grant REFERENCES on public.reklam_izleme to authenticated;
grant TRIGGER on public.reklam_izleme to authenticated;
grant INSERT on public.engeller to anon;
grant SELECT on public.engeller to anon;
grant UPDATE on public.engeller to anon;
grant DELETE on public.engeller to anon;
grant TRUNCATE on public.engeller to anon;
grant REFERENCES on public.engeller to anon;
grant TRIGGER on public.engeller to anon;
grant INSERT on public.engeller to authenticated;
grant SELECT on public.engeller to authenticated;
grant UPDATE on public.engeller to authenticated;
grant DELETE on public.engeller to authenticated;
grant TRUNCATE on public.engeller to authenticated;
grant REFERENCES on public.engeller to authenticated;
grant TRIGGER on public.engeller to authenticated;
grant INSERT on public.bildirimler to anon;
grant SELECT on public.bildirimler to anon;
grant UPDATE on public.bildirimler to anon;
grant DELETE on public.bildirimler to anon;
grant TRUNCATE on public.bildirimler to anon;
grant REFERENCES on public.bildirimler to anon;
grant TRIGGER on public.bildirimler to anon;
grant INSERT on public.bildirimler to authenticated;
grant SELECT on public.bildirimler to authenticated;
grant UPDATE on public.bildirimler to authenticated;
grant DELETE on public.bildirimler to authenticated;
grant TRUNCATE on public.bildirimler to authenticated;
grant REFERENCES on public.bildirimler to authenticated;
grant TRIGGER on public.bildirimler to authenticated;
grant INSERT on public.masalar to anon;
grant SELECT on public.masalar to anon;
grant UPDATE on public.masalar to anon;
grant DELETE on public.masalar to anon;
grant TRUNCATE on public.masalar to anon;
grant REFERENCES on public.masalar to anon;
grant TRIGGER on public.masalar to anon;
grant INSERT on public.masalar to authenticated;
grant SELECT on public.masalar to authenticated;
grant UPDATE on public.masalar to authenticated;
grant DELETE on public.masalar to authenticated;
grant TRUNCATE on public.masalar to authenticated;
grant REFERENCES on public.masalar to authenticated;
grant TRIGGER on public.masalar to authenticated;
grant INSERT on public.oyuncular to anon;
grant SELECT on public.oyuncular to anon;
grant UPDATE on public.oyuncular to anon;
grant DELETE on public.oyuncular to anon;
grant TRUNCATE on public.oyuncular to anon;
grant REFERENCES on public.oyuncular to anon;
grant TRIGGER on public.oyuncular to anon;
grant INSERT on public.oyuncular to authenticated;
grant SELECT on public.oyuncular to authenticated;
grant UPDATE on public.oyuncular to authenticated;
grant DELETE on public.oyuncular to authenticated;
grant TRUNCATE on public.oyuncular to authenticated;
grant REFERENCES on public.oyuncular to authenticated;
grant TRIGGER on public.oyuncular to authenticated;
grant INSERT on public.masa_gizli to anon;
grant SELECT on public.masa_gizli to anon;
grant UPDATE on public.masa_gizli to anon;
grant DELETE on public.masa_gizli to anon;
grant TRUNCATE on public.masa_gizli to anon;
grant REFERENCES on public.masa_gizli to anon;
grant TRIGGER on public.masa_gizli to anon;
grant INSERT on public.masa_gizli to authenticated;
grant SELECT on public.masa_gizli to authenticated;
grant UPDATE on public.masa_gizli to authenticated;
grant DELETE on public.masa_gizli to authenticated;
grant TRUNCATE on public.masa_gizli to authenticated;
grant REFERENCES on public.masa_gizli to authenticated;
grant TRIGGER on public.masa_gizli to authenticated;
grant INSERT on public.masa_gorunum to anon;
grant SELECT on public.masa_gorunum to anon;
grant UPDATE on public.masa_gorunum to anon;
grant DELETE on public.masa_gorunum to anon;
grant TRUNCATE on public.masa_gorunum to anon;
grant REFERENCES on public.masa_gorunum to anon;
grant TRIGGER on public.masa_gorunum to anon;
grant INSERT on public.masa_gorunum to authenticated;
grant SELECT on public.masa_gorunum to authenticated;
grant UPDATE on public.masa_gorunum to authenticated;
grant DELETE on public.masa_gorunum to authenticated;
grant TRUNCATE on public.masa_gorunum to authenticated;
grant REFERENCES on public.masa_gorunum to authenticated;
grant TRIGGER on public.masa_gorunum to authenticated;
grant INSERT on public.bot_adlari to anon;
grant SELECT on public.bot_adlari to anon;
grant UPDATE on public.bot_adlari to anon;
grant DELETE on public.bot_adlari to anon;
grant TRUNCATE on public.bot_adlari to anon;
grant REFERENCES on public.bot_adlari to anon;
grant TRIGGER on public.bot_adlari to anon;
grant INSERT on public.bot_adlari to authenticated;
grant SELECT on public.bot_adlari to authenticated;
grant UPDATE on public.bot_adlari to authenticated;
grant DELETE on public.bot_adlari to authenticated;
grant TRUNCATE on public.bot_adlari to authenticated;
grant REFERENCES on public.bot_adlari to authenticated;
grant TRIGGER on public.bot_adlari to authenticated;
grant INSERT on public.bot_oyuncu to anon;
grant SELECT on public.bot_oyuncu to anon;
grant UPDATE on public.bot_oyuncu to anon;
grant DELETE on public.bot_oyuncu to anon;
grant TRUNCATE on public.bot_oyuncu to anon;
grant REFERENCES on public.bot_oyuncu to anon;
grant TRIGGER on public.bot_oyuncu to anon;
grant INSERT on public.bot_oyuncu to authenticated;
grant SELECT on public.bot_oyuncu to authenticated;
grant UPDATE on public.bot_oyuncu to authenticated;
grant DELETE on public.bot_oyuncu to authenticated;
grant TRUNCATE on public.bot_oyuncu to authenticated;
grant REFERENCES on public.bot_oyuncu to authenticated;
grant TRIGGER on public.bot_oyuncu to authenticated;
grant INSERT on public.ayarlar to anon;
grant SELECT on public.ayarlar to anon;
grant UPDATE on public.ayarlar to anon;
grant DELETE on public.ayarlar to anon;
grant TRUNCATE on public.ayarlar to anon;
grant REFERENCES on public.ayarlar to anon;
grant TRIGGER on public.ayarlar to anon;
grant INSERT on public.ayarlar to authenticated;
grant SELECT on public.ayarlar to authenticated;
grant UPDATE on public.ayarlar to authenticated;
grant DELETE on public.ayarlar to authenticated;
grant TRUNCATE on public.ayarlar to authenticated;
grant REFERENCES on public.ayarlar to authenticated;
grant TRIGGER on public.ayarlar to authenticated;
grant INSERT on public.gizli_ayar to anon;
grant SELECT on public.gizli_ayar to anon;
grant UPDATE on public.gizli_ayar to anon;
grant DELETE on public.gizli_ayar to anon;
grant TRUNCATE on public.gizli_ayar to anon;
grant REFERENCES on public.gizli_ayar to anon;
grant TRIGGER on public.gizli_ayar to anon;
grant INSERT on public.gizli_ayar to authenticated;
grant SELECT on public.gizli_ayar to authenticated;
grant UPDATE on public.gizli_ayar to authenticated;
grant DELETE on public.gizli_ayar to authenticated;
grant TRUNCATE on public.gizli_ayar to authenticated;
grant REFERENCES on public.gizli_ayar to authenticated;
grant TRIGGER on public.gizli_ayar to authenticated;
grant INSERT on public.bot_istekler to anon;
grant SELECT on public.bot_istekler to anon;
grant UPDATE on public.bot_istekler to anon;
grant DELETE on public.bot_istekler to anon;
grant TRUNCATE on public.bot_istekler to anon;
grant REFERENCES on public.bot_istekler to anon;
grant TRIGGER on public.bot_istekler to anon;
grant INSERT on public.bot_istekler to authenticated;
grant SELECT on public.bot_istekler to authenticated;
grant UPDATE on public.bot_istekler to authenticated;
grant DELETE on public.bot_istekler to authenticated;
grant TRUNCATE on public.bot_istekler to authenticated;
grant REFERENCES on public.bot_istekler to authenticated;
grant TRIGGER on public.bot_istekler to authenticated;
grant INSERT on public.bot_davetler to anon;
grant SELECT on public.bot_davetler to anon;
grant UPDATE on public.bot_davetler to anon;
grant DELETE on public.bot_davetler to anon;
grant TRUNCATE on public.bot_davetler to anon;
grant REFERENCES on public.bot_davetler to anon;
grant TRIGGER on public.bot_davetler to anon;
grant INSERT on public.bot_davetler to authenticated;
grant SELECT on public.bot_davetler to authenticated;
grant UPDATE on public.bot_davetler to authenticated;
grant DELETE on public.bot_davetler to authenticated;
grant TRUNCATE on public.bot_davetler to authenticated;
grant REFERENCES on public.bot_davetler to authenticated;
grant TRIGGER on public.bot_davetler to authenticated;
grant INSERT on public.arkadaslar to anon;
grant SELECT on public.arkadaslar to anon;
grant UPDATE on public.arkadaslar to anon;
grant DELETE on public.arkadaslar to anon;
grant TRUNCATE on public.arkadaslar to anon;
grant REFERENCES on public.arkadaslar to anon;
grant TRIGGER on public.arkadaslar to anon;
grant INSERT on public.arkadaslar to authenticated;
grant SELECT on public.arkadaslar to authenticated;
grant UPDATE on public.arkadaslar to authenticated;
grant DELETE on public.arkadaslar to authenticated;
grant TRUNCATE on public.arkadaslar to authenticated;
grant REFERENCES on public.arkadaslar to authenticated;
grant TRIGGER on public.arkadaslar to authenticated;
grant INSERT on public.davetler to anon;
grant SELECT on public.davetler to anon;
grant UPDATE on public.davetler to anon;
grant DELETE on public.davetler to anon;
grant TRUNCATE on public.davetler to anon;
grant REFERENCES on public.davetler to anon;
grant TRIGGER on public.davetler to anon;
grant INSERT on public.davetler to authenticated;
grant SELECT on public.davetler to authenticated;
grant UPDATE on public.davetler to authenticated;
grant DELETE on public.davetler to authenticated;
grant TRUNCATE on public.davetler to authenticated;
grant REFERENCES on public.davetler to authenticated;
grant TRIGGER on public.davetler to authenticated;
grant INSERT on public.gorev_tanim to anon;
grant SELECT on public.gorev_tanim to anon;
grant UPDATE on public.gorev_tanim to anon;
grant DELETE on public.gorev_tanim to anon;
grant TRUNCATE on public.gorev_tanim to anon;
grant REFERENCES on public.gorev_tanim to anon;
grant TRIGGER on public.gorev_tanim to anon;
grant INSERT on public.gorev_tanim to authenticated;
grant SELECT on public.gorev_tanim to authenticated;
grant UPDATE on public.gorev_tanim to authenticated;
grant DELETE on public.gorev_tanim to authenticated;
grant TRUNCATE on public.gorev_tanim to authenticated;
grant REFERENCES on public.gorev_tanim to authenticated;
grant TRIGGER on public.gorev_tanim to authenticated;
grant INSERT on public.gorev_sayac to anon;
grant SELECT on public.gorev_sayac to anon;
grant UPDATE on public.gorev_sayac to anon;
grant DELETE on public.gorev_sayac to anon;
grant TRUNCATE on public.gorev_sayac to anon;
grant REFERENCES on public.gorev_sayac to anon;
grant TRIGGER on public.gorev_sayac to anon;
grant INSERT on public.gorev_sayac to authenticated;
grant SELECT on public.gorev_sayac to authenticated;
grant UPDATE on public.gorev_sayac to authenticated;
grant DELETE on public.gorev_sayac to authenticated;
grant TRUNCATE on public.gorev_sayac to authenticated;
grant REFERENCES on public.gorev_sayac to authenticated;
grant TRIGGER on public.gorev_sayac to authenticated;
grant INSERT on public.gorev_asama to anon;
grant SELECT on public.gorev_asama to anon;
grant UPDATE on public.gorev_asama to anon;
grant DELETE on public.gorev_asama to anon;
grant TRUNCATE on public.gorev_asama to anon;
grant REFERENCES on public.gorev_asama to anon;
grant TRIGGER on public.gorev_asama to anon;
grant INSERT on public.gorev_asama to authenticated;
grant SELECT on public.gorev_asama to authenticated;
grant UPDATE on public.gorev_asama to authenticated;
grant DELETE on public.gorev_asama to authenticated;
grant TRUNCATE on public.gorev_asama to authenticated;
grant REFERENCES on public.gorev_asama to authenticated;
grant TRIGGER on public.gorev_asama to authenticated;
grant INSERT on public.gunluk_tanim to anon;
grant SELECT on public.gunluk_tanim to anon;
grant UPDATE on public.gunluk_tanim to anon;
grant DELETE on public.gunluk_tanim to anon;
grant TRUNCATE on public.gunluk_tanim to anon;
grant REFERENCES on public.gunluk_tanim to anon;
grant TRIGGER on public.gunluk_tanim to anon;
grant INSERT on public.gunluk_tanim to authenticated;
grant SELECT on public.gunluk_tanim to authenticated;
grant UPDATE on public.gunluk_tanim to authenticated;
grant DELETE on public.gunluk_tanim to authenticated;
grant TRUNCATE on public.gunluk_tanim to authenticated;
grant REFERENCES on public.gunluk_tanim to authenticated;
grant TRIGGER on public.gunluk_tanim to authenticated;
grant INSERT on public.gunluk_sayac to anon;
grant SELECT on public.gunluk_sayac to anon;
grant UPDATE on public.gunluk_sayac to anon;
grant DELETE on public.gunluk_sayac to anon;
grant TRUNCATE on public.gunluk_sayac to anon;
grant REFERENCES on public.gunluk_sayac to anon;
grant TRIGGER on public.gunluk_sayac to anon;
grant INSERT on public.gunluk_sayac to authenticated;
grant SELECT on public.gunluk_sayac to authenticated;
grant UPDATE on public.gunluk_sayac to authenticated;
grant DELETE on public.gunluk_sayac to authenticated;
grant TRUNCATE on public.gunluk_sayac to authenticated;
grant REFERENCES on public.gunluk_sayac to authenticated;
grant TRIGGER on public.gunluk_sayac to authenticated;
grant INSERT on public.gunluk_tamam to anon;
grant SELECT on public.gunluk_tamam to anon;
grant UPDATE on public.gunluk_tamam to anon;
grant DELETE on public.gunluk_tamam to anon;
grant TRUNCATE on public.gunluk_tamam to anon;
grant REFERENCES on public.gunluk_tamam to anon;
grant TRIGGER on public.gunluk_tamam to anon;
grant INSERT on public.gunluk_tamam to authenticated;
grant SELECT on public.gunluk_tamam to authenticated;
grant UPDATE on public.gunluk_tamam to authenticated;
grant DELETE on public.gunluk_tamam to authenticated;
grant TRUNCATE on public.gunluk_tamam to authenticated;
grant REFERENCES on public.gunluk_tamam to authenticated;
grant TRIGGER on public.gunluk_tamam to authenticated;
grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role;
create policy "herkes masalari gorur" on public.masalar for SELECT to authenticated using (true);
create policy "kendi kaydini okur" on public.oyuncular for SELECT to authenticated using ((id = ( SELECT auth.uid() AS uid)));
create policy "kendi gorunumunu okur" on public.masa_gorunum for SELECT to authenticated using ((oyuncu = ( SELECT auth.uid() AS uid)));
create policy "herkes ayarlari okur" on public.ayarlar for SELECT to public using (true);
create policy "kendi arkadasliklari" on public.arkadaslar for SELECT to public using (((auth.uid() = kimden) OR (auth.uid() = kime)));
create policy "kendi davetleri" on public.davetler for SELECT to public using (((auth.uid() = kimden) OR (auth.uid() = kime)));
