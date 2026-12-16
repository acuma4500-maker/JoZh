// Sohbetle ilgili saf (Firebase'siz) hesaplamalar — birim testleriyle doğrulanır.

/** pending: sunucuya ulaşmadı · sent: sunucuda (iletildi) · delivered: karşı cihaza ulaştı · read: görüldü */
export function messageStatus(msg, partnerReceipt) {
  if (!msg || typeof msg.ts !== 'number') return 'pending';
  const r = partnerReceipt || {};
  if ((r.readAt || 0) >= msg.ts) return 'read';
  if ((r.deliveredAt || 0) >= msg.ts) return 'delivered';
  return 'sent';
}

/** Benim okumadığım, partnerden gelen mesaj sayısı. */
export function unreadCount(messages, myUid, myReadAt = 0) {
  return messages.filter((m) => m.uid !== myUid && !m.deleted && typeof m.ts === 'number' && m.ts > myReadAt).length;
}

/** Mesaj listesine tarih ayraçları ekler: [{type:'day', key}, {type:'msg', msg}] */
export function withDaySeparators(messages, dayKeyFn) {
  const out = [];
  let last = null;
  for (const m of messages) {
    const k = dayKeyFn(typeof m.ts === 'number' ? m.ts : Date.now());
    if (k !== last) { out.push({ type: 'day', key: k, ts: typeof m.ts === 'number' ? m.ts : Date.now() }); last = k; }
    out.push({ type: 'msg', msg: m });
  }
  return out;
}

/** Mesajları sunucu zamanına göre sıralar; zamanı olmayanlar (gönderiliyor) en sona, eşitlikte anahtar sırası. */
export function sortMessages(list) {
  const t = (m) => (typeof m.ts === 'number' ? m.ts : Infinity);
  return [...list].sort((a, b) => (t(a) - t(b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Türkçe duyarlı küçük harfe çevirme (İ/ı doğru). */
export const trLower = (s) => String(s || '').toLocaleLowerCase('tr-TR');

/**
 * Sohbet içinde kelime arama. Silinen ve "benden silinen" mesajlar atlanır.
 * Dönüş: en yeniden eskiye eşleşen mesajlar (en fazla max).
 */
export function searchMessages(list, term, hidden = {}, max = 100) {
  const q = trLower(term).trim();
  if (q.length < 2) return [];
  return list.filter((m) => !m.deleted && !hidden[m.id] && typeof m.text === 'string' && trLower(m.text).includes(q))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, max);
}

/** Metni arama terimine göre parçalara böler: [{ t, hit }] (vurgulamak için). */
export function highlightParts(text, term) {
  const s = String(text || '');
  const q = trLower(term).trim();
  if (!q) return [{ t: s, hit: false }];
  const low = trLower(s);
  const out = [];
  let i = 0;
  // toLocaleLowerCase uzunluğu değiştirebilir (ör. İ → i̇); o durumda vurgulama yapılmaz
  if (low.length !== s.length) return [{ t: s, hit: false }];
  for (;;) {
    const j = low.indexOf(q, i);
    if (j < 0) { if (i < s.length) out.push({ t: s.slice(i), hit: false }); break; }
    if (j > i) out.push({ t: s.slice(i, j), hit: false });
    out.push({ t: s.slice(j, j + q.length), hit: true });
    i = j + q.length;
  }
  return out;
}

/** Tepkileri emojiye göre gruplar: [{ emoji, count, mine }], çoktan aza. */
export function reactionSummary(reactions, myUid) {
  const map = new Map();
  for (const [u, e] of Object.entries(reactions || {})) {
    if (typeof e !== 'string' || !e) continue;
    const r = map.get(e) || { emoji: e, count: 0, mine: false };
    r.count += 1; if (u === myUid) r.mine = true;
    map.set(e, r);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}
