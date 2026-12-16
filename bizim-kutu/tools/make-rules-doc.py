# Tüm Firebase kurallarını TEK belgede toplar: FIREBASE_KURALLAR.md
# Kaynaklar (testlerin kullandığı dosyalar): firebase/database.rules.json, firebase/firestore.rules,
# firebase/firestore.indexes.json. Kullanım: python3 tools/make-rules-doc.py
import json, hashlib, os
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
rtdb = open('firebase/database.rules.json', encoding='utf-8').read().strip()
fs = open('firebase/firestore.rules', encoding='utf-8').read().strip()
idx = open('firebase/firestore.indexes.json', encoding='utf-8').read().strip()
json.loads(rtdb); json.loads(idx)  # geçerli JSON mu?
# Kurallarda PIN olmamalı: yasak değerler burada da açık yazılmaz, yalnızca SHA-256 özetleri karşılaştırılır.
import re
_BANNED = {'6775dfa3361aee460171ca71bdde50f8643e2e6acc304cfa42cf0fac2900b6f0', '6a175db84aeefddbe58bf92a5d67b372c78505c75b079912b89a0e599fe91317'}
for tok in set(re.findall(r'(?<!\d)\d{4}(?!\d)', rtdb + fs)):
    assert hashlib.sha256(tok.encode()).hexdigest() not in _BANNED, 'kurallarda PIN olmamalı'
sig = hashlib.sha256((rtdb + fs + idx).encode()).hexdigest()[:10]
doc = f"""# Bizim Kutu 2.0 — Firebase kuralları (tek seferde)

Kural sürümü: `{sig}` · Bu belge `tools/make-rules-doc.py` ile depodaki test edilmiş kural
dosyalarından otomatik üretilir. Aşağıdaki üç bölümü sırayla Firebase Console'a yapıştırman yeterli.
Önceki adımların kurallarının hepsi bunların içinde; eski kuralları silip **tamamen bunlarla değiştir**.

> Bu belgede PIN, parola ya da gizli anahtar YOKTUR. PIN'ler yalnızca Console'daki
> `secrets/pins` kayıtlarında durur (README'deki gibi). Ücretli plan (Blaze) GEREKMEZ.

## 1) Realtime Database kuralları

Firebase Console → **Realtime Database** → **Kurallar (Rules)** sekmesi → hepsini sil → aşağıdakini yapıştır → **Yayınla (Publish)**.

```json
{rtdb}
```

## 2) Cloud Firestore kuralları

Firebase Console → **Firestore Database** → **Kurallar (Rules)** sekmesi → hepsini sil → aşağıdakini yapıştır → **Yayınla (Publish)**.

```
{fs}
```

## 3) Firestore dizinleri (index)

Yalnızca bir bileşik dizin gerekir ve Aşama 1'de zaten eklendiyse tekrar eklemene gerek yok:

| Koleksiyon | Alan 1 | Alan 2 | Kapsam |
|---|---|---|---|
| `notifications` | `to` Artan (Ascending) | `createdAt` Azalan (Descending) | Koleksiyon |

Console → Firestore → **Dizinler (Indexes)** → **Bileşik (Composite)** → **Dizin oluştur**. Ya da Firebase CLI ile:

```json
{idx}
```

2.0 ile gelen yeni sayfaların (takvim, buluşmalar, mektuplar, ruh hali, hedefler, birikim,
çöp kutusu, sorular) sorguları tek alanlı olduğu için **ek dizin gerekmez** (Firestore bunları otomatik dizinler).

## Kontrol listesi

1. Realtime Database kurallarını yayınla.
2. Firestore kurallarını yayınla.
3. `notifications` dizini "Etkin (Enabled)" görünüyor mu bak.
4. Siteyi yenile; giriş yap. "İzin reddedildi (permission-denied)" görürsen kuralların tamamını
   yapıştırdığından ve **Yayınla**'ya bastığından emin ol.

## Bu kurallar neyi korur? (özet)

- Yalnızca iki UID (Cuma, İlayda) ve doğru PIN girilmiş cihazlar veri okuyup yazabilir; e-posta/isim ile yetki verilmez.
- **Mektuplar:** zarf ikinize görünür; içerik (`letterBodies`) alıcıya ancak açılma zamanı **sunucu saatine** göre geldiğinde okunur.
- **Günün sorusu / Gizli Cevap / Kim Daha Çok / Hangisini Seçerdin / Beni Tahmin Et / Çift Bilgi Yarışması:** karşı tarafın cevabı, sen kendi cevabını yazmadan **okunamaz**; yazılan cevap değiştirilemez.
- **Amiral Battı:** gemi konumları (`games/private`) yalnızca sahibine okunur; oyun durumunda sadece SHA-256 taahhüdü vardır.
- **Çiz ve Tahmin Et:** çizimler Storage yerine koordinat olarak RTDB'ye yazılır; yalnızca o turun çizeni çizgi ekleyebilir. Kelime yalnızca çizene okunur.
- **Özel kasa:** yapılandırma ve notlar yalnızca kasa PIN'i doğrulanmış cihaza okunur; notlar ayrıca uçtan uca şifrelidir.
- **Çöp kutusu:** taşıma zamanı sunucu saati ve taşıyan kişi doğrulanır. Sohbet mesajları çöp kutusuna düşmez.
- **Ruh hali / Hakkımızda / profil:** herkes yalnızca kendi kaydını yazar.
"""
open('FIREBASE_KURALLAR.md', 'w', encoding='utf-8').write(doc)
print('FIREBASE_KURALLAR.md', sig, len(doc))
