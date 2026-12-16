// Çöp kutusu: silinen anı, görev, etkinlik, buluşma, hedef… 30 gün saklanır, sonra kalıcı silinir.
// Sohbet mesajları burada YOK: herkesten silinen mesaj kimse tarafından geri getirilemez (veritabanı kuralı).
import { userName } from '../constants.js';
import { h, fill, add } from '../utils/helpers.js';
import { emptyState, errorState, errorMessage, toast, skeletonList } from '../utils/ui.js';
import { relativeTime } from '../utils/dates.js';
import { deleteItem } from '../services/firestore.js';
import { TRASHABLE, loadTrash, purgeExpired, restoreItem, daysLeft, TRASH_DAYS } from '../services/shared.js';
import { pageHead, confirmRun } from '../utils/page-kit.js';

export default async function trash(page) {
  const listEl = h('div', { class: 'card-list' }, skeletonList(3));
  add(page, pageHead('Çöp Kutusu', `Silinenler ${TRASH_DAYS} gün burada bekler. Sohbet mesajları çöp kutusuna düşmez.`), listEl);

  async function load() {
    try {
      let items = await loadTrash();
      const purged = await purgeExpired(items);
      if (purged) { toast(`${purged} eski kayıt kalıcı olarak silindi`); items = await loadTrash(); }
      draw(items);
    } catch (e) { fill(listEl, errorState(errorMessage(e), load)); }
  }
  function draw(items) {
    if (!items.length) return fill(listEl, emptyState({ emoji: '🗑️', title: 'Çöp kutusu boş', text: 'Silinen kayıtlar 30 gün boyunca burada durur.' }));
    fill(listEl, ...items.map((x) => {
      const meta = TRASHABLE[x.col];
      return h('article', { class: 'card' },
        h('div', { class: 'card__row' },
          h('div', { class: 'task__main' },
            h('h4', { class: 'card__title' }, `${meta.emoji} ${x.title || '(başlıksız)'}`),
            h('p', { class: 'muted small' }, `${meta.label} · ${userName(x.trashedBy)} sildi · ${relativeTime(x.trashedAt)} · ${daysLeft(x)} gün kaldı`))),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn--primary btn--sm', type: 'button', onclick: async () => {
            try { await restoreItem(x.col, x.id); toast('Geri yüklendi ♻️', { action: { label: 'Aç', onClick: () => { location.hash = meta.link; } } }); load(); } catch (e) { toast(errorMessage(e), { type: 'error' }); }
          } }, '♻️ Geri yükle'),
          h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: async () => {
            if (await confirmRun({ title: 'Kalıcı olarak silinsin mi?', message: `"${x.title || 'Kayıt'}" bir daha geri getirilemez.`, run: () => deleteItem(x.col, x.id), done: 'Kalıcı olarak silindi' })) load();
          } }, 'Kalıcı sil')));
    }));
  }
  await load();
}
