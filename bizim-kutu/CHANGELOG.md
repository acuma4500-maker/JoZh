# Değişiklik Günlüğü

## 2.0 — Aşama 4, 5, 6: Ortak Alan, 16 oyun, kişiselleştirme, yedek, Kasa 2.0

> Aşama 3 (film/dizi kataloğu, TMDB) kullanıcı isteğiyle iptal edildi; "İzle" bölümü YouTube bağlantısıyla birlikte izleme olarak kaldı.

### Aşama 4 — Ortak Alan
- **Takvim:** ay görünümü, etkinlik ekle/düzenle/sil, tekrar (yıllık/aylık), hatırlatma; "Yaklaşan" listesi ("8 gün sonra").
- **Buluşma planları:** yer, tarih, yapılacaklar listesi, tamamlandı.
- **Ruh halimiz:** günlük ruh hali + isteğe bağlı not ve sorular; geçmiş takvimi. Puan, skor veya psikolojik yorum **üretilmez**.
- **Mektuplar ve zaman kapsülü:** hemen / belirli tarihte / yıl dönümünde açılan mektuplar. Tarihli mektubun metni ayrı bir belgede durur ve **açılma zamanı gelmeden sunucu kuralı okumaya izin vermez** (cihaz saatini ileri almak işe yaramaz). Okundu bilgisi.
- **Hakkımızda:** her kişinin kendi alanları; bilinmeyen alanlar boş kalır, uydurulmaz.
- **Zaman çizelgesi:** yalnızca sizin eklediğiniz olaylar; otomatik olay/tarih üretilmez.
- **Hedefler**, **ortak birikim** (yalnızca kayıt tutar; banka/ödeme entegrasyonu yok), **etkinlik fikirleri**.
- **Günlük sorular:** cevabın, karşı taraf kendi cevabını yazmadan **kuralla okunamaz**; 1000 soru, 16 kategori.
- **Çöp kutusu:** silinen anı, görev, etkinlik, buluşma, hedef, birikim, harcama, zaman çizelgesi olayı ve film/dizi 30 gün burada bekler; geri yüklenen kayıt iki tarafta görünür. Sohbet mesajları çöp kutusuna düşmez.
- **Anılara** tepki ve yorum.

### Aşama 5 — Oyunlar (7 → 16)
- Yeni: **Dört Bir Yana**, **Amiral Battı**, **Kelime Zinciri**, **Çiz ve Tahmin Et**, **Beni Tahmin Et**, **Çift Bilgi Yarışması**, **Kim Daha Çok**, **Hangisini Seçerdin**, **Gizli Cevap**.
- **Mühürlü cevaplar:** cevaplar bir kez yazılır; karşı taraf kendi cevabını yazmadan veritabanı kuralı okumaya izin vermez.
- **Amiral Battı:** gemi konumları yalnızca sahibinin okuyabildiği bir düğümde durur; oyun başında SHA-256 taahhüdü yazılır, sonda iki taraf da denetlenir. Atışın cevabını karşı cihaz verir.
- **Çiz ve Tahmin Et:** çizim koordinat olarak Realtime Database ile aktarılır (Storage yok); kelime çizene özeldir.
- **Çift Bilgi Yarışması:** sorular yalnızca sizin gerçek kayıtlarınızdan (hakkımızda, anılar, zaman çizelgesi, biten planlar, başlangıç tarihi) üretilir; yeterli veri yoksa oyun açılmaz.
- Her oyunda **❓ Nasıl oynanır?**, oyun içi **emoji tepkileri**, Oyun Merkezi'nde **istatistikler** (galibiyet/mağlubiyet/beraberlik, son 10 oyun).
- Soru bankası **400 → 1000** soru.

### Aşama 6 — Kişiselleştirme, yedek, Kasa 2.0, istatistik
- **7 tema** (sistem, açık, krem, lavanta, gece, bordo, koyu), **4 yazı boyutu**, **profil emojisi** (karşı tarafta da görünür), **titreşim** ve **ses** aç/kapa, **son görülmemi gizle**.
- **Yedekleme:** ortak kayıtlar, açılabilen mektuplar, sohbet mesajları ve izleme geçmişi JSON olarak cihaza indirilir (sunucuya yüklenmez). Geri yükleme yalnızca ortak kayıtları ekler: var olan kayıtlar silinmez, aynı kayıt iki kez eklenmez. Kişisel bilgi uyarısı gösterilir. Kasa notları bu yedeğe girmez (kasa kendi sayfasından şifreli yedeklenir).
- **Kasa 2.0:** klasörler, arama, sıralama, sabitle, favori, silinenler (geri al / kalıcı sil). Favori/silindi bilgisi de **şifreli** saklanır. Taslak yalnızca bellekte. **Şifreli yedek** al / yedekten ekle. Kasa PIN'i değiştiyse notlar **silinmeden** eski PIN ile çözülüp yeni PIN ile yeniden şifrelenir. Kilitlenince açık metin ekrandan ve uygulama durumundan temizlenir.
- **İstatistikler:** mektup, tamamlanan buluşma, tamamlanan hedef, etkinlik ve ruh hali sayıları.

### Test sırasında bulunan ve düzeltilen hatalar
- Dört Bir Yana oyunu taş işaretleri (R/Y) veritabanı kuralına uymadığı için **hiç başlamıyordu** ("Oyun bulunamadı") → işaretler kuralın kabul ettiği X/O yapıldı (ekranda yine 🔴/🟡). Aynı hatanın tekrarlanmaması için her oyunun gerçek başlangıç durumunu kurallara karşı deneyen yeni test eklendi.
- Sayaçlı metin alanlarında (mektup, not) etiket kutuya bağlı değildi (ekran okuyucu "Mektubun" alanını tanımıyordu) → düzeltildi.
- Oyun bulunamadı ekranında tepki çubuğu görünüyordu → gizlendi.
- **Kasa:** iki güncelleme art arda gelince, şifresi daha geç çözülen ESKİ hâl yeni hâlin üstüne yazılabiliyordu (ör. favori işareti kayboluyordu) → yalnızca en son güncelleme ekrana yansır.
- **Kasa:** sunucu kuralı kasa PIN kanıtını 15 dk geçerli sayıyor; kasa sürekli kullanılırsa 15 dk sonra kaydetme "izin yok" hatası veriyordu → kasa 14 dk'da bir yeniden PIN ister; izin hatasında kasa düzgünce kilitlenip PIN sorar.
- Alt kısımda biriken bildirim baloncukları altlarındaki düğmelere dokunmayı engelliyordu → baloncuğun gövdesi dokunuşu alttaki içeriğe geçirir (yalnızca "Aç" gibi düğmeleri tıklanır).

## 2.0 — Aşama 2: Sohbet, çevrim içi durum, ana sayfa, hızlı sevgi

### Gelişmiş sohbet
- Mesaja **basılı tut** (bilgisayarda sağ tık, klavyede Enter) → işlem menüsü: hızlı tepkiler (❤️😂😍😮😢👍 ve **＋** ile istediğin emoji), **Yanıtla, Kopyala, Favorilere ekle, Sabitle, Düzenle, Benden sil, Herkesten sil**.
- **Yanıtlama:** yanıtlanan mesaj balonun üstünde alıntı olarak görünür; alıntıya dokununca o mesaja gidilir.
- **Tepkiler:** her kişi bir mesaja bir tepki bırakır; tepki çipine dokunarak kendi tepkini kaldırırsın.
- **Düzenleme:** yalnızca kendi mesajın; "düzenlendi" etiketi iki tarafta da görünür.
- **Sabitleme:** sabitlenen mesaj sohbetin üstünde şerit olarak durur (ikiniz için ortak).
- **Favoriler (⭐)** ve **Benden sil** kişiseldir; karşı taraf görmez, onun ekranından mesaj kalkmaz.
- **Herkesten silinen mesaj** "Bu mesaj silindi" olarak kalır; kural gereği geri getirilemez, metni değiştirilemez, tepki eklenemez.
- **Arama** (en az 2 harf, Türkçe harf duyarlı), **Tarihe git**, **Favori mesajlar** listesi.
- **Görünüm:** sohbet arka planı ve balon rengi (kişiye özel, profilinde saklanır).
- Aşağı in düğmesi ve yeni mesaj sayacı, gönderim animasyonu, 💌 hazır romantik mesajlar, **taslak** (sohbetten çıkıp dönünce yazdığın yerinde).

### Çevrim içi durum
- 🟢 Çevrim içi, 🟡 Uzakta (uygulama arka planda ya da 5 dk hareketsiz), 🎮 Oyun oynuyor, 📺 YouTube izliyor, 💬 Mesaj yazıyor.
- Son görülme: "Az önce", "12 dakika önce", "Bugün 14.30'da", "Dün 22.15'te"…
- Profil → **Durumum:** ❤️ **Rahatsız etmeyin** (açılır bildirimler susar) ve **Aktivitemi gizle** (yalnızca çevrim içi/dışı görünür).

### Ana sayfa
- Sayaç: toplam gün + **yıl/ay/gün** ve saat/dakika/saniye; sonraki yıl dönümü/ay dönümü. Saat bilinmediği için başlangıç 22.08.2026 00.00 kabul edilir (ekranda yazar).
- Yeni kartlar: hızlı sevgi, günlük sevgi mesajı, günün sorusu, günlük küçük görev, son anı, yaklaşan yapılacaklar, izlenecek film/dizi, son etkinlikler.
- **✏️ Ana sayfayı düzenle:** kartları gizle / sırala; her kişinin düzeni kendine özeldir.

### Hızlı sevgi butonları
- "Seni seviyorum, Seni özledim, Sarılmak istiyorum…" (11 hazır) + kendi butonların (en fazla 12).
- Karşı tarafta tam ekran kalpli kart açılır (6 sn sonra kendiliğinden kapanır); Rahatsız etmeyin açıkken açılmaz.
- Spam koruması: genel 10 sn (veritabanı kuralıyla da zorunlu), aynı buton için 30 sn. **🕒 Geçmiş** listesi.

### Bildirimler
- Yeni ayarlar: hızlı sevgi, birlikte izleme daveti, **bildirimde içeriği gizle**.
- **Uygulama kapalıyken telefona bildirim (push) bu aşamada yok:** bunun için bir sunucu gerekir — Firebase Cloud Functions (ücretli Blaze planı) ya da cPanel'de PHP. Kullanıcı onayı olmadan ücretli servis açılmadı.

## 2.0 — Aşama 1: Teknik düzeltmeler

### Sohbet
- **Kritik:** Kaydedilmemiş (gönderilemeyen) mesajlar sayfa yenilenince kayboluyordu → gönderilecek mesajlar cihazda bir "giden kutusunda" tutulur; gönderilemezse kırmızı **!** işareti ve **↻ Tekrar gönder / Sil** seçenekleri çıkar.
- **Yüksek:** Okunmamış sayısı yalnızca son 30 mesajdan hesaplanıyordu → son okunma zamanından sonraki tüm mesajlar sunucu sorgusuyla sayılır.
- **Yüksek:** "İletildi/görüldü" bilgisinin yazılamadığı durumda tekrar denenmiyordu → 5 sn aralıklarla yeniden denenir.
- **Orta:** Mesaj sırası cihaz saatine (anahtar) göre yapılıyordu → sunucu zaman damgasına göre sıralanır.
- **Orta:** Sohbet açılınca "N okunmamış mesaj" ayırıcısı ve ilk okunmamış mesaja kaydırma.
- **Orta:** Aynı metne hızlı çift dokunuşla iki kez gönderim engellendi.
- **Düşük:** Uygulama arka plana alınınca "yazıyor…" bilgisi temizlenir.

### Bildirimler
- **Yüksek:** "Tümünü okundu yap / Temizle" yalnızca ekranda yüklü bildirimleri etkiliyordu → tüm bildirimlere uygulanır (400'lük gruplar halinde).
- **Yüksek:** Bildirimler sırasız 300 kayıt olarak çekiliyordu → en yeni 50 bildirim tarihe göre gelir, **Daha eski bildirimler** ile devamı yüklenir. (Bileşik dizin gerekir; dizin yoksa eski yönteme düşer.)
- **Orta:** Aynı olay için çift bildirim → olay kimliğinden türetilen sabit belge kimliği ile tekilleştirme (oyun daveti/kabulü, görev, anı).
- **Düşük:** 14 günden eski okunmuş bildirim temizliği tüm kayıtlara uygulanır.

### Oyunlar
- **Kritik:** Aynı davet iki cihazdan kabul edilirse oturumun üzerine yazılabiliyordu → kabul, atomik "bekliyor → kabul" işlemiyle yapılır; oturum yalnızca yoksa oluşturulur.
- **Yüksek:** Süresi dolmuş davet kabul edilebiliyordu → hem istemcide hem veritabanı kuralında engellendi.
- **Yüksek:** Aynı oyun sonucu skora birden fazla eklenebiliyordu → her tur için `games/history/{oturum}_{tur}` özet kaydı bir kez yazılır; skoru yalnızca bunu başaran cihaz artırır.
- **Orta:** Davet kabul edilince ekranda kalan davet bildirimi butonları kapatıyordu → davet kapanınca bildirim de kapanır.
- **Orta:** Oyuna oturum oluşmadan girilirse ya da bağlantı kopup gelirse "oyunda" bilgisi kayboluyordu → otomatik yeniden yazılır.
- **Düşük:** 7 günden eski bitmiş oyun oturumları temizlenir; oyun geçmişi özeti ve skorlar korunur.
- Reddetme/geri çekme de atomik; kabul edilmiş davet değiştirilemez.

### PWA / Service Worker
- **Yüksek:** Yeni sürümün `index.html`'i eski sürümün önbelleğine yazılıyordu (eski/yeni dosyalar karışabiliyordu) → her sürüm kendi önbelleğinden tutarlı açılır.
- **Orta:** Hatalı (404/500) sayfa yanıtları önbelleğe alınabiliyordu → yalnızca başarılı yanıtlar.
- **Orta:** Güncelleme sayfayı habersiz yeniliyordu (yazılan mesaj kaybolabilirdi) → "✨ Yeni sürüm hazır — **Güncelle**" bildirimi; giriş ekranındaysa doğrudan uygulanır.
- **Düşük:** İnternet yokken boş ekran yerine "İnternet bağlantısı yok — Yenile" sayfası.
