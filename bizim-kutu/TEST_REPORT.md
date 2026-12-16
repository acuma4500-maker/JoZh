# Test Raporu — 2.0 Aşama 2

Testler bu geliştirme ortamında **Firebase Emulator** (Auth, Firestore, Realtime Database) ve **Chromium (Playwright, telefon ölçüleri)** ile çalıştırıldı. Gerçek telefonlarda ve canlı Firebase projesinde **test edilmedi**.

| Test takımı | Komut | Sonuç |
|---|---|---|
| Birim testleri | `npm test` | 59/59 geçti |
| Güvenlik kuralları (RTDB + Firestore) | `npm run test:rules` | 39/39 geçti |
| Uçtan uca (iki kullanıcı, adım 9 senaryosu) | `firebase emulators:exec --config firebase.adim9.json … tests/e2e/adim9.mjs` | 46/46 geçti |
| Uçtan uca (tam senaryo) | `npm run test:e2e` | 28/28 geçti |

## Bu aşamada eklenen testler
- Birim: ilişki süresi (ay sonu: 31 Ocak → 1 Mart dahil), yıl/ay dönümü, "Son görülme" metinleri ve Türkçe ekler (da/de/ta/te), mesaj arama ve vurgulama, tepki özeti, ana sayfa kart sırası, çevrim içi durum özeti, günlük içerik seçimi.
- Kural: mesaj düzenleme yalnızca sahibine; silinen mesaj geri getirilemez/düzenlenemez/tepki alamaz; yanıt alıntısı değiştirilemez; tepki yalnızca kişinin kendi adına; sabitleme; favori/gizleme yalnızca kendine; çevrim içi durum biçimi; hızlı sevgi 10 sn bekleme kuralı; profil ayarlarında PIN gibi bilinmeyen alanlar reddedilir.
- Uçtan uca: yanıtla + tepki + düzenleme iki tarafta senkron; sabitle, ara, favori, benden sil, taslak; hızlı sevgi animasyonu, bekleme uyarısı ve geçmiş; yıl/ay/gün sayacı ve kartları gizleme (karşı tarafı etkilemez); Rahatsız etmeyin durumu karşı tarafta görünür.

## Test sırasında bulunan ve düzeltilen hatalar
- Ay sonu tarihlerinde (31 Ocak → 1 Mart) ilişki süresi eksi gün gösteriyordu → düzeltildi.
- Herkesten silinen mesaj kural düzeyinde geri yazılabiliyordu → kural ile engellendi.
- Boş aktivite değeri olan çevrim içi kaydı kuralca reddediliyordu (karşı taraf "çevrim dışı" görünüyordu) → düzeltildi.
- Aynı mesajda menü hızlıca ikinci kez açılmak istenince (0,6 sn içinde) açılmıyordu → menü yalnızca zaten açıkken engellenir.

## Test edilemeyenler (dürüst not)
- **Basılı tutma** gerçek dokunmatik ekranda denenmedi; otomatik testte sağ tık ile açıldı. Telefonda denenmeli.
- **Titreşim**, **Kopyala** (pano izni) ve uygulama arka plandayken çıkan sistem bildirimi otomatik test edilmedi.
- **"Uzakta" (5 dk hareketsizlik)** zamanlaması yalnızca birim testindeki mantıkla doğrulandı.
- **Push bildirimi** sunucu olmadığı için yapılmadı.

---

## Önceki: 2.0 Aşama 1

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
