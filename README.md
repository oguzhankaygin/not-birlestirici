# Not Birleştirici

Aynı dersin farklı kaynaklarını başlıklarına göre toplar, tekrarları ayıklar ve kontrol edilecek noktaları gösterir. GitHub Pages için yayın klasörü `docs/`. Derleme veya paket kurulumu gerekmez.

## Üç kullanım yolu

1. **Dosya veya metinle çalış.** PDF, DOCX, TXT ve MD dosyalarını seç ya da bırak. Metin yapıştırıp **Parça ekle** düğmesine bas. Oklarla kaynakları sırala. Markdown başlıkları (`# Giriş`, `## Tanımlar`) ve ayrı satırdaki `Konu 1` gibi başlıklar tanınır. Paragraflar arasına boş satır koy. **Örnek notlarla dene** üç temsilî veri yapıları notu ekler.
2. **Fotoğrafları Claude'a yazdır.** Hazır istemi kopyala, Claude'u aç, fotoğrafları kendi hesabında ekle ve istemi yapıştır. Yanıttaki `[okunamadı]` işaretlerini kontrol edip metni parça olarak ekle. Tarayıcıda OCR yoktur.
3. **Claude ile düzenle.** Birleşmiş notu ve eksikler listesini içeren istemi kopyala. Claude'un JSON yanıtını yapıştır ve kontrol et. Uzun belgelerde her istem parçasını ayrı işle. Bölüm kimlikleri ve alıntılar doğrulanır. Birebir eşleşme yorumun doğru olduğunu kanıtlamaz. Geçersiz öğeler sayılır. Yalnızca onayladığın bölüm sırası uygulanır. Kaynakları değiştirirsen ilk görülme sırasına dönülür.

Önizlemede bir başlığa tıklayarak ilgili bölüme git. **Kaynakları göster** seçimi kopyalama, Markdown, düz metin ve baskı için de geçerlidir. Eksikler, olası çelişkiler ve elenen paragraflar önizlemede ayrı tutulur.

## Gizlilik

Dosyalar cihazdan çıkmaz. Notlar uygulama tarafından kalıcı olarak kaydedilmez. Yenilemeden önce belgeni indir. **Verilerimi sil** sayfadaki notları ve yanıtları temizler. İndirilen dosyalar, pano ve Claude'a kendin aktardığın içerikler ayrı kalır. Claude bağlantısı yalnızca tıklanınca açılır, hiçbir içerik otomatik gönderilmez.

İlk çevrimiçi yüklemede servis çalışanı yalnızca uygulama dosyalarını önbelleğe alır. PDF.js ilk PDF açılışında aynı siteden yüklenir ve servis çalışanının önbelleğine alınmaz. Çevrimdışıyken yeni PDF okumak mümkün olmayabilir. Diğer biçimler ve birleştirme çevrimdışı çalışır. Uygulama dosyaları değiştiğinde `docs/sw.js` sürümünü artırıp dosya listesini güncelle.

## Sınırlar

- En fazla 20 dosya, dosya başına 15 MB, PDF başına ilk 80 sayfa, her dosyadan ilk 100.000 karakter. Açılmış DOCX verisi için 20 MB güvenlik sınırı uygulanır. Yapıştırılan metinler dahil toplam 200.000 karakter. Taranmış PDF için seçilebilir metin gerekir.
- Türkçe harf, aksan, noktalama ve baştaki numara farkları başlıklarda yok sayılır. İçeriği olmayan üst başlıklar da eksik görünebilir. Şekil, tablo ve bkz. denetimi numaralı metin atıflarını arar. Görseller incelenmez.
- Aynı bölümde normalize edilmiş tekrarlar ve kelime üçlüleri en az %80 Jaccard benzerliği gösteren uygun paragraflar birleştirilir. Uzun olan korunur. Her üçlü için en fazla 32 aday indekslenir. Farklı sayılar korunur. Numaralı maddeler ve matematiksel simge içeren ifadeler yalnızca tam eşleşmede elenir.
- Aynı bölümdeki benzer cümle kalıpları veya aynı sol tarafa sahip eşitlikler karşılaştırılır. Sonuçlar yalnızca adaydır. Tekrarları ve alıntıları asıl notlarla karşılaştır.
- Claude istemleri yaklaşık 60.000 karakterle sınırlıdır. Tek başına sığmayan bölüm de parçalanır. Sıra önerisi yalnızca ilgili istemdeki bölümleri kapsar.

## Yerel çalıştırma

Proje kökünde `python3 -m http.server 8000 --directory docs` çalıştırıp tarayıcıdan `http://localhost:8000/` adresine git. Servis çalışanı için localhost veya HTTPS gerekir.

## Test

Node.js 22 ile proje kökünde `npm test` çalıştır. Tek tek sonuçlar için `node tests/index.js` kullan.

## Lisans

MIT. Birlikte dağıtılan PDF.js için Apache-2.0 lisansı `docs/lib/vendor/pdfjs-LICENSE` dosyasındadır.

## Gerekli bilgiler

Yerel birleştirme için hesap veya API anahtarı gerekmez. İsteğe bağlı Claude adımlarında kendi hesabını kullanırsın.
