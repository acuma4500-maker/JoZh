# Firebase Kurulumu (Aşama 4–6 güncellemesi)

**Tüm kurallar tek dosyada:** `FIREBASE_KURALLAR.md`. Adım adım ne yapıştırılacağını oradan takip edin. Kısa özet:

1. **Realtime Database → Kurallar:** dosyadaki 1. bölümü (JSON) tamamen yapıştır → **Yayınla**.
2. **Firestore Database → Kurallar:** 2. bölümü tamamen yapıştır → **Yayınla**.
3. **Dizinler:** yalnızca `notifications` (`to` artan, `createdAt` azalan) dizini gerekir; Aşama 1'de eklendiyse bir şey yapmayın.
4. **Sonra** `public_html` içeriğini ZIP'tekilerle değiştirin. Önce kurallar, sonra dosyalar; tersi olursa yeni bölümler kısa süre "izin yok" hatası verir.

- **Ücretli plan gerekmez:** Spark (ücretsiz) planı yeterli. Firebase Storage, Cloud Functions veya başka ücretli servis eklenmedi.
- **Mevcut veriler silinmez:** mesajlar, anılar, skorlar, film kayıtları, kasa notları yerinde kalır. PIN'ler değişmez; PIN'ler hiçbir dosyada yoktur.
- **Otomatik sunucu yedeği** (zamanlanmış Firestore dışa aktarma) Blaze planı ve Cloud Storage ister, yani ücretli olabilir. Bu yüzden eklenmedi; yedek uygulamadaki **Ortak Alan → Yedekleme** sayfasından elle alınır.
- **Push bildirimi** (uygulama kapalıyken) hâlâ yok; aşağıdaki 5. maddeye bakın.

---

# Önceki: Aşama 2 güncellemesi

Bu aşamada **ücretli plan veya yeni servis gerekmez** (Spark planı yeterli). Firebase Storage eklenmedi. Mevcut veriler silinmez; PIN'ler değişmez.

## 1. Realtime Database kuralları (değişti)
Firebase Console → Realtime Database → **Kurallar** → içeriği tamamen silip `firebase/database.rules.json` dosyasının tamamını yapıştırın → **Yayınla**.

Değişenler:
- `chat/messages`: düzenleme (`editedAt`), yanıt alıntısı (`replyTo`), tepkiler (`reactions`); silinen mesaj silinmiş kalır.
- Yeni `chat/pinned` (sabitlenen mesaj), `chatMe/{kişi}` (kişisel favoriler ve "benden sil"; yalnızca sahibi okur/yazar).
- `presence`: aktif/uzakta ve aktivite bilgisi, "rahatsız etmeyin" ve "aktiviteyi gizle".
- Yeni `love`: hızlı sevgi olayları (en az 10 sn arayla), kendi butonların, görüldü bilgisi.

## 2. Firestore kuralları (değişti)
Firebase Console → Firestore Database → **Kurallar** → `firebase/firestore.rules` dosyasının tamamını yapıştırın → **Yayınla**.

Değişenler: bildirim türlerine `love` eklendi; profil ayarlarına `chat`, `home`, `hidePreview` alanları eklendi.

## 3. Firestore bileşik dizini
Aşama 1'de eklenen `notifications` (`to` artan, `createdAt` azalan) dizini dışında yeni dizin gerekmez.

## 4. Dosyalar
`public_html` içeriğini ZIP'teki dosyalarla değiştirin. Açık olan uygulamalarda "Yeni sürüm hazır — Güncelle" bildirimi çıkar. **Önce kuralları yayınlayın**, sonra dosyaları yükleyin; aksi halde yeni özellikler (tepki, sabitleme, hızlı sevgi) "izin yok" hatası verir.

## 5. Push bildirimi (uygulama kapalıyken) — henüz yok
Telefona uygulama kapalıyken bildirim göndermek için bir sunucunun mesajı Firebase Cloud Messaging'e iletmesi gerekir:
- **Seçenek A:** Firebase Cloud Functions → **ücretli Blaze planı** gerekir (kullanım az olduğu için ücret düşük olur ama kart bilgisi ister).
- **Seçenek B:** cPanel'de **PHP** varsa ücretsiz yapılabilir. Kontrol için `public_html` içine `test.php` adlı dosya oluşturup içine `<?php echo "PHP calisiyor"; ?>` yazın, `https://bizimkutu.technology/test.php` adresini açın; "PHP calisiyor" yazıyorsa bana bildirin ve dosyayı silin.
Uygulama açıkken (ya da arka planda sekme açıkken) bildirimler bugün de çalışıyor.
