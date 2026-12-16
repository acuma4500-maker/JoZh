# Firebase Kurulumu (Aşama 2 güncellemesi)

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
