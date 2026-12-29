-- Misafir hesabın kalıcı dönüş anahtarı. Misafirin e-postası yok; telefondaki oturum anahtarı eskiyince (oyunu silip yükleme, yarım kalan yenileme)
-- hesabına bir daha giremiyordu. Anahtarın kendisi yalnız telefonda durur, burada sadece SHA-256 özeti saklanır.
create table if not exists public.misafir_anahtar (
  ozet text primary key,
  uid uuid not null references auth.users(id) on delete cascade,
  olusma timestamptz not null default now()
);
create index if not exists misafir_anahtar_uid on public.misafir_anahtar (uid);
alter table public.misafir_anahtar enable row level security;
revoke all on public.misafir_anahtar from anon, authenticated;
grant all on public.misafir_anahtar to service_role;
