# Değişiklik Günlüğü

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
