# -*- coding: utf-8 -*-
"""Sahne veri yardımcıları. Kurallar için BIBLE.md'ye bak. Ayrıntılı denetimi uret.py yapar.

EP(no, misafir, yerler, sahneler, kasa=None, kapak=None)
  misafir : {id: (TÜRKÇE AD, sabit İngilizce görünüm, kısa İngilizce ses)}  sadece bu bölümün konukları
  yerler  : {anahtar: (Türkçe ad, sade ve net İngilizce tarif)}
  sahneler: tam 8 S(...)
  kasa    : varsayılan dict(y=0, s=1, m=3, a=5)'i günceller; olay sahnesinin indeksini (0'dan) verir
  kapak   : (yer_anahtari, [karakterler], İngilizce kompozisyon, Türkçe kısa açıklama)

S(z, yer, kim, tr, en, dlg=(), kam="")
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


def S(z, yer, kim, tr, en, dlg=(), kam=""):
    assert kam, "kamera zorunlu: " + tr[:40]
    assert evre(z) in EVRELER, "bilinmeyen evre '%s' (%s)" % (z, tr[:40])
    return dict(z=z, yer=yer, kim=list(kim), tr=tr, en=en, dlg=[tuple(d) for d in dlg], kam=kam)


def EP(no, misafir, yerler, sahneler, kasa=None, kapak=None):
    assert no not in EPS, "Bölüm %d iki kez tanımlandı" % no
    assert kapak, "Bölüm %d: kapak zorunlu" % no
    k = dict(VARSAYILAN_KASA)
    k.update(kasa or {})
    EPS[no] = dict(no=no, misafir=misafir, yerler=yerler, sahneler=list(sahneler), kasa=k, kapak=kapak)
