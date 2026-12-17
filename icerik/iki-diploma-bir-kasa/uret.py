# -*- coding: utf-8 -*-
"""İki Diploma Bir Kasa: sahneleri denetler ve Flow prompt'larını üretir.

Kullanım: python3 icerik/iki-diploma-bir-kasa/uret.py

Denetler (BIBLE.md): 8 sahne, artan saat, evre, tek kamera hareketi, replik sınırları, rakamsız replik,
karakter sayıları, kasa olaylarının doğru sahnede görünmesi, plan.py ile uyum, açıklama hashtag'leri.
HATA varsa çıkış kodu 1 olur. UYARI'lar da düzeltilmelidir.
Prompt kalıbı dedemin-defteri/flow/build.py ile aynıdır (STIL, CHARACTERS, LOCATION, TIME AND LIGHT, BACKGROUND,
ACTION, CAMERA, DIALOGUE, PHYSICS, AUDIO, AVOID) ve her sahne için bir "Yeniden dene" (sade) prompt'u üretilir.
Çıktı: cikti/sezon-1.md ve index.html (flow/sablon.html + kasa/kasa-motor.js; çift tıklayınca açılır:
Karakterler, Takvim, Kasa aracı, Bölüm 1–10, Bölüm 11–20, Profil).
"""
import glob
import importlib
import os
import re
import sys

KOK = os.path.dirname(os.path.abspath(__file__))
FLOW = os.path.join(KOK, "flow")
sys.path.insert(0, FLOW)
sys.path.insert(0, KOK)
sys.dont_write_bytecode = True

import ortak  # noqa: E402
from karakterler import ARAC, ARAC_TUNCAY, K, STIL  # noqa: E402
from kapak import KAPAK_SON, KAPAK_STIL, KAPAK_TIPO  # noqa: E402
from plan import PLAN, kasa_hesap  # noqa: E402

for yol in sorted(glob.glob(os.path.join(FLOW, "sahne_*.py"))):
    importlib.import_module(os.path.splitext(os.path.basename(yol))[0])
from aciklama import ACIKLAMA  # noqa: E402

EPS = ortak.EPS
HATALAR, UYARILAR = [], []


def hata(yer, mesaj):
    HATALAR.append("HATA   %s: %s" % (yer, mesaj))


def uyari(yer, mesaj):
    UYARILAR.append("UYARI  %s: %s" % (yer, mesaj))


# ------------------------------------------------------------------ sayılar
BIRLER = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"]
ONLAR = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"]


def _uc(n):
    y, o, b = n // 100, (n // 10) % 10, n % 10
    p = []
    if y:
        p.append("yüz" if y == 1 else BIRLER[y] + " yüz")
    if o:
        p.append(ONLAR[o])
    if b:
        p.append(BIRLER[b])
    return " ".join(p)


def yazi(n):
    n = abs(int(n))
    if n == 0:
        return "sıfır"
    milyon, bin_, kalan = n // 1000000, (n // 1000) % 1000, n % 1000
    p = []
    if milyon:
        p.append(_uc(milyon) + " milyon")
    if bin_:
        p.append("bin" if bin_ == 1 else _uc(bin_) + " bin")
    if kalan:
        p.append(_uc(kalan))
    return " ".join(p)


def nokta(n):
    return "{:,}".format(abs(int(n))).replace(",", ".")


def virgul(n):
    return "{:,}".format(abs(int(n)))


def kucuk(s):
    return s.replace("İ", "i").replace("I", "ı").lower()


def buyuk(s):
    return s.replace("i", "İ").replace("ı", "I").upper()


ETIKET = re.compile(r"\{(\w+)\}")

# ------------------------------------------------------------------ denetim
KASA = kasa_hesap()
KAMERA_DESEN = {
    "dolly-in": r"dolly-in",
    "pan": r"\bpan(s|ning|ned)?\b",
    "tracking": r"\btracking\b",
    "static": r"\bstatic\b",
    "over-the-shoulder": r"over-the-shoulder",
}
YASAK_KAMERA = r"\b(tilt|zoom|crane|orbit|drone|whip)\b"
DLG_EN_AZ, DLG_EN_COK = 26, 40   # 15 sn'de doğal Türkçe konuşma: yaklaşık 13 sn, 30-38 kelime
TUR_ETIKET = dict(y="yol", s="satis", m="masraf", a="alis")


def etiket_degerleri(no):
    p, k = PLAN[no], KASA[no]
    d = dict(yol=p["yol"], satis=p["satis"], masraf=p["masraf"], alis=p["alis"],
             acilis=k["acilis"], kapanis=k["kapanis"])
    for e in p["ekstra"]:
        d[e["ad"]] = e["tutar"]
    return d


def denetle_bolum(no, ep):
    p = PLAN[no]
    sh = ep["sahneler"]
    yerb = "Bölüm %d" % no
    if len(sh) != ortak.SAHNE_SAYISI:
        hata(yerb, "%d sahne var, %d olmalı" % (len(sh), ortak.SAHNE_SAYISI))
    deg = etiket_degerleri(no)
    bilinen = set(K) | set(ep["misafir"])

    for mid, m in ep["misafir"].items():
        if not (isinstance(m, tuple) and len(m) == 3):
            hata(yerb, "misafir '%s' (AD, görünüm, ses) olmalı" % mid)
        elif m[0] != buyuk(m[0]):
            uyari(yerb, "misafir adı büyük harf olmalı: %s" % m[0])
        if mid in K:
            hata(yerb, "misafir kimliği sabit karakterle çakışıyor: %s" % mid)
    for yk, y in ep["yerler"].items():
        if not (isinstance(y, tuple) and len(y) == 2 and y[1].strip()):
            hata(yerb, "yer '%s' (Türkçe ad, İngilizce tarif) olmalı" % yk)

    kp = ep["kapak"]
    if not (isinstance(kp, tuple) and len(kp) == 4):
        hata(yerb, "kapak (yer, [karakterler], kompozisyon, açıklama) olmalı")
    else:
        if kp[0] not in ep["yerler"]:
            hata(yerb, "kapak yeri bilinmiyor: %s" % kp[0])
        for c in kp[1]:
            if c not in bilinen:
                hata(yerb, "kapakta bilinmeyen karakter: %s" % c)

    onceki = -1
    for i, s in enumerate(sh):
        yer = "Bölüm %d Sahne %d" % (no, i + 1)
        m = re.match(r"^(\d\d):(\d\d) ", s["z"])
        if not m:
            hata(yer, "saat 'SS:DD evre' olmalı: %s" % s["z"])
        else:
            dk = int(m.group(1)) * 60 + int(m.group(2))
            if dk <= onceki:
                hata(yer, "saat geriye gidiyor ya da aynı: %s" % s["z"])
            onceki = dk
        if s["yer"] not in ep["yerler"]:
            hata(yer, "bilinmeyen yer '%s'" % s["yer"])
        gorunen = [c for c in s["kim"] if not c.startswith("~")]
        for c in s["kim"]:
            if c.lstrip("~") not in bilinen:
                hata(yer, "bilinmeyen karakter '%s'" % c)
        if len(gorunen) > 3:
            hata(yer, "en çok 3 görünen karakter (%d)" % len(gorunen))
        if len(set(gorunen)) != len(gorunen):
            hata(yer, "karakter iki kez yazılmış")
        # kamera
        kam = s["kam"].lower()
        hareket = [k for k, d in KAMERA_DESEN.items() if re.search(d, kam)]
        if len(hareket) != 1:
            hata(yer, "tek kamera hareketi olmalı, bulunan: %s" % (hareket or "yok"))
        if re.search(YASAK_KAMERA, kam):
            uyari(yer, "listede olmayan kamera hareketi: %s" % s["kam"])
        # replik
        if len(s["dlg"]) > 4:
            hata(yer, "en çok 4 replik")
        for a_, b_ in zip(s["dlg"], s["dlg"][1:]):
            if a_[0] == b_[0]:
                uyari(yer, "aynı kişi üst üste konuşuyor, replikleri birleştir: %s" % a_[0])
        kelime = 0
        konusan = set()
        for d in s["dlg"]:
            if len(d) != 3 or not d[2].strip():
                hata(yer, "replikte İngilizce ton eksik: %s" % (d,))
                continue
            kim, rep, _ = d
            konusan.add(kim)
            if kim not in s["kim"]:
                hata(yer, "konuşan '%s' kim listesinde yok" % kim)
            kelime += len(ETIKET.sub(lambda m_: yazi(deg[m_.group(1)]) if m_.group(1) in deg else m_.group(0), rep).split())  # sesli okunuşu
            if re.search(r"\d", ETIKET.sub("", rep)):
                uyari(yer, "replikte rakam var, etiket ya da yazı kullan: %s" % rep)
            if "₺" in rep:
                uyari(yer, "replikte ₺ yerine 'lira' yaz: %s" % rep)
        if len(konusan) > 2:
            hata(yer, "en çok 2 konuşan")
        if kelime > DLG_EN_COK:
            hata(yer, "replik toplamı %d kelime (en çok %d)" % (kelime, DLG_EN_COK))
        elif kelime < DLG_EN_AZ:
            uyari(yer, "replik toplamı %d kelime; 15 saniyeyi doldurmak için en az %d" % (kelime, DLG_EN_AZ))
        # etiketler
        for alan in ("tr", "en"):
            for e in ETIKET.findall(s[alan]):
                if e not in deg:
                    hata(yer, "bilinmeyen etiket {%s}" % e)
                elif deg[e] == 0 and e not in ("acilis", "kapanis"):
                    uyari(yer, "tutarı 0 olan etiket kullanılmış: {%s}" % e)
        for d in s["dlg"]:
            for e in ETIKET.findall(d[1]):
                if e not in deg:
                    hata(yer, "replikte bilinmeyen etiket {%s}" % e)
        if re.search(r"\{\w+\}(?! ₺)", s["tr"]):
            uyari(yer, "tr içinde etiketten sonra ' ₺' olmalı")

    # kasa olayları
    olaylar = []
    for tur, ad in TUR_ETIKET.items():
        if deg[ad] == 0:
            continue
        i = ep["kasa"].get(tur)
        if i is None or not (0 <= i < len(sh)):
            hata(yerb, "kasa olayı '%s' için sahne indeksi yok" % ad)
            continue
        s = sh[i]
        if "{%s} ₺" % ad not in s["tr"]:
            uyari("Bölüm %d Sahne %d" % (no, i + 1), "kasa olayı: tr içinde '{%s} ₺' yok" % ad)
        if tur in ("s", "a"):
            if "{%s}" % ad not in s["en"]:
                uyari("Bölüm %d Sahne %d" % (no, i + 1), "para el değiştirmeli: en içinde {%s} yok" % ad)
            if not any("{%s} lira" % ad in d[1] for d in s["dlg"]):
                uyari("Bölüm %d Sahne %d" % (no, i + 1), "replikte '{%s} lira' yok" % ad)
        isaret = 1 if tur == "s" else -1
        olaylar.append((i, isaret * deg[ad]))
    for e in p["ekstra"]:
        i = e["i"]
        yer = "Bölüm %d Sahne %d" % (no, i + 1)
        if not (0 <= i < len(sh)):
            hata(yerb, "ekstra '%s' sahne indeksi geçersiz" % e["ad"])
            continue
        s = sh[i]
        if "{%s} ₺" % e["ad"] not in s["tr"]:
            uyari(yer, "ekstra '%s': tr içinde '{%s} ₺' yok" % (e["ad"], e["ad"]))
        if "{%s}" % e["ad"] not in s["en"]:
            uyari(yer, "ekstra '%s': para ekranda görünmeli, en içinde {%s} yok" % (e["ad"], e["ad"]))
        olaylar.append((i, e["tutar"]))
    kasa = KASA[no]["acilis"]
    for i, t in sorted(olaylar, key=lambda x: (x[0], -x[1])):
        kasa += t
        if kasa < 0:
            hata("Bölüm %d Sahne %d" % (no, i + 1), "kasa eksiye düşüyor (%d)" % kasa)
    if kasa != KASA[no]["kapanis"]:
        hata(yerb, "kasa hesabı tutmuyor")

    # plan ile uyum
    def icerir(metin, aranan):
        return kucuk(aranan) in kucuk(metin)

    tum_tr = " ".join(s["tr"] for s in sh)
    if p["satilan"] != "yok" and "s" in ep["kasa"] and ep["kasa"]["s"] < len(sh):
        if not icerir(sh[ep["kasa"]["s"]]["tr"], p["satilan"]):
            uyari(yerb, "satış sahnesinde satılan ürün geçmiyor: %s" % p["satilan"])
    if p["alinan"] != "yok" and ep["kasa"].get("a", 99) < len(sh):
        if not icerir(sh[ep["kasa"]["a"]]["tr"], p["alinan"]):
            uyari(yerb, "alış sahnesinde alınan ürün geçmiyor: %s" % p["alinan"])
    if not icerir(tum_tr, p["mekan"]):
        uyari(yerb, "ilin mekânı hiçbir sahnede geçmiyor: %s" % p["mekan"])
    if ep["kasa"].get("m", 99) < len(sh) and not icerir(sh[ep["kasa"]["m"]]["tr"], p["yemek"]):
        uyari(yerb, "öğle sahnesinde yöresel yemek geçmiyor: %s" % p["yemek"])
    if not icerir(tum_tr, p["il"]) and not any(icerir(y[0], p["il"]) for y in ep["yerler"].values()):
        uyari(yerb, "il adı geçmiyor: %s" % p["il"])


def denetle_aciklama(no):
    yer = "Açıklama %d" % no
    if no not in ACIKLAMA:
        hata(yer, "açıklama yok")
        return
    metin, etiketler = ACIKLAMA[no]
    if "#" in metin:
        hata(yer, "metinde hashtag olmamalı")
    if not metin.rstrip().endswith("Kasa: {kasa}"):
        hata(yer, "metin 'Kasa: {kasa}' ile bitmeli")
    if len(etiketler) != 4:
        hata(yer, "tam 4 hashtag olmalı")
        return
    il = "#" + PLAN[no]["il"].replace(" ", "")
    beklenen = ["#İkiDiplomaBirKasa", il, PLAN[no]["konu"], "#81İl"]
    if list(etiketler) != beklenen:
        hata(yer, "hashtag'ler %s olmalı, bulunan %s" % (beklenen, list(etiketler)))


for no in sorted(PLAN):
    if no not in EPS:
        hata("Bölüm %d" % no, "yazılmamış")
        continue
    denetle_bolum(no, EPS[no])
    denetle_aciklama(no)
for no in EPS:
    if no not in PLAN:
        hata("Bölüm %d" % no, "plan.py'de yok")

# ------------------------------------------------------------------ prompt
# Kalıp: dedemin-defteri/flow/build.py ile birebir aynı bölümler ve sabit cümleler.
# Sıra: STIL, CHARACTERS, LOCATION, TIME AND LIGHT, BACKGROUND, ACTION, CAMERA, DIALOGUE + LIP SYNC,
# PHYSICS, AUDIO, AVOID. Tek fark: sahne 15 saniye, bölüm 8 sahne.
FAZ = {
    "şafak": "Dawn, around {c}. The sun is just rising at the horizon, soft pink-orange light, long soft shadows, cool blue shade",
    "sabah": "Morning, around {c}. Bright clean sunlight at a low angle from camera-left",
    "öğle": "Midday, around {c}. High sun, bright even light, short crisp shadows",
    "ikindi": "Afternoon, around {c}. Warm sunlight at a lowering angle from camera-right",
    "gün batımı": "Sunset, around {c}. Warm orange golden-hour light, long shadows, glowing sky",
    "akşam": "Early evening, around {c}. Deep blue dusk sky, street lamps and shop windows just lit, warm practical lights",
    "gece": "Night, around {c}. Dark sky, warm pools of light from lamps and windows, soft cool moonlight",
    "iç-gündüz": "Interior during the day, around {c}. Soft daylight coming through a window, warm ambient interior tones",
    "iç-gece": "Interior at night, around {c}. Warm lamp light, dark windows, soft shadows",
}
HAVA = {
    "açık": "Clear sky, crisp air",
    "ılık": "Mild sunny weather, gentle breeze",
    "bulutlu": "Overcast sky, soft diffused light, no hard shadows",
    "yağmur": "Light rain falling, wet ground reflecting the light, overcast",
    "kar": "Light snow falling, snow covering the ground and rooftops, overcast soft light, visible breath in the cold air",
    "tipi": "Heavy blowing snow, strong wind, low visibility",
    "sis": "Low mist drifting through the scene, soft diffused light",
    "rüzgar": "Windy, coats and hair moving gently in the breeze",
}
HAVA_TR = {"açık": "açık", "ılık": "ılık, güneşli", "bulutlu": "bulutlu", "yağmur": "yağmurlu", "kar": "karlı",
           "tipi": "tipi", "sis": "sisli", "rüzgar": "rüzgârlı"}
BACKGROUND = ("Simple and uncluttered, with a clear foreground subject. If other people appear behind, only two or three, "
              "far away and softly out of focus")
PHYSICS = ("Natural human motion with realistic weight and balance, feet stay on the ground, objects such as boxes, "
           "money and tea glasses move with realistic weight and inertia, hands hold one simple object at a time, "
           "no sudden speed changes")
AVOID = ("distorted or morphing faces, extra or missing fingers, deformed hands, floating or duplicated objects, "
         "characters changing clothes, flickering light, shaky camera, text, subtitles, watermarks, logos, "
         "cartoon exaggeration, crowds of identical people")
LIPSYNC = ("Lips sync exactly to the spoken words and only the speaking character's mouth moves; listeners keep their mouths "
           "closed. Each line is short and clear")
SES_KURALI = ("All characters are native Turkish speakers. They speak natural, fluent, standard Turkish with correct "
              "pronunciation of ç, ş, ğ, ı, ö and ü and natural Turkish stress and intonation; no English or foreign accent. "
              "Real human voices recorded on a film set: natural breathing, small pauses, realistic conversational speed, "
              "each voice matches the character's age and gender. No robotic, synthetic, sped-up, pitched-up, "
              "chipmunk or cartoon voices, no over-acting. Only the Turkish words inside the quotation marks are spoken; "
              "the words in square brackets are acting directions and are never said aloud")
SURE = 15
SON_SAHNE = ortak.SAHNE_SAYISI - 1
EKSTRA_AD = dict(sermaye="sermaye", kaparo="kaparo", gundelik="gündelik", parca="parça")


def tl(n):
    return nokta(n) + " ₺"


def isaretli(n):
    return ("+" if n > 0 else "−") + tl(abs(n))


def nok(s):
    return s.rstrip().rstrip(".") + "."


def etiket_ad(look):
    return look.split(",")[0].strip()


def bicim(metin, deg, tur):
    def f(m):
        ad = m.group(1)
        if ad not in deg:
            return m.group(0)
        n = deg[ad]
        if tur == "dlg":
            w = yazi(n)
            once = m.string[:m.start()].rstrip()
            if (not once) or (once[-1] in ".!?" and not once.endswith("...")):
                w = buyuk(w[0]) + w[1:]
            return w
        return nokta(n) if tur == "tr" else virgul(n)
    return ETIKET.sub(f, metin)


def karakter_tarifi(c, ep):
    if c in K:
        return K[c]["en"], K[c]["ses"], K[c]["ad"]
    m = ep["misafir"][c]
    return m[1], misafir_sesi(m), m[0]


def misafir_sesi(m):
    yas = re.search(r"(\d+)-year-old", m[1])
    ses = m[2].replace("adult ", "").replace("older ", "").replace("elderly ", "").replace("young ", "")
    return ("real native Turkish " + ses + (", sounds about %s years old" % yas.group(1) if yas else "")
            + ", natural standard Turkish pronunciation")


def arac_cumlesi(ep, s):
    metin = (s["en"] + " " + ep["yerler"][s["yer"]][1]).lower()
    arac = []
    if "white pickup" in metin or "the pickup" in metin or "the truck" in metin or "cab" in metin:
        arac.append("The old pickup truck is always " + ARAC)
    if "black pickup" in metin:
        arac.append("Tuncay's truck is " + ARAC_TUNCAY)
    return " ".join(nok(x) for x in arac)


def parcalar(no, ep, s):
    deg = etiket_degerleri(no)
    gor, ses = [], []
    for c in s["kim"]:
        (ses if c.startswith("~") else gor).append(c.lstrip("~"))
    sat_gor, sat_ses = [], []
    for c in gor:
        look, v, _ = karakter_tarifi(c, ep)
        sat_gor.append("- " + nok(look))
    for c in ses:
        look, v, _ = karakter_tarifi(c, ep)
        sat_ses.append("- %s: off-screen voice only, NOT visible in the shot (heard from a phone speaker or from outside "
                       "the frame). Voice: %s." % (etiket_ad(look), v.rstrip(".")))
    sesler = {}
    for c in gor + ses:
        sesler[c] = karakter_tarifi(c, ep)[1]
    dlg = []
    for kim, r, ton in s["dlg"]:
        c = kim.lstrip("~")
        look, _, ad_tr = karakter_tarifi(c, ep)
        dlg.append((c, etiket_ad(look), ton, bicim(r, deg, "dlg"), c in ses, ad_tr))
    saat, faz = s["z"].split(None, 1)
    isik = FAZ[faz].replace("{c}", saat)
    if faz.startswith("iç"):
        hv = ("Through the window: " + HAVA[s["h"]]) if s["h"] else ""
    else:
        hv = HAVA[s["h"] or ep["hava"]]
    isik = nok(isik) + (" " + nok(hv) if hv else "") + " The light stays exactly the same for the whole shot, with no flicker."
    yer_en = nok(ep["yerler"][s["yer"]][1])
    arac = arac_cumlesi(ep, s)
    return dict(gor=gor, ses=ses, satirlar=sat_gor + sat_ses, sat_gor=sat_gor, sat_ses=sat_ses, dlg=dlg, isik=isik,
                yer_en=yer_en + (" " + arac if arac else ""), en=bicim(s["en"], deg, "en"), kam=s["kam"],
                saat=saat, faz=faz, deg=deg, sesler=sesler)


def canli(gor):
    ana = [K[c]["ad"].replace("İ", "I").title() for c in gor if c in ("kaan", "elif")]
    ref = ""
    if ana:
        ref = (" %s must match %s fixed character reference sheet%s exactly"
               % (" and ".join(ana), "their" if len(ana) > 1 else ("his" if ana[0] == "Kaan" else "her"),
                  "s" if len(ana) > 1 else ""))
        ref = ref.strip() + "."
    return (("Every visible character looks exactly as described above in every shot: same face, same hair, same body, "
             "same outfit, no costume changes. " + (ref + " " if ref else "") +
             "They look like real living people, not cartoons: realistic proportions, natural skin texture, believable eyes, "
             "natural blinking and breathing, subtle micro-expressions."))


NEGATIVE = (AVOID + ", cartoon or caricature look, exaggerated big heads or big eyes, chibi proportions, plastic or waxy skin, "
            "rubbery limbs, dead or doll-like eyes, uncanny frozen faces, inconsistent character design between shots, "
            "robotic or synthetic voices, English or foreign accent, mispronounced Turkish words, cartoon or squeaky voices, "
            "sped-up or pitched-up speech, voices that do not match the character, speaking the stage directions aloud, "
            "extra spoken words, background music, echo")


def dlg_satirlari(dlg):
    satir = []
    for _, ad, ton, text, off, _t in dlg:
        e = ad + (" (off-screen, from the phone speaker)" if off else "") + (" [" + ton + "]" if ton else "")
        satir.append('%s: "%s"' % (e, text))
    return "\n".join(satir)


def ses_satirlari(p):
    sat = []
    for d in p["dlg"]:
        if d[0] in [x[0] for x in sat]:
            continue
        sat.append((d[0], "%s: %s%s." % (d[1], p["sesler"][d[0]].rstrip("."), ", heard through a phone speaker with a slightly thin phone-line sound, the listener's lips stay closed" if d[4] else "")))
    return [x[1] for x in sat]


def ayni_yer(ep, i):
    return i > 0 and ep["sahneler"][i - 1]["yer"] == ep["sahneler"][i]["yer"]


def sure_akisi(i, no):
    """SCENE CONTINUITY: sahnenin nasıl açılıp nasıl kapanacağı; ardışık klipler birbirine yumuşak bağlansın."""
    ep = EPS[no]
    sh = ep["sahneler"]
    saat = sh[i]["z"].split()[0]
    if i == 0:
        sur = ("Scene 1 of 8, the opening shot of the episode; it picks up right after the previous episode's ending. "
               "Open on a clear establishing frame of the place with the characters already in position, no fade-in.")
    else:
        once = sh[i - 1]
        ilk = re.split(r"(?<=[.!?;])\s+", bicim(once["en"], etiket_degerleri(no), "en"))[0].rstrip(";.")
        if ilk.startswith(("The ", "A ", "An ")):
            ilk = ilk[0].lower() + ilk[1:]
        if ayni_yer(ep, i):
            sur = ("Scene %d of 8. Same location as the previous shot, a little later (%s to %s); the previous shot was: %s. "
                   "Start from the same place, the same lighting direction and the same character positions where the "
                   "previous shot ended, so the cut feels seamless." % (i + 1, once["z"].split()[0], saat, ilk))
        else:
            sur = ("Scene %d of 8. New location: time has moved on from %s to %s, after the previous shot where: %s. "
                   "Open on a clear establishing frame of this new place with the characters already settled in position, "
                   "no walking in from black, no fade." % (i + 1, once["z"].split()[0], saat, ilk))
    if i == len(sh) - 1:
        son = "End on a held, tense final frame for about one second after the last line: the episode's cliffhanger."
    elif sh[i + 1]["yer"] == sh[i]["yer"]:
        son = ("End on a calm held frame for about one second after the last line; the next shot continues in this "
               "same place, so keep the characters where they are.")
    else:
        son = ("End on a calm held frame for about one second after the last line, with the characters' attention turning "
               "toward where they go next, so the next scene can cut in cleanly.")
    return (sur + " " + son + " Same outfits, same hair and same props as in every other shot of the series. "
            "Same weather as the rest of the day.")


ZAMANLAMA = ("Timing: the first line starts at about 1 second, the lines follow each other naturally with short, "
             "realistic pauses and reactions in between, and the last line ends by about 14 seconds")


def prompt_kur(no, ep, s, i):
    p = parcalar(no, ep, s)
    ses = ("Clean, realistic on-set dialogue recording in Turkish over the natural room tone and quiet ambient sound of the location, "
           "dialogue clearly louder than the ambience, no background music"
           if p["dlg"] else "No speech. Natural ambient sound of the location only, no background music")
    if i == SON_SAHNE:
        ses += ", and one single low suspense note in the final second"
    bolum = [
        "VISUAL STYLE:\n" + STIL,
        "CHARACTER CONSISTENCY:\n" + "\n".join(p["satirlar"]) + "\n" + canli(p["gor"]),
        "SETTING:\n" + p["yer_en"] + " " + nok(BACKGROUND),
        "CAMERA MOVEMENT:\n" + nok(p["kam"]) + " One single continuous %d-second shot, smooth and stable." % SURE,
        "CHARACTER ACTION:\n" + nok(p["en"]) + (" They play this action while they talk, with natural gestures, glances and small "
                                                 "reactions between the lines; listeners react with their faces." if p["dlg"] else "")
        + " " + nok(PHYSICS),
        "TURKISH DIALOGUE:\n" + (dlg_satirlari(p["dlg"]) + "\n" + nok(ZAMANLAMA) if p["dlg"] else "None. Nobody speaks."),
        "VOICE AND LIP SYNC:\n" + ("\n".join(ses_satirlari(p)) + "\n" + nok(SES_KURALI) + " " + nok(LIPSYNC) if p["dlg"]
                                   else "No speech; mouths stay closed or move only naturally while breathing."),
        "SOUND DESIGN:\n" + nok(ses),
        "LIGHTING:\n" + p["isik"],
        "SCENE CONTINUITY:\n" + sure_akisi(i, no),
        "NEGATIVE PROMPT:\n" + nok(NEGATIVE),
    ]
    return "\n\n".join(bolum), p


def basit_kur(s, p):
    eylem = bicim(s["basit"], p["deg"], "en") if s["basit"] else re.split(r"(?<=[.!?])\s+", p["en"])[0]
    ilk = p["dlg"][:1]
    satirlar = p["sat_gor"][:2] + (p["sat_ses"] if ilk and ilk[0][4] else [])
    q = dict(p, dlg=ilk)
    return "\n\n".join([
        "VISUAL STYLE:\n" + STIL,
        "CHARACTER CONSISTENCY (at most two visible):\n" + "\n".join(satirlar) + "\n" + canli(p["gor"][:2]),
        "SETTING:\n" + p["yer_en"] + " Empty and simple background, no other people.",
        "CAMERA MOVEMENT:\nStatic locked-off medium shot at eye level on a tripod, no camera movement.",
        "CHARACTER ACTION:\n" + nok(eylem) + " " + nok(PHYSICS),
        "TURKISH DIALOGUE:\n" + (dlg_satirlari(ilk) if ilk else "None. Nobody speaks."),
        "VOICE AND LIP SYNC:\n" + ("\n".join(ses_satirlari(q)) + "\n" + nok(SES_KURALI) + " " + nok(LIPSYNC) if ilk else "No speech."),
        "LIGHTING:\n" + p["isik"],
        "NEGATIVE PROMPT:\n" + nok(NEGATIVE)])


def baslik_satirlari(baslik):
    b = buyuk(baslik)
    if ", " in b:
        i = b.index(", ")
        return [b[:i + 1], b[i + 2:]]
    w = b.split()
    if len(w) >= 3:
        k = (len(w) + 1) // 2
        return [" ".join(w[:k]), " ".join(w[k:])]
    return [b]


def kapak_kur(no, ep):
    yer, kim, en, tr = ep["kapak"]
    satir = ["* " + nok(karakter_tarifi(c, ep)[0]) for c in kim]
    bas = baslik_satirlari(PLAN[no]["baslik"])
    if len(bas) == 2:
        tipo = ("Directly underneath, display a large, powerful cinematic title arranged across two balanced lines, "
                "reading exactly:\n\n\u201c%s\n%s\u201d" % tuple(bas))
    else:
        tipo = "Directly underneath, display a large, powerful cinematic title on one line, reading exactly:\n\n\u201c%s\u201d" % bas[0]
    p = (KAPAK_STIL + "\n\n"
         "CHARACTERS (maintain the exact same fixed character designs throughout the series):\n\n" + "\n".join(satir) + "\n\n"
         "SETTING:\n\n" + nok(ep["yerler"][yer][1]) + " Authentic details, warm light and cinematic atmospheric depth.\n\n"
         "COMPOSITION:\n\n" + nok(bicim(en, etiket_degerleri(no), "en")) + " Strong cinematic depth, dramatic golden rim "
         "lighting, expressive body language and a frozen moment just before something big happens.\n\n"
         "TITLE AND TYPOGRAPHY:\n\n"
         "At the upper center of the composition, display a small, elegant, bold uppercase title reading exactly:\n\n"
         "\u201cBÖLÜM %d\u201d\n\n" % no + tipo + "\n\n" + KAPAK_TIPO + "\n\n" + KAPAK_SON)
    yz = ["BÖLÜM %d" % no, " ".join(bas)]
    return dict(tr=tr, yer=ep["yerler"][yer][0], prompt=p, yazi=yz)


def aciklama_metni(no):
    metin, et = ACIKLAMA[no]
    return metin.replace("{kasa}", tl(KASA[no]["kapanis"])) + "\n\n" + " ".join(et)


def kasa_akisi(no):
    """Sahne sahne kasa: her sahnenin sonundaki bakiye ve o sahnedeki hareketler."""
    ep, p = EPS[no], PLAN[no]
    olay = [[] for _ in ep["sahneler"]]
    ad = dict(y="yol (mazot)", s="satış", m="masraf (öğle yemeği)", a="alış (mal)")
    for tur, et in TUR_ETIKET.items():
        if p[et]:
            olay[ep["kasa"][tur]].append((ad[tur], (1 if tur == "s" else -1) * p[et]))
    for e in p["ekstra"]:
        olay[e["i"]].append((EKSTRA_AD.get(e["ad"], e["ad"]), e["tutar"]))
    v = KASA[no]["acilis"]
    out = []
    for i, o in enumerate(olay):
        o.sort(key=lambda x: -x[1])
        once = v
        v += sum(t for _, t in o)
        fark = v - once
        out.append(dict(bakiye=v, kv=dict(onceki=once, simdi=v, fark=fark,
                                           tip="sabit" if fark == 0 else ("artis" if fark > 0 else "azalis"),
                                           no=i + 1, neden=[a + " " + isaretli(t) for a, t in o])))
    assert v == KASA[no]["kapanis"], "Bölüm %d: kasa akışı kapanışı tutmuyor" % no
    return out


def kurgu_notlari(no, s, i):
    ep = EPS[no]
    n = []
    saat = s["z"].split()[0]
    yer_tr = ep["yerler"][s["yer"]][0]
    if i == 0:
        n.append("Ekrana yazı ekle (kurguda): " + buyuk(s["et"] or PLAN[no]["il"]) + " · BÖLÜM %d · %s" % (no, saat))
        n.append("Geçiş: bölüm açılışı. İlk karede 1 saniye sadece mekân ve ortam sesi; önceki bölümün son sahnesinden "
                 "sonra kısa bir kararma (0,5 sn) yeterli.")
    elif ayni_yer(ep, i):
        n.append("Geçiş: düz kesme, aynı mekân. Flow'da önceki klibin son karesini bu sahnenin başlangıç karesi yap "
                 "(Frames to Video ya da Extend); yüz, ışık ve yer kopmaz.")
    else:
        n.append("Ekrana yazı ekle (kurguda): " + buyuk(s["et"] or yer_tr) + " · " + saat)
        n.append("Geçiş: yeni mekân. Önceki klibin son 1 saniyesinin sesini bu sahnenin başına 0,5 sn taşı (ses köprüsü), "
                 "görüntüde yumuşak kesme ya da 6-8 karelik çapraz geçiş kullan; kamyonet motoru ya da yol sesi iyi bağlar.")
    if s["kurgu"]:
        n.append(bicim(s["kurgu"], etiket_degerleri(no), "tr"))
    return n


def veri():
    bolumler = []
    for no in sorted(EPS):
        ep, p, k = EPS[no], PLAN[no], KASA[no]
        deg = etiket_degerleri(no)
        akis = kasa_akisi(no)
        sahneler, plan = [], []
        for i, s in enumerate(ep["sahneler"]):
            txt, pp = prompt_kur(no, ep, s, i)
            yer_tr = ep["yerler"][s["yer"]][0]
            sahneler.append(dict(n=i + 1, saat=pp["saat"], faz=pp["faz"], yer=yer_tr, tr=bicim(s["tr"], deg, "tr"),
                                 dlg=[[d[5] + (" (telefon)" if d[4] else ""), d[3], d[2] or ""] for d in pp["dlg"]],
                                 kasa=akis[i]["bakiye"], kv=akis[i]["kv"], kurgu=kurgu_notlari(no, s, i),
                                 prompt=txt, basit=basit_kur(s, pp), fb=False))
            plan.append(pp["saat"] + " " + yer_tr)
        ekstra = [isaretli(e["tutar"]) + " " + EKSTRA_AD.get(e["ad"], e["ad"]) for e in p["ekstra"]]
        bolumler.append(dict(
            no=no, gun=no, konu=p["konu"].lstrip("#"), hava=HAVA_TR[ep["hava"]], il=p["il"], baslik=p["baslik"],
            ozet=p["hikaye"], son=ep["son"] or p["son"], onceki_son=PLAN[no - 1]["son"] if no - 1 in PLAN else None,
            satilan=p["satilan"], alinan=p["alinan"], mekan=p["mekan"], yemek=p["yemek"], bilgi=p["bilgi"],
            kasa=dict(acilis=k["acilis"], yol=p["yol"], masraf=p["masraf"], satis=p["satis"], alis=p["alis"],
                      ekstra=ekstra, kapanis=k["kapanis"]),
            konuk=[dict(ad=v[0], en=v[1], ses=v[2]) for v in ep["misafir"].values()],
            kapak=kapak_kur(no, ep), aciklama=dict(metin=ACIKLAMA[no][0].replace("{kasa}", tl(k["kapanis"])),
                                                   etiketler=list(ACIKLAMA[no][1]), tam=aciklama_metni(no)),
            plan=plan, sahneler=sahneler))
    karakterler = [dict(id=c["id"], ad=c["ad"], yas=c["yas"], ilk=c["ilk"], rol=c["rol"], tr=c["tr"], en=c["en"],
                        ses=c["ses"], ana=c["id"] in ("kaan", "elif"), ref=c.get("ref", "")) for c in K.values()]
    sezonlar = [dict(id="b1-10", ad="Bölüm 1–10", ilk=1, son=10, alt="Eskişehir'den Burdur'a"),
                dict(id="b11-20", ad="Bölüm 11–20", ilk=11, son=20, alt="Konya'dan Sakarya'ya, sezon finali")]
    return dict(stil=STIL, kapak_stil=KAPAK_STIL, karakterler=karakterler, sezonlar=sezonlar, bolumler=bolumler)


def yaz_sayfa(data):
    """Klasörün ana sayfası index.html: flow/sablon.html + veri + kasa/kasa-motor.js."""
    import json
    with open(os.path.join(FLOW, "sablon.html"), encoding="utf-8") as f:
        html = f.read()
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    assert "/*__DATA__*/null" in html and "/*__KASA_MOTOR__*/" in html
    html = html.replace("/*__DATA__*/null", js)
    with open(os.path.join(KOK, "kasa", "kasa-motor.js"), encoding="utf-8") as f:
        html = html.replace("/*__KASA_MOTOR__*/", f.read().strip("\n"))
    with open(os.path.join(KOK, "index.html"), "w", encoding="utf-8") as f:
        f.write(html)


def yaz_cikti(data):
    os.makedirs(os.path.join(KOK, "cikti"), exist_ok=True)
    out = ["# İki Diploma Bir Kasa · Sezon 1", "",
           "Bu dosya `uret.py` tarafından üretilir; elle düzenleme.", "",
           "## Sabit karakter kartları", ""]
    for c in data["karakterler"]:
        if c["ref"]:
            out += ["### %s (%d)" % (c["ad"], c["yas"]), "", "```", c["ref"], "```", ""]
    for b in data["bolumler"]:
        k = b["kasa"]
        out += ["---", "", "## Bölüm %d · %s · %s" % (b["no"], b["il"], b["baslik"]), "",
                "**Kasa:** açılış %s → kapanış %s · **Hava:** %s" % (tl(k["acilis"]), tl(k["kapanis"]), b["hava"]), "",
                "**Hikâye:** " + b["ozet"], "",
                "**Satılan / alınan:** %s / %s · **Mekân:** %s · **Yemek:** %s" % (
                    b["satilan"], b["alinan"], b["mekan"], b["yemek"]), "",
                "**Bilgi:** " + b["bilgi"], "",
                "**Kapak (%s):** %s · Kapağa yazılacak: %s" % (b["kapak"]["yer"], b["kapak"]["tr"], " · ".join(b["kapak"]["yazi"])), "",
                "```", b["kapak"]["prompt"], "```", ""]
        for sc in b["sahneler"]:
            out += ["### Sahne %d · %s %s · %s · KASA: %s" % (sc["n"], sc["saat"], sc["faz"], sc["yer"], tl(sc["kasa"])), "",
                    sc["tr"], ""]
            for ad, r, ton in sc["dlg"]:
                out.append("- **%s** (%s): %s" % (ad, ton, r))
            for n in sc["kurgu"]:
                out.append("- _Kurgu notu:_ " + n)
            kv = sc["kv"]
            if kv["fark"]:
                out.append("- _Kasa videosu:_ %s → %s (%s) · %s" % (tl(kv["onceki"]), tl(kv["simdi"]), isaretli(kv["fark"]),
                                                                  " · ".join(kv["neden"])))
            out += ["", "```", sc["prompt"], "```", "",
                    "<details><summary>Yeniden dene (sade prompt)</summary>", "", "```", sc["basit"], "```", "", "</details>", ""]
        out += ["**Bölüm sonu:** " + b["son"], "", "### Instagram açıklaması", "", "```", b["aciklama"]["tam"], "```", ""]
    with open(os.path.join(KOK, "cikti", "sezon-1.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(out))


if not HATALAR:
    VERI = veri()
    for b in VERI["bolumler"]:
        for sc in b["sahneler"]:
            if "{" in sc["prompt"] or "}" in sc["prompt"]:
                hata("Bölüm %d Sahne %d" % (b["no"], sc["n"]), "prompt içinde çözülmemiş etiket")
if not HATALAR:
    yaz_cikti(VERI)
    yaz_sayfa(VERI)

for satir in HATALAR + UYARILAR:
    print(satir)
toplam = sum(len(ep["sahneler"]) for ep in EPS.values())
print("Bölüm: %d  Sahne: %d" % (len(EPS), toplam))
print("Kasa: açılış %s ₺ → sezon sonu %s ₺" % (nokta(0), nokta(KASA[max(PLAN)]["kapanis"])))
print("HATA: %d  UYARI: %d" % (len(HATALAR), len(UYARILAR)))
if HATALAR:
    sys.exit(1)
