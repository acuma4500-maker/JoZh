// Ortak alan koleksiyonları için yardımcılar: dinleme, çöp kutusu (30 gün), geri yükleme.
import { getState } from '../state.js';
import { col, listen, query, orderBy, limit, where, getDocs, updateItem, deleteItem } from './firestore.js';
import { serverTimestamp } from '../vendor/firebase.js';

export const TRASH_DAYS = 30;

/** Çöp kutusunu destekleyen koleksiyonlar (sohbet mesajları burada YOK: herkesten silinen mesaj geri gelmez). */
export const TRASHABLE = {
  memories: { label: 'Anı', emoji: '📖', link: '#/memories' },
  tasks: { label: 'Görev', emoji: '📝', link: '#/tasks' },
  events: { label: 'Takvim etkinliği', emoji: '📅', link: '#/calendar' },
  plans: { label: 'Buluşma', emoji: '💑', link: '#/plans' },
  goals: { label: 'Hayal / hedef', emoji: '🌠', link: '#/goals' },
  savings: { label: 'Birikim hedefi', emoji: '🐷', link: '#/savings' },
  expenses: { label: 'Harcama', emoji: '🧾', link: '#/savings' },
  timeline: { label: 'Zaman çizelgesi olayı', emoji: '🕰️', link: '#/timeline' },
  movies: { label: 'Film / dizi', emoji: '🎬', link: '#/movies' },
};

export const isTrashed = (x) => !!x?.trashedAt;
export const ms = (t) => (typeof t === 'number' ? t : t?.toMillis?.() || 0);

/** Koleksiyonu dinler; çöp kutusundakileri ayıklar. */
export function listenCol(name, { order = 'createdAt', dir = 'desc', max = 300 } = {}, onData, onError) {
  return listen(query(col(name), orderBy(order, dir), limit(max)), (items) => onData(items.filter((x) => !isTrashed(x))), onError);
}

export const trashItem = (name, id) => updateItem(name, id, { trashedAt: serverTimestamp(), trashedBy: getState().uid });
export const restoreItem = (name, id) => updateItem(name, id, { trashedAt: null, trashedBy: '' });

/** Çöp kutusundaki tüm kayıtlar (en yeni silinen önce). */
export async function loadTrash() {
  const out = [];
  await Promise.all(Object.keys(TRASHABLE).map(async (name) => {
    try {
      const snap = await getDocs(query(col(name), where('trashedAt', '>', new Date(0)), limit(200)));
      snap.forEach((d) => out.push({ col: name, id: d.id, ...d.data() }));
    } catch (e) { console.warn('çöp', name, e?.code || e); }
  }));
  return out.sort((a, b) => ms(b.trashedAt) - ms(a.trashedAt));
}

/** 30 günden eski çöp kayıtlarını kalıcı siler. Döner: silinen sayısı. */
export async function purgeExpired(items, now = Date.now()) {
  const old = items.filter((x) => ms(x.trashedAt) && now - ms(x.trashedAt) > TRASH_DAYS * 86400000);
  await Promise.allSettled(old.map((x) => deleteItem(x.col, x.id)));
  return old.length;
}
export const daysLeft = (x, now = Date.now()) => Math.max(0, TRASH_DAYS - Math.floor((now - ms(x.trashedAt)) / 86400000));
