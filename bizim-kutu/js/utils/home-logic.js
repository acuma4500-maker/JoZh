// Ana sayfa kartlarının sırası ve görünürlüğü (kullanıcıya özel; saf fonksiyon).

/**
 * all: varsayılan sıradaki kart kimlikleri; pref: { order?: [], hidden?: [] }
 * Dönüş: görünür kartlar, kullanıcının sırasıyla. Sonradan eklenen (sırada olmayan) kartlar sona eklenir.
 */
export function arrangeCards(all, pref = {}) {
  const known = new Set(all);
  const order = (Array.isArray(pref.order) ? pref.order : []).filter((id, i, a) => known.has(id) && a.indexOf(id) === i);
  for (const id of all) if (!order.includes(id)) order.push(id);
  const hidden = new Set(Array.isArray(pref.hidden) ? pref.hidden : []);
  return order.filter((id) => !hidden.has(id));
}

/** Tam sıra (gizliler dahil) — düzenleme ekranı için. */
export function fullOrder(all, pref = {}) {
  return arrangeCards(all, { order: pref.order });
}

/** Diziyi bir eleman yukarı/aşağı taşır. */
export function moveItem(list, id, dir) {
  const a = [...list];
  const i = a.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= a.length) return a;
  [a[i], a[j]] = [a[j], a[i]];
  return a;
}
