-- 24 Aralık 2026: profil fotoğrafı yüklenemiyordu.
-- Uygulama fotoğrafı üstüne yazmalı (x-upsert) yükler; bunun için oyuncunun KENDİ dosyasını görme izni de gerekir, o kural eksikti.
-- Yükleme, değiştirme, silme kuralları gibi yalnız kendi klasörüyle sınırlı.
create policy "profil kendi gor" on storage.objects
  for select to authenticated
  using (bucket_id = 'profil' and (storage.foldername(name))[1] = (auth.uid())::text);
