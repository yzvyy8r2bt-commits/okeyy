// yalnız görünüm denetimi (geçici dal): web'de reklam kütüphanesi yok, düğmesi görünsün diye boş sürüm
export const reklamVar = () => typeof window === 'undefined' || window.__REKLAM !== false;
export function baslat() { return Promise.resolve(true); }
export async function izlet() { return 'yok'; }
