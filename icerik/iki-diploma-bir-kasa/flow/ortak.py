# -*- coding: utf-8 -*-
"""Sahne veri yardımcıları. Kurallar için BIBLE.md'ye bak. Ayrıntılı denetimi uret.py yapar.

EP(no, misafir, yerler, sahneler, kasa=None, kapak=None, hava="açık", son=None)
  hava    : bölümün havası (açık, ılık, bulutlu, yağmur, kar, tipi, sis, rüzgar); bütün dış sahnelerde aynı
  son     : (isteğe bağlı) plan.py'deki bölüm sonu yerine geçer
  misafir : {id: (TÜRKÇE AD, sabit İngilizce görünüm, kısa İngilizce ses)}  sadece bu bölümün konukları
  yerler  : {anahtar: (Türkçe ad, sade ve net İngilizce tarif)}
  sahneler: tam 8 S(...)
  kasa    : varsayılan dict(y=0, s=1, m=3, a=5)'i günceller; olay sahnesinin indeksini (0'dan) verir
  kapak   : (yer_anahtari, [karakterler], İngilizce kompozisyon, Türkçe kısa açıklama)

S(z, yer, kim, tr, en, dlg=(), kam="", h=None, et=None, kurgu=None, basit=None)
  h     : (isteğe bağlı) bu sahnenin havası; iç sahnede pencereden görünen hava
  et    : (isteğe bağlı) kurguda ekrana yazılacak yer adı (ilk sahnede il adı otomatik yazılır)
  kurgu : (isteğe bağlı) ek kurgu notu
  basit : (isteğe bağlı) "Yeniden dene" prompt'u için tek, basit İngilizce eylem
  z   : "07:10 şafak" (saat + evre)
  yer : yerler sözlüğündeki anahtar
  kim : görünen karakterler; "~hamdi" = sadece telefondan sesi duyulur
  tr  : Türkçe özet
  en  : tek çekimlik İngilizce eylem
  dlg : [(konuşan, "Türkçe replik", "İngilizce ton")]  en çok 2 konuşma, toplam en çok 28 kelime
  kam : tek kamera hareketi (dolly-in, pan, tracking, static, over-the-shoulder)
"""

EPS = {}

EVRELER = ["şafak", "sabah", "öğle", "ikindi", "gün batımı", "akşam", "gece", "iç-gündüz", "iç-gece"]
KAMERALAR = ["dolly-in", "pan", "tracking", "static", "over-the-shoulder"]
VARSAYILAN_KASA = dict(y=0, s=1, m=3, a=5)
SAHNE_SAYISI = 8


def evre(z):
    parca = z.split(None, 1)
    return parca[1].strip() if len(parca) > 1 else ""


HAVALAR = ["açık", "ılık", "bulutlu", "yağmur", "kar", "tipi", "sis", "rüzgar"]


def S(z, yer, kim, tr, en, dlg=(), kam="", h=None, et=None, kurgu=None, basit=None):
    assert kam, "kamera zorunlu: " + tr[:40]
    assert evre(z) in EVRELER, "bilinmeyen evre '%s' (%s)" % (z, tr[:40])
    assert h is None or h in HAVALAR, "bilinmeyen hava '%s'" % h
    return dict(z=z, yer=yer, kim=list(kim), tr=tr, en=en, dlg=[tuple(d) for d in dlg], kam=kam,
                h=h, et=et, kurgu=kurgu, basit=basit, fb=False)


def faz_of(z):
    return evre(z)


def EP(no, misafir, yerler, sahneler, kasa=None, kapak=None, hava="açık", son=None):
    assert no not in EPS, "Bölüm %d iki kez tanımlandı" % no
    assert kapak, "Bölüm %d: kapak zorunlu" % no
    k = dict(VARSAYILAN_KASA)
    k.update(kasa or {})
    assert hava in HAVALAR, "Bölüm %d: bilinmeyen hava '%s'" % (no, hava)
    EPS[no] = dict(no=no, misafir=misafir, yerler=yerler, sahneler=list(sahneler), kasa=k, kapak=kapak,
                   hava=hava, son=son)
