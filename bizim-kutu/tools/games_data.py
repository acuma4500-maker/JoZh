# Bizim Kutu 2.0 oyun verisi üreticisi -> js/games/pair-data.js
# Kullanım: python3 tools/games_data.py
import json, re, unicodedata

WHO_MORE = """
uyuyor|geç kalır|çikolata yer|kıskanır|dizi izler|telefonla oynar|şarkı söyler|dans eder|güler|ağlar duygusal filmlerde
özler|alınganlık yapar|romantiktir|inatçıdır|sabırlıdır|alışveriş yapar|yemek yapar|dağınıktır|düzenlidir|plan yapar
sürpriz yapar|hediye alır|mesaj atar|sesli mesaj gönderir|fotoğraf çeker|selfie çeker|kahve içer|çay içer|tatlı yer|acı sever
erken kalkar|gece kuşudur|spor yapar|kitap okur|oyun oynar|kahkaha atar|şaka yapar|trip atar|barışmak için ilk adımı atar|özür diler
sarılmayı sever|öpücük ister|kafa dinlemek ister|konuşkandır|sessizdir|meraklıdır|korkaktır|cesurdur|maceracıdır|evde kalmayı sever
dışarı çıkmayı sever|yolculuğu sever|kaybolur yol bulmada|eşyalarını kaybeder|unutkandır|doğum günlerini hatırlar|tarihleri hatırlar|hayal kurar|endişelenir|stres yapar
sakinleştirir|dinler|nasihat verir|gülümsetir|şımarıktır|naz yapar|tatlı dillidir|kibar konuşur|sinirlenir|çabuk affeder
yemekte seçicidir|aç kalınca huysuzlanır|uykusuz kalınca huysuzlanır|üşür|sıcaktan şikâyet eder|hasta olunca nazlanır|ilaç içmeyi unutur|sağlıklı beslenir|fast food sever|gece atıştırır
para biriktirir|para harcar|indirim kovalar|marka meraklısıdır|aynanın karşısında vakit geçirir|hazırlanırken geç kalır|kıyafet değiştirir|parfüm sıkar|saçıyla uğraşır|ayakkabı sever
hayvanları sever|bitkilere bakar|temizlik yapar|bulaşık yıkar|çamaşırı katlar|yatağı toplar|eşyaları yerine koyar|ev işlerinden kaçar|tamir işlerinde iyidir|teknolojiden anlar
şarkı sözlerini bilir|film replikleri ezberler|dizi spoiler verir|uyurken konuşur|horlar|yorgan çalar|alarmı erteler|kahvaltıyı sever|tatile hazırlanırken heyecanlanır|valizi son dakika toplar
"""

WOULD_YOU = """
Deniz kenarında tatil|Dağ evinde tatil
Sabah kahvaltısı|Gece atıştırmalığı
Film gecesi evde|Sinemada film
Kedi|Köpek
Yaz|Kış
İlkbahar|Sonbahar
Çay|Kahve
Pizza|Hamburger
Tatlı|Tuzlu
Kitap|Film
Uçakla seyahat|Trenle seyahat
Kamp|Lüks otel
Sürpriz parti|Baş başa akşam yemeği
Mektup|Sesli mesaj
Gün doğumu|Gün batımı
Yağmurda yürüyüş|Karda yürüyüş
Şehir merkezinde ev|Sakin bir köyde ev
Romantik komedi|Korku filmi
Lunapark|Müze
Dans etmek|Şarkı söylemek
Ev yemeği|Restoran
Erken kalkmak|Geç yatmak
Plaj voleybolu|Bisiklet turu
Piknik|Kafe
Balkon keyfi|Bahçe keyfi
Ateş başında sohbet|Yıldızları izlemek
Konser|Tiyatro
Karaoke|Bowling
Masa oyunu|Video oyunu
Çikolata|Dondurma
Sıcak çikolata|Limonata
Kahvaltıda simit|Kahvaltıda menemen
Uzun bir mektup|Kısa ama sık mesajlar
Hep geçmişi hatırlamak|Hep geleceği görmek
Uçabilmek|Görünmez olabilmek
Zihin okuyabilmek|Zamanda yolculuk
Her gün sürpriz|Her ay büyük sürpriz
Sabah sporu|Akşam yürüyüşü
Kalabalık arkadaş grubu|Birkaç yakın dost
Yeni bir şehir keşfetmek|Sevdiğimiz yere tekrar gitmek
Yolculukta müzik|Yolculukta sohbet
Fotoğraf albümü|Video günlüğü
Doğum gününde parti|Doğum gününde gezi
El yapımı hediye|Alınmış hediye
Sarılmak|Öpücük
Battaniye altında film|Gece yarısı yürüyüş
Telefonla uzun konuşma|Görüntülü kısa konuşma
Sıcak bir yer|Serin bir yer
Deniz|Havuz
Ada tatili|Yurt dışı şehir turu
Bir yıl boyunca tatlı yememek|Bir yıl boyunca kahve içmemek
Her şeyi planlamak|Anı yaşamak
Hep doğruyu söylemek|Hiç soru sorulmamak
Kahkaha atarken çekilmiş fotoğraf|Poz verilmiş fotoğraf
Ünlü olmak|Zengin olmak
Çok akıllı olmak|Çok mutlu olmak
Kendi işini kurmak|Sevdiğin bir şirkette çalışmak
Kırmızı|Mavi
Pembe|Mor
Gül|Papatya
Yıldız|Ay
Sabah yağmuru|Gece yağmuru
Kar tatili|Yaz tatili
Arabada şarkı söylemek|Arabada dertleşmek
Evi birlikte boyamak|Mobilyayı birlikte kurmak
Yemek yapmak|Bulaşık yıkamak
Ütü yapmak|Toz almak
Bir günlüğüne çocuk olmak|Bir günlüğüne yaşlı olmak
Tek bir şarkıyı sonsuza kadar dinlemek|Hiç müzik dinlememek
Tek bir yemeği sonsuza kadar yemek|Her gün farklı ama sevmediğin yemekler
Sahilde bisiklet|Ormanda yürüyüş
Sabah kahvesi balkonda|Akşam çayı bahçede
Gizli bir yetenek|Gizli bir hazine
Rüyalarını kontrol etmek|Hiç kâbus görmemek
Bir hayvanla konuşabilmek|Tüm dilleri konuşabilmek
Işınlanma|Zamanı durdurma
Kafede kitap|Parkta müzik
Sürpriz yolculuk|Planlı yolculuk
Gün boyu pijama|Gün boyu şık kıyafet
Hediye almak|Hediye vermek
Mum ışığında yemek|Yıldızlar altında piknik
Sabah öpücüğü|İyi geceler öpücüğü
Romantik şarkı|Neşeli şarkı
Aşk mektubu yazmak|Aşk şiiri okumak
Sınırsız yolculuk|Hayalindeki ev
Aynı gün iki kere gün batımı|Bir gün boyunca hiç gece olmaması
Kayak|Sörf
Dağa tırmanmak|Dalış yapmak
Balon turu|Tekne turu
Açık büfe kahvaltı|Yatakta kahvaltı
Ev partisi|Dışarıda kutlama
Eski fotoğraflara bakmak|Yeni fotoğraflar çekmek
Bir anıyı yeniden yaşamak|Yeni bir anı biriktirmek
Komik film|Duygusal film
Bilim kurgu|Fantastik
Belgesel|Yarışma programı
Fal kahvesi|Tarot
Sabah koşusu|Yoga
Kitapçı gezmek|Pazar gezmek
Antika dükkânı|Teknoloji mağazası
Sokak lezzetleri|Şık restoran
Kumsalda uyumak|Hamakta uyumak
Uzun saç|Kısa saç
Gözlük|Lens
Sabah duşu|Akşam duşu
Nostaljik şarkılar|Yeni çıkan şarkılar
Kar topu savaşı|Su savaşı
Lunaparkta dönme dolap|Lunaparkta hız treni
Yemek tarifi denemek|Hazır yemek söylemek
Bir gün telefonsuz|Bir gün internetsiz
Sesli kitap|Podcast
El ele yürümek|Kol kola yürümek
Gizemli bir hediye kutusu|İstediğin bir hediye
Haftada bir randevu gecesi|Ayda bir hafta sonu kaçamağı
Doğada çadır|Karavan
Pazar sabahı uzun uyku|Pazar sabahı erken kahvaltı
"""

GUESS_ME = """
Mutlu olduğumda en çok ne yaparım?|Şarkı söylerim|Dans ederim|Herkese anlatırım|Sessizce gülümserim
Stresliyken ilk ne yaparım?|Müzik dinlerim|Yürüyüşe çıkarım|Uyurum|Biriyle konuşurum
Hangi zamanı daha çok severim?|Sabah|Öğle|Akşam|Gece
Tatilde ilk tercihim?|Deniz|Dağ|Şehir turu|Evde dinlenmek
En çok hangi tatlıyı severim?|Çikolatalı|Sütlü|Şerbetli|Meyveli
Bir hafta sonunu nasıl geçirmek isterim?|Evde dinlenerek|Gezerek|Arkadaşlarla|Yeni bir şey öğrenerek
Hangi film türü bana daha yakın?|Romantik|Komedi|Gerilim|Bilim kurgu
Kızgınken ne yaparım?|Susarım|Hemen konuşurum|Biraz yalnız kalırım|Bir şeyle uğraşırım
Hediye olarak en çok neye sevinirim?|El yapımı bir şey|Çiçek|Deneyim (gezi, konser)|Kullanabileceğim bir eşya
Sabah kalkınca ilk ne yaparım?|Telefona bakarım|Su içerim|Biraz daha uyurum|Kahve/çay yaparım
En sevdiğim içecek hangisi?|Çay|Kahve|Meyve suyu|Soda/limonata
Hangi hayvan bana daha çok benzer?|Kedi|Köpek|Kuş|Panda
En çok hangi mevsimi severim?|İlkbahar|Yaz|Sonbahar|Kış
Yeni bir yere gidince ilk ne yaparım?|Fotoğraf çekerim|Yemek yerim|Etrafı keşfederim|Dinlenirim
Hangi renk bana daha yakın?|Pembe/kırmızı|Mavi/yeşil|Siyah/beyaz|Sarı/turuncu
Bir sürprize nasıl tepki veririm?|Çığlık atarım|Ağlarım|Gülerim|Utanırım
Hangi süper gücü isterdim?|Uçmak|Görünmezlik|Zihin okumak|Zamanda yolculuk
Arkadaş ortamında nasılımdır?|Ortamı neşelendiririm|Dinleyiciyimdir|Organize ederim|Duruma göre değişir
En çok hangi işten kaçarım?|Bulaşık|Çamaşır|Toz almak|Alışveriş
Bir kitap/film beni ne zaman ağlatır?|Ayrılık sahnelerinde|Hayvanlarla ilgili sahnelerde|Mutlu sonlarda|Neredeyse hiç
Hangi yemek kokusu beni mutlu eder?|Fırından ekmek|Kahve|Mangal|Kek
Telefonumda en çok ne yaparım?|Mesajlaşırım|Video izlerim|Müzik dinlerim|Oyun oynarım
Hangi tür müzik bana daha yakın?|Pop|Rock|Türkü/Arabesk|Yabancı/elektronik
Bir tartışmadan sonra nasıl barışmak isterim?|Sarılarak|Konuşarak|Küçük bir sürprizle|Şakayla
En çok hangi iltifat hoşuma gider?|Güzelsin/yakışıklısın|Çok akıllısın|Çok iyi kalplisin|Çok komiksin
Hayalimdeki ev nasıldır?|Deniz kenarında|Ormanın içinde|Şehrin merkezinde|Bahçeli bir köy evi
Uyumadan önce ne yaparım?|Telefona bakarım|Kitap okurum|Dizi izlerim|Hemen uyurum
Hangi aktivite beni daha çok mutlu eder?|Yemek yapmak|Yürüyüş|Alışveriş|Film izlemek
Hasta olunca ne isterim?|Çorba|İlgi ve şefkat|Yalnız kalmak|Uyumak
İlk buluşmada en çok neye dikkat ederim?|Gözlere|Gülüşe|Konuşmaya|Tarza
Kahvaltıda vazgeçemediğim şey?|Peynir|Yumurta|Zeytin|Tatlı bir şey
Bir gün kendime ne alırım?|Kıyafet|Kitap|Teknolojik alet|Yiyecek/tatlı
Kalabalıkta nasıl hissederim?|Enerjik|Yorgun|Heyecanlı|Fark etmez
En çok hangi saatlerde enerjik olurum?|Sabah erken|Öğleden sonra|Akşam|Gece yarısı
Bir tatil fotoğrafında ben genelde?|Poz veririm|Fotoğrafı çekerim|Doğal yakalanırım|Kaçarım
Beni en kolay ne güldürür?|Komik videolar|Esprili sözler|Saçma durumlar|Gıdıklanmak
En sevdiğim randevu hangisi?|Evde film|Akşam yemeği|Doğa yürüyüşü|Sürpriz bir etkinlik
Hangi konuda daha çok konuşmayı severim?|Gelecek planları|Geçmiş anılar|Günlük olaylar|Hayaller
Para biriktirince ne yapmak isterim?|Seyahat|Ev eşyası|Yatırım|Hediye almak
Bir süre ayrı kalınca en çok neyi özlerim?|Sesini|Sarılmayı|Gülüşünü|Beraber yemek yemeyi
Sevgimi en çok nasıl gösteririm?|Sözlerle|Dokunarak|Hediyelerle|Bir şeyler yaparak
En çok neyden korkarım?|Böceklerden|Yükseklikten|Karanlıktan|Yalnız kalmaktan
Hafta içi akşamları ne yaparım?|Dizi izlerim|Telefonla konuşurum|Erkenden uyurum|Bir şeyler okurum
Bir yetenek kazanabilsem hangisi olurdu?|Enstrüman çalmak|Resim yapmak|Yeni bir dil|Dans
Hangi oyun tarzı bana uyar?|Strateji|Hız ve refleks|Bilgi yarışması|Şans oyunları
Yağmurlu günde ne yaparım?|Evde kalırım|Yağmurda yürürüm|Pencereden izlerim|Uyurum
Doğum günümde ne isterim?|Kalabalık kutlama|Baş başa kutlama|Sürpriz|Sade bir gün
Hangi şehirde yaşamak isterdim?|İstanbul|Ege'de bir kasaba|Yurt dışında bir şehir|Doğduğum şehir
"""

WORDS_DRAW = """
kalp çiçek ev güneş ay yıldız bulut yağmur şemsiye kedi köpek balık kuş ağaç elma armut çilek pasta dondurma kahve
çay bardak fincan kitap kalem saat telefon gözlük araba bisiklet uçak gemi tren otobüs anahtar kapı pencere masa sandalye
yatak yastık lamba mum hediye balon gitar piyano müzik dans deniz dağ nehir köprü kale çadır ateş kar kardan adam
şapka eldiven ayakkabı elbise kravat yüzük taç kelebek arı tavşan ayı aslan zürafa fil penguen kaplumbağa yılan örümcek
pizza hamburger simit çorba ekmek peynir yumurta muz karpuz üzüm havuç mantar kek kurabiye çikolata limon portakal
fotoğraf makinesi televizyon bilgisayar uçurtma salıncak kaydırak top şemsiye bavul harita pusula çapa deniz feneri
roket gezegen uzaylı robot hayalet ejderha deniz kızı prenses şövalye sihirbaz korsan hazine sandığı
sevgililer günü düğün pasta öpücük sarılmak el ele gün batımı piknik sinema lunapark dönme dolap
"""

def norm(s):
    s = s.strip().lower().replace('i̇', 'i')
    return re.sub(r'\s+', ' ', s)

def main():
    who = [w.strip() for line in WHO_MORE.strip().splitlines() for w in line.split('|') if w.strip()]
    would = [tuple(x.strip() for x in line.split('|')) for line in WOULD_YOU.strip().splitlines() if line.strip()]
    guess = []
    for line in GUESS_ME.strip().splitlines():
        q, *opts = [x.strip() for x in line.split('|')]
        assert len(opts) == 4, line
        guess.append({'q': q, 'o': opts})
    # Çok kelimeli çizim kelimeleri: "fotoğraf makinesi" gibi ifadeler bölünmesin
    phrases = ['fotoğraf makinesi', 'kardan adam', 'deniz feneri', 'hazine sandığı', 'deniz kızı', 'sevgililer günü', 'el ele', 'gün batımı', 'dönme dolap']
    flat = WORDS_DRAW.replace('\n', ' ')
    for p in phrases: flat = flat.replace(p, p.replace(' ', '_'))
    draw = sorted({w.replace('_', ' ') for w in flat.split()})
    assert len(who) >= 100, len(who)
    assert len(would) >= 100, len(would)
    assert all(len(x) == 2 for x in would)
    for name, arr in (('who', [norm(x) for x in who]), ('would', [norm(a + '|' + b) for a, b in would]), ('guess', [norm(g['q']) for g in guess])):
        dup = {x for x in arr if arr.count(x) > 1}
        assert not dup, (name, dup)
    out = ('// OTOMATİK ÜRETİLDİ: python3 tools/games_data.py — elle düzenlemeyin.\n'
           f'export const WHO_MORE = {json.dumps(who, ensure_ascii=False)};\n'
           f'export const WOULD_YOU = {json.dumps([list(x) for x in would], ensure_ascii=False)};\n'
           f'export const GUESS_ME = {json.dumps(guess, ensure_ascii=False)};\n'
           f'export const DRAW_WORDS = {json.dumps(draw, ensure_ascii=False)};\n')
    open('js/games/pair-data.js', 'w', encoding='utf-8').write(out)
    print(len(who), len(would), len(guess), len(draw))

main()
