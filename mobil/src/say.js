// Geri sayım: [kalan saniye, başlat(saniye)]. E-postaya yeni kod 60 saniyede bir istenebiliyor (Supabase sınırı).
import { useEffect, useState } from 'react';
export const KOD_ARA = 60;
export function useGeriSay() {
  const [bit, setBit] = useState(0), [, tik] = useState(0);
  useEffect(() => {
    if (bit <= Date.now()) return undefined;
    const t = setInterval(() => { tik(x => x + 1); if (Date.now() >= bit) clearInterval(t); }, 500);
    return () => clearInterval(t);
  }, [bit]);
  return [Math.max(0, Math.ceil((bit - Date.now()) / 1000)), sn => setBit(sn > 0 ? Date.now() + sn * 1000 : 0)];
}
