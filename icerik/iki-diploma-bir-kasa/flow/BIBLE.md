# İki Diploma Bir Kasa: sahne yazım defteri

İki yeni mezun, bir eski kamyonet, tek kasa. Kaan (makine mühendisi) ile Elif (iktisatçı) iş bulamaz;
Hamdi Amca'nın verdiği kamyonet ve 20.000 ₺ sermayeyle il il ticaret yaparak 81 ili dolaşırlar.
Sezon 1 = 20 bölüm = 20 il. Her bölüm bir gün.

Yeni bir bölüm yazmadan önce bu dosyayı, `plan.py`'yi ve `flow/karakterler.py`'yi oku.
`plan.py` ve `karakterler.py` sahne yazarken DEĞİŞMEZ.

## Sabit karakterler (DEĞİŞMEZ)

- **Kaan, 23**: 178 cm, ince atletik; kısa dalgalı koyu kahve saç, hafif sakal, iri kahverengi gözler, açık zeytin ten.
  Zeytin yeşili bomber ceket, düz beyaz tişört, mavi kot, beyaz spor ayakkabı, küçük sırt çantası.
- **Elif, 22**: 165 cm; yüksek at kuyruğu uzun dalgalı koyu kahve saç, ince yuvarlak gözlük, kahverengi gözler, açık ten.
  Vişne kırmızısı hırka, krem tişört, siyah bol paça pantolon, krem spor ayakkabı; elinde hep küçük kahverengi defter ve kalem.
- Karakter kartı (reference sheet) prompt'ları `flow/karakterler.py`'de `KAAN_REF` ve `ELIF_REF`: kelimesi bile değişmez.
  Önce bu kartlar Flow'da görsel olarak üretilir, her sahneye malzeme (Ingredients) olarak eklenir.
- Sahne metinlerinde bu kıyafetler dışında bir şey yazılmaz (ceket çıkarılmaz, başka giysi giyilmez).

## Prompt kalıbı

Her sahne prompt'u `uret.py` tarafından şu başlıklarla kurulur:
VISUAL STYLE, CHARACTER CONSISTENCY, SETTING, CAMERA MOVEMENT, CHARACTER ACTION, TURKISH DIALOGUE,
VOICE AND LIP SYNC, SOUND DESIGN, LIGHTING, SCENE CONTINUITY, NEGATIVE PROMPT.
Görünüm canlı ve gerçekçi sinematik 3D'dir: gerçek insan oranları, doğal ten, gözler, nefes ve mimik; karikatür,
büyük kafa, plastik ten yasak. Her sahneye bir de "Yeniden dene" (sade) prompt'u üretilir: en çok 2 karakter,
sabit kamera, ilk replik.
Kapak prompt'u (`flow/kapak.py`) "BÖLÜM n" ile bölüm başlığını kapağın üst ortasına büyük harfle yazdırır
(TITLE AND TYPOGRAPHY). Kasa videosu prompt'u sayfada `kasa/kasa-motor.js` ile üretilir (15 sn, siyah zemin,
üstte tam ortada sayaç). Yer-saat yazısı ve KASA yazısı sahne prompt'una girmez, kurguda eklenir.

## Biçim

- Bir bölüm **tam 8 sahne**. Her sahne **15 saniyelik tek çekim**, bölüm toplam **2 dakika**.
- Sahne: `S("SS:DD evre", yer, [karakterler], Türkçe özet, İngilizce tek eylem, [replikler], kamera)`.
  İsteğe bağlı: `h=` sahne havası, `et=` kurguda yazılacak yer adı, `kurgu=` ek kurgu notu, `basit=` sade prompt eylemi.
- Bölüm havası: `EP(..., hava="bulutlu")` (açık, ılık, bulutlu, yağmur, kar, tipi, sis, rüzgar). Varsayılan açık.
- Evreler: şafak, sabah, öğle, ikindi, gün batımı, akşam, gece, iç-gündüz, iç-gece.
- Saatler bölüm içinde hep artar.
- Kamera: her sahnede **tek hareket**: dolly-in, pan, tracking, static ya da over-the-shoulder.
- Bir sahnede en çok **2 konuşan**, en çok **3 görünen** karakter. Arka plan sade; kalabalık yok.

## Replik

- 15 saniyelik sahne konuşmayla dolar: sahne başına **3-4 replik**, en çok **2 konuşan**, toplam **26-40 kelime**
  (doğal Türkçe konuşmada yaklaşık 13 saniye). Aynı kişi üst üste konuşmaz. Türkçe; tonu İngilizce yazılır:
  `("elif", "Replik.", "dry, amused")`.
- Sahnenin ilk repliği bir önceki sahneden devam eder (yeni yere gelindiğini, zamanın geçtiğini hissettirir),
  son repliği bir sonraki sahneye kapı açar ("Önce yemek.", "Yarın Kütahya!"). Böylece sahne geçişleri kopmaz.
- Telefondaki kişi `~hamdi` diye yazılır: sesi duyulur, kendisi görünmez. Konuşan herkes `kim` listesinde olur.
- Repliklerde **rakam yazılmaz**. Para geçen yerde etiket kullanılır: `"{satis} lira"`, `"{alis} lira"`,
  `"{kapanis} lira"`. Etiket sesli okunurken yazıya çevrilir ("dokuz bin beş yüz lira").

## Sahne geçişleri

- Prompt'taki SCENE CONTINUITY her sahnenin nasıl açılıp kapanacağını söyler: aynı mekânda önceki sahnenin bittiği
  yerden devam, yeni mekânda net bir açılış karesi; her sahne son replikten sonra 1 saniyelik sakin bir karede biter.
- Kurgu notu geçişi tarif eder: aynı mekânda düz kesme ve önceki klibin son karesinden başlatma; yeni mekânda yer-saat
  yazısı, ses köprüsü ve kısa çapraz geçiş.

## Kasa

- Tutarlar `plan.py`'dedir. `tr` içinde `"{satis} ₺"`, `en` içinde `"{satis} Turkish lira"` yazılır.
- Varsayılan ritim:

| Sahne | İndeks | Olay |
|---|---|---|
| 1 | 0 | yol (y): önceki cliffhanger çözülür, yola çıkılır |
| 2 | 1 | satış (s): önceki ilden gelen mal |
| 3 | 2 | ilin tanınmış mekânı, gerçek bilgi |
| 4 | 3 | öğle yemeği masrafı (m): yöresel yemek |
| 5 | 4 | serbest |
| 6 | 5 | alış (a) |
| 7 | 6 | serbest |
| 8 | 7 | cliffhanger (`plan.py` "son") |

- Hikâye gerektirirse `EP(..., kasa=dict(...))` ile indeks değişir. Tutar 0 ise olay yok.
- `plan.py`'deki `ekstra` olaylar (sermaye, kaparo, gündelik, parça) kendi sahne indeksinde ekranda görünür:
  para el değiştirir, `tr`'de `"{kaparo} ₺"`, `en`'de `"{kaparo} Turkish lira"` geçer.

## Her bölümde

- İlin **gerçek ve tanınmış bir mekânı**, **gerçek bir yöresel yemeği** ve izleyiciye verilen **gerçek bir bilgi**.
- Stereotip ve aşağılayıcı espri yok. Esnaf ve halk saygıyla, sıcak anlatılır. Dolandırıcılar yerli halk değil,
  Tuncay'ın adamlarıdır.
- Konuklar `misafir` sözlüğünde: `(TÜRKÇE AD, sabit İngilizce görünüm, kısa İngilizce ses)`.
- Yerler sözlüğünde İngilizce tarif net ve sade.
- `kapak=(yer, [karakterler], İngilizce kompozisyon, Türkçe kısa açıklama)`.

## Karakter tonu

- **Kaan**: aceleci, esprili; kötü anda bile şaka yapar, sonra pişman olur.
- **Elif**: hesaplı, iğneleyici; az konuşur, rakamla vurur. Sevgisini küçük kahverengi defterine yazdığı notlarla gösterir.
- **Hamdi Amca**: çoğunlukla telefonda (`~hamdi`). TIR şoförlüğünden kalma yol hikâyeleri, sert şefkat.
- **Nuri Usta**: az konuşur, tamir eder, tek cümlelik ders verir. B2 ve B19-20'de görünür.
- **Zehra Abla**: Adanalı toptancı. B13'te sahte sabunu ortaya çıkarır, sonra gençlere sahip çıkar.
- **Tuncay**: rakip. B3'te görünür, B11-13'teki sahte sabun tuzağının arkasındadır, B18'de rüşvet teklif eder.

## Sezon yayı

- B1-B10: kuruluş, ilk kârlar, Tuncay'ın fiyat kırması ve sosyal medya karalaması, güven sınavı (not).
- B11-B13: sahte defne sabunu. Kaparo (B11), büyük alış (B12), batış (B13). Duygusal dibi B13: kasa erir,
  ikisi de kendini suçlar, "İkimiz batırdık."
- B14-B17: gündelikle yeniden ayağa kalkış, Hamdi Amca'nın zarfı, kanıt toplama.
- B18-B20: ifade, rüşvet reddi, sezon sonu kasa sayımı, Elif'in iş teklifi.
