// Küfür süzgeci: açık küfrü yakalar, masum kelimeye dokunmaz; veritabanındaki desenler (migrations/004) kufur.js ile aynı mı
const fs = require('fs'), path = require('path'), K = require('../sunucu/kufur');
const kotu = ['siktir', 's1kt1r', 'siktiiiir', 's.i.k.t.i.r', 's i k t i r', 'sktr git', 'hassiktir', 'AMK ya', 'a.m.k', 'amına koyayım', 'orospu çocuğu', 'piç kurusu', 'yarrak', 'ibne', 'pezevenk', 'şerefsiz', 'fuck you'];
const iyi = ['eksiktir', 'klasiktir bu', 'çok sıktır', 'sıkıldım', 'sikildim', 'sıkıntı yok', 'şikayet', 'götür', 'yaramaz', 'amca', 'amin kolay gelsin', 'Amine komşu', 'müzik', 'domates', 'taşı at', 'bokser', 'fukara', 'got it', 'selamlar', 'bol şanslar!'];
let h = 0; for (const x of kotu) if (!K.kufurVar(x)) { console.log('KAÇTI', x); h++; } for (const x of iyi) if (K.kufurVar(x)) { console.log('YANLIŞ', x); h++; }
const sql = fs.readFileSync(path.join(__dirname, '../supabase/migrations/004_denetim_ekler.sql'), 'utf8');
for (const d of [...K.KUFUR, K.KUFUR_MASUM]) if (!sql.includes("'" + d + "'")) { console.log('SQL\'de yok:', d); h++; }
console.log(h ? 'SORUN ' + h : 'KÜFÜR SÜZGECİ TESTİ SORUNSUZ'); process.exit(h ? 1 : 0);
