# Firebase Kurulumu (Aşama 1 güncellemesi)

Bu aşamada **ücretli plan veya yeni servis gerekmez** (Spark planı yeterli). Firebase Storage eklenmedi.

## 1. Realtime Database kuralları (değişti)
Firebase Console → Realtime Database → **Kurallar** → içeriği tamamen silip `firebase/database.rules.json` dosyasının tamamını yapıştırın → **Yayınla**.

Değişenler:
- `games/invitations/*/status`: davet yalnızca oluşturulduktan sonraki 2,5 dakika içinde kabul edilebilir.
- Yeni `games/history`: oyun sonucu özeti; yalnızca iki kullanıcı yazabilir, bir kez yazılır, silinemez/değiştirilemez.

## 2. Firestore bileşik dizini (yeni)
Firebase Console → Firestore Database → **Dizinler** → **Bileşik** → **Dizin oluştur**:
- Koleksiyon: `notifications`
- Alan 1: `to` — **Artan**
- Alan 2: `createdAt` — **Azalan**
- Sorgu kapsamı: Koleksiyon

Dizin hazırlanana kadar (birkaç dakika) uygulama eski bildirim sorgusunu kullanır; hata vermez.

## 3. Firestore kuralları
Bu aşamada **değişmedi**.

## 4. Dosyalar
`public_html` içeriğini ZIP'teki dosyalarla değiştirin. Açık olan uygulamalarda "Yeni sürüm hazır — Güncelle" bildirimi çıkar.
