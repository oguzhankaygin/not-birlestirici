const sade = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');
const anahtar = s => sade(s).replace(/[^\p{L}\d]+/gu, ' ').trim();
const madde = /^(?:[-*+•]|\d+[.)])\s+/;
const yarim = /(?:\.{3}|…|devam edecek[.!]?|\?)$|\[okunamadi\]|\btodo\b/;
const atif = /\b(bkz\.?|sekil|tablo)\s*(\d+)\b/g;

function baslikAnahtari(s) {
  const ad = anahtar(s);
  // Konu 1 ve Konu 2 ayrı kalmalı.
  const temiz = ad.replace(/^(?:\d+ )+/, '') || s;
  const simgeler = s.match(/[\p{Sm}#%]/gu)?.join('') || '';
  return temiz + simgeler;
}

function karsilastir(b, metin, ad, adaylar) {
  for (const cumle of metin.split(/\n|;\s*|(?<=[.!?])\s+/)) {
    const ham = cumle.replace(madde, '').normalize('NFC').replace(/\s+/g, ' ');
    const ifade = ham.includes('=') ? ham : sade(ham);
    if (!/[=\d]/.test(ifade)) continue;
    const kalip = ifade.includes('=') ? ifade.split('=')[0].trim()
      : ifade.replace(/[+-]?\d+(?:[.,/:\-]\d+)*/g, '#').replace(/[.!?]$/, '');
    if (!/\p{L}/u.test(kalip)) continue;
    const deger = ifade.replace(/\s/g, '').replace(ifade.includes('=') ? /[.?]$/ : /[.!?]$/, '');
    const ilk = b.degerler.get(kalip);
    const kanit = { ad, cumle, deger };
    if (!ilk) b.degerler.set(kalip, { kanit, degerler: new Set([deger]) });
    else if (!ilk.degerler.has(deger)) {
      ilk.degerler.add(deger);
      adaylar.push({ baslik: b.baslik, ilk: ilk.kanit, ikinci: kanit });
    }
  }
}

function benzer(b, dizi, simgeler) {
  if (dizi.length < 4) return;
  const uclu = new Set();
  for (let i = 2; i < dizi.length; i++) uclu.add(dizi.slice(i - 2, i + 1).join(' '));
  // Yaygın üçlülerin karşılaştırma maliyetini sınırla.
  const sayac = new Map();
  for (const u of uclu) {
    for (const p of b.indeks.get(u) || []) {
      if (p.simgeler === simgeler) sayac.set(p, (sayac.get(p) || 0) + 1);
    }
  }
  for (const [p, ortak] of sayac) {
    if (ortak >= .8 * (uclu.size + p.uclu.size - ortak)) return { p, uclu };
  }
  return { uclu };
}

function ekle(b, metin, ad, sonuc) {
  karsilastir(b, metin, ad, sonuc.adaylar);
  const ham = metin.replace(/^(?:[*•]\s+|[-+]\s+(?!\s|\d))/, '').normalize('NFC').replace(/\s+/g, ' ');
  const hassas = /[\p{S}*/^%-]|^\d+[.)] |\d!|^\p{L}!$/u.test(ham);
  const kod = hassas ? ham : ham.toLocaleLowerCase('tr').replace(/[.,;!]$/, '');
  let p = b.tam.get(kod);
  const simgeler = ham.match(/\p{N}+(?:[.,:/-]\p{N}+)*/gu)?.join(' ') || '';
  const yakin = !p && !hassas && benzer(b, anahtar(ham).split(' '), simgeler);
  p ||= yakin?.p;
  if (p) {
    p.kaynaklar.add(ad);
    const degis = metin.length > p.metin.length;
    sonuc.tekrarlar.push(degis ? { ad: p.ad, metin: p.metin } : { ad, metin });
    if (!degis || !yakin) {
      if (degis) Object.assign(p, { metin, ad });
      b.tam.set(kod, p);
      return;
    }
    for (const u of p.uclu || []) b.indeks.get(u).delete(p);
  } else {
    p = { kaynaklar: new Set([ad]) };
    b.paragraflar.push(p);
  }
  Object.assign(p, { metin, ad, simgeler, uclu: yakin?.uclu || p.uclu });
  b.tam.set(kod, p);
  for (const u of p.uclu || []) {
    if (!b.indeks.has(u)) b.indeks.set(u, new Set());
    const liste = b.indeks.get(u);
    if (liste.size < 32) liste.add(p);
  }
}

export function birlestir(parcalar) {
  const sonuc = { bolumler: [], tekrarlar: [], adaylar: [], eksikler: [] };
  const harita = new Map(), diziler = new Map(), tanim = new Set(), aranan = new Set();
  const eksik = new Set();
  function numara(grup, n) {
    if (!diziler.has(grup)) diziler.set(grup, new Set());
    if (Number.isSafeInteger(+n)) diziler.get(grup).add(+n);
  }
  for (const { ad, metin } of parcalar) {
    let b, satirlar = [], dolu = false, hedefler = [];
    function ac(baslik, seviye) {
      const kod = baslik ? baslikAnahtari(baslik) : '';
      if (!harita.has(kod)) {
        const id = harita.size + 1;
        harita.set(kod, { id, baslik: baslik || 'Genel notlar', seviye, kaynaklar: new Set(),
          yarim: new Set(), paragraflar: [], tam: new Map(), indeks: new Map(), degerler: new Map() });
      }
      b = harita.get(kod);
      b.kaynaklar.add(ad);
      dolu = false;
    }
    function aktar() {
      if (!satirlar.length) return;
      if (!b) ac('', 1);
      const yazi = satirlar.join('\n');
      ekle(b, yazi, ad, sonuc);
      if (!b.yarim.has(ad) && yarim.test(sade(yazi))) {
        b.yarim.add(ad);
        eksik.add(ad + ' · ' + b.baslik + ' — Yarım kalmış olabilir.');
      }
      satirlar = [];
      dolu = true;
    }
    function kapat() {
      aktar();
      if (dolu) for (const ref of hedefler) tanim.add(ref);
      hedefler = [];
      if (b && !dolu) eksik.add(ad + ' · ' + b.baslik + ' — İçerik yok.');
    }
    for (const ham of metin.split(/\r\n?|[\n\u2028\u2029]/)) {
      const s = ham.trim();
      const h = s.match(/^(#{1,6})\s+(.+)/) || s.match(/^()(Konu\s+\d+(?:[\s:·–—.-].*[^.!?])?)$/iu);
      if (h) kapat();
      const yazi = sade(h ? h[2] : s);
      for (const m of yazi.matchAll(atif)) {
        const ref = m[1].startsWith('bkz') ? 'Bölüm ' : m[1] === 'sekil' ? 'Şekil ' : 'Tablo ';
        const etiket = ref + m[2];
        if (!m.index && h && ref !== 'Bölüm ') hedefler.push(etiket);
        else if (!m.index && /^\s*[:.—-]\s*\S/.test(yazi.slice(m[0].length)) && ref !== 'Bölüm ') tanim.add(etiket);
        else aranan.add(etiket);
      }
      if (h) {
        ac(h[2], h[1].length || 1);
        const n = yazi.match(/^(konu\s+)?(\d+)\b/);
        if (n) {
          numara(n[1] ? 'Konu' : 'Bölüm', n[2]);
          hedefler.push('Bölüm ' + n[2]);
        }
      } else {
        if (!s || madde.test(s)) aktar();
        const n = s.match(/^(\d+)[.)]\s/);
        if (n) {
          if (!b) ac('', 1);
          numara(b.id, n[1]);
        }
        if (s) satirlar.push(s);
      }
    }
    kapat();
  }
  for (const b of harita.values()) {
    const { tam, indeks, degerler, yarim, ...bolum } = b;
    sonuc.bolumler.push(bolum);
    if (parcalar.length > 1 && b.kaynaklar.size === 1 && harita.get('') !== b)
      eksik.add(b.baslik + ' — Bilgi · Yalnızca ' + [...b.kaynaklar][0] + ' içinde.');
  }
  for (const [grup, sayilar] of diziler) {
    const baslik = sonuc.bolumler[grup - 1]?.baslik;
    const etiket = baslik ? (baslik.length > 160 ? baslik.slice(0, 160).toWellFormed() + '… (#' + grup + ')' : baslik) + ' · Madde' : grup;
    let onceki;
    for (const n of [...sayilar].sort((a, b) => a - b)) {
      if (n > onceki + 1) eksik.add(etiket + ' ' + (onceki + 1) + (n > onceki + 2 ? '–' + (n - 1) : '') + ' eksik.');
      onceki = n;
    }
  }
  for (const ref of aranan) if (!tanim.has(ref)) eksik.add(ref + ' atfının karşılığı bulunamadı.');
  sonuc.eksikler = [...eksik];
  return sonuc;
}

export function belge(bolumler, kaynak = false, md = true) {
  return bolumler.map(b => [(md ? '#'.repeat(b.seviye) + ' ' : '') + b.baslik,
    ...b.paragraflar.map(p => p.metin + (kaynak ? ' [kaynak: ' + [...p.kaynaklar].join(', ') + ']' : ''))
  ].join('\n\n')).join('\n\n');
}
