# -*- coding: utf-8 -*-
"""İki Diploma Bir Kasa · Sezon 1 planı (20 bölüm, 20 il).

BU DOSYA HİKÂYENİN TEK KAYNAĞIDIR. Sahneler buna uyar; sahne yazarken burayı DEĞİŞTİRME.

Her bölüm:
  il       : bölümün geçtiği il (hashtag'de boşluksuz yazılır)
  baslik   : bölüm başlığı
  konu     : açıklamadaki üçüncü hashtag (#Konu)
  hikaye   : bölümün olay örgüsü
  satilan  : bu bölümde satılan ürün (bir önceki bölümde alınan)
  alinan   : bu bölümde alınan ürün (bir sonraki bölümde satılır)
  mekan    : ilin gerçek ve tanınmış mekânı (en az bir sahnede geçer)
  yemek    : ilin gerçek yöresel yemeği (öğle sahnesinde yenir)
  bilgi    : izleyiciye verilecek gerçek bilgi
  yol, satis, masraf, alis : kasa olaylarının tutarı (₺). 0 = olay yok.
  ekstra   : [dict(i=sahne_indeksi, ad=etiket, tutar=±₺, tr=açıklama)]
             o sahnede para alışverişi ekranda görünür, etiketi "{ad}" ile yazılır.
  son      : bölümün cliffhanger'ı (sahne 8 bununla biter, sonraki bölümün sahne 1'i bunu çözer)

Kasa: kapanış = açılış - yol + satış - masraf - alış + ekstralar.
Bölüm 1'in açılışı 0'dır; her bölüm bir öncekinin kapanışıyla açılır.
"""

PLAN = {
    1: dict(
        il="Eskişehir", baslik="Diploma Var, İş Yok", konu="#Lületaşı",
        hikaye=("Makine mühendisi Kaan ile iktisatçı Elif aynı sabah yine iş başvurusundan ret alır. "
                "Kaan'ın amcası Hamdi Amca emekli TIR şoförüdür; eski kamyonetini ve 20.000 ₺ sermayeyi verir. "
                "Tek şartı var: kasa sıfıra düşerse kamyonet geri gelir. Odunpazarı'nda çibörek yerler, "
                "bir lületaşı ustasından ilk mallarını, lületaşı biblolarını alırlar."),
        satilan="yok", alinan="lületaşı biblo",
        mekan="Odunpazarı", yemek="çibörek",
        bilgi="Dünyada çıkarılan lületaşının neredeyse tamamı Eskişehir'den çıkar.",
        yol=0, satis=0, masraf=300, alis=6000,
        ekstra=[dict(i=1, ad="sermaye", tutar=20000, tr="Hamdi Amca'nın verdiği sermaye")],
        son="Gece yola çıkacakken kamyonet öksürüp susar, kaputun altından duman yükselir."),
    2: dict(
        il="Kütahya", baslik="Çini Gibi Kırılgan", konu="#Çini",
        hikaye=("Şafakta Hamdi Amca'nın eski dostu Nuri Usta radyatör hortumunu değiştirir, kamyonet yola çıkar. "
                "Kütahya'da lületaşı biblolarını bir hediyelik eşya dükkânına satarlar. Cimcik yerler, "
                "Kütahya Kalesi'ne çıkarlar. Bir çini atölyesinden el boyaması çini tabak alırlar. "
                "Kaan kolileri aceleyle yükler, Elif uyarır."),
        satilan="lületaşı biblo", alinan="çini tabak",
        mekan="Kütahya Kalesi", yemek="cimcik",
        bilgi="Kütahya, İznik ile birlikte Türk çiniciliğinin iki büyük merkezinden biridir.",
        yol=500, satis=11000, masraf=350, alis=10000, ekstra=[],
        son="Gece kamyonet taşlı yolda sarsılır, kasadaki koliden çatırtı gelir: bir çini kırılmıştır."),
    3: dict(
        il="Afyonkarahisar", baslik="Kırık Tabak, Tatlı Lokum", konu="#Lokum",
        hikaye=("Sabah koliyi açarlar: tek tabak kırık. Kaan şaka yapar, Elif zararı deftere yazar. "
                "Sağlam çinileri bir konak restorana satarlar. Sucuklu pide yerler, Afyon Kalesi'nin "
                "kara kayasına bakarlar. Bir lokumcudan kaymaklı lokum alırlar. Rakip tüccar Tuncay ilk kez görünür."),
        satilan="çini tabak", alinan="kaymaklı lokum",
        mekan="Afyon Kalesi", yemek="sucuklu pide",
        bilgi="Afyonkarahisar adındaki 'Karahisar', kalenin üzerinde durduğu kara volkanik kayadan gelir.",
        yol=600, satis=18500, masraf=400, alis=14000, ekstra=[],
        son="Parlak bir kamyonet yanlarına yanaşır; şoför Tuncay camı indirip 'Lokumu benden ucuza kimse satamaz' der."),
    4: dict(
        il="Uşak", baslik="Karun'un Hazinesi", konu="#KarunHazinesi",
        hikaye=("Uşak pazarında Tuncay lokumu yarı fiyatına satmaktadır. Elif pazarı bırakıp lokumu bir pastaneye "
                "satma fikrini bulur. Tarhana çorbası içerler, Uşak Arkeoloji Müzesi'nde Karun Hazinesi'ni görürler. "
                "Bir dokuma atölyesinden el dokuması kilim yastık alırlar."),
        satilan="kaymaklı lokum", alinan="kilim yastık",
        mekan="Uşak Arkeoloji Müzesi", yemek="tarhana çorbası",
        bilgi="Karun Hazinesi yurt dışına kaçırılmıştı; 1993'te Türkiye'ye geri getirildi ve bugün Uşak'ta sergileniyor.",
        yol=450, satis=25000, masraf=380, alis=20000, ekstra=[],
        son="Gece Hamdi Amca arar: 'Pamukkale'de bir tanıdığım var. Ama sakın Hamdi'nin yeğeniyim deme.'"),
    5: dict(
        il="Denizli", baslik="Beyaz Basamaklar", konu="#Pamukkale",
        hikaye=("Yolda Kaan amcasını arar: Hamdi Amca'nın o tanıdığa otuz yıllık bir tavla borcu vardır. "
                "Kilim yastıkları Pamukkale'deki pansiyoncu Rıfat'a satarlar; Rıfat kamyoneti tanıyıp güler. "
                "Denizli kebabı yerler, travertenlere yalınayak çıkarlar. Buldan'dan peştemal alırlar."),
        satilan="kilim yastık", alinan="Buldan peştemalı",
        mekan="Pamukkale", yemek="Denizli kebabı",
        bilgi="Pamukkale ve Hierapolis 1988'de UNESCO Dünya Mirası Listesi'ne girdi; travertenlere ayakkabıyla çıkılmaz.",
        yol=400, satis=35000, masraf=420, alis=28000, ekstra=[],
        son="Gece Kaan'ın travertende çektiği video patlar; yorumlarda bir hesap yazar: 'Bu ikisi dolandırıcı.' Hesap: tuncayticaret."),
    6: dict(
        il="Aydın", baslik="İncir Çekirdeği", konu="#İncir",
        hikaye=("Kaan yoruma kavgayla cevap vermek ister; Elif faturaların fotoğrafını paylaşır ve takipçiler onlardan yana çıkar. "
                "Peştemalları Kuşadası'nda bir plaj dükkânına satarlar. Çöp şiş yerler, Afrodisias antik kentini gezerler. "
                "Germencik'te bir üreticiden kuru incir alırlar."),
        satilan="Buldan peştemalı", alinan="kuru incir",
        mekan="Afrodisias", yemek="çöp şiş",
        bilgi="Afrodisias, adını Afrodit'ten alır ve 2017'de UNESCO Dünya Mirası Listesi'ne girdi.",
        yol=350, satis=48000, masraf=400, alis=38000, ekstra=[],
        son="Gece Kaan amcasını arar; telefonu bir hemşire açar: 'Hamdi Bey şu an serviste.'"),
    7: dict(
        il="Muğla", baslik="Çam Balı", konu="#ÇamBalı",
        hikaye=("Sabah Hamdi Amca telefonda güler: sadece tansiyonudur, taburcu olmaktadır. 'Ben ölmem, kamyonet ölür.' "
                "İnciri Bodrum'da bir kahvaltı salonuna satarlar. Çökertme kebabı yerler, Bodrum Kalesi'ni gezerler. "
                "Marmaris'te bir arıcıdan çam balı alırlar."),
        satilan="kuru incir", alinan="çam balı",
        mekan="Bodrum Kalesi", yemek="çökertme kebabı",
        bilgi="Dünyadaki çam balının büyük bölümü Muğla'da, özellikle Marmaris çevresinde üretilir.",
        yol=500, satis=64000, masraf=600, alis=50000, ekstra=[],
        son="Gece limanda Tuncay kamyonetin yanına gelir: 'Antalya'da bal fiyatını yarıya indireceğim. Kolay gelsin.'"),
    8: dict(
        il="Antalya", baslik="Kaleiçi Pazarlığı", konu="#Kaleiçi",
        hikaye=("Elif bir plan yapar: balı pazara değil, butik otellerin kahvaltısına satacaklar. Plan tutar, Tuncay'ın indirimi işe yaramaz. "
                "Tahinli piyaz yerler, Hadrian Kapısı'ndan Kaleiçi'ne girerler. Finike'den portakal alırlar."),
        satilan="çam balı", alinan="Finike portakalı",
        mekan="Hadrian Kapısı", yemek="tahinli piyaz",
        bilgi="Hadrian Kapısı, MS 130'da Roma İmparatoru Hadrianus'un Antalya ziyareti anısına yapıldı.",
        yol=600, satis=85000, masraf=500, alis=65000, ekstra=[],
        son="Gece kamyonetin camında bir not: 'Isparta'da büyük iş var. Büyük para. T.'"),
    9: dict(
        il="Isparta", baslik="Gülün Dikeni", konu="#Gül",
        hikaye=("Elif notu buruşturup atar; Kaan, Elif görmeden notu yerden alıp cebine koyar. "
                "Portakalları bir meyve suyu dükkânına satarlar. Fırın kebabı yerler, Eğirdir Gölü'nde Yeşilada'ya yürürler. "
                "Bir gül kooperatifinden gül suyu alırlar."),
        satilan="Finike portakalı", alinan="gül suyu",
        mekan="Eğirdir Gölü", yemek="fırın kebabı",
        bilgi="Bir kilo gül yağı için yaklaşık üç-dört ton gül yaprağı gerekir; Isparta bu üretimin dünyadaki merkezlerindendir.",
        yol=300, satis=110000, masraf=450, alis=85000, ekstra=[],
        son="Gece Elif, Kaan'ın ceketinden düşen buruşuk notu bulur."),
    10: dict(
        il="Burdur", baslik="Salda'nın Rengi", konu="#SaldaGölü",
        hikaye=("Elif sabah Kaan'la yüzleşir; Kaan notu kendisi yırtar. Söz verirler: büyük alım ikisinin onayıyla yapılacak. "
                "Gül suyunu bir aktara satarlar. Burdur şiş köftesi yerler, Salda Gölü'ne giderler. "
                "Bir ceviz ezmesi imalathanesinden ceviz ezmesi alırlar."),
        satilan="gül suyu", alinan="ceviz ezmesi",
        mekan="Salda Gölü", yemek="Burdur şiş köftesi",
        bilgi="NASA, Mars'taki Jezero Krateri'ne benzediği için Salda Gölü'nün kıyısını inceledi.",
        yol=350, satis=140000, masraf=400, alis=100000, ekstra=[],
        son="Gece Tuncay arar, bu kez Kaan açar ve hoparlöre verir: 'Hatay'dan defne sabunu, piyasanın yarı fiyatına. Kaparo yarın Konya'da.'"),
    11: dict(
        il="Konya", baslik="Kaparo", konu="#Mevlana",
        hikaye=("Sabah tartışırlar: Kaan heyecanlıdır, Elif 'Tuncay neden bize iyilik yapsın?' der. Kaan, Tuncay'ın sadece numara verdiğini söyler. "
                "Ceviz ezmesini bir kuruyemişçiye satarlar. Mevlana Müzesi'ni gezerler, etli ekmek yerler. "
                "Aracı Sedat'ın getirdiği numune sabunu Elif test eder: hakikidir. Sille'den seramik kupa alırlar. "
                "Akşam ikisinin onayıyla Sedat'a kaparo verilir."),
        satilan="ceviz ezmesi", alinan="Sille seramik kupa",
        mekan="Mevlana Müzesi", yemek="etli ekmek",
        bilgi="Mevlana Müzesi'nin yeşil kubbesine Kubbe-i Hadra, yani Yeşil Kubbe denir.",
        yol=400, satis=165000, masraf=350, alis=40000,
        ekstra=[dict(i=6, ad="kaparo", tutar=-100000, tr="Defne sabunu için aracı Sedat'a verilen kaparo")],
        son="Gece Elif makbuzdaki imzaya bakar: Tuncay'ın kartvizitindeki imzaya çok benziyor."),
    12: dict(
        il="Hatay", baslik="Defne Kokusu", konu="#DefneSabunu",
        hikaye=("Sabah imzaları karşılaştırırlar; Kaan 'benzer imza çok' der. Elif şart koşar: mal açılmadan para yok. "
                "Sille kupalarını Antakya'da bir kafeye satarlar. Hatay Arkeoloji Müzesi'nde mozaikleri görürler, tepsi kebabı yerler. "
                "Yaşlı bir sabun ustası hakiki defne sabununun nasıl anlaşıldığını anlatır, Kaan acele eder. "
                "Sedat'ın deposunda üstteki kolileri açarlar, hepsi hakiki görünür; Sedat depoyu kapatmakta acele ettirir, "
                "kalan parayı öderler ve defne sabunu kolilerini yüklerler."),
        satilan="Sille seramik kupa", alinan="defne sabunu",
        mekan="Hatay Arkeoloji Müzesi", yemek="tepsi kebabı",
        bilgi="Hatay Arkeoloji Müzesi, dünyanın en zengin Roma dönemi mozaik koleksiyonlarından birine sahiptir.",
        yol=900, satis=70000, masraf=450, alis=220000, ekstra=[],
        son="Gece Elif alttaki koliden bir sabunu ikiye keser: içi bembeyaz, ağır bir parfüm kokusu yayılır."),
    13: dict(
        il="Adana", baslik="Batış", konu="#Taşköprü",
        hikaye=("Şafakta benzinlikte bütün kolileri açarlar: üst sıra dışında hepsi sahte. Sedat'ın numarası kullanılmıyor. "
                "Adana'da alıcı Zehra Abla sabunu keser: 'Bu defne değil kızım.' Kaan Taşköprü'de yıkılır, Elif onu bulur. "
                "Bir porsiyon Adana kebabını iki çatalla yerler. Hamdi Amca telefonda 'Kasa daha sıfıra düşmedi' der. "
                "Zehra Abla sabunları dürüstçe sıradan sabun diye bir oto yıkamacıya kilo hesabı sattırır. Gece Elif kasayı sayar: "
                "'İkimiz batırdık.' Bu bölümde mal alınmaz."),
        satilan="defne sabunu", alinan="yok",
        mekan="Taşköprü", yemek="Adana kebabı",
        bilgi="Adana'daki Taşköprü yaklaşık 1900 yıllık bir Roma köprüsüdür ve bugün hâlâ yayalar tarafından kullanılır.",
        yol=300, satis=40000, masraf=200, alis=0, ekstra=[],
        son="Gece Zehra Abla bir fotoğraf yollar: Sedat'ın deposunun kira sözleşmesi, kiracı Tuncay Ticaret."),
    14: dict(
        il="Mersin", baslik="Gündelik", konu="#Limon",
        hikaye=("Kaan Tuncay'a gitmek ister; Elif 'Kavga değil dilekçe' der, kanıtları dosyalar. Satacak malları yoktur. "
                "Zehra Abla'nın ayarladığı bir limon paketleme tesisinde yarım gün çalışırlar, gündeliklerini öğlen alırlar. "
                "Tantuni yerler, Kızkalesi'ne bakarlar. Gündelikle birlikte küçük bir parti Mersin limonu alırlar."),
        satilan="yok", alinan="Mersin limonu",
        mekan="Kızkalesi", yemek="tantuni",
        bilgi="Kızkalesi, kıyıdan yaklaşık 200 metre açıkta, denizin içindeki küçük bir adaya kurulmuş bir Orta Çağ kalesidir.",
        yol=250, satis=0, masraf=200, alis=40000,
        ekstra=[dict(i=2, ad="gundelik", tutar=2400, tr="Limon paketleme tesisinde yarım günlük iki kişilik gündelik")],
        son="Gece Toros yolunda arkadan bir araç selektör yapar ve yanlarına yanaşır: Tuncay'ın kamyoneti."),
    15: dict(
        il="Kayseri", baslik="Sabır Mayası", konu="#Mantı",
        hikaye=("Tuncay camdan 'Sabun nasıldı?' diye bağırıp geçer. Kaan peşine düşmek ister; Elif plakanın fotoğrafını çeker ve onu durdurur. "
                "Limonları Kayseri'de bir lokantaya satarlar. Erciyes'e bakarlar, mantı yerler. "
                "Bir pastırmacıdan küçük bir parti pastırma alırlar."),
        satilan="Mersin limonu", alinan="pastırma",
        mekan="Erciyes Dağı", yemek="Kayseri mantısı",
        bilgi="Erciyes Dağı 3917 metreyle İç Anadolu'nun en yüksek dağıdır.",
        yol=400, satis=72000, masraf=300, alis=70000, ekstra=[],
        son="Gece kasa defterinin astarından Hamdi Amca'nın el yazısıyla bir zarf düşer: 'İlk büyük batışta açın.'"),
    16: dict(
        il="Nevşehir", baslik="Yerin Altındaki Şehir", konu="#Kapadokya",
        hikaye=("Şafakta balonların altında zarfı açarlar: içinde para yoktur; 1987'de yanan TIR'ının önünde genç Hamdi'nin fotoğrafı "
                "ve bir not vardır: 'Ertesi gün yine yola çıktım.' Pastırmayı Göreme'de bir otele satarlar. "
                "Derinkuyu Yeraltı Şehri'ne inerler, testi kebabı yerler. Avanos'tan çömlek alırlar."),
        satilan="pastırma", alinan="Avanos çömleği",
        mekan="Derinkuyu Yeraltı Şehri", yemek="testi kebabı",
        bilgi="Derinkuyu Yeraltı Şehri yaklaşık 85 metre derinliğe iner ve binlerce kişiyi barındırabilecek kadar büyüktür.",
        yol=300, satis=130000, masraf=350, alis=110000, ekstra=[],
        son="Gece Göreme'de Tuncay'ın kamyonetini görürler; kasasında 'Hakiki Hatay Defne Sabunu' yazılı, aynı koliler."),
    17: dict(
        il="Kırşehir", baslik="Bozkırın Sesi", konu="#NeşetErtaş",
        hikaye=("Sabah Elif fotoğrafları Zehra Abla'ya yollar; Zehra Abla 'Kanıt topla, savcılığa beraber gideriz' der. "
                "Çömlekleri bir hediyelik eşya dükkânına satarlar. Cacabey Medresesi'ni gezerler, çullama yerler. "
                "Bir bağlama atölyesinde Neşet Ertaş türküsü dinlerler. Kaman'dan ceviz alırlar."),
        satilan="Avanos çömleği", alinan="Kaman cevizi",
        mekan="Cacabey Medresesi", yemek="çullama",
        bilgi="Cacabey Medresesi 1272'de gökbilim eğitimi için kurulmuş, Anadolu'nun ilk gözlemevlerinden biridir.",
        yol=300, satis=200000, masraf=300, alis=160000, ekstra=[],
        son="Gece Zehra Abla arar: 'Sedat yakalandı. İfadesinde bir isim verdi. Yarın Ankara'dasınız.'"),
    18: dict(
        il="Ankara", baslik="Başkentte İfade", konu="#Anıtkabir",
        hikaye=("Yolda Zehra Abla ismi söyler: Tuncay. Cevizi Ulus'ta bir kuruyemişçiye satarlar. Anıtkabir'i ziyaret ederler, Ankara tava yerler. "
                "Adliyede Zehra Abla'yla buluşup ifade verirler. Beypazarı kurusu alırlar. Adliye çıkışında Tuncay bekler: "
                "şikâyeti geri çekerlerse parayı ödeyecektir."),
        satilan="Kaman cevizi", alinan="Beypazarı kurusu",
        mekan="Anıtkabir", yemek="Ankara tava",
        bilgi="Ankara, 13 Ekim 1923'te Türkiye'nin başkenti oldu.",
        yol=350, satis=290000, masraf=400, alis=200000, ekstra=[],
        son="Tuncay kalın bir zarf uzatır: 'İçinde paranızın iki katı var.' Kaan elini zarfa uzatır."),
    19: dict(
        il="Bolu", baslik="Abant Sisi", konu="#Abant",
        hikaye=("Sabah ortaya çıkar: Kaan zarfı alıp doğrudan savcılığa teslim etmiştir; rüşvet teklifi tutanağa geçer. "
                "Beypazarı kurusunu bir yol üstü kafeye satarlar. Abant Gölü'ne giderler, Mengen pilavı yerler. "
                "Eskişehir'den gelen Nuri Usta kamyonetin frenini onarır, parça parasını alır. Bolu dağlarından ıhlamur alırlar."),
        satilan="Beypazarı kurusu", alinan="ıhlamur",
        mekan="Abant Gölü", yemek="Mengen pilavı",
        bilgi="Bolu'nun Mengen ilçesi yüzyıllardır aşçılarıyla ünlüdür; her yıl Aşçılar Festivali düzenlenir.",
        yol=400, satis=360000, masraf=400, alis=150000,
        ekstra=[dict(i=4, ad="parca", tutar=-1200, tr="Nuri Usta'nın taktığı fren balatası")],
        son="Gece Elif'e İstanbul'daki bir bankadan e-posta gelir: 'İş teklifimiz ektedir.'"),
    20: dict(
        il="Sakarya", baslik="Kasa Sayımı", konu="#Sapanca",
        hikaye=("Şafakta Elif teklifi Kaan'a söyler; Kaan şakayla karşılar ama kırılır. Ihlamuru Sapanca'da bir kafeye satarlar. "
                "Justinianus Köprüsü'nü görürler, ıslama köfte yerler. Zehra Abla telefonda savcılığın Tuncay hakkında dava açtığını söyler. "
                "Sakarya fındığı alırlar. Hamdi Amca ve Nuri Usta Sapanca'ya gelir, sezon sonu kasası sayılır."),
        satilan="ıhlamur", alinan="Sakarya fındığı",
        mekan="Justinianus Köprüsü", yemek="ıslama köfte",
        bilgi="Sakarya'daki Justinianus Köprüsü yaklaşık 1500 yıl önce, 6. yüzyılda yapıldı.",
        yol=450, satis=270000, masraf=450, alis=133000, ekstra=[],
        son="Elif telefonu kulağına götürür: 'Alo, insan kaynakları mı? Kararımı verdim...' Ekran kararır."),
}

ETIKETLER = ("yol", "satis", "masraf", "alis")


def kasa_hesap():
    """Her bölüm için açılış ve kapanış kasasını hesaplar."""
    sonuc = {}
    kasa = 0
    for no in sorted(PLAN):
        p = PLAN[no]
        acilis = kasa
        kasa = acilis - p["yol"] + p["satis"] - p["masraf"] - p["alis"] + sum(e["tutar"] for e in p["ekstra"])
        sonuc[no] = dict(acilis=acilis, kapanis=kasa)
    return sonuc
