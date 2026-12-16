// Bildirim merkezi.
import { getState, subscribe } from '../state.js';
import { userName } from '../constants.js';
import { h, clear, add } from '../utils/helpers.js';
import { icons } from '../utils/icons.js';
import { emptyState, toast, errorMessage, confirmDialog } from '../utils/ui.js';
import { relativeTime } from '../utils/dates.js';
import { markNotificationRead, markAllRead, clearNotifications, deleteNotification, loadOlderNotifications, NOTIF_EMOJI, NOTIF_PAGE } from '../services/notifications.js';

export default async function notifications(page, { scope }) {
  const { uid, partnerUid } = getState();
  const list = h('div', { class: 'notif-list' });
  let older = [];           // "Daha eski" ile yüklenenler
  let olderDone = false;
  const moreBtn = h('button', { class: 'btn btn--ghost btn--sm btn--block', type: 'button', hidden: true, onclick: async () => {
    const all = [...getState().notifications, ...older];
    const last = all.at(-1);
    if (!last?.createdAt) return;
    moreBtn.disabled = true; moreBtn.textContent = 'Yükleniyor…';
    try {
      const got = await loadOlderNotifications(uid, last.createdAt);
      older = [...older, ...got.filter((n) => !all.some((x) => x.id === n.id))];
      if (got.length < NOTIF_PAGE) olderDone = true;
      draw();
    } catch (e) { toast(errorMessage(e), { type: 'error' }); }
    finally { moreBtn.disabled = false; moreBtn.textContent = 'Daha eski bildirimler'; }
  } }, 'Daha eski bildirimler');
  const draw = () => {
    const s = { ...getState() };
    const liveIds = new Set(s.notifications.map((n) => n.id));
    s.notifications = [...s.notifications, ...older.filter((n) => !liveIds.has(n.id))];
    moreBtn.hidden = olderDone || getState().notifications.length < NOTIF_PAGE;
    clear(list);
    if (s.unreadMessages) {
      add(list, h('a', { class: 'notif card is-unread', href: '#/chat' },
        h('span', { class: 'notif__emoji', 'aria-hidden': 'true' }, NOTIF_EMOJI.message),
        h('div', { class: 'notif__body' }, h('strong', {}, `${userName(partnerUid)}'dan ${s.unreadMessages} yeni mesaj`), h('small', { class: 'muted' }, 'Okumak için dokun'))));
    }
    if (!s.notifications.length && !s.unreadMessages) {
      add(list, emptyState({ emoji: '🔔', title: 'Her şey yolunda', text: 'Yeni anı, görev ve oyun davetleri burada görünür.' }));
      return;
    }
    for (const n of s.notifications) {
      add(list, h('div', { class: `notif card${n.read ? '' : ' is-unread'}` },
        h('span', { class: 'notif__emoji', 'aria-hidden': 'true' }, NOTIF_EMOJI[n.type] || '🔔'),
        h('a', { class: 'notif__body', href: n.link || '#/notifications', onclick: () => { if (!n.read) markNotificationRead(n.id).catch(() => {}); } },
          h('strong', {}, n.title), n.body ? h('span', {}, n.body) : null, h('small', { class: 'muted' }, relativeTime(n.createdAt))),
        h('div', { class: 'notif__actions' },
          !n.read ? h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Okundu işaretle', svg: icons.check, onclick: () => markNotificationRead(n.id).catch((e) => toast(errorMessage(e), { type: 'error' })) }) : null,
          h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Sil', svg: icons.trash, onclick: () => { older = older.filter((x) => x.id !== n.id); deleteNotification(n.id).then(draw).catch((e) => toast(errorMessage(e), { type: 'error' })); } }))));
    }
  };
  add(page, 
    h('div', { class: 'page-head' }, h('div', {}, h('h2', { class: 'page-title' }, 'Bildirimler'), h('p', { class: 'page-sub' }, 'Kutumuzda neler oldu?'))),
    h('div', { class: 'toolbar' },
      h('button', { class: 'chip', type: 'button', onclick: () => markAllRead().then(() => { older = older.map((n) => ({ ...n, read: true })); draw(); toast('Hepsi okundu'); }).catch((e) => toast(errorMessage(e), { type: 'error' })) }, '✓ Tümünü okundu yap'),
      h('button', { class: 'chip', type: 'button', onclick: async () => { if (await confirmDialog({ title: 'Tüm bildirimler silinsin mi?', message: 'Ekranda görünmeyen eski bildirimler de silinir.', confirmText: 'Temizle', danger: true })) clearNotifications().then(() => { older = []; olderDone = true; draw(); }).catch((e) => toast(errorMessage(e), { type: 'error' })); } }, '🗑 Temizle')),
    list, moreBtn);
  draw();
  scope.add(subscribe(draw, ['notifications', 'unreadMessages']));
}
