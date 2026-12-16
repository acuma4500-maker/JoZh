# Değişiklik Günlüğü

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
