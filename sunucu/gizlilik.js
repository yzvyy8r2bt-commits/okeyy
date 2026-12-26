// Gizlilik metni tek yerde durur: mobil/src/gizlilik.json (oyundaki pencere bunu gösterir).
// Bu betik aynı metinden internet sayfasını (gizlilik.html) üretir: node sunucu/gizlilik.js
const fs = require('fs'), path = require('path');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, '../mobil/src/gizlilik.json'), 'utf8'));
const kac = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// düz yazılmış adresleri bağlantıya çevir
const bag = s => kac(s).replace(/\b((?:github\.com|policies\.google\.com|kahveusulu101\.com)\/[\w\-./]*[\w/])/g, '<a href="https://$1">$1</a>').replace(/\b[\w.]+@gmail\.com\b/g, '<a href="mailto:$&">$&</a>');
// "Başlık: açıklama" biçimindeki maddelerin başlığı koyu yazılır
const madde = s => { const m = /^([^.:]{2,28}): (.+)$/.exec(s); return m && !/\/|›/.test(m[1]) ? '<strong>' + kac(m[1]) + ':</strong> ' + bag(m[2]) : bag(s); };
const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gizlilik Politikası · Kahve Usulü 101 Okey</title>
<meta name="description" content="Kahve Usulü 101 Okey hangi bilgileri neden kullanır, nasıl silinir, hakların neler.">
<style>
  body { margin: 0; background: #1a0c06; color: #f3e3c6; font: 17px/1.6 -apple-system, "Segoe UI", Roboto, sans-serif; overflow-wrap: anywhere; }
  main { max-width: 720px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { color: #ffc94d; font-size: 28px; line-height: 1.25; margin: 0 0 4px; }
  h2 { color: #ffc94d; font-size: 20px; line-height: 1.3; margin: 32px 0 8px; }
  ul { margin: 0; padding-left: 20px; }
  li { margin: 0 0 8px; }
  small { color: #cbb48c; font-size: 15px; }
  strong { color: #fff3dc; }
  a { color: #9fd0ff; }
</style>
</head>
<body>
<main>
  <h1>Gizlilik Politikası</h1>
  <small>Kahve Usulü 101 Okey · Son güncelleme: ${kac(G.tarih)}</small>
  <p>${bag(G.giris)}</p>
${G.bolum.map(b => '  <h2>' + kac(b.t) + '</h2>\n  <ul>\n' + b.i.map(x => '    <li>' + madde(x) + '</li>').join('\n') + '\n  </ul>').join('\n')}
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(__dirname, '../gizlilik.html'), html);
console.log('gizlilik.html yazıldı:', html.length, 'karakter,', G.bolum.length, 'bölüm');
