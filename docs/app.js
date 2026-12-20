import { notDosyasiOku } from './lib/not-dosya.js';
import { birlestir, belge } from './lib/birlestir.js';
import { foto, istemler, dogrula, sirala } from './lib/claude.js';

const el = id => document.getElementById(id);
function yaz(ust, tur, metin) {
  const dugum = document.createElement(tur);
  dugum.textContent = metin;
  ust.append(dugum);
  return dugum;
}
function bildir(metin) {
  el('durum').textContent = metin;
}
const parcalar = [];
let sonuc, sayfalar = [], nesil = 0, sayac = 0, sonId = 0;
let kuyruk = Promise.resolve();
const cikti = (md = true) => belge(sonuc.bolumler, el('kaynak').checked, md);

function ekle(ad, metin, dosya = false, uyari = '') {
  if (!metin.trim()) throw Error('Önce not metni gir.');
  if (dosya && parcalar.filter(p => p.dosya).length >= 20) throw Error('En fazla 20 dosya ekleyebilirsin.');
  if (parcalar.reduce((n, p) => n + p.metin.length, metin.length) > 200000)
    throw Error('Toplam sınır 200.000 karakter. Parçayı kısaltıp tekrar dene.');
  const kok = ad;
  let i = 1;
  while (parcalar.some(p => p.ad === ad)) ad = kok + ' (' + ++i + ')';
  parcalar.push({ ad, metin, dosya, uyari });
}
el('ekle').onclick = () => {
  try {
    ekle('Metin ' + (sayac + 1), el('not').value);
    sayac++;
    el('not').value = '';
    guncelle();
  } catch (e) { bildir(e.message); }
};
el('ornek').onclick = () => {
  const adet = parcalar.length;
  try {
    ekle('Ali.pdf · temsilî', '# Konu 1 · Yığın\nSon giren ilk çıkar.\n\nKapasite 5 elemandır.\n# Konu 2 · Kuyruk\nİlk giren ilk çıkar.');
    ekle('Ece.docx · temsilî', '# Konu 1 · Yığın\nSon giren ilk çıkar.\n\nKapasite 7 elemandır.');
    ekle('Can.md · temsilî', '# Konu 2 · Kuyruk\nDairesel kuyruk için bkz. Şekil 2.\n# Konu 4 · Ağaçlar\nDevam edecek');
    guncelle();
  } catch (e) { parcalar.length = adet; bildir(e.message); }
};
function oku(dosyalar) {
  const baslangic = nesil;
  kuyruk = kuyruk.then(() => {
    if (baslangic === nesil) return grubuOku(dosyalar, baslangic);
  });
  return kuyruk;
}
async function grubuOku(dosyalar, baslangic) {
  const okunan = [];
  const hatalar = [];
  for (const d of dosyalar) {
    if (okunan.length + parcalar.filter(p => p.dosya).length >= 20) {
      hatalar.push('20 dosya sınırına ulaşıldı. Kalan dosyalar eklenmedi.');
      break;
    }
    bildir(d.name + ' okunuyor…');
    try {
      const v = await notDosyasiOku(d);
      if (baslangic !== nesil) return;
      okunan.push({ ad: d.name, metin: v.metin, uyari: [v.kisaltildi ? 'İlk 100.000 karakter alındı.' : '',
        v.atlananSayfa ? v.atlananSayfa + ' sayfa atlandı.' : ''].join(' ').trim() });
    } catch (e) {
      if (baslangic !== nesil) return;
      hatalar.push(d.name + ' — ' + e.message);
    }
  }
  const once = parcalar.length;
  for (const p of okunan) {
    try { ekle(p.ad, p.metin, true, p.uyari); }
    catch (e) { hatalar.push(p.ad + ' — ' + e.message); }
  }
  if (parcalar.length > once) guncelle();
  bildir(hatalar.join('\n'));
}
el('dosya').onchange = e => {
  const islem = oku([...e.target.files]);
  e.target.value = '';
  return islem;
};
el('birak').onclick = () => el('dosya').click();
el('birak').ondragover = e => e.preventDefault();
el('birak').ondrop = e => { e.preventDefault(); oku([...e.dataTransfer.files]); };
el('sil').onclick = () => {
  nesil++;
  kuyruk = Promise.resolve();
  parcalar.length = sayac = 0;
  el('not').value = '';
  guncelle();
  bildir('Sayfadaki notlar silindi.');
};

function guncelle() {
  bildir('');
  el('kartlar').replaceChildren();
  parcalar.forEach(({ ad, uyari }, i) => {
    const kart = yaz(el('kartlar'), 'div', '');
    kart.className = 'satir';
    const isim = yaz(kart, 'span', (i + 1) + '. ' + ad);
    if (uyari) yaz(isim, 'small', uyari);
    for (const [simge, fark, etiket] of [['↑', -1, 'Yukarı taşı'], ['↓', 1, 'Aşağı taşı'], ['Sil', 0, 'Sil']]) {
      const tus = yaz(kart, 'button', simge);
      tus.setAttribute('aria-label', ad + ' · ' + etiket);
      tus.disabled = !parcalar[i + fark];
      tus.onclick = () => {
        const [p] = parcalar.splice(i, 1);
        if (fark) parcalar.splice(i + fark, 0, p);
        guncelle();
        const hedef = el('kartlar').children[Math.min(i + fark, parcalar.length - 1)];
        (hedef?.querySelector('button:enabled') || el('ekle')).focus();
      };
    }
  });
  sonuc = birlestir(parcalar);
  // Eski bir istemin sırası yeni notlara uygulanamasın.
  for (const b of sonuc.bolumler) b.id = ++sonId;
  el('bos').hidden = !!parcalar.length;
  el('sonuc').hidden = !parcalar.length;
  el('kontrol').replaceChildren();
  const { eksikler, tekrarlar, adaylar } = sonuc;
  function liste(ad, veri, bicim) {
    const kutu = yaz(el('kontrol'), 'details', '');
    yaz(kutu, 'summary', ad);
    kutu.ontoggle = () => {
      if (kutu.open && !kutu.querySelector('p')) {
        yaz(kutu, 'p', veri.map(bicim).join('\n\n') || 'Kayıt yok.');
      }
    };
  }
  const gruplar = new Map();
  for (const a of adaylar) {
    if (!gruplar.has(a.ilk)) gruplar.set(a.ilk, { baslik: a.baslik, kanitlar: [a.ilk] });
    gruplar.get(a.ilk).kanitlar.push(a.ikinci);
  }
  liste('Kontrol et · ' + adaylar.length + ' çelişki adayı', [...gruplar.values()], a =>
    (a.baslik.length > 160 ? a.baslik.slice(0, 160).toWellFormed() + '…' : a.baslik) + ' — Olası fark\n' +
    a.kanitlar.map(k => k.ad + ' “' + k.cumle + '”').join('\n'));
  liste('Eksikler listesi (' + eksikler.length + ')', eksikler, e => e);
  liste(tekrarlar.length + ' tekrar paragraf atıldı', tekrarlar, t => t.ad + ' — ' + t.metin);
  goruntule();
}
function icerik(b) {
  return b.paragraflar.map(p => p.metin +
    (el('kaynak').checked ? ' [kaynak: ' + [...p.kaynaklar].join(', ') + ']' : '')).join('\n\n');
}
function goruntule() {
  const agac = document.querySelector('nav'), belgeAlani = document.querySelector('article');
  agac.replaceChildren();
  belgeAlani.replaceChildren();
  for (const b of sonuc.bolumler) {
    const a = yaz(agac, 'a', b.baslik);
    a.href = '#b' + b.id;
    a.style.paddingInlineStart = (b.seviye - 1) + 'em';
    const h = yaz(belgeAlani, 'h' + Math.min(6, b.seviye + 1), b.baslik);
    h.id = 'b' + b.id;
    h.tabIndex = -1;
    yaz(belgeAlani, 'p', icerik(b));
  }
  sayfalar = [];
  el('sayfa').replaceChildren();
  el('istem').value = el('yanit').value = '';
  el('oneri').replaceChildren();
  if (el('duzen').open && parcalar.length) hazirla();
}
el('kaynak').onchange = () => {
  if (!sonuc) return;
  const alanlar = document.querySelectorAll('article p');
  sonuc.bolumler.forEach((b, i) => {
    alanlar[i].textContent = icerik(b);
  });
};
for (const tur of ['md', 'txt']) el(tur).onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([cikti(tur === 'md')], { type: 'text/plain;charset=utf-8' }));
  a.download = 'calisma-notlari.' + tur;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
el('yazdir').onclick = () => window.print();
async function kopyala(metin) {
  try { await navigator.clipboard.writeText(metin); bildir('Panoya kopyalandı.'); }
  catch { bildir('Panoya erişilemedi. Metni seçip elle kopyala.'); }
}
el('kopyala').onclick = () => kopyala(cikti());
el('fotoMetin').value = foto;
for (const tus of document.querySelectorAll('[data-kopya]')) tus.onclick = () => {
  const alan = el(tus.dataset.kopya);
  alan.select();
  kopyala(alan.value);
};
function hazirla() {
  sayfalar = istemler(sonuc);
  el('sayfa').replaceChildren();
  sayfalar.forEach((s, i) => yaz(el('sayfa'), 'option', (i + 1) + ' / ' + sayfalar.length));
  el('sayfa').onchange();
}
el('duzen').ontoggle = () => {
  if (el('duzen').open && !sayfalar.length && parcalar.length) hazirla();
};
el('sayfa').onchange = () => {
  el('istem').value = sayfalar[el('sayfa').selectedIndex].metin;
  el('yanit').value = '';
  el('oneri').replaceChildren();
};
el('yanit').oninput = () => el('oneri').replaceChildren();
el('dogrula').onclick = () => {
  const alan = el('oneri');
  alan.replaceChildren();
  let veri;
  try {
    veri = dogrula(el('yanit').value, sayfalar[el('sayfa').selectedIndex].ids, belge(sonuc.bolumler));
  } catch { alan.textContent = 'Geçersiz JSON veya şema. Tam yanıtı kontrol et.'; return; }
  yaz(alan, 'p', 'Geçersiz öğe sayısı: ' + veri.gecersiz);
  for (const a of veri.aciklamalar) yaz(alan, 'p', 'Temsilî yorum · “' + a.alinti + '” — ' + a.aciklama);
  if (veri.sira.length) {
    const yeni = sirala(sonuc.bolumler, veri.sira);
    yaz(alan, 'p', 'Önerilen sıra · ' + yeni.map(b => b.baslik).join(' → '));
    yaz(alan, 'button', 'Sırayı uygula').onclick = () => {
      sonuc.bolumler = yeni;
      goruntule();
      el('dogrula').focus();
      bildir('Bölüm sırası güncellendi.');
    };
  }
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => bildir('Çevrimdışı kullanım hazırlanamadı.'));
