# -*- coding: utf-8 -*-
"""Instagram video açıklamaları.

Metinde hashtag yok. Tam 4 hashtag: "#İkiDiplomaBirKasa", "#<İl>", "#<Konu>" (plan.py "konu"), "#81İl".
Metin "Kasa: {kasa}" ile biter; {kasa} bölümün kapanış kasasıyla değiştirilir.
"""

ACIKLAMA = {
    1: ("İki diploma, elli beş ret e-postası, sıfır iş. 🎓\n\n"
        "Hamdi Amca eski kamyonetini ve sermayeyi verdi, tek şartla: kasa sıfıra düşerse kamyonet geri gelir. "
        "Odunpazarı'nda ilk malımızı aldık: lületaşı. Dünyadaki lületaşının neredeyse tamamı Eskişehir'den çıkıyor, biliyor muydun?\n\n"
        "Ama daha yola çıkmadan kaputtan duman yükseldi... 💨\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Eskişehir", "#Lületaşı", "#81İl"]),
    2: ("Nuri Usta şafakta kamyoneti ayağa kaldırdı, biz de Kütahya'ya vardık. 🔧\n\n"
        "Kütahya, İznik'le birlikte çiniciliğin iki büyük merkezinden biri. Kaan fırçayı eline aldı, sonuç: mavi bir leke. "
        "Gece yolda kasadan gelen o çatırtıyı ise hiç sormayın...\n\n"
        "Sence kaç tabak kırıldı? 👇\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Kütahya", "#Çini", "#81İl"]),
    3: ("Bir tabak kırıldı, zarar deftere yazıldı. Elif affetmez. 📒\n\n"
        "Afyonkarahisar adındaki 'Karahisar', kalenin oturduğu kara volkanik kayadan geliyor. Kaymaklı lokumu aldık, "
        "ama gece yanımıza parlak bir kamyonet yanaştı: 'Lokumu benden ucuza kimse satamaz.'\n\n"
        "Rakibimizle tanışın. 😏\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Afyonkarahisar", "#Lokum", "#81İl"]),
    4: ("Tuncay pazarda lokumu yarı fiyatına satıyordu. Elif pazarı bıraktı, pastaneye gitti. 🧠\n\n"
        "Uşak'ta Karun Hazinesi'ni gördük: yurt dışına kaçırılmış, 1993'te geri getirilmiş. "
        "Gece Hamdi Amca aradı: 'Pamukkale'de bir tanıdığım var. Ama sakın yeğenim olduğunu söyleme.' Neden acaba?\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Uşak", "#KarunHazinesi", "#81İl"]),
    5: ("Otuz yıllık bir tavla borcu ortaya çıktı. 🎲\n\n"
        "Pamukkale 1988'den beri UNESCO listesinde ve travertenlere ayakkabıyla çıkılmıyor. Yalınayak yürüdük, video çektik, video patladı. "
        "Ama yorumlarda biri bize dolandırıcı dedi. Hesabın adı tanıdık geldi mi?\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Denizli", "#Pamukkale", "#81İl"]),
    6: ("Kaan yoruma kavgayla cevap vermek istedi. Elif ise sadece faturaları paylaştı. 🧾\n\n"
        "Dürüst esnaf dürüst esnafı buldu, peştemallar bir sabahta satıldı. Afrodisias adını Afrodit'ten alıyor, "
        "Germencik'te kuru incir aldık. Kasa sermayenin neredeyse iki katına çıktı. Müjdeyi vermek için Hamdi Amca'yı aradık ama telefonu bir hemşire açtı...\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Aydın", "#İncir", "#81İl"]),
    7: ("'Ben ölmem oğlum, kamyonet ölür.' Hamdi Amca iyi, biz yola devam! ❤️\n\n"
        "Bodrum Kalesi'nde batık gemileri gördük, Marmaris'te arıların arasına girdik. Dünyadaki çam balının büyük kısmı Muğla'dan çıkıyor. "
        "Ama limanda Tuncay yine çıktı karşımıza: Antalya'da bal fiyatını yarıya indirecekmiş.\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Muğla", "#ÇamBalı", "#81İl"]),
    8: ("Tuncay pazarda fiyat kırdı, biz otellerin kahvaltı masasına oturduk. 🍯\n\n"
        "Hadrian Kapısı MS 130'da bir imparatorun ziyareti için yapılmış. Antalya'da piyaz tahinli olur, unutmayın! "
        "Gece camda bir not bulduk: 'Isparta'da büyük iş var. Büyük para. T.'\n\n"
        "Sizce açalım mı bu kapıyı? 🚪\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Antalya", "#Kaleiçi", "#81İl"]),
    9: ("Elif notu çöpe attı. Kaan çöpten aldı. 😶\n\n"
        "Isparta'da öğrendik: bir kilo gül yağı için üç-dört ton gül yaprağı gerekiyor. Bütün gün Kaan'ın aklı başka yerdeydi. "
        "Gece ceketinden düşen buruşuk kâğıdı Elif buldu.\n\n"
        "Sen olsan ne derdin?\n\n"
        "Kasa: {kasa}",
        ["#İkiDiplomaBirKasa", "#Isparta", "#Gül", "#81İl"]),
    10: ("Kaan notu kendi eliyle yırttı. Yeni kural: büyük alımı ikimiz onaylarız. 🤝\n\n"
         "Salda Gölü'nün beyaz kumunda barıştık. NASA burayı Mars'taki Jezero Krateri'ne benzediği için incelemiş! "
         "Kasa sermayenin altı katını geçti. Ama gece telefon çaldı: 'Hatay'dan defne sabunu, piyasanın yarı fiyatına.'\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Burdur", "#SaldaGölü", "#81İl"]),
    11: ("Numuneyi Elif kendi eliyle kesti: içi yeşil, kokusu temiz. Hakiki. 🌿\n\n"
         "Mevlana Müzesi'nin yeşil kubbesine Kubbe-i Hadra deniyor. Etli ekmeği metresiyle yedik, Sille'den kupa aldık. "
         "Akşam ikimiz de onay verdik ve kaparoyu ödedik. Gece Elif makbuzdaki imzaya baktı: çok tanıdık bir imza...\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Konya", "#Mevlana", "#81İl"]),
    12: ("'Mal açılmadan para yok' dedik. Üstteki kolileri açtık. Alttakileri açmaya vakit kalmadı. ⏳\n\n"
         "Hatay Arkeoloji Müzesi dünyanın en zengin mozaik koleksiyonlarından birine sahip. Yaşlı sabun ustası bir şey anlatacaktı ama dinlemedik. "
         "Gece Elif bir sabunu ikiye kesti...\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Hatay", "#DefneSabunu", "#81İl"]),
    13: ("Bu bölümü çekmek bizim için de zordu. 💔\n\n"
         "Kolilerin hepsi sahte çıktı. Taşköprü 1900 yıldır ayakta, biz bir sabunla yıkıldık. Bir porsiyon kebabı iki çatalla yedik. "
         "Sabunları defne olmadığını söyleyerek oto yıkamacıya kiloyla sattık. 'İkimiz batırdık.'\n\n"
         "Ama gece gelen fotoğrafta bir isim vardı.\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Adana", "#Taşköprü", "#81İl"]),
    14: ("Satacak malımız yoktu. Biz de limon paketledik. 🍋\n\n"
         "Yarım günlük gündelik, hayatımızın en temiz parası oldu. Kızkalesi kıyıdan iki yüz metre açıkta, yüzyıllardır dalgaların ortasında ayakta. "
         "Zehra Abla'nın kuralı: küçük al, çok sat. Gece Toros yolunda arkamızdan bir araç selektör yaptı...\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Mersin", "#Limon", "#81İl"]),
    15: ("'Sabun nasıldı gençler?' Kovalamadık. Plakanın fotoğrafını çektik. 📸\n\n"
         "Erciyes 3917 metreyle İç Anadolu'nun en yüksek dağı. Kayseri mantısında bir kaşığa kırk mantı sığmalıymış, Kaan saydı. "
         "Gece defterin astarından Hamdi Amca'nın yazısıyla bir zarf çıktı: 'İlk büyük batışta açın.'\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Kayseri", "#Mantı", "#81İl"]),
    16: ("Zarfın içinde para yoktu. Yanmış bir TIR'ın önünde genç Hamdi Amca vardı. 🎈\n\n"
         "'Ertesi gün yine yola çıktım.' Derinkuyu Yeraltı Şehri yaklaşık 85 metre derinliğe iniyor; dipte bile şehir kurulabiliyormuş. "
         "Avanos'ta dört elle bir çömlek yaptık. Ama gece Göreme'de tanıdık koliler gördük.\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Nevşehir", "#Kapadokya", "#81İl"]),
    17: ("Bozkırın sesi Neşet Ertaş'ın memleketindeyiz. 🎶\n\n"
         "Cacabey Medresesi 1272'de gökbilim için kurulmuş, Anadolu'nun ilk gözlemevlerinden. Bir bağlama ustası çaldı, Kaan ağladı. "
         "Kanıt dosyası artık bütün sabunlardan ağır. Gece Zehra Abla aradı: Sedat yakalandı ve bir isim verdi.\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Kırşehir", "#NeşetErtaş", "#81İl"]),
    18: ("Başkentte ifade günü. ⚖️\n\n"
         "Ankara 13 Ekim 1923'te başkent oldu. Anıtkabir'de sessizce yürüdük, adliyede her kuruşun belgesini verdik. "
         "Çıkışta Tuncay bekliyordu, elinde kalın bir zarf: 'İçinde paranızın iki katı var.' Kaan elini uzattı...\n\n"
         "Sen olsan alır mıydın?\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Ankara", "#Anıtkabir", "#81İl"]),
    19: ("Kaan zarfı aldı. Doğruca savcılığa götürmek için. 📄\n\n"
         "Abant'ta haftalardır ilk kez nefes aldık. Bolu'nun Mengen ilçesi yüzyıllardır aşçılarıyla ünlü, her yıl Aşçılar Festivali yapılıyor. "
         "Nuri Usta frenleri yaptı, işçilik almadı. Gece Elif'e İstanbul'dan bir e-posta geldi: 'İş teklifimiz ektedir.'\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Bolu", "#Abant", "#81İl"]),
    20: ("Sezon finali. Yirmi il, bir kamyonet, tek kasa. 🛻\n\n"
         "Justinianus Köprüsü 1500 yıldır iki yakayı bağlıyor. Savcılık Tuncay hakkında dava açtı, Hamdi Amca kamyoneti geri almadı. "
         "Yirmi bin liraya girdik, yarım milyonla çıktık. Ve Elif telefonu kulağına götürdü: 'Kararımı verdim...'\n\n"
         "Sence ne dedi? Sezon 2'de görüşürüz. 👇\n\n"
         "Kasa: {kasa}",
         ["#İkiDiplomaBirKasa", "#Sakarya", "#Sapanca", "#81İl"]),
}
