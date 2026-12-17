# İki Diploma Bir Kasa · Sezon 1

İki yeni mezun, bir eski kamyonet, tek kasa. 20 il, 20 bölüm, 160 sahne.

## Açmak için

**`index.html` dosyasına çift tıkla.** Sayfa, dedemin-defteri sayfasıyla aynı kalıptadır:

- **Karakterler:** Flow için 10 madde, kontrol listesi, prompt kuruluşu, Kaan ve Elif'in SABİT karakter kartı
  prompt'ları (önce bunları üret, her sahneye malzeme olarak ekle), yan karakterler.
- **Takvim:** 20 bölümün ili, konusu, havası, saatleri ve kasası.
- **Kasa aracı:** kendi rakamınla kasa videosu prompt'u.
- **Bölüm 1–10, Bölüm 11–20:** her bölümün kapak prompt'u, açıklaması, kasa defteri ve 8 sahnesi.
  Her sahnede Flow prompt'u, "Yeniden dene" (sade) prompt'u, kurgu notu ve kasa videosu prompt'u var.
  "Üretildi" kutuları tarayıcıda saklanır.
- **Profil:** Instagram ve TikTok kullanıcı adı, profil adı, biyografiler, profil fotoğrafı tarifi.

Sahne 15 saniye, bölüm 8 sahne (2 dakika). Kasa klibi de 15 saniyedir: sahneyle aynı uzunlukta, başına hizala.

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
| `flow/karakterler.py` | Sabit karakter tarifleri ve Kaan/Elif karakter kartı prompt'ları |
| `flow/sahne_001_010.py`, `flow/sahne_011_020.py` | 160 sahne |
| `flow/aciklama.py` | Instagram açıklamaları |
| `flow/sablon.html` | Ana sayfanın şablonu (dedemin-defteri kalıbı) |
| `flow/kapak.py` | Kapak fotoğrafı stili |
| `kasa/kasa-motor.js` | Kasa videosu prompt motoru |
| `uret.py` | Denetler ve `index.html` ile `cikti/sezon-1.md`'yi üretir |

## Senaryoyu değiştirince

Python 3 kurulu olmalı. Bu klasörde:

```
python3 uret.py
```

Çıktıda `Bölüm: 20  Sahne: 160` ve `HATA: 0  UYARI: 0` görmelisin; ana sayfa ve sezon dosyası yenilenir.
