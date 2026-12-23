// Android geri tuşu / kenardan kaydırma: en son açılan pencereyi kapatır. Eskiden hiç yakalanmıyordu, oyunun ortasında uygulama kapanıyordu.
// Her pencere açılınca yığına girer, kapanınca çıkar; en üstteki cevap verir. Kimse cevap vermezse (false) uygulama kapanır.
import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
const YIGIN = [];
export function geriBas() {
  for (let i = YIGIN.length - 1; i >= 0; i--) { try { return YIGIN[i].f() !== false; } catch { /* sıradaki denesin */ } }
  return false;
}
let bagli = false;
function bagla() { if (bagli) return; bagli = true; try { BackHandler.addEventListener('hardwareBackPress', geriBas); } catch { /* iPhone, web */ } }
// acik: pencere açık mı; fn: geri tuşunda yapılacak iş (false dönerse uygulamadan çıkılır)
export function useGeri(acik, fn) {
  const son = useRef(fn); son.current = fn;
  useEffect(() => {
    if (!acik) return;
    bagla();
    const k = { f: () => son.current && son.current() }; YIGIN.push(k);
    return () => { const i = YIGIN.indexOf(k); if (i >= 0) YIGIN.splice(i, 1); };
  }, [!!acik]);
}
