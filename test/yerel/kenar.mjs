// Supabase'deki fonksiyonu (oyun / satin-al) Node içinde çalıştırır: tipler atılır, supabase-js yerine yerel taklit bağlanır
import fs from 'node:fs'; import path from 'node:path'; import { stripTypeScriptTypes } from 'node:module'; import { pathToFileURL } from 'node:url';
export async function kenar(dosya, { istemci, env = {}, ekle = '' }) {
  let s = stripTypeScriptTypes(fs.readFileSync(dosya, 'utf8'), { mode: 'transform' });
  s = s.replace(/import \{ createClient \} from ['"]npm:@supabase\/supabase-js@2['"];?/, 'const createClient = () => globalThis.__istemci;')
    .replace(/import \* as x509 from ['"]npm:@peculiar\/x509@1['"];?/, 'const x509 = globalThis.__x509;')
    .replace(/from ['"]\.\/motor\.js['"]/, `from ${JSON.stringify(pathToFileURL(path.join(path.dirname(dosya), 'motor.js')).href + '?k=' + Math.random())}`);
  const f = path.join('/tmp', 'kenar_' + path.basename(path.dirname(dosya)) + '_' + process.pid + '.mjs'); fs.writeFileSync(f, s + '\n' + ekle);
  globalThis.__istemci = istemci; let kol = null;
  globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'http://127.0.0.1:1', SUPABASE_SERVICE_ROLE_KEY: 'eyJtest', ...env })[k] }, serve: fn => { kol = fn; } };
  await import(pathToFileURL(f).href + '?v=' + Math.random());
  return async (uid, govde, bas = {}) => { const r = await kol(new Request('http://x/', { method: 'POST', headers: { Authorization: 'Bearer ' + uid, 'Content-Type': 'application/json', ...bas }, body: JSON.stringify(govde) })); return await r.json(); };
}
