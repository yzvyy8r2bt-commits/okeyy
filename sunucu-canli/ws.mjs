// Küçük WebSocket sunucusu (RFC 6455) — ek kütüphane yok.
// Sadece metin mesajları, ping/pong ve kapanış. Telefonlardan gelen çerçeveler maskelidir.
import crypto from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

export function wsUpgrade(server, onConn) {
  server.on('upgrade', (req, sock) => {
    const key = req.headers['sec-websocket-key'];
    if (!key || String(req.headers.upgrade || '').toLowerCase() !== 'websocket') { sock.destroy(); return; }
    const acc = crypto.createHash('sha1').update(key + GUID).digest('base64');
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
    sock.setNoDelay(true);
    onConn(new Baglanti(sock), req);
  });
}

class Baglanti {
  constructor(sock) {
    this.sock = sock; this.buf = Buffer.alloc(0); this.acik = true; this.parca = [];
    this.onmessage = null; this.onclose = null;
    sock.on('data', d => { this.buf = Buffer.concat([this.buf, d]); this.oku(); });
    const bitti = () => { if (!this.acik) return; this.acik = false; try { this.onclose && this.onclose(); } catch { /* yok */ } };
    sock.on('close', bitti); sock.on('end', bitti); sock.on('error', bitti);
  }
  oku() {
    for (;;) {
      const b = this.buf; if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0, op = b[0] & 0x0f, mask = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f, at = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); at = 4; }
      else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); at = 10; }
      if (len > 2 * 1024 * 1024) { this.kapat(); return; }
      const mk = mask ? at : -1; if (mask) at += 4;
      if (b.length < at + len) return;
      let veri = b.subarray(at, at + len);
      if (mask) { veri = Buffer.from(veri); for (let i = 0; i < veri.length; i++) veri[i] ^= b[mk + (i & 3)]; }
      this.buf = b.subarray(at + len);
      if (op === 0x8) { this.kapat(); return; }
      if (op === 0x9) { this.yaz(veri, 0xA); continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x0) {
        this.parca.push(veri);
        if (fin) { const metin = Buffer.concat(this.parca).toString('utf8'); this.parca = []; try { this.onmessage && this.onmessage(metin); } catch (e) { console.error('mesaj hatası', e); } }
      }
    }
  }
  yaz(veri, op = 0x1) {
    if (!this.acik) return;
    const v = Buffer.isBuffer(veri) ? veri : Buffer.from(String(veri), 'utf8');
    let bas;
    if (v.length < 126) { bas = Buffer.from([0x80 | op, v.length]); }
    else if (v.length < 65536) { bas = Buffer.alloc(4); bas[0] = 0x80 | op; bas[1] = 126; bas.writeUInt16BE(v.length, 2); }
    else { bas = Buffer.alloc(10); bas[0] = 0x80 | op; bas[1] = 127; bas.writeBigUInt64BE(BigInt(v.length), 2); }
    try { this.sock.write(Buffer.concat([bas, v])); } catch { /* kapandı */ }
  }
  send(o) { this.yaz(typeof o === 'string' ? o : JSON.stringify(o)); }
  kapat() {
    if (!this.acik) return;
    try { this.sock.write(Buffer.from([0x88, 0])); } catch { /* yok */ }
    try { this.sock.end(); } catch { /* yok */ }
    this.acik = false; try { this.onclose && this.onclose(); } catch { /* yok */ }
  }
}
