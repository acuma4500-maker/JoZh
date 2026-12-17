# -*- coding: utf-8 -*-
"""Sabit karakter tanımları. BU METİNLER SEZON BOYUNCA DEĞİŞMEZ.

Her karakter için:
  ad   : prompt'ta görünen isim
  yas  : yaş
  rol  : hikâyedeki rolü ve kişiliği (Türkçe)
  tr   : Türkçe görünüm özeti
  en   : Flow'a giden SABİT İngilizce görünüm tarifi (kıyafet hiç değişmez)
  ilk  : ilk göründüğü bölüm
  ana  : ana karakter mi (Kaan, Elif)
  ref  : ana karakterler için SABİT karakter kartı prompt'u
  ses  : Flow'a giden SABİT İngilizce ses tarifi
"""

STIL = ("Vertical 9:16 video, 15 seconds, one continuous shot. High-end cinematic 3D animated film look with "
        "lifelike, realistic human proportions (not cartoon, not caricature): natural skin with pores and subtle color "
        "variation, realistic eyes with moisture and reflections, individual hair strands, real fabric folds and textures, "
        "photorealistic environment and props, shallow cinematic depth of field, natural film color grading. "
        "The characters feel like real living people: they breathe, blink naturally and show subtle micro-expressions. "
        "No subtitles, no captions, no on-screen text, no logos.")

K = {}


def kar(id, ad, yas, ilk, rol, tr, en, ses, ana=True, ref=""):
    K[id] = dict(id=id, ad=ad, yas=yas, ilk=ilk, rol=rol, tr=tr, en=en, ses=ses, ana=ana, ref=ref)


# ---------------------------------------------------------------------------
# ANA KARAKTERLER — karakter kartı (reference sheet) SABİTTİR, kelimesi bile
# değişmez. Flow'da önce bu kartlarla "Ingredients" görseli üretilir, sonra
# her sahne prompt'u aynı "en" tarifini taşır.
# ---------------------------------------------------------------------------
KAAN_REF = ("Character reference sheet of an original 3D animated character, stylized animated movie style, soft warm lighting. "
            "KAAN, 23-year-old Turkish young man, 178 cm, slim athletic build, short wavy dark brown hair, light stubble, "
            "big expressive brown eyes, light olive skin. Outfit: olive green bomber jacket, plain white t-shirt, blue jeans, "
            "white sneakers, small backpack. Layout: large face close-up, full body turnaround (front, side, back), "
            "row of facial expressions (smile, laughing, surprised, panic, excited, regretful, confident), "
            "row of poses (handshake bargaining, holding a product up, scratching head, talking on phone, counting money), "
            "close-up details (eyes, hair, jacket, sneakers), color palette swatches. Clean light background, consistent design.")

ELIF_REF = ("Character reference sheet of an original 3D animated character, stylized animated movie style, soft warm lighting. "
            "ELIF, 22-year-old Turkish young woman, 165 cm, proportional build, long wavy dark brown hair in a high ponytail, "
            "thin round glasses, expressive brown eyes, light skin. Outfit: cherry red cardigan, cream t-shirt, "
            "black wide-leg trousers, cream sneakers, always holding a small brown notebook and pen. Layout: large face close-up, "
            "full body turnaround (front, side, back), row of facial expressions (smile, flat stare, raised eyebrow, disappointed, "
            "mildly angry, tired, proud), row of poses (writing in notebook, arms crossed, facepalm, looking at calculator, pointing), "
            "close-up details (eyes, glasses, hair, cardigan, notebook, sneakers), color palette swatches. "
            "Clean light background, consistent design.")

kar("kaan", "KAAN", 23, "Bölüm 1 · Eskişehir",
    "Makine mühendisi, Eskişehirli. Aceleci, esprili, iyi kalpli; önce yapar sonra düşünür. Kamyoneti o kullanır.",
    "178 cm, ince atletik yapı; açık zeytin ten, kısa dalgalı koyu kahve saç, hafif sakal, iri ifadeli kahverengi gözler. "
    "Zeytin yeşili bomber ceket, düz beyaz tişört, mavi kot pantolon, beyaz spor ayakkabı, sırtında küçük sırt çantası.",
    "KAAN, a 23-year-old Turkish young man, 178 cm, slim athletic build, short wavy dark brown hair, light stubble, "
    "big expressive brown eyes, light olive skin; wears an olive green bomber jacket, a plain white t-shirt, blue jeans, "
    "white sneakers and a small backpack",
    "real young Turkish man's voice, sounds 23, warm natural tenor, native fluent standard Turkish with clear pronunciation, quick playful delivery with natural laughs in his voice, never cartoonish or squeaky",
    ref=KAAN_REF)

kar("elif", "ELİF", 22, "Bölüm 1 · Eskişehir",
    "İktisat mezunu, İzmirli. Hesaplı, soğukkanlı, iğneleyici dilli; kasayı küçük kahverengi defterine o yazar. Kaan'ın üniversiteden arkadaşı.",
    "165 cm, orantılı yapı; açık ten, yüksek at kuyruğu toplanmış uzun dalgalı koyu kahve saç, ince yuvarlak gözlük, ifadeli kahverengi gözler. "
    "Vişne kırmızısı hırka, krem tişört, siyah bol paça pantolon, krem spor ayakkabı. Elinde her zaman küçük kahverengi defter ve kalem.",
    "ELIF, a 22-year-old Turkish young woman, 165 cm, proportional build, long wavy dark brown hair in a high ponytail, "
    "thin round glasses, expressive brown eyes, light skin; wears a cherry red cardigan, a cream t-shirt, black wide-leg trousers "
    "and cream sneakers, always holding a small brown notebook and pen",
    "real young Turkish woman's voice, sounds 22, clear warm mid-range voice, native fluent standard Turkish with clear pronunciation, calm measured delivery with a dry, understated sarcasm, never shrill or cartoonish",
    ref=ELIF_REF)

kar("hamdi", "HAMDİ AMCA", 66, "Bölüm 1 · Eskişehir (çoğunlukla telefon)",
    "Kaan'ın amcası, emekli TIR şoförü. Eski kamyonetini ve sermayeyi verir. Çoğunlukla telefonda; şakacı, bilge, sert ama şefkatli.",
    "İri yapılı; güneşten yanmış geniş yüz, gür beyaz bıyık, kısa kesilmiş kır saç, kalın kaşlar. "
    "Lacivert-yeşil ekose oduncu gömlek, kahverengi kumaş yelek, koyu kot pantolon, eski siyah bot. Göğüs cebinde katlanmış karayolları haritası.",
    "HAMDİ AMCA, a 66-year-old Turkish man, heavy-set, broad sun-tanned face, thick white mustache, short grey hair, bushy eyebrows; "
    "wears a navy-and-green plaid flannel shirt under a brown cloth vest, dark jeans, old black boots, a folded road map in his chest pocket",
    "real elderly Turkish man's voice, sounds 66, deep slightly gravelly natural voice, native Turkish with a light Central Anatolian warmth, slow, teasing and fatherly")

kar("nuri", "NURİ USTA", 60, "Bölüm 2 · Kütahya",
    "Eskişehirli oto tamircisi, Hamdi Amca'nın eski muavini. Az konuşur, elleri hızlıdır; her tamirde bir hayat dersi bırakır.",
    "Kısa boylu, sırım gibi; ince uzun yüz, kısa kırçıl sakal, kel başında lacivert örgü bere. "
    "Yağ lekeli gri iş tulumu, kolları dirseğe kadar sıvalı; göğüs cebinde tornavida, kulağının arkasında kurşun kalem.",
    "NURİ USTA, a 60-year-old Turkish man, short and wiry, long thin face, short salt-and-pepper beard, bald head under a navy knitted beanie; "
    "wears an oil-stained grey mechanic's coverall with sleeves rolled to the elbows, a screwdriver in the chest pocket, a pencil behind his ear",
    "real older Turkish man's voice, sounds 60, low calm baritone, native Turkish, few words, dry and unhurried")

kar("zehra", "ZEHRA ABLA", 48, "Bölüm 13 · Adana",
    "Adanalı toptancı, sabun ve temizlik ürünleri deposu var. Dobra, sert ama adil; sahte sabunu ilk o fark eder, sonra gençlere sahip çıkar.",
    "Dolgun yapılı; yuvarlak yüz, keskin koyu gözler, ensede toplanmış dalgalı kızıla çalan kahve saç. "
    "Turuncu-kahve desenli ipek eşarp boynunda, koyu yeşil uzun hırka, siyah pantolon, rahat siyah ayakkabı. Boynunda ipe takılı okuma gözlüğü.",
    "ZEHRA ABLA, a 48-year-old Turkish woman, full-figured, round face, sharp dark eyes, wavy auburn-brown hair tied at the nape, "
    "an orange-and-brown patterned silk scarf around her neck, a long dark-green cardigan, black trousers, comfortable black shoes, "
    "reading glasses hanging on a cord around her neck",
    "real middle-aged Turkish woman's voice, sounds 48, strong slightly husky alto, native Turkish with a light natural Adana accent, blunt but motherly")

kar("tuncay", "TUNCAY", 36, "Bölüm 3 · Afyonkarahisar",
    "Rakip tüccar, 'Tuncay Ticaret' sahibi. Gösterişli, gülümseyerek tehdit eder; fiyat kırar, tuzak kurar. Sahte sabun işinin arkasındadır.",
    "Orta boylu, spor salonu yapılı; bronz ten, geriye jöleli siyah saç, ince çizgi sakal, beyaz dişli geniş gülüş. "
    "Siyah deri ceket, beyaz polo yaka tişört, koyu mavi dar kot, beyaz loafer; aynalı pilot gözlüğü, altın zincir kolye.",
    "TUNCAY, a 36-year-old Turkish man, medium height, gym-built, bronzed skin, slicked-back black hair with gel, thin line beard, "
    "a wide bright-white smile; wears a black leather jacket over a white polo shirt, dark-blue slim jeans, white loafers, "
    "mirrored aviator sunglasses and a thin gold chain necklace",
    "real Turkish man's voice, sounds 36, smooth confident baritone, native fluent Istanbul Turkish, relaxed and quietly mocking")

ARAC = ("an old faded white 1990s pickup truck with a dented tailgate, a canvas cover over its cargo bed "
        "and a hand-painted orange stripe along its doors")
ARAC_TUNCAY = "a shiny new black pickup truck with chrome details"
