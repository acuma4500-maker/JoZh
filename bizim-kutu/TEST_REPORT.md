# Test Raporu — 2.0 Aşama 4, 5, 6

Testler bu geliştirme ortamında **Firebase Emulator** (Auth, Firestore, Realtime Database) ve **Chromium (Playwright, telefon ölçüleri)** ile çalıştırıldı. Gerçek telefonlarda ve canlı Firebase projesinde **test edilmedi**.

| Test takımı | Komut | Sonuç |
|---|---|---|
| Birim testleri | `npm test` | 80/80 geçti |
| Güvenlik kuralları (RTDB + Firestore) | `npm run test:rules` | 54/54 geçti |
| Uçtan uca (iki kullanıcı, tüm 2.0 senaryosu) | `firebase emulators:exec --config firebase.adim9.json … tests/e2e/adim9.mjs` | 59/59 geçti |
| Uçtan uca (tam senaryo) | `npm run test:e2e` | 28/28 geçti |

## Bu aşamada eklenen testler
- **Birim:** takvim mantığı (tekrar eden etkinlik, yaklaşanlar), form doğrulama, kasa notu filtreleme/sıralama (sabitlenen üstte, favori, silinenler, klasör, arama), Dört Bir Yana (düşme, dörtlü bulma), Kelime Zinciri (Türkçe son harf, ğ kuralı), Beni Tahmin Et puanlaması, Çift Bilgi Yarışması (yalnızca kayıtlı bilgilerden soru, doğru seçenek kayıttaki değer), Çiz ve Tahmin Et (koordinat sıkıştırma, sınırlar, tahmin karşılaştırma), Amiral Battı (filo, atış cevabı, batırma, taahhüt denetimi), zaman çizelgesi (uydurma olay yok), yedekten geri yükleme alan süzgeci, mühürlü cevap uyumu, 1000 soru (benzersizlik/benzerlik/16 kategori).
- **Kural:** takvim, çöp kutusu, anı tepki/yorum, ruh hali (yalnızca kendi kaydı), **tarihli mektubun metni açılma zamanından önce okunamaz**, günlük soru gizli cevabı karşı taraf yazmadan okunamaz, birikim kaydı, hakkımızda, profil tercihleri; RTDB'de yeni oyun kimlikleri, **mühürlü cevap** (önce kendin yaz, sonra okursun; değiştirilemez; oyun bitmeden silinemez), **Amiral Battı gemi konumu yalnızca sahibine açık**, çizim yalnızca o turun çizeninden, oyun içi tepki yalnızca kendi adına, **her oyunun gerçek başlangıç durumunun kurallarca kabul edilmesi** (14 oyun; Gizli Cevap soru bankasını, Çift Bilgi Yarışması Firestore kayıtlarını gerektirdiği için bu testte atlanır; Gizli Cevap uçtan uca testte denenir).
- **Uçtan uca:** takvim etkinliği karşı tarafta "Yaklaşan"da; tarihli mektup alıcıda kilitli, hemen açılan okunur ve "Okundu" görünür; ruh hali paylaşımı (puan/teşhis metni yok); çöp kutusundan geri yükleme iki tarafta; Kasa 2.0 (favori, silinenlere taşı → geri al; favori/silindi bilgisi sunucuda da şifreli; kilitlenince açık metin DOM'dan silinir); Dört Bir Yana, Gizli Cevap (doğrudan RTDB okuma denemesi kuralca reddedilir), Kim Daha Çok, Amiral Battı (rakip gemi konumu okunamaz), Kelime Zinciri, Çiz ve Tahmin Et (çizim RTDB'ye koordinat olarak yazılır); 16 oyun, nasıl oynanır, istatistikler; tema/yazı boyutu/profil emojisi (karşı tarafta görünür).

## Test sırasında bulunan ve düzeltilen hatalar
- **Dört Bir Yana hiç başlamıyordu:** taş işaretleri (R/Y) RTDB kuralına uymuyordu, oturum yazılamıyordu ("Oyun bulunamadı"). Birim testleri yakalayamamıştı; uçtan uca test yakaladı. Düzeltildi ve tüm oyunların başlangıç durumunu kurallara karşı deneyen kural testi eklendi.
- **Kasa yarış durumu:** art arda gelen iki güncellemede eski hâl yenisini ezebiliyordu (favori işareti kayboluyordu). Yalnızca tam senaryoda, yük altında ortaya çıktı. Düzeltildi.
- **Kasa 15 dk sınırı:** kasa sürekli açık kalırsa 15 dk sonra kaydetme sunucuca reddediliyordu. 14 dk'da yeniden PIN istenir; izin hatası kasayı düzgünce kilitler.
- **Bildirim baloncukları** alttaki düğmelere dokunmayı engelliyordu. Düzeltildi.
- Sayaçlı metin alanlarında etiket alana bağlı değildi (erişilebilirlik). Düzeltildi.
- Test betiği kaynaklı birkaç hata (seçicilerin iki öğeye uyması, sonucu beklemeden sayma, ara bildirim atlanınca beklenen "gönderildi" notu) düzeltildi. Uygulama davranışı değişmedi.

## Test edilemeyenler (dürüst not)
- **Gerçek telefon:** dokunmatik çizim (Çiz ve Tahmin Et), titreşim, sesler, tema renkleri ve yazı boyutları gerçek cihazda denenmedi; otomatik testte fare ve öykünülmüş telefon kullanıldı.
- **Canlı Firebase:** kurallar yalnızca emülatörde denendi. Konsola yapıştırdıktan sonra kısa bir el ile deneme önerilir (FIREBASE_KURALLAR.md → Kontrol listesi).
- **Mektubun belirli tarihte açılması:** sunucu kuralı testte doğrulandı (gelecek tarih reddedilir). Gün dönümünde gerçek açılış saat beklenerek denenmedi.
- **Yedekten geri yükleme:** birim testi yalnızca izinli alanların alındığını ve geçersiz kimliklerin reddedildiğini doğrular. Var olan kaydı atlama (çoğaltmama, silmeme) kodda var ama otomatik testte denenmedi; gerçek bir yedek dosyasıyla da denenmedi.
- **Çift Bilgi Yarışması** uçtan uca testte oynanmadı (yalnızca birim testi var).
- **Kasa şifreli yedeğini farklı PIN ile içe aktarma** ve **PIN değişince yeniden şifreleme** akışları otomatik uçtan uca testte yok; mantık kod incelemesi ve şifreleme birim testleriyle desteklendi.
- **Push bildirimi** (uygulama kapalıyken) yok: sunucu gerektirir (Blaze/Cloud Functions ya da PHP).
- **YouTube** gerçek oynatıcısı testte sahte bir oynatıcıyla değiştirildi; gerçek YouTube ile çalışma testte yok.

---

## Önceki: 2.0 Aşama 2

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
