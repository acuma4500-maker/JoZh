# İki Diploma Bir Kasa: sahne yazım defteri

İki yeni mezun, bir eski kamyonet, tek kasa. Kaan (makine mühendisi) ile Elif (iktisatçı) iş bulamaz;
Hamdi Amca'nın verdiği kamyonet ve 20.000 ₺ sermayeyle il il ticaret yaparak 81 ili dolaşırlar.
Sezon 1 = 20 bölüm = 20 il. Her bölüm bir gün.

Yeni bir bölüm yazmadan önce bu dosyayı, `plan.py`'yi ve `flow/karakterler.py`'yi oku.
`plan.py` ve `karakterler.py` sahne yazarken DEĞİŞMEZ.

## Biçim

- Bir bölüm **tam 8 sahne**. Her sahne **15 saniyelik tek çekim**, bölüm toplam **2 dakika**.
- Sahne: `S("SS:DD evre", yer, [karakterler], Türkçe özet, İngilizce tek eylem, [replikler], kamera)`.
- Evreler: şafak, sabah, öğle, ikindi, gün batımı, akşam, gece, iç-gündüz, iç-gece.
- Saatler bölüm içinde hep artar.
- Kamera: her sahnede **tek hareket**: dolly-in, pan, tracking, static ya da over-the-shoulder.
- Bir sahnede en çok **2 konuşan**, en çok **3 görünen** karakter. Arka plan sade; kalabalık yok.

## Replik

- Sahne başına en çok 2 konuşma, toplam en çok **28 kelime**. Türkçe; tonu İngilizce yazılır:
  `("elif", "Replik.", "dry, amused")`.
- Telefondaki kişi `~hamdi` diye yazılır: sesi duyulur, kendisi görünmez. Konuşan herkes `kim` listesinde olur.
- Repliklerde **rakam yazılmaz**. Para geçen yerde etiket kullanılır: `"{satis} lira"`, `"{alis} lira"`,
  `"{kapanis} lira"`. Etiket sesli okunurken yazıya çevrilir ("dokuz bin beş yüz lira").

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
- **Elif**: hesaplı, iğneleyici; az konuşur, rakamla vurur. Sevgisini kasa defterine yazdığı notlarla gösterir.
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
