# -*- coding: utf-8 -*-
"""Sabit karakter tanımları. BU METİNLER SEZON BOYUNCA DEĞİŞMEZ.

Her karakter için:
  ad   : prompt'ta görünen isim
  yas  : yaş
  rol  : hikâyedeki rolü ve kişiliği (Türkçe)
  tr   : Türkçe görünüm özeti
  en   : Flow'a giden SABİT İngilizce görünüm tarifi (kıyafet hiç değişmez)
  ses  : Flow'a giden SABİT İngilizce ses tarifi
"""

STIL = ("Vertical 9:16 video, 15 seconds, one continuous shot, semi-realistic stylized 3D animation, "
        "Pixar-like proportions with realistic skin, fabric and stone textures, consistent character design, "
        "natural cinematic lighting exactly as described under TIME AND LIGHT. "
        "No subtitles, no captions, no on-screen text, no logos.")

K = {}


def kar(id, ad, yas, rol, tr, en, ses):
    K[id] = dict(id=id, ad=ad, yas=yas, rol=rol, tr=tr, en=en, ses=ses)


kar("kaan", "KAAN", 24,
    "Makine mühendisi, Eskişehirli. Aceleci, esprili, iyi kalpli; önce yapar sonra düşünür. Kamyoneti o kullanır.",
    "Uzun boylu, ince; buğday ten, dağınık kıvırcık koyu kahve saç, kirli sakal, gülünce çukurlaşan yanaklar. "
    "Hardal sarısı kapüşonlu sweatshirt, üstünde açık lacivert kot ceket, gri eşofman altı, eskimiş turuncu spor ayakkabı. "
    "Bileğinde kırmızı ip bileklik.",
    "KAAN, a 24-year-old Turkish man, tall and lanky, warm olive skin, messy curly dark-brown hair, light stubble, "
    "dimples when he smiles, lively dark eyes; wears a mustard-yellow hoodie under an open light-blue denim jacket, "
    "grey jogger pants, worn orange sneakers, and a thin red string bracelet on his right wrist",
    "young male voice, bright fast tenor, casual Eskişehir Turkish, joking and impatient")

kar("elif", "ELİF", 24,
    "İktisat mezunu, İzmirli. Hesaplı, soğukkanlı, iğneleyici dilli; kasa defterini o tutar. Kaan'ın üniversiteden arkadaşı.",
    "Orta boylu; açık buğday ten, düz siyah saç omuz hizasında kâküllü kesim, ince siyah çerçeveli dikdörtgen gözlük. "
    "Bordo balıkçı yaka kazak, üstünde deve tüyü uzun trençkot, siyah kumaş pantolon, beyaz deri spor ayakkabı. "
    "Elinde ya da kolunun altında yeşil kapaklı kasa defteri.",
    "ELİF, a 24-year-old Turkish woman, medium height, light olive skin, straight shoulder-length black hair with blunt bangs, "
    "thin black rectangular glasses, sharp attentive brown eyes; wears a burgundy turtleneck sweater under a long camel trench coat, "
    "black tailored trousers, white leather sneakers, and carries a green hardcover ledger notebook",
    "young female voice, clear calm alto, precise Izmir Turkish, dry and sarcastic")

kar("hamdi", "HAMDİ AMCA", 66,
    "Kaan'ın amcası, emekli TIR şoförü. Eski kamyonetini ve sermayeyi verir. Çoğunlukla telefonda; şakacı, bilge, sert ama şefkatli.",
    "İri yapılı; güneşten yanmış geniş yüz, gür beyaz bıyık, kısa kesilmiş kır saç, kalın kaşlar. "
    "Lacivert-yeşil ekose oduncu gömlek, kahverengi kumaş yelek, koyu kot pantolon, eski siyah bot. Göğüs cebinde katlanmış karayolları haritası.",
    "HAMDİ AMCA, a 66-year-old Turkish man, heavy-set, broad sun-tanned face, thick white mustache, short grey hair, bushy eyebrows; "
    "wears a navy-and-green plaid flannel shirt under a brown cloth vest, dark jeans, old black boots, a folded road map in his chest pocket",
    "elderly male voice, deep gravelly bass, slow Eskişehir Turkish, teasing and warm")

kar("nuri", "NURİ USTA", 60,
    "Eskişehirli oto tamircisi, Hamdi Amca'nın eski muavini. Az konuşur, elleri hızlıdır; her tamirde bir hayat dersi bırakır.",
    "Kısa boylu, sırım gibi; ince uzun yüz, kısa kırçıl sakal, kel başında lacivert örgü bere. "
    "Yağ lekeli gri iş tulumu, kolları dirseğe kadar sıvalı; göğüs cebinde tornavida, kulağının arkasında kurşun kalem.",
    "NURİ USTA, a 60-year-old Turkish man, short and wiry, long thin face, short salt-and-pepper beard, bald head under a navy knitted beanie; "
    "wears an oil-stained grey mechanic's coverall with sleeves rolled to the elbows, a screwdriver in the chest pocket, a pencil behind his ear",
    "older male voice, dry low baritone, few words, calm Eskişehir Turkish")

kar("zehra", "ZEHRA ABLA", 48,
    "Adanalı toptancı, sabun ve temizlik ürünleri deposu var. Dobra, sert ama adil; sahte sabunu ilk o fark eder, sonra gençlere sahip çıkar.",
    "Dolgun yapılı; yuvarlak yüz, keskin koyu gözler, ensede toplanmış dalgalı kızıla çalan kahve saç. "
    "Turuncu-kahve desenli ipek eşarp boynunda, koyu yeşil uzun hırka, siyah pantolon, rahat siyah ayakkabı. Boynunda ipe takılı okuma gözlüğü.",
    "ZEHRA ABLA, a 48-year-old Turkish woman, full-figured, round face, sharp dark eyes, wavy auburn-brown hair tied at the nape, "
    "an orange-and-brown patterned silk scarf around her neck, a long dark-green cardigan, black trousers, comfortable black shoes, "
    "reading glasses hanging on a cord around her neck",
    "middle-aged female voice, strong husky alto, blunt Adana-accented Turkish, motherly when it matters")

kar("tuncay", "TUNCAY", 36,
    "Rakip tüccar, 'Tuncay Ticaret' sahibi. Gösterişli, gülümseyerek tehdit eder; fiyat kırar, tuzak kurar. Sahte sabun işinin arkasındadır.",
    "Orta boylu, spor salonu yapılı; bronz ten, geriye jöleli siyah saç, ince çizgi sakal, beyaz dişli geniş gülüş. "
    "Siyah deri ceket, beyaz polo yaka tişört, koyu mavi dar kot, beyaz loafer; aynalı pilot gözlüğü, altın zincir kolye.",
    "TUNCAY, a 36-year-old Turkish man, medium height, gym-built, bronzed skin, slicked-back black hair with gel, thin line beard, "
    "a wide bright-white smile; wears a black leather jacket over a white polo shirt, dark-blue slim jeans, white loafers, "
    "mirrored aviator sunglasses and a thin gold chain necklace",
    "adult male voice, smooth confident baritone, flashy Istanbul Turkish, mocking")

ARAC = ("an old faded white 1990s pickup truck with a dented tailgate, a canvas cover over its cargo bed "
        "and a hand-painted orange stripe along its doors")
ARAC_TUNCAY = "a shiny new black pickup truck with chrome details"
