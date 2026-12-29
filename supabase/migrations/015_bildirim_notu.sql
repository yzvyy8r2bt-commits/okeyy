-- Oyuncu bildirirken yazdığı not: açıklama 600 harfe çıkar (not + masada yazılanlar), yöneticinin listesinde "Oyuncunun notu" ayrı satırda görünür
create or replace function public.oyuncu_bildir(kim_ uuid, sebep_ text, aciklama_ text default null::text)
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare me uuid := auth.uid(); n int; son json;
begin
  if me is null then return json_build_object('ok', false, 'msg', 'Giriş yapılmamış.'); end if;
  if kim_ = me then return json_build_object('ok', false, 'msg', 'Kendini bildiremezsin.'); end if;
  select count(*) into n from bildirimler where bildiren = me and olusturma > now() - interval '1 day';
  if n >= 20 then return json_build_object('ok', false, 'msg', 'Bugün çok fazla bildirim yaptın.'); end if;
  -- inceleme için aradaki son 30 mesaj saklanır
  select coalesce(json_agg(json_build_object('kimden', kimden, 'metin', metin, 'zaman', olusturma) order by id), '[]'::json) into son
    from (select * from mesajlar where (kimden = me and kime = kim_) or (kimden = kim_ and kime = me) order by id desc limit 30) x;
  insert into bildirimler (bildiren, bildirilen, sebep, aciklama, son_mesajlar) values (me, kim_, left(coalesce(sebep_, 'diğer'), 40), left(aciklama_, 600), son);
  return json_build_object('ok', true, 'msg', 'Bildirimin alındı. İnceleyip gerekeni yapacağız, teşekkürler.');
end $function$;

create or replace function public.geri_bildirimler()
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from oyuncular where id = me and yonetici) then return null; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'ad', ad, 'tur', tur, 'metin', metin, 'surum', surum, 'cihaz', cihaz, 'durum', durum, 'zaman', zaman) order by zaman desc)
    from (
      select * from (
        select g.id, g.ad, g.tur, g.metin, g.surum, g.cihaz, g.durum, g.olusma as zaman from geri_bildirim g
        union all
        select -b.id, a.ad, 'sikayet', left('Şikâyet edilen: ' || coalesce(s.ad, '?') || E'\nSebep: ' || b.sebep
            || case when coalesce(b.aciklama, '') = '' then '' when b.aciklama like 'Oyuncunun notu: %' then E'\n' || b.aciklama else E'\nMasada yazdıkları: ' || b.aciklama end
            || coalesce((select E'\nSon mesajları: ' || string_agg(x->>'metin', ' | ') from (
                 select x from json_array_elements(coalesce(b.son_mesajlar, '[]'::json)) with ordinality t(x, n) where x->>'kimden' = b.bildirilen::text order by n desc limit 8) y), ''), 1500),
          null, null, b.durum, b.olusturma
        from bildirimler b left join oyuncular a on a.id = b.bildiren left join oyuncular s on s.id = b.bildirilen
      ) h order by zaman desc limit 100
    ) x), '[]'::json);
end $function$;
