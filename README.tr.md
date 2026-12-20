# Doppel Restock

**Shopify için açık kaynak stok bildirimleri.** Müşteri tükenen rengi veya bedeni seçer. Ürün tekrar satışa açıldığında kendi mağazanızın adıyla tek bir e-posta gider. Kontrolleri ve gönderimi kendi Google hesabınız yapar. Doppeltech abonelik ücreti almaz ve müşteri kayıtlarını barındırmaz.

[**Kurulum paketini indir**](https://github.com/doppeltech/restock/releases/latest/download/doppel-restock.zip) · [English](README.md) · [Sürümler](https://github.com/doppeltech/restock/releases)

| Mağaza | E-posta |
| --- | --- |
| ![Arc Vase ürününün Adaçayı seçeneği için Türkçe form](docs/form-tr.png) | ![Studio North adına gönderilecek Türkçe stok e-postası örneği](docs/email-tr.png) |

## Kurulumdan önce

- Her mağaza için ayrı ve özel bir [Google Apps Script](https://script.google.com/) projesi açın. Hesabın herkese açık web uygulaması yayınlayabilmesi, e-posta gönderebilmesi, zamanlayıcı çalıştırabilmesi ve ürün sayfalarına erişebilmesi gerekir.
- Ürün sayfalarınız herkese açık olmalı. Gizlilik politikanızı yayınlayın. Temada Özel Liquid bloğu veya kod düzenleme erişimi gerekir. Müşterilerin JavaScript destekli güncel bir tarayıcı kullanması gerekir. Shopify yönetici anahtarı gerekmez.
- İlk sürüm Türkçe ve İngilizce, tek alan adı, standart ürün adresleri ve ürün başına 50 seçeneğe kadar küçük kataloglar içindir. [Shopify’ın satışa uygunluk bilgisini](https://shopify.dev/docs/api/ajax/reference/product) kullanır. Stok sıfır olsa bile sipariş kabul eden ürünlerde form görünmeyebilir.

## Kurulum

1. **Temayı çoğaltın.** [ZIP dosyasını](https://github.com/doppeltech/restock/releases/latest/download/doppel-restock.zip) çıkartın. `setup.html` dosyasını tarayıcıda açıp **Türkçe** düğmesine basın. Mağazanın HTTPS adresini, gönderen adını, yanıt adresini, dil yollarını ve koyu bir marka rengini girin. Sayfayı açık bırakın. Bu araç çevrimdışı çalışır.
2. **Gönderimi kurun.** Gönderen olarak kullanacağınız Google hesabında yeni bir Apps Script projesi oluşturun. İlk kodu `Kod.gs` dosyasının tamamının yerine yapıştırın. Kaydedin, **setup** işlevini seçip bir kez çalıştırın ve izinleri inceleyin. Günlükte kalan gönderim kotasını görmelisiniz. Bu adım beş dakikalık zamanlayıcıyı kurar. Deneme e-postası göndermez.
3. **Web uygulamasını yayınlayın.** **Dağıt → Yeni dağıtım → Web uygulaması** yolunu izleyin. Çalıştıran kullanıcı olarak **Ben**, erişim olarak **Herkes** seçin. `/exec` ile biten web uygulaması adresini kurulum sayfasına yapıştırın. Proje düzenleme yetkisini ve proje özelliklerini gizli tutun. Hesap anonim erişime izin vermiyorsa ziyaretçiler form gönderemez. [Google dağıtım kılavuzu](https://developers.google.com/apps-script/guides/web)
4. **Formu ekleyin.** Kopya temanın ürün şablonunda satın alma düğmelerinin altına, sepete ekleme formunun dışına bir **Özel Liquid** bloğu ekleyin. İkinci kodu yapıştırıp kaydedin. Alternatif olarak kodu `snippets/restock.liquid` içine kaydedip ürün bölümünde formun dışına `{% render 'restock', product: product %}` ekleyin. Yalnızca bir yöntem kullanın. Ürün önizlemesini yenileyin.
5. **Yayınlamadan önce deneyin.** Stok değişikliği, tema önizlemesinde bile canlı satışları etkileyebilir. Bekleyen müşteri kaydı olmayan ayrı bir deneme ürünü veya test mağazası kullanın. Aynı işi yapan diğer düğmeleri geçiş sırasında kapatın. Eski talepler tamamlanana kadar önceki gönderim sistemini koruyun.

## Kontrol listesi

- Gizli pencerede tükenmiş bir seçenek açın. Kendi e-posta adresinizle onay verip bildirim isteyin. **Proje Ayarları → Komut Dosyası Özellikleri** altında tek bir `watch:` kaydı görünmeli.
- Seçeneği tekrar satışa açın. **Yürütmeler** ekranında zaman tabanlı `checkStock` tamamlanınca e-postanın dilini, gönderenini ve ürün bağlantısını kontrol edin. Başlangıç stoğunu geri yükleyin. Gönderim kabul edildiğinde kayıt silinir.
- Tüm seçenekler stoktaysa düğme gizlenir. Bazıları tükendiyse form yalnızca tükenenleri listeler. URL’deki `?variant=` tükenen bir seçeneği gösteriyorsa formda seçili gelir.

## Sınırlar ve bakım

- Beş dakikalık kontrollerde en fazla 20 ürün ve dil grubu taranır, en fazla 20 alıcıya gönderilir. Yoğunluk ve [Google kotaları](https://developers.google.com/apps-script/guides/services/quotas) bekleme süresini uzatabilir.
- 90 gün içinde stoğa girmeyen talepler silinir. Üst sınır 400 kayıt ve adres başına 12 taleptir. Aynı adres ve seçenek için ilk talebin dili korunur. Dakikada en fazla 15 geçerli kayıt denemesi işlenir.
- Form herkese açıktır. Onay kutusu, gizli bot alanı ve hız sınırı bulunur. Adres sahipliği doğrulanmaz. Kötüye kullanıma açık mağazalarda ek koruma gerekir. Projeyi düzenleyebilen kişiler müşteri adreslerini görebilir. Kendi veri işleme ve aydınlatma yükümlülüklerinizi değerlendirin.
- `claimed` işaretiyle kalan kayıtların gönderim sonucu belirsizdir. Otomatik tekrar yapılmaz. Gönderimi kontrol etmeden kaydı yeniden etkinleştirmeyin. Bir iptal talebinde yalnızca eşleşen `watch:` kaydını kaldırın.
- Ayrıntılar için [işletim kılavuzuna](docs/operations.md) bakın. Kaldırmak için önce temadan bloğu çıkartın, web dağıtımını arşivleyin ve bekleyen talepleri sonuçlandırdıktan sonra zamanlayıcıyı kaldırın.

Doppeltech tarafından [MIT lisansıyla](LICENSE) yayınlanmıştır.
