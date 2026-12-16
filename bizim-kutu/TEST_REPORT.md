# Test Raporu — 2.0 Aşama 1

Testler bu geliştirme ortamında **Firebase Emulator** (Auth, Firestore, Realtime Database) ve **Chromium (Playwright, iPhone 13 / Pixel ölçüleri)** ile çalıştırıldı. Gerçek telefonlarda ve canlı Firebase projesinde **test edilmedi**.

| Test takımı | Komut | Sonuç |
|---|---|---|
| Birim testleri | `npm test` | 50/50 geçti |
| Güvenlik kuralları (RTDB + Firestore) | `npm run test:rules` | 35/35 geçti |
| Uçtan uca (iki kullanıcı, adım 9 senaryosu) | `firebase emulators:exec --config firebase.adim9.json … tests/e2e/adim9.mjs` | 41/41 geçti (art arda 3 çalıştırma) |
| Uçtan uca (tam senaryo) | `npm run test:e2e` | 28/28 geçti |

## Bu aşamada eklenen testler
- Birim: mesajların sunucu zamanına göre sıralanması (zamanı olmayan mesaj sonda).
- Kural: süresi dolmuş davet kabul edilemez ama reddedilebilir; oyun geçmişi kaydı bir kez yazılır, değiştirilemez/silinemez, üçüncü cihaz yazamaz, geçersiz kazanan reddedilir.
- Uçtan uca: okunmamış mesaj ayırıcısı ("2 okunmamış mesaj") ve sıralama; XOX galibiyetinden sonra tek geçmiş kaydı ve skorun yalnızca 1 artması.

## Bulunan ve düzeltilen hata (test sırasında)
- Davet kabul edildikten sonra oyun oturumu oluşmadan oyun ekranına giren oyuncunun "oyundayım" bilgisi yazılamıyordu → karşı tarafta "… bekleniyor" ekranı takılı kalıyordu. Oturum görününce otomatik yeniden yazılacak şekilde düzeltildi. Aynı ekranda kalan davet bildiriminin butonları örtmesi de düzeltildi.

## Test edilemeyenler (dürüst not)
- **Service worker güncelleme bildirimi** ("Yeni sürüm hazır — Güncelle") ve çevrim dışı sayfa otomatik test edilmedi; yalnızca kod incelemesi ve sözdizimi kontrolü yapıldı. Yayından sonra telefonda kontrol edilmeli.
- **Başarısız mesajın tekrar gönderilmesi** otomatik testte ağ kesilerek denenmedi.
- **Firestore bileşik dizini** emülatörde gerekmez; canlıda dizin oluşturulana kadar uygulama eski sorguya düşer.
- Aynı davetin **iki ayrı cihazdan aynı anda** kabulü yalnızca kurallar ve işlem (transaction) mantığıyla güvenceye alındı; gerçek eşzamanlı iki cihazla denenmedi.
