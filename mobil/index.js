import React, { useEffect, useState } from 'react';
import { registerRootComponent } from 'expo';
import * as Font from 'expo-font';
import App from './App';
import { YAZI, yaziDosya } from './src/Yazi';
import { HataKutusu, hataDinle } from './src/hata';

hataDinle();   // çökme kaydı

// yazı tipi yüklenmeden oyun açılmaz (en fazla 4 sn bekler; olmazsa telefonun yazısıyla açılır)
function Kok() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let bitti = false;
    const ac = () => { if (!bitti) { bitti = true; setOk(true); } };
    Font.loadAsync(yaziDosya).then(() => { YAZI.hazir = true; ac(); }).catch(ac);
    const t = setTimeout(ac, 4000);
    return () => clearTimeout(t);
  }, []);
  return ok ? <HataKutusu><App /></HataKutusu> : null;
}
registerRootComponent(Kok);
