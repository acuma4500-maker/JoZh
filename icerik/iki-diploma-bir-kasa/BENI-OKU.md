# İki Diploma Bir Kasa · Sezon 1

İki yeni mezun, bir eski kamyonet, tek kasa. 20 il, 20 bölüm, 160 sahne.

## Açmak için

**`index.html` dosyasına çift tıkla.** Tarayıcıda üç sekmeli ana sayfa açılır:

- **Bölümler:** her bölümün hikâyesi, 8 sahnesi, replikleri, Flow prompt'ları (Kopyala düğmesiyle),
  kapak prompt'u, kasa hareketleri ve Instagram açıklaması.
- **Kasa:** bölüm bölüm kasanın seyri.
- **Profil:** Instagram ve TikTok kullanıcı adı, profil adı, biyografiler, profil fotoğrafı tarifi.

Kopyala düğmeleri çalışmazsa (bazı tarayıcılar dosyadan açılan sayfada panoya izin vermez)
bu klasörde bir terminal aç:

```
python3 -m http.server 8000
```

ve tarayıcıda http://localhost:8000 adresini aç. Durdurmak için Ctrl + C.

## Klasörde ne var

| Dosya | Ne işe yarar |
|---|---|
| `index.html` | Ana sayfa (uret.py üretir, elle düzenleme) |
| `profil/index.html` | Profil sayfası, tek başına da açılır |
| `profil.md` | Profil metinleri, düz yazı |
| `cikti/sezon-1.md` | Bütün sezon tek dosyada, düz yazı |
| `plan.py` | Hikâye planı: il, başlık, ürünler, tutarlar, cliffhanger'lar |
| `flow/BIBLE.md` | Sahne yazım kuralları |
| `flow/karakterler.py` | Sabit karakter tarifleri |
| `flow/sahne_001_010.py`, `flow/sahne_011_020.py` | 160 sahne |
| `flow/aciklama.py` | Instagram açıklamaları |
| `flow/sayfa.html` | Ana sayfanın şablonu |
| `uret.py` | Denetler ve `index.html` ile `cikti/sezon-1.md`'yi üretir |

## Senaryoyu değiştirince

Python 3 kurulu olmalı. Bu klasörde:

```
python3 uret.py
```

Çıktıda `Bölüm: 20  Sahne: 160` ve `HATA: 0  UYARI: 0` görmelisin; ana sayfa ve sezon dosyası yenilenir.
