import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { birlestir, belge } from '../docs/lib/birlestir.js';
import { istemler, dogrula, sirala } from '../docs/lib/claude.js';
import { notDosyasiOku, DOSYA_SINIRI, wordXmlMetni, pdfNotMetni } from '../docs/lib/not-dosya.js';

const bir = (...notlar) => birlestir(notlar.map((metin, i) => ({ ad: i + '.md', metin })));

test('Türkçe başlıklar, ilk sıra, kaynaklar ve maddeler', () => {
  const r = bir('# 1. GİRİŞ!\n- İlk not.\n- İkinci\n## Ağaç\nDal', '# giris\n* ilk not\n# AGAC\nYaprak');
  assert.deepEqual(r.bolumler.map(b => b.baslik), ['1. GİRİŞ!', 'Ağaç']);
  assert.equal(r.tekrarlar.length, 1);
  assert.match(belge(r.bolumler, true), /İlk not. \[kaynak: 0.md, 1.md\]/);
  assert.doesNotMatch(belge(r.bolumler, false, false), /#|kaynak/);
});
test('yakın tekrarın uzunu ve elenen metnin kaynağı', () => {
  const s = 'Bir iki üç dört beş altı yedi sekiz dokuz on';
  const r = bir(s, s + ' daha');
  assert.equal(belge(r.bolumler).endsWith('daha'), true);
  assert.deepEqual(r.tekrarlar, [{ ad: '0.md', metin: s }]);
});
test('aynı bölümde farklı formül, sayı ve tarih korunur', () => {
  const r = bir('x = 5\n\nYıl 1920.\n\nF = m*a', 'x = 7\n\nYıl 1923.\n\nF = m+a\n# Başka\nx = 2');
  assert.equal(r.adaylar.length, 3);
  assert.equal(r.adaylar[0].ikinci.cumle, 'x = 7');
  assert.equal(r.tekrarlar.length, 0);
});
test('eksik konu, boş başlık, tek kaynak, yarım not, atıf ve madde', () => {
  const r = bir('Konu 1\n1. bak\n3. bkz. 9\nKonu 2\nKonu 4\nTODO\n\nŞekil 3 ve Tablo 1?\n# Tablo 1\nDeğer', 'Konu 1\nx');
  const e = r.eksikler.join('\n');
  for (const re of [/Konu 3 eksik/, /İçerik yok/, /Yalnızca/, /Yarım/, /Şekil 3 atfı/, /Bölüm 9 atfı/, /Madde 2 eksik/]) assert.match(e, re);
  assert.doesNotMatch(e, /Tablo 1 atfı/);
});
test('Claude şema, alıntı ve permütasyon kontrolü', () => {
  const b = bir('# A\nMetin\n# B\nİki\n# C\nSon').bolumler;
  const incele = sira => dogrula(JSON.stringify({ sira, aciklamalar: [
    { alinti: 'Metin', aciklama: 'Eksik' }, { alinti: 'metin', aciklama: 'yok' }, null
  ] }), [1, 3], belge(b));
  assert.throws(() => dogrula('{}', [], ''));
  for (const ids of [[1, 1], [1, 2], [3], ['1', 3]]) assert.equal(incele(ids).gecersiz, 3);
  const v = incele([3, 1]);
  assert.equal(v.gecersiz, 2);
  assert.deepEqual(sirala(b, v.sira).map(x => x.id), [3, 2, 1]);
  assert.equal(b[0].id, 1);
});
test('uzun bölüm istemlere kayıpsız dağılır', () => {
  const s = istemler(bir('# A\n' + 'ü'.repeat(130000)));
  assert.ok(s.length >= 3 && s.every(x => x.metin.length <= 60000));
  assert.equal(s.map(x => x.metin).join('').match(/ü{100,}/g).join('').length, 130000);
});
test('200 bin karakter 2 saniyeden kısa sürer', t => {
  const metin = Array.from({ length: 10000 }, (_, i) => '- Bu veri yapısı için örnek kelime ' + i.toString(36)).join('\n').slice(0, 200000);
  assert.equal(metin.length, 200000);
  const bas = performance.now();
  bir(metin);
  const sure = performance.now() - bas;
  t.diagnostic(sure + ' ms');
  assert.ok(sure < 2000);
});
test('dosya okuyucu ve sınırlar', async () => {
  const oku = (name, s) => notDosyasiOku(new File([s], name));
  assert.equal((await oku('not.md', '# Ş')).metin, '# Ş');
  assert.ok((await oku('not.txt', 'a'.repeat(100001))).kisaltildi);
  await assert.rejects(notDosyasiOku({ name: 'a.pdf', size: DOSYA_SINIRI + 1 }), /15 MB/);
  await assert.rejects(oku('a.jpg', 'a'));
});
test('SW listesi mevcut, yalnızca uygulama dosyaları var, vendor ve ilgisiz istekler atlanır', () => {
  const olay = {};
  const dosyalar = vm.runInNewContext(readFileSync('docs/sw.js', 'utf8') + '\ndosyalar', {
    URL, self: { registration: { scope: 'https://site.test/not/' }, addEventListener: (k, f) => olay[k] = f }
  });
  for (const d of dosyalar) {
    assert.ok(existsSync('docs/' + d));
    assert.ok(!d.includes('vendor'));
  }
  for (const d of ['app.js','index.html','stil.css','lib/not-dosya.js','lib/birlestir.js','lib/claude.js','manifest.webmanifest','ikon.svg','ikon-192.png','ikon-512.png'])
    assert.ok(dosyalar.includes('./' + d));
  for (const yol of ['lib/vendor/pdf.min.mjs', 'baska.html'])
    olay.fetch({ request: { method: 'GET', url: 'https://site.test/not/' + yol } });
});

test('aynı görünen uzun sayısal notlarda değer kaybolmaz', () => {
  const s = 'Bu örnekte dersten sonra yapılan ilk ölçümün sonucu tam olarak ';
  const r = bir(s + '1,5 kg', s + '1,7 kg');
  assert.equal(r.adaylar.length, 1);
  assert.equal(r.bolumler[0].paragraflar.length, 2);
});

test('arayüz bağları, örnek, kaynak, onay ve temizleme', async () => {
  class Eleman {
    constructor() {
      this.children = [];
      this.selectedIndex = 0;
      this.style = {};
      this.value = '';
    }
    append(e) { this.children.push(e); }
    replaceChildren() { this.children = []; }
    setAttribute() {}
    focus() { this.odak = true; }
  }
  const html = readFileSync('docs/index.html', 'utf8');
  const alan = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m => [m[1], new Eleman()]));
  const article = new Eleman(), nav = new Eleman();
  globalThis.document = {
    getElementById: id => alan[id],
    createElement: () => new Eleman(),
    querySelector: s => s === 'nav' ? nav : article,
    querySelectorAll: s => s === 'article p' ? article.children.filter((_, i) => i % 2) : []
  };
  try {
    await import('../docs/app.js');
    alan.ornek.onclick();
    assert.equal(alan.kartlar.children.length, 3);
    assert.equal(nav.children.length, 3);
    assert.equal(article.children[0].tabIndex, -1);
    alan.kaynak.checked = true;
    alan.kaynak.onchange();
    assert.match(article.children[1].textContent, /kaynak: Ali.pdf/);
    alan.duzen.open = true;
    alan.duzen.ontoggle();
    alan.yanit.value = '{"sira":[3,1,2],"aciklamalar":[]}';
    alan.dogrula.onclick();
    assert.match(nav.children[0].textContent, /Konu 1/);
    alan.oneri.children.at(-1).onclick();
    assert.equal(alan.dogrula.odak, true);
    assert.match(nav.children[0].textContent, /Konu 4/);
    const sec = (...files) => alan.dosya.onchange({ target: { files } });
    alan.yanit.value = 'taslak';
    await sec(new File(['x'], 'resim.jpg'));
    assert.match(nav.children[0].textContent, /Konu 4/);
    assert.equal(alan.yanit.value, 'taslak');
    const bekle = Promise.withResolvers();
    const yavas = sec({ name: 'A.txt', arrayBuffer: () => bekle.promise });
    const hizli = sec(new File(['ikinci'], 'B.txt'));
    await Promise.resolve();
    bekle.resolve(new TextEncoder().encode('ilk'));
    await Promise.all([yavas, hizli]);
    assert.match(article.children.at(-1).textContent, /ilk.*ikinci/s);
    const gec = Promise.withResolvers();
    const eski = sec({ name: 'eski.txt', arrayBuffer: () => gec.promise });
    await Promise.resolve();
    alan.sil.onclick();
    alan.ornek.onclick();
    alan.yanit.value = '{"sira":[3,1,2],"aciklamalar":[]}';
    alan.dogrula.onclick();
    assert.match(alan.oneri.children[0].textContent, /sayısı: 1/);
    gec.resolve(new TextEncoder().encode('eski'));
    await eski;
    assert.equal(alan.kartlar.children.length, 3);
    alan.sil.onclick();
    assert.equal(article.children.length, 0);
    assert.equal(alan.istem.value, '');
  } finally { delete globalThis.document; }
});

test('numaralar, işaretler, farklı formüller ve Unicode satır sonları korunur', () => {
  const r = bir('# C\r1. aynı\r2. aynı\u2028# C++\r- 5\r+ 5\r# C#\nx = A\n\nx = a\n\nx = a!');
  assert.deepEqual(r.bolumler.map(b => b.paragraflar.length), [2, 2, 3]);
  assert.equal(r.adaylar.length, 2);
  assert.equal(r.tekrarlar.length, 0);
  assert.equal(bir('# I\u0307s\u0327\nA', '# iş\nA').bolumler.length, 1);
});

test('boş atıf hedefi, okunamayan ara sözcük ve düz cümle', () => {
  const r = bir('Konu 1 anlatılıyor.\n\nBir [okunamadı] örnek.\n\nbkz. 2 ve Şekil 3\n# Konu 2\n# Şekil 3', '# B\nörnek');
  assert.match(belge(r.bolumler), /Genel notlar\n\nKonu 1 anlatılıyor/);
  const liste = r.eksikler.join('\n');
  assert.match(liste, /Bölüm 2 atfı/);
  assert.match(liste, /Şekil 3 atfı/);
  assert.match(liste, /Yarım/);
  assert.doesNotMatch(liste, /Genel notlar — Bilgi/);
});

test('Word paragrafları ayrı ayıklanır', () => {
  const w = wordXmlMetni('<w:document><w:p><w:t>Bir</w:t></w:p><w:p><w:t>İki</w:t></w:p></w:document>');
  assert.equal(bir(w, 'İki').tekrarlar.length, 1);
});

test('Claude uzun boşlukları ve Unicode dilim sınırını işler', () => {
  const bas = performance.now();
  assert.throws(() => dogrula('{' + ' '.repeat(190000) + 'x', [], ''));
  assert.ok(performance.now() - bas < 2000);
  const s = istemler(bir('# A\n' + 'a'.repeat(58494) + '😀son'));
  assert.ok(s.every(x => x.metin.isWellFormed()));
  assert.ok(s.some(x => x.metin.includes('😀')));
});

test('uzun ortak kanıt ve başlık her adayda tekrar üretilmez', () => {
  const r = bir('# ' + 'a'.repeat(40000) + '\nx = ' + 'b'.repeat(40000) + '\n' +
    Array.from({ length: 500 }, (_, i) => (2*i+1) + '. x = ' + i).join('\n'));
  assert.equal(r.adaylar.length, 500);
  assert.ok(istemler(r).length < 10);
});

test('PDF sıralı maddelerini ve bağımsız paragrafları korur', () => {
  const pdf = pdfNotMetni([['Giriş.', 'Özet.', '1. İlki', '3. Son'].map(yazi => ({ yazi, x: 12, height: 10 }))]);
  const r = bir(pdf.metin, 'Özet.');
  assert.match(r.eksikler.join('\n'), /Madde 2 eksik/);
  assert.equal(r.tekrarlar.length, 1);
});

test('tek satırdaki eşitlikler ve Unicode sayıları', () => {
  assert.equal(bir('x = 5; x = 7').adaylar.length, 1);
  const s = 'Bir iki üç dört beş altı yedi sekiz dokuz on onbir ';
  assert.equal(bir(s + '١', s + '٢').tekrarlar.length, 0);
  assert.equal(bir('5!', '5').tekrarlar.length, 0);
});
