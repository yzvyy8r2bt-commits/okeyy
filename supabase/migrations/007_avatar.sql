-- 26 Aralık 2026: hazır avatarlar. Oyuncu galeriden fotoğraf yerine hazır avatar seçebilir; botların da profil resmi olur.
-- Resimler sitede durur: https://kahveusulu101.com/avatar/e01.jpg
alter table public.bot_oyuncu add column if not exists foto text;

-- 1) kaydedilebilecek adres: yalnız kendi yüklediği resim ya da sitedeki hazır avatar
create or replace function public.foto_kaydet(adres text)
returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if adres is not null
     and adres !~ ('^https://auldmowasprpkdlbnhnj\.supabase\.co/storage/v1/object/public/profil/' || auth.uid()::text || '/foto\.jpg(\?v=[0-9]{1,16})?$')
     and adres !~ '^https://kahveusulu101\.com/avatar/[a-z]{0,2}[0-9]{2,3}\.jpg$' then
    return json_build_object('ok', false, 'msg', 'Geçersiz fotoğraf.');
  end if;
  update oyuncular set foto = adres where id = auth.uid();
  return json_build_object('ok', true);
end $$;

-- 2) sıralama, lobidekiler ve profil: resim artık her satırdan okunur
create or replace function public.liderlik(tur text default 'cip'::text)
returns table(sira bigint, ad text, cip bigint, xp bigint, ben boolean, oyuncu uuid, foto text, oyun integer, galibiyet integer, uye timestamp with time zone, son timestamp with time zone, cevrimici boolean)
language sql stable security definer set search_path to 'public' as $$
  with h as (
    select o.id, o.ad::text ad, o.cip::bigint cip, o.xp::bigint xp, o.foto, o.oyun, o.galibiyet, o.olusturma uye, o.son_gorulme son from oyuncular o where coalesce(o.oyun, 0) > 0
    union all
    select null::uuid, b.ad, b.cip, b.xp::bigint, b.foto, b.oyun, b.galibiyet, b.uye, case when bot_cevrimici(b.ad) then now() else b.son end from bot_oyuncu b
  ), s as (select h.*, row_number() over (order by case when tur = 'xp' then h.xp else h.cip end desc, h.uye) as sira from h)
  select s.sira, s.ad, s.cip, s.xp, coalesce(s.id = auth.uid(), false), s.id, s.foto, s.oyun, s.galibiyet, s.uye, s.son,
    coalesce(s.son > now() - interval '3 minutes', false)
  from s where s.sira <= 50 or s.id = auth.uid() order by s.sira;
$$;

create or replace function public.lobidekiler()
returns json language sql security definer set search_path to 'public' as $$
  select coalesce(json_agg(x order by x->>'son' desc), '[]'::json) from (
    select json_build_object('oyuncu', o.id, 'ad', o.ad, 'foto', o.foto, 'cip', o.cip, 'son', o.son_gorulme) x
    from oyuncular o
    where o.son_gorulme > now() - interval '3 minutes' and o.id <> auth.uid()
      and not exists (select 1 from masalar m where m.durum in ('bekliyor', 'oynaniyor') and o.id = any(m.koltuk))
    union all
    select json_build_object('oyuncu', null, 'bot', true, 'ad', b.ad, 'foto', b.foto, 'cip', b.cip, 'son', now() - (abs(hashtext(b.ad)) % 170) * interval '1 second')
    from bot_oyuncu b
    where not bot_masada(b.ad) and abs(hashtext(b.ad || ':' || floor(extract(epoch from now()) / 300)::text)) % 100 < 8
  ) q limit 40;
$$;

create or replace function public.oyuncu_profili(ad_ text)
returns json language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select json_build_object('oyuncu', o.id, 'ad', o.ad, 'foto', o.foto, 'cip', o.cip, 'xp', o.xp, 'oyun', o.oyun, 'galibiyet', o.galibiyet,
      'uye', o.olusturma, 'son', o.son_gorulme, 'cevrimici', coalesce(o.son_gorulme > now() - interval '3 minutes', false))
     from oyuncular o where lower(o.ad) = lower(trim(ad_)) limit 1),
    (select json_build_object('oyuncu', null, 'ad', b.ad, 'foto', b.foto, 'cip', b.cip, 'xp', b.xp, 'oyun', b.oyun, 'galibiyet', b.galibiyet,
      'uye', b.uye, 'son', case when bot_cevrimici(b.ad) then now() else b.son end, 'cevrimici', bot_cevrimici(b.ad))
     from bot_oyuncu b where lower(b.ad) = lower(trim(ad_)) limit 1));
$$;
