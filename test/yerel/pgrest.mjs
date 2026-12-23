// Yerel Postgres üstünde küçük bir Supabase taklidi: REST (PostgREST'in kullandığımız kısmı) + auth/user + realtime.
// Amaç: canlı sunucuyu ve "oyun" fonksiyonunu GERÇEK SQL işlemleriyle birlikte denemek.
import { spawn } from 'node:child_process';
import http from 'node:http';
export function pg(db) {
  const p = spawn('psql', ['-X', '-At', '-q', '-d', db, '-v', 'VERBOSITY=terse'], { env: { ...process.env, PGHOST: '/tmp', PGPORT: '5544', PGUSER: 'postgres' } });
  let buf = '', err = ''; const kuyruk = []; let n = 0;
  const bak = () => { while (kuyruk.length) { const { son, res, rej } = kuyruk[0], i = buf.indexOf(son + '\n'); if (i < 0) return; const o = buf.slice(0, i).replace(/\n$/, ''); buf = buf.slice(i + son.length + 1); kuyruk.shift(); const e = err; err = ''; setTimeout(() => {}, 0); if (e && /ERROR|FATAL/.test(e)) rej(new Error(e.trim().split('\n')[0].replace(/^.*?ERROR:\s*/, ''))); else res(o); } };
  p.stdout.on('data', d => { buf += d; setTimeout(bak, 1); }); p.stderr.on('data', d => { err += d; });
  let zincir = Promise.resolve();
  const tek = sql => new Promise((res, rej) => { const son = '##' + (++n) + '##'; kuyruk.push({ son, res, rej }); p.stdin.write(sql.replace(/;?\s*$/, ';') + '\n\\echo ' + son + '\n'); });
  return { q: sql => { const r = zincir.then(() => tek(sql)); zincir = r.catch(() => {}); return r; }, kapat: () => p.stdin.end() };
}
const lit = v => v === null || v === undefined ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";
export function rest(db) {
  const D = pg(db); let tipler = null, kolon = null;
  const hazir = (async () => {
    tipler = JSON.parse(await D.q(`select json_object_agg(proname, x) from (select proname, json_object_agg(a, format_type(t, null)) x from (select p.proname, unnest(p.proargnames[1:p.pronargs]) a, unnest(p.proargtypes::oid[]) t from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public') y group by 1) z`));
    for (const f of (await D.q(`select string_agg(proname, ',') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.pronargs=0`)).split(',')) tipler[f] ||= {};
    kolon = JSON.parse(await D.q(`select json_object_agg(t, k) from (select c.relname t, json_object_agg(a.attname, format_type(a.atttypid, a.atttypmod)) k from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and a.attnum>0 and not a.attisdropped group by 1) x`));
  })();
  const deger = (v, tip) => { if (v === null || v === undefined) return 'null'; if (/^jsonb?$/.test(tip)) return lit(JSON.stringify(v)) + '::' + tip; if (/\[\]$/.test(tip)) return Array.isArray(v) ? `array[${v.map(lit).join(',')}]::${tip}` : lit(v) + '::' + tip; return lit(v) + '::' + tip; };
  const sut = k => { const m = k.match(/^(\w+)->>(\w+)$/); return m ? `"${m[1]}"->>'${m[2]}'` : `"${k}"`; };
  async function istek(method, yol, body, prefer = '') {
    await hazir;
    const u = new URL('http://x/' + yol), ad = decodeURIComponent(u.pathname.slice(1));
    if (ad.startsWith('rpc/')) {
      const f = ad.slice(4), t = tipler[f]; if (!t) { const e = new Error(`Could not find the function public.${f}`); e.kod = 404; throw e; }
      const args = Object.entries(body || {}).map(([k, v]) => { if (!(k in t)) throw new Error(`${f}: ${k} yok`); return `"${k}" := ${deger(v, t[k])}`; });
      const o = await D.q(`select to_json(x) from public.${f}(${args.join(', ')}) x`); return o === '' ? null : JSON.parse(o.split('\n').pop());
    }
    const T = kolon[ad]; if (!T) throw new Error('tablo yok ' + ad);
    const kos = [], ek = [];
    let sel = '*';
    for (const [k, v] of u.searchParams) {
      if (k === 'select') { sel = v === '*' ? '*' : v.split(',').map(x => { const [a, b] = x.includes(':') ? x.split(':') : [null, x]; return sut(b) + (a ? ` as "${a}"` : ''); }).join(','); continue; }
      if (k === 'limit') { ek.push('limit ' + +v); continue; } if (k === 'order') { const [c, y] = v.split('.'); ek.unshift(`order by "${c}" ${y === 'desc' ? 'desc' : 'asc'}`); continue; } if (k === 'on_conflict') continue;
      let op = v.slice(0, v.indexOf('.')), d = v.slice(v.indexOf('.') + 1), deg = false; if (op === 'not') { deg = true; op = d.slice(0, d.indexOf('.')); d = d.slice(d.indexOf('.') + 1); }
      const c = sut(k), tip = T[k] || 'text';
      let s = op === 'eq' ? `${c} = ${lit(d)}::${tip}` : op === 'neq' ? `${c} <> ${lit(d)}::${tip}` : op === 'lt' ? `${c} < ${lit(d)}::${tip}` : op === 'gt' ? `${c} > ${lit(d)}::${tip}` : op === 'is' ? `${c} is ${d}` : op === 'ilike' ? `${c} ilike ${lit(d)}` : op === 'in' ? `${c} = any (array[${d.slice(1, -1).split(',').filter(Boolean).map(x => lit(x.replace(/^"|"$/g, ''))).join(',')}]::${tip}[])` : op === 'cs' ? `${c} @> ${lit(d)}::${tip}` : null;
      if (!s) throw new Error('işlem yok ' + op); kos.push(deg ? `not (${s})` : s);
    }
    const w = kos.length ? ' where ' + kos.join(' and ') : '', don = /representation/.test(prefer);
    let sql;
    if (method === 'GET') sql = `select coalesce(json_agg(x), '[]') from (select ${sel} from public.${ad}${w} ${ek.join(' ')}) x`;
    else if (method === 'PATCH') { const set = Object.entries(body).map(([k, v]) => `"${k}" = ${deger(v, T[k])}`).join(', '); sql = `with x as (update public.${ad} set ${set}${w} returning ${sel}) select coalesce(json_agg(x), '[]') from x`; }
    else if (method === 'DELETE') sql = `with x as (delete from public.${ad}${w} returning ${sel}) select coalesce(json_agg(x), '[]') from x`;
    else if (method === 'POST') { const ks = Object.keys(body), up = /merge-duplicates/.test(prefer); const pk = await D.q(`select string_agg(quote_ident(a.attname), ',') from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=any(i.indkey) where i.indrelid='public.${ad}'::regclass and i.indisprimary`); sql = `with x as (insert into public.${ad} (${ks.map(k => `"${k}"`).join(',')}) values (${ks.map(k => deger(body[k], T[k])).join(',')})${up ? ` on conflict (${pk}) do update set ${ks.map(k => `"${k}"=excluded."${k}"`).join(',')}` : ''} returning ${sel}) select coalesce(json_agg(x), '[]') from x`; }
    const o = JSON.parse((await D.q(sql)) || '[]'); return method === 'GET' || don ? o : null;
  }
  return { istek, q: D.q, kapat: D.kapat };
}
// canlı sunucunun bağlandığı HTTP adresi; jeton = oyuncu kimliği
export async function sunucu(db, port) {
  const R = rest(db); const haber = [];
  const kontrol = { hata: () => false };   // deneme: bazı istekleri bilerek düşür
  const s = http.createServer((req, res) => {
    let g = ''; req.on('data', d => g += d); req.on('end', async () => {
      const yaz = (k, o) => { res.writeHead(k, { 'Content-Type': 'application/json' }); res.end(o === null ? '' : JSON.stringify(o)); };
      try {
        if (kontrol.hata(req.method, req.url)) return yaz(503, { message: 'deneme hatası' });
        if (req.url.startsWith('/auth/v1/user')) return yaz(200, { id: (req.headers.authorization || '').replace('Bearer ', '') });
        if (req.url.startsWith('/realtime/')) { haber.push(JSON.parse(g)); return yaz(202, null); }
        if (req.url.startsWith('/rest/v1/')) return yaz(200, await R.istek(req.method, req.url.slice(9), g ? JSON.parse(g) : null, req.headers.prefer || ''));
        yaz(404, { message: 'yok' });
      } catch (e) { yaz(e.kod || 400, { message: e.message }); }
    });
  });
  await new Promise(r => s.listen(port, r)); return { R, s, haber, kontrol, kapat: () => { s.close(); s.closeAllConnections(); R.kapat(); } };
}
// supabase-js'in kullandığımız kısmı (oyun ve satin-al fonksiyonları için)
export function istemci(R, auth = {}) {
  const yap = (tablo) => { const st = { m: 'GET', p: [], body: null, prefer: '' };
    const b = { select(k) { st.p.push(['select', (k || '*').replace(/\s/g, '')]); st.don = true; return b; }, insert(o) { st.m = 'POST'; st.body = o; return b; }, update(o) { st.m = 'PATCH'; st.body = o; return b; }, upsert(o) { st.m = 'POST'; st.body = o; st.prefer = 'merge-duplicates'; return b; }, delete() { st.m = 'DELETE'; return b; },
      eq(k, v) { st.p.push([k, 'eq.' + v]); return b; }, neq(k, v) { st.p.push([k, 'neq.' + v]); return b; }, lt(k, v) { st.p.push([k, 'lt.' + v]); return b; }, gt(k, v) { st.p.push([k, 'gt.' + v]); return b; }, ilike(k, v) { st.p.push([k, 'ilike.' + v]); return b; }, in(k, v) { st.p.push([k, 'in.(' + v.join(',') + ')']); return b; }, contains(k, v) { st.p.push([k, 'cs.{' + v.join(',') + '}']); return b; }, is(k, v) { st.p.push([k, 'is.' + v]); return b; }, not(k, o, v) { st.p.push([k, 'not.' + o + '.' + v]); return b; },
      limit(n) { st.p.push(['limit', n]); return b; }, order(k, o) { st.p.push(['order', k + (o && o.ascending === false ? '.desc' : '.asc')]); return b; }, maybeSingle() { st.tek = 1; return b; }, single() { st.tek = 2; return b; },
      then(ok, no) { return (async () => { try { const u = new URLSearchParams(st.p.map(([k, v]) => [k, String(v)])); let d = await R.istek(st.m, tablo + '?' + u, st.body, st.prefer + (st.don ? ' representation' : '')); if (st.tek) { d = (d || [])[0] ?? null; if (st.tek === 2 && !d) return { data: null, error: { message: 'satır yok' } }; } return { data: d, error: null }; } catch (e) { return { data: null, error: { message: e.message } }; } })().then(ok, no); } };
    return b; };
  return { from: yap, rpc: async (f, a) => { try { return { data: await R.istek('POST', 'rpc/' + f, a || {}), error: null }; } catch (e) { return { data: null, error: { message: e.message } }; } }, auth };
}
