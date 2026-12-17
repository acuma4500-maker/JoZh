# -*- coding: utf-8 -*-
"""İki Diploma Bir Kasa: sahneleri denetler ve Flow prompt'larını üretir.

Kullanım: python3 icerik/iki-diploma-bir-kasa/uret.py

Denetler (BIBLE.md): 8 sahne, artan saat, evre, tek kamera hareketi, replik sınırları, rakamsız replik,
karakter sayıları, kasa olaylarının doğru sahnede görünmesi, plan.py ile uyum, açıklama hashtag'leri.
HATA varsa çıkış kodu 1 olur. UYARI'lar da düzeltilmelidir.
Çıktı: cikti/sezon-1.md (bölüm bölüm kasa, kapak, sahne prompt'ları, açıklama) ve
index.html (klasörün ana sayfası: Bölümler, Kasa, Profil sekmeleri; çift tıklayınca açılır).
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
        if len(s["dlg"]) > 2:
            hata(yer, "en çok 2 konuşma")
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
            kelime += len(rep.split())
            if re.search(r"\d", ETIKET.sub("", rep)):
                uyari(yer, "replikte rakam var, etiket ya da yazı kullan: %s" % rep)
            if "₺" in rep:
                uyari(yer, "replikte ₺ yerine 'lira' yaz: %s" % rep)
        if len(konusan) > 2:
            hata(yer, "en çok 2 konuşan")
        if kelime > 28:
            hata(yer, "replik toplamı %d kelime (en çok 28)" % kelime)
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
ISIK = {
    "şafak": "dawn, soft cold blue light with a thin warm line on the horizon, long faint shadows",
    "sabah": "clear morning, fresh bright sunlight from a low angle, crisp shadows",
    "öğle": "midday, high bright sun, short shadows, vivid natural colors",
    "ikindi": "late afternoon, warm golden sunlight from the side, long soft shadows",
    "gün batımı": "sunset, deep orange and pink sky, warm rim light on faces",
    "akşam": "early evening blue hour, dim sky, warm street and window lights",
    "gece": "night, dark sky, a few warm practical lights, soft moonlight",
    "iç-gündüz": "interior by day, soft daylight through windows, warm practical lights",
    "iç-gece": "interior at night, warm lamp light, deep soft shadows",
}
SABIT_ARKA = "BACKGROUND: simple and uncluttered; at most two or three distant, blurred figures; no crowds."
SABIT_FIZIK = ("PHYSICS: realistic weight and motion; each hand holds at most one object; "
               "banknotes, boxes and food behave naturally.")
SABIT_KACIN = ("AVOID: extra fingers, merged hands, distorted faces, changing outfits, readable text, logos, "
               "subtitles, sudden cuts, extra people speaking.")


def bicim(metin, deg, tur):
    def f(m):
        ad = m.group(1)
        if ad not in deg:
            return m.group(0)
        n = deg[ad]
        return yazi(n) if tur == "dlg" else (nokta(n) if tur == "tr" else virgul(n))
    return ETIKET.sub(f, metin)


def karakter_tarifi(c, ep):
    if c in K:
        return K[c]["en"], K[c]["ses"], K[c]["ad"]
    m = ep["misafir"][c]
    return m[1], m[2], m[0]


def prompt(no, ep, s):
    deg = etiket_degerleri(no)
    sat = [STIL]
    gor = [c for c in s["kim"] if not c.startswith("~")]
    if gor:
        sat.append("CHARACTERS: " + " | ".join(karakter_tarifi(c, ep)[0] for c in gor))
    sat.append("LOCATION: " + ep["yerler"][s["yer"]][1])
    metin = (s["en"] + " " + ep["yerler"][s["yer"]][1]).lower()
    arac = []
    if "white pickup" in metin or "the pickup" in metin or "the truck" in metin or "cab" in metin:
        arac.append("the old white pickup truck is " + ARAC)
    if "black pickup" in metin:
        arac.append("Tuncay's truck is " + ARAC_TUNCAY)
    if arac:
        sat.append("VEHICLE: " + "; ".join(arac))
    saat, ev = s["z"].split(None, 1)
    sat.append("TIME AND LIGHT: %s, %s" % (saat, ISIK[ev]))
    sat.append("ACTION: " + bicim(s["en"], deg, "en"))
    if s["dlg"]:
        rep = []
        for kim, r, ton in s["dlg"]:
            _, ses, ad = karakter_tarifi(kim.lstrip("~"), ep)
            if kim.startswith("~"):
                rep.append('%s (heard through a phone speaker, not visible; %s; %s): "%s"'
                           % (ad, ses, ton, bicim(r, deg, "dlg")))
            else:
                rep.append('%s (%s; %s): "%s"' % (ad, ses, ton, bicim(r, deg, "dlg")))
        sat.append("DIALOGUE (Turkish, lip-synced, only the speaker's mouth moves): " + " / ".join(rep))
    else:
        sat.append("DIALOGUE: none, ambient sound only.")
    sat.append("CAMERA: " + s["kam"])
    sat += [SABIT_ARKA, SABIT_FIZIK, SABIT_KACIN]
    return "\n".join(sat)


def kapak_prompt(ep):
    kp = ep["kapak"]
    return "%s\nCHARACTERS: %s\nLOCATION: %s\nCOMPOSITION: %s\nVertical 9:16 still image." % (
        STIL.split(". ")[0].replace("video, 15 seconds, one continuous shot, ", ""),
        " | ".join(karakter_tarifi(c, ep)[0] for c in kp[1]), ep["yerler"][kp[0]][1], kp[2])


def aciklama_metni(no):
    metin, et = ACIKLAMA[no]
    return metin.replace("{kasa}", nokta(KASA[no]["kapanis"]) + " ₺") + "\n\n" + " ".join(et)


def kasa_olaylari(no):
    """Ekranda gösterilecek kasa hareketleri, sahne sırasıyla."""
    ep, p = EPS[no], PLAN[no]
    ad = dict(y="yol", s="satış", m="öğle yemeği", a="alış")
    olay = []
    for tur, et in TUR_ETIKET.items():
        if p[et]:
            olay.append((ep["kasa"][tur], (1 if tur == "s" else -1) * p[et], ad[tur]))
    for e in p["ekstra"]:
        olay.append((e["i"], e["tutar"], e["ad"].replace("gundelik", "gündelik").replace("parca", "parça")))
    return ["Sahne %d · %s %s%s ₺" % (i + 1, a, "+" if t > 0 else "−", nokta(t))
            for i, t, a in sorted(olay, key=lambda x: (x[0], -x[1]))]


def yaz_sayfa():
    """Klasörün ana sayfası: index.html (Bölümler, Kasa, Profil sekmeleri)."""
    import json
    veri = []
    for no in sorted(EPS):
        ep, p, k = EPS[no], PLAN[no], KASA[no]
        deg = etiket_degerleri(no)
        sahneler = []
        for s in ep["sahneler"]:
            dlg = [(karakter_tarifi(kim.lstrip("~"), ep)[2] + (" (telefon)" if kim.startswith("~") else ""),
                    bicim(r, deg, "tr"), ton) for kim, r, ton in s["dlg"]]
            sahneler.append(dict(z=s["z"], yer=ep["yerler"][s["yer"]][0], kam=s["kam"],
                                 tr=bicim(s["tr"], deg, "tr"), dlg=dlg, prompt=prompt(no, ep, s)))
        veri.append(dict(no=no, il=p["il"], baslik=p["baslik"], hikaye=p["hikaye"], satilan=p["satilan"],
                         alinan=p["alinan"], mekan=p["mekan"], yemek=p["yemek"], bilgi=p["bilgi"], son=p["son"],
                         acilis=k["acilis"], kapanis=k["kapanis"], olaylar=kasa_olaylari(no),
                         kapak=kapak_prompt(ep), kapak_tr=ep["kapak"][3],
                         aciklama=aciklama_metni(no) if no in ACIKLAMA else "", sahneler=sahneler))
    with open(os.path.join(FLOW, "sayfa.html"), encoding="utf-8") as f:
        sablon = f.read()
    js = json.dumps(veri, ensure_ascii=False).replace("</", "<\\/")
    with open(os.path.join(KOK, "index.html"), "w", encoding="utf-8") as f:
        f.write(sablon.replace("@@VERI@@", js))


def yaz_cikti():
    os.makedirs(os.path.join(KOK, "cikti"), exist_ok=True)
    out = ["# İki Diploma Bir Kasa · Sezon 1", "",
           "Bu dosya `uret.py` tarafından üretilir; elle düzenleme.", ""]
    for no in sorted(EPS):
        ep, p, k = EPS[no], PLAN[no], KASA[no]
        deg = etiket_degerleri(no)
        out += ["---", "", "## Bölüm %d · %s · %s" % (no, p["il"], p["baslik"]), "",
                "**Kasa:** açılış %s ₺ → kapanış %s ₺" % (nokta(k["acilis"]), nokta(k["kapanis"])), "",
                "**Hikâye:** " + p["hikaye"], "",
                "**Satılan / alınan:** %s / %s · **Mekân:** %s · **Yemek:** %s" % (
                    p["satilan"], p["alinan"], p["mekan"], p["yemek"]), "",
                "**Bilgi:** " + p["bilgi"], "",
                "**Kapak (%s):** %s" % (ep["yerler"][ep["kapak"][0]][0], ep["kapak"][3]), "",
                "```", kapak_prompt(ep), "```", ""]
        for i, s in enumerate(ep["sahneler"]):
            out += ["### Sahne %d · %s · %s" % (i + 1, s["z"], ep["yerler"][s["yer"]][0]), "",
                    bicim(s["tr"], deg, "tr"), ""]
            for kim, r, ton in s["dlg"]:
                ad = karakter_tarifi(kim.lstrip("~"), ep)[2]
                out.append("- **%s%s** (%s): %s" % (ad, " (telefon)" if kim.startswith("~") else "", ton,
                                                     bicim(r, deg, "tr")))
            out += ["", "```", prompt(no, ep, s), "```", ""]
        if no in ACIKLAMA:
            out += ["### Instagram açıklaması", "", "```", aciklama_metni(no), "```", ""]
    with open(os.path.join(KOK, "cikti", "sezon-1.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(out))


if not HATALAR:
    yaz_cikti()
    yaz_sayfa()

for satir in HATALAR + UYARILAR:
    print(satir)
toplam = sum(len(ep["sahneler"]) for ep in EPS.values())
print("Bölüm: %d  Sahne: %d" % (len(EPS), toplam))
print("Kasa: açılış %s ₺ → sezon sonu %s ₺" % (nokta(0), nokta(KASA[max(PLAN)]["kapanis"])))
print("HATA: %d  UYARI: %d" % (len(HATALAR), len(UYARILAR)))
if HATALAR:
    sys.exit(1)
