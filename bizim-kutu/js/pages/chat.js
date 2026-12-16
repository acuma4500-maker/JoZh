// Gerçek zamanlı sohbet (Realtime Database).
// Basılı tut → işlem menüsü: tepki, yanıtla, kopyala, favori, sabitle, düzenle, benden/herkesten sil.
import { getState, subscribe, serverNow } from '../state.js';
import { userName, userEmoji } from '../constants.js';
import { h, debounce, fill, add } from '../utils/helpers.js';
import { icons } from '../utils/icons.js';
import { toast, confirmDialog, emptyState, openModal, emojiPicker, errorMessage } from '../utils/ui.js';
import { dayKey, dayLabel, formatTime } from '../utils/dates.js';
import { LIMITS } from '../utils/validation.js';
import {
  subscribeMessages, loadOlderMessages, sendMessage, resendMessage, readOutbox, outboxRemove, messageExists, deleteMessage,
  editMessage, reactMessage, pinMessage, subscribePinned, subscribeMine, setFavorite, hideForMe, getMessage, loadSince, loadAllMessages,
  setTyping, subscribeTyping, markReceipt, messageStatus, TYPING_STALE_MS
} from '../services/realtime.js';
import { sortMessages, searchMessages, highlightParts, reactionSummary } from '../utils/chat-logic.js';
import { PRESET_MESSAGES } from '../utils/romance-data.js';
import { presenceText } from '../services/presence.js';
import { updatePrefs } from '../app.js';

const PAGE = 40;
const QUICK_REACTIONS = ['❤️', '😂', '😍', '😮', '😢', '👍'];
export const WALLPAPERS = [['none', 'Sade'], ['hearts', 'Kalpler'], ['sunset', 'Gün batımı'], ['night', 'Gece'], ['dots', 'Noktalar']];
export const BUBBLES = [['pink', 'Pembe'], ['wine', 'Bordo'], ['purple', 'Mor'], ['blue', 'Mavi'], ['green', 'Yeşil'], ['orange', 'Turuncu']];

export default async function chat(page, { scope }) {
  const { uid, partnerUid } = getState();
  const msgs = new Map();      // id → mesaj
  const nodes = new Map();     // id → DOM
  const pending = new Set();   // sunucu onayı bekleyenler
  const failed = new Map();    // id → gönderilemeyenler (giden kutusu)
  const justSent = new Set();  // gönderim animasyonu
  let mine = { favorites: {}, hidden: {} };
  let pinned = null;
  let replyTarget = null, editTarget = null;
  let oldestKey = null, hasMore = true, loadingOlder = false, initial = true, newCount = 0;
  // Sohbet açıldığındaki "son okuduğum" an: okunmamış ayırıcısı ve ilk konum buna göre
  const readAtOnOpen = getState().receipts?.[uid]?.readAt || 0;
  const unreadOnOpen = getState().unreadMessages || 0;
  const firstPage = Math.min(200, Math.max(PAGE, unreadOnOpen + 10));

  // ---- Görünüm (duvar kâğıdı, balon rengi) ----
  const applyLook = () => {
    const c = getState().prefs.chat || {};
    page.dataset.wall = c.wall || 'none';
    page.dataset.bubble = c.bubble || 'pink';
  };
  applyLook();
  scope.add(subscribe(applyLook, ['prefs']));

  // ---- Üst bilgi ----
  const statusLine = h('small', { class: 'chat-head__status' });
  const head = h('div', { class: 'chat-head' },
    h('span', { class: 'chat-head__avatar', 'aria-hidden': 'true' }, userEmoji(partnerUid)),
    h('div', { class: 'chat-head__who' }, h('strong', {}, userName(partnerUid)), statusLine),
    h('div', { class: 'chat-head__actions' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Sohbette ara', svg: icons.search, onclick: () => openSearch() }),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Sohbet seçenekleri', svg: icons.dots, onclick: () => openChatMenu() })));

  let partnerTyping = null;
  const drawStatus = () => {
    const s = getState();
    if (!s.connected) { statusLine.textContent = 'Bağlanıyor…'; statusLine.className = 'chat-head__status'; return; }
    if (partnerTyping?.typing && serverNow() - (partnerTyping.ts || 0) < TYPING_STALE_MS) { statusLine.textContent = 'yazıyor…'; statusLine.className = 'chat-head__status is-typing'; return; }
    statusLine.className = 'chat-head__status';
    statusLine.textContent = presenceText(s.presence[partnerUid]);
  };
  scope.add(subscribe(drawStatus, ['presence', 'connected']));
  scope.add(subscribeTyping(partnerUid, (v) => { partnerTyping = v; drawStatus(); }));
  scope.interval(drawStatus, 1000); // eskiyen 'yazıyor' sinyali en geç 1 sn'de kalksın
  drawStatus();

  // ---- Sabitlenen mesaj ----
  const pinText = h('span', { class: 'pinbar__text' });
  const pinBar = h('div', { class: 'pinbar', hidden: true },
    h('button', { class: 'pinbar__main', type: 'button', onclick: () => pinned && jumpTo(pinned.id) },
      h('span', { class: 'pinbar__icon', svg: icons.pin }), h('span', { class: 'pinbar__body' }, h('small', {}, 'Sabitlenen mesaj'), pinText)),
    h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Sabitlemeyi kaldır', svg: icons.close, onclick: () => pinMessage(uid, null).catch((e) => toast(errorMessage(e), { type: 'error' })) }));
  async function drawPin() {
    if (!pinned?.id) { pinBar.hidden = true; return; }
    const m = msgs.get(pinned.id) || await getMessage(pinned.id).catch(() => null);
    if (!m || m.deleted) { pinBar.hidden = true; return; }
    pinText.textContent = `${userName(m.uid)}: ${m.text}`;
    pinBar.hidden = false;
  }
  scope.add(subscribePinned((v) => { pinned = v; drawPin(); }));

  // ---- Liste ----
  const list = h('div', { class: 'chat-list', role: 'log', 'aria-live': 'polite', 'aria-label': 'Mesajlar' });
  const olderBtn = h('button', { class: 'btn btn--ghost btn--sm chat-older', type: 'button', hidden: true, onclick: () => loadOlder() }, 'Daha eski mesajlar');
  const scroller = h('div', { class: 'chat-scroll' }, olderBtn, list);
  const newBadge = h('span', { class: 'badge', hidden: true });
  const downBtn = h('button', { class: 'down-fab', type: 'button', hidden: true, 'aria-label': 'En alta in', onclick: () => scrollBottom(true) }, h('span', { svg: icons.down }), newBadge);
  const empty = emptyState({ emoji: '💌', title: 'Sohbetiniz burada başlıyor', text: 'İlk mesajı yaz, kutunuz sıcacık olsun.' });

  const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
  function scrollBottom(smooth) {
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    newCount = 0; drawDown(true);
  }
  function drawDown(atBottom = nearBottom()) {
    downBtn.hidden = atBottom;
    newBadge.hidden = !newCount;
    newBadge.textContent = newCount > 99 ? '99+' : String(newCount);
  }

  const stateOf = (m) => (m.failed ? 'failed' : pending.has(m.id) ? 'pending' : messageStatus(m, getState().receipts[partnerUid]));
  function statusIcon(m) {
    if (m.uid !== uid) return null;
    const st = stateOf(m);
    if (st === 'failed') return h('span', { class: 'tick tick--failed', title: 'Gönderilemedi', 'aria-label': 'Gönderilemedi' }, '!');
    const label = { pending: 'Gönderiliyor', sent: 'Sunucuya ulaştı', delivered: 'Cihazına ulaştı', read: 'Görüldü' }[st];
    return h('span', { class: `tick tick--${st}`, title: label, 'aria-label': label, svg: st === 'pending' ? icons.clock : st === 'sent' ? icons.check : icons.checks });
  }

  function bubble(m) {
    const me = m.uid === uid;
    const fav = !!mine.favorites[m.id];
    const reacts = m.deleted ? [] : reactionSummary(m.reactions, uid);
    const el = h('div', { class: `msg ${me ? 'msg--me' : 'msg--them'}${m.deleted ? ' msg--deleted' : ''}${justSent.has(m.id) ? ' msg--sent' : ''}`, dataset: { id: m.id } },
      h('div', { class: 'msg__bubble', tabindex: m.failed ? undefined : '0', role: m.failed ? undefined : 'button', 'aria-haspopup': 'dialog', 'aria-label': m.failed ? undefined : 'Mesaj seçenekleri (basılı tut)' },
        h('span', { class: 'sr-only' }, `${userName(m.uid)}: `),
        m.replyTo && !m.deleted ? h('span', { class: 'msg__quote', role: 'link', tabindex: '0', dataset: { jump: m.replyTo.id } },
          h('b', {}, userName(m.replyTo.uid)), h('span', {}, m.replyTo.text)) : null,
        h('span', { class: 'msg__text' }, m.deleted ? 'Bu mesaj silindi' : m.text),
        h('span', { class: 'msg__meta' },
          fav ? h('span', { class: 'msg__fav', 'aria-label': 'Favori' }, '⭐') : null,
          m.editedAt && !m.deleted ? h('span', { class: 'msg__edited' }, 'düzenlendi') : null,
          h('time', {}, typeof m.ts === 'number' ? formatTime(m.ts) : ''), m.deleted ? null : statusIcon(m))),
      reacts.length ? h('div', { class: 'msg__reacts' }, reacts.map((r) =>
        h('button', { class: `react-chip${r.mine ? ' is-mine' : ''}`, type: 'button', dataset: { react: r.emoji }, 'aria-label': `${r.emoji} ${r.count}${r.mine ? ' (senin tepkin, kaldırmak için dokun)' : ''}` },
          r.emoji, r.count > 1 ? h('small', {}, String(r.count)) : null))) : null,
      m.failed ? h('div', { class: 'msg__retry' },
        h('span', {}, 'Gönderilemedi'),
        h('button', { class: 'chip chip--primary', type: 'button', onclick: () => retry(m) }, '↻ Tekrar gönder'),
        h('button', { class: 'chip', type: 'button', onclick: () => discard(m) }, 'Sil')) : null);
    justSent.delete(m.id);
    return el;
  }

  let unreadSep = null;
  function render() {
    // Sunucu zamanına (ts) göre sıralı; henüz zamanı olmayanlar (gönderiliyor/gönderilemedi) en sonda
    const all = [...msgs.values(), ...[...failed.values()].filter((f) => !msgs.has(f.id))].filter((m) => !mine.hidden[m.id]);
    const sorted = sortMessages(all);
    const frag = document.createDocumentFragment();
    let lastDay = null, lastUid = null;
    unreadSep = null;
    for (const m of sorted) {
      const ts = typeof m.ts === 'number' ? m.ts : Date.now();
      const k = dayKey(ts);
      if (k !== lastDay) { add(frag, h('div', { class: 'day-sep' }, h('span', {}, dayLabel(ts)))); lastDay = k; lastUid = null; }
      if (!unreadSep && readAtOnOpen >= 0 && m.uid === partnerUid && typeof m.ts === 'number' && m.ts > readAtOnOpen && !m.deleted && unreadOnOpen > 0) {
        unreadSep = h('div', { class: 'unread-sep', role: 'separator' }, h('span', {}, `${unreadOnOpen} okunmamış mesaj`));
        add(frag, unreadSep); lastUid = null;
      }
      let n = nodes.get(m.id);
      const v = version(m);
      if (!n || n.dataset.v !== v) { n = bubble(m); n.dataset.v = v; nodes.set(m.id, n); }
      n.classList.toggle('msg--cont', lastUid === m.uid);
      lastUid = m.uid;
      add(frag, n);
    }
    fill(list, frag);
    empty.hidden = sorted.length > 0;
    olderBtn.hidden = !hasMore || msgs.size < PAGE;
    // sayfalama anahtar sırasıyla yapılır: yüklü sunucu mesajlarının en küçük anahtarı
    oldestKey = null;
    for (const id of msgs.keys()) if (!oldestKey || id < oldestKey) oldestKey = id;
  }
  const version = (m) => [m.text, m.deleted ? 1 : 0, typeof m.ts === 'number' ? m.ts : 'p', m.uid === uid ? stateOf(m) : '',
    m.editedAt || '', JSON.stringify(m.reactions || ''), mine.favorites[m.id] ? 'f' : '', m.replyTo?.id || ''].join('|');
  // İlk açılışta: okunmamış varsa ayırıcıya, yoksa en alta git. Sonrasında yalnızca zaten en alttaysa aşağı kay.
  const renderSoon = (() => { let raf = 0; return () => { if (!raf) raf = requestAnimationFrame(() => {
    raf = 0; const stick = nearBottom(); render();
    if (initial && unreadSep) { unreadSep.scrollIntoView({ block: 'start' }); scroller.scrollTop -= 8; }
    else if (stick || initial) scrollBottom(false);
    drawDown();
  }); }; })();

  function markRead() {
    if (document.visibilityState !== 'visible' || !nearBottom()) return;
    let latest = 0;
    for (const m of msgs.values()) if (m.uid === partnerUid && typeof m.ts === 'number' && m.ts > latest) latest = m.ts;
    if (latest) markReceipt(uid, 'readAt', latest);
  }
  const markReadSoon = debounce(markRead, 300);

  scope.add(subscribeMessages({
    onAdd: (m) => {
      const isNew = !initial;
      msgs.set(m.id, m);
      const stick = nearBottom();
      renderSoon();
      if (isNew && m.uid !== uid && !stick) { newCount += 1; drawDown(false); }
      if (isNew && m.uid === uid) requestAnimationFrame(() => scrollBottom(true));
      markReadSoon();
    },
    onChange: (m) => { msgs.set(m.id, m); renderSoon(); if (pinned?.id === m.id) drawPin(); },
    onRemove: (id) => { msgs.delete(id); nodes.delete(id); renderSoon(); },
    onError: (e) => toast(errorMessage(e), { type: 'error' }),
  }, firstPage));
  scope.add(subscribeMine(uid, (v) => { mine = v; renderSoon(); }));
  scope.timeout(() => { initial = false; stuck = nearBottom(); markRead(); }, 600);
  scope.add(subscribe(() => renderSoon(), ['receipts']));
  scope.on(scroller, 'scroll', () => {
    if (nearBottom()) { newCount = 0; markReadSoon(); }
    drawDown();
    if (scroller.scrollTop < 40 && hasMore && !loadingOlder && msgs.size >= PAGE) loadOlder();
  }, { passive: true });
  scope.on(document, 'visibilitychange', markReadSoon);
  // Klavye açılıp kapanınca (alan küçülüp büyüyünce) en alttaysa en alta yapışık kal.
  let stuck = true;
  scope.on(scroller, 'scroll', () => { stuck = nearBottom(); }, { passive: true });
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => { if (stuck) scroller.scrollTop = scroller.scrollHeight; });
    ro.observe(scroller);
    scope.add(() => ro.disconnect());
  }

  async function loadOlder() {
    if (!oldestKey || loadingOlder) return;
    loadingOlder = true;
    olderBtn.textContent = 'Yükleniyor…';
    try {
      const prevH = scroller.scrollHeight;
      const older = await loadOlderMessages(oldestKey, PAGE);
      if (older.length < PAGE) hasMore = false;
      older.forEach((m) => msgs.set(m.id, m));
      render();
      scroller.scrollTop = scroller.scrollHeight - prevH;
    } catch (e) { toast(errorMessage(e), { type: 'error' }); }
    finally { loadingOlder = false; olderBtn.textContent = 'Daha eski mesajlar'; }
  }

  // ---- Bir mesaja git (yanıt alıntısı, sabitlenen, arama, favori, tarih) ----
  function flash(id) {
    const n = nodes.get(id);
    if (!n || !n.isConnected) return false;
    stuck = false;
    n.scrollIntoView({ block: 'center', behavior: 'smooth' });
    n.classList.remove('msg--flash'); void n.offsetWidth; n.classList.add('msg--flash');
    return true;
  }
  async function loadFrom(ts) {
    const { list: got, capped } = await loadSince(ts);
    got.forEach((m) => msgs.set(m.id, m));
    if (capped) toast('Bu tarihten sonraki ilk 2000 mesaj yüklendi.');
    render();
    return got;
  }
  async function jumpTo(id) {
    if (mine.hidden[id]) return toast('Bu mesajı kendinden sildin.');
    if (flash(id)) return;
    try {
      const m = await getMessage(id);
      if (!m) return toast('Mesaj bulunamadı.', { type: 'error' });
      await loadFrom(m.ts);
      requestAnimationFrame(() => flash(id));
    } catch (e) { toast(errorMessage(e), { type: 'error' }); }
  }
  async function jumpToDate(iso) {
    const [y, mo, d] = iso.split('-').map(Number);
    const ts = new Date(y, mo - 1, d).getTime();
    try {
      const got = (await loadFrom(ts)).filter((m) => !mine.hidden[m.id]);
      if (!got.length) return toast('Bu tarihten sonra mesaj yok.');
      requestAnimationFrame(() => flash(got[0].id));
    } catch (e) { toast(errorMessage(e), { type: 'error' }); }
  }

  // ---- Basılı tutma / sağ tık / klavye ----
  let press = null, menuOpen = false;
  const idOf = (el) => el?.closest?.('.msg')?.dataset.id;
  const cancelPress = () => { if (press) { clearTimeout(press.t); press.el.classList.remove('is-pressing'); press = null; } };
  scope.on(list, 'pointerdown', (e) => {
    const b = e.target.closest('.msg__bubble');
    if (!b || e.target.closest('.msg__quote') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const id = idOf(b);
    cancelPress();
    b.classList.add('is-pressing');
    press = { el: b, x: e.clientX, y: e.clientY, t: setTimeout(() => { cancelPress(); navigator.vibrate?.(12); openMenu(id); }, 450) };
  });
  scope.on(list, 'pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => scope.on(list, ev, cancelPress));
  scope.on(scroller, 'scroll', cancelPress, { passive: true });
  scope.add(cancelPress);
  scope.on(list, 'contextmenu', (e) => {
    const id = idOf(e.target);
    if (!id || !e.target.closest('.msg__bubble')) return;
    e.preventDefault(); cancelPress(); openMenu(id);
  });
  scope.on(list, 'click', (e) => {
    const q = e.target.closest('.msg__quote');
    if (q) { jumpTo(q.dataset.jump); return; }
    const r = e.target.closest('.react-chip');
    if (r) { const m = msgs.get(idOf(r)); if (m) toggleReaction(m, r.dataset.react); }
  });
  scope.on(list, 'keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.classList?.contains('msg__quote')) { e.preventDefault(); jumpTo(e.target.dataset.jump); return; }
    if (e.target.classList?.contains('msg__bubble')) { e.preventDefault(); openMenu(idOf(e.target)); }
  });

  function toggleReaction(m, emoji) {
    const cur = m.reactions?.[uid];
    reactMessage(m.id, uid, cur === emoji ? null : emoji).catch((e) => toast(errorMessage(e), { type: 'error' }));
  }

  function openMenu(id) {
    const m = msgs.get(id);
    // Dokunmatik ekranda basılı tutma hem zamanlayıcıyı hem contextmenu'yü tetikler; menü açıkken ikinciyi yok say.
    if (!m || menuOpen) return;
    menuOpen = true;
    const me = m.uid === uid;
    const sent = typeof m.ts === 'number';
    const fav = !!mine.favorites[m.id];
    const isPinned = pinned?.id === m.id;
    const act = (icon, label, fn, cls = '') => h('button', { class: `action ${cls}`, type: 'button', onclick: async () => { modal.close(); try { await fn(); } catch (e) { toast(errorMessage(e), { type: 'error' }); } } }, h('span', { svg: icons[icon] }), label);
    const reactRow = m.deleted || !sent ? null : h('div', { class: 'react-row', role: 'group', 'aria-label': 'Tepki ver' },
      QUICK_REACTIONS.map((e) => h('button', { class: `react-row__btn${m.reactions?.[uid] === e ? ' is-mine' : ''}`, type: 'button', 'aria-label': `${e} tepkisi`, onclick: () => { modal.close(); toggleReaction(m, e); } }, e)),
      h('button', { class: 'react-row__btn react-row__more', type: 'button', 'aria-label': 'Başka emoji', onclick: () => {
        modal.close();
        const pick = openModal({ title: 'Tepki seç', content: emojiPicker((e) => { pick.close(); toggleReaction(m, e); }) });
      } }, '＋'));
    const live = !m.deleted && sent;
    const modal = openModal({
      onClose: () => { menuOpen = false; },
      title: me ? 'Mesajın' : `${userName(m.uid)} mesajı`, content: h('div', { class: 'action-list' },
        reactRow,
        h('p', { class: 'action-list__preview' }, m.deleted ? 'Bu mesaj silindi' : m.text),
        live ? act('reply', 'Yanıtla', () => startReply(m)) : null,
        m.deleted ? null : act('copy', 'Kopyala', async () => { await navigator.clipboard.writeText(m.text); toast('Kopyalandı'); }),
        live ? act('star', fav ? 'Favorilerden çıkar' : 'Favorilere ekle', async () => { await setFavorite(uid, m.id, !fav); toast(fav ? 'Favorilerden çıkarıldı' : 'Favorilere eklendi ⭐'); }) : null,
        live ? act('pin', isPinned ? 'Sabitlemeyi kaldır' : 'Sabitle', async () => { await pinMessage(uid, isPinned ? null : m); toast(isPinned ? 'Sabitleme kaldırıldı' : 'Mesaj sabitlendi 📌'); }) : null,
        me && live ? act('edit', 'Düzenle', () => startEdit(m)) : null,
        sent ? act('eye', 'Benden sil', async () => {
          if (!(await confirmDialog({ title: 'Senden silinsin mi?', message: `Mesaj yalnızca senin ekranından kalkar; ${userName(partnerUid)} görmeye devam eder.`, confirmText: 'Benden sil', danger: true }))) return;
          await hideForMe(uid, m.id); toast('Mesaj senden silindi');
        }) : null,
        me && live ? act('trash', 'Herkesten sil', async () => {
          if (!(await confirmDialog({ title: 'Mesaj herkesten silinsin mi?', message: 'Mesaj iki taraf için de "Bu mesaj silindi" olarak görünecek. Geri alınamaz.', confirmText: 'Sil', danger: true }))) return;
          await deleteMessage(m.id);
          if (pinned?.id === m.id) pinMessage(uid, null).catch(() => {});
        }, 'action--danger') : null)
    });
  }

  // ---- Arama ----
  let allCache = null;
  function openSearch() {
    const input = h('input', { class: 'input', type: 'search', placeholder: 'Mesajlarda ara (en az 2 harf)', 'aria-label': 'Aranacak kelime', enterkeyhint: 'search', autofocus: true });
    const results = h('div', { class: 'search-results', 'aria-live': 'polite' }, h('p', { class: 'muted small' }, 'Kelime yaz, eşleşen mesajlar burada listelenir.'));
    const run = debounce(async () => {
      const term = input.value;
      if (term.trim().length < 2) return fill(results, h('p', { class: 'muted small' }, 'En az 2 harf yaz.'));
      try {
        if (!allCache) { fill(results, h('p', { class: 'muted small' }, 'Mesajlar yükleniyor…')); allCache = await loadAllMessages(); }
        const found = searchMessages(allCache, term, mine.hidden);
        if (!found.length) return fill(results, h('p', { class: 'muted small' }, 'Eşleşen mesaj yok.'));
        fill(results, h('p', { class: 'muted small' }, `${found.length}${found.length >= 100 ? '+' : ''} sonuç`), ...found.map((m) =>
          h('button', { class: 'search-hit', type: 'button', onclick: () => { modal.close(); jumpTo(m.id); } },
            h('small', { class: 'muted' }, `${userName(m.uid)} · ${dayLabel(m.ts)} ${formatTime(m.ts)}`),
            h('span', {}, highlightParts(m.text.slice(0, 300), term).map((p) => (p.hit ? h('mark', {}, p.t) : p.t))))));
      } catch (e) { fill(results, h('p', { class: 'text-danger small' }, errorMessage(e))); }
    }, 250);
    input.addEventListener('input', run);
    const modal = openModal({ title: 'Sohbette ara', wide: true, content: h('div', { class: 'stack' }, input, results) });
  }

  function openDate() {
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const input = h('input', { class: 'input', type: 'date', max: iso, value: iso, 'aria-label': 'Tarih', required: true });
    const modal = openModal({ title: 'Tarihe git', content: h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); if (!input.value) return; modal.close(); jumpToDate(input.value); } },
      h('p', { class: 'muted small' }, 'Seçtiğin günün ilk mesajına gidilir.'), input, h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, 'Git')) });
  }

  async function openFavorites() {
    const box = h('div', { class: 'search-results' }, h('p', { class: 'muted small' }, 'Yükleniyor…'));
    const modal = openModal({ title: '⭐ Favori mesajlar', wide: true, content: box });
    const ids = Object.entries(mine.favorites).sort((a, b) => b[1] - a[1]).slice(0, 100).map(([id]) => id);
    if (!ids.length) return fill(box, emptyState({ emoji: '⭐', title: 'Henüz favori yok', text: 'Bir mesaja basılı tut ve "Favorilere ekle"yi seç.' }));
    const got = (await Promise.all(ids.map((id) => (msgs.get(id) ? Promise.resolve(msgs.get(id)) : getMessage(id).catch(() => null))))).filter((m) => m && !m.deleted && !mine.hidden[m.id]);
    if (!got.length) return fill(box, emptyState({ emoji: '⭐', title: 'Favori mesajlar silinmiş' }));
    fill(box, ...got.map((m) => h('div', { class: 'search-hit search-hit--row' },
      h('button', { class: 'search-hit__main', type: 'button', onclick: () => { modal.close(); jumpTo(m.id); } },
        h('small', { class: 'muted' }, `${userName(m.uid)} · ${dayLabel(m.ts)} ${formatTime(m.ts)}`), h('span', {}, m.text)),
      h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Favorilerden çıkar', svg: icons.close, onclick: async (e) => {
        const row = e.currentTarget.closest('.search-hit');
        try { await setFavorite(uid, m.id, false); row.remove(); } catch (er) { toast(errorMessage(er), { type: 'error' }); }
      } }))));
  }

  function openLook() {
    const c = () => getState().prefs.chat || {};
    const wall = h('div', { class: 'look-grid', role: 'radiogroup', 'aria-label': 'Duvar kâğıdı' });
    const bub = h('div', { class: 'look-grid', role: 'radiogroup', 'aria-label': 'Balon rengi' });
    const draw = () => {
      fill(wall, ...WALLPAPERS.map(([v, l]) => h('button', { class: `look-opt look-opt--wall${(c().wall || 'none') === v ? ' is-active' : ''}`, type: 'button', role: 'radio', 'aria-checked': String((c().wall || 'none') === v), dataset: { wall: v }, onclick: () => save({ wall: v }) }, h('span', {}, l))));
      fill(bub, ...BUBBLES.map(([v, l]) => h('button', { class: `look-opt look-opt--bubble${(c().bubble || 'pink') === v ? ' is-active' : ''}`, type: 'button', role: 'radio', 'aria-checked': String((c().bubble || 'pink') === v), dataset: { bubble: v }, onclick: () => save({ bubble: v }) }, h('i', { 'aria-hidden': 'true' }), h('span', {}, l))));
    };
    const save = async (patch) => { try { await updatePrefs({ chat: patch }); } catch (e) { toast(errorMessage(e), { type: 'error' }); } draw(); };
    draw();
    openModal({ title: 'Sohbet görünümü', content: h('div', { class: 'stack' }, h('strong', {}, 'Duvar kâğıdı'), wall, h('strong', {}, 'Mesaj balonum'), bub,
      h('p', { class: 'muted small' }, 'Bu ayarlar yalnızca senin ekranını değiştirir.')) });
  }

  function openChatMenu() {
    const act = (icon, label, fn) => h('button', { class: 'action', type: 'button', onclick: () => { modal.close(); fn(); } }, h('span', { svg: icons[icon] }), label);
    const modal = openModal({ title: 'Sohbet', content: h('div', { class: 'action-list' },
      act('search', 'Sohbette ara', openSearch),
      act('calendar', 'Tarihe git', openDate),
      act('star', 'Favori mesajlar', openFavorites),
      act('sparkles', 'Görünüm (duvar kâğıdı, balon rengi)', openLook)) });
  }

  // ---- Gönderilemeyenler ----
  function markFailed(id, text, replyTo) { pending.delete(id); failed.set(id, { id, uid, text, replyTo, failed: true }); nodes.delete(id); renderSoon(); }
  function retry(m) {
    failed.delete(m.id); nodes.delete(m.id);
    try {
      const r = resendMessage(uid, m);
      track(r.id, r.text, r.replyTo, r.done);
    } catch (e) { toast(e.message, { type: 'error' }); }
    renderSoon();
  }
  function discard(m) { failed.delete(m.id); nodes.delete(m.id); outboxRemove(uid, m.id); renderSoon(); }
  function track(id, text, replyTo, done) {
    pending.add(id); justSent.add(id);
    done.then(() => { pending.delete(id); nodes.delete(id); renderSoon(); })
      .catch((err) => { msgs.delete(id); markFailed(id, text, replyTo); toast(`Mesaj gönderilemedi: ${errorMessage(err)}`, { type: 'error' }); });
  }
  // Önceki oturumdan kalan (sayfa kapanmadan gönderilemeyen) mesajlar: sunucuda yoksa "gönderilemedi" olarak göster
  (async () => {
    for (const item of readOutbox(uid)) {
      if (await messageExists(item.id)) { outboxRemove(uid, item.id); continue; }
      if (scope.disposed) return;
      failed.set(item.id, { id: item.id, uid, text: item.text, replyTo: item.replyTo || null, failed: true });
    }
    if (failed.size) renderSoon();
  })();

  // ---- Yazma alanı ----
  const draftKey = `bk.draft.${uid}`;
  const readDraft = () => { try { return localStorage.getItem(draftKey) || ''; } catch { return ''; } };
  const writeDraft = () => { if (editTarget) return; try { if (input.value) localStorage.setItem(draftKey, input.value); else localStorage.removeItem(draftKey); } catch {} };
  const saveDraft = debounce(writeDraft, 300);

  const input = h('textarea', { class: 'composer__input', rows: '1', placeholder: 'Bir şeyler yaz…', 'aria-label': 'Mesaj', maxlength: String(LIMITS.message), enterkeyhint: 'send' });
  const sendBtn = h('button', { class: 'composer__send', type: 'submit', 'aria-label': 'Gönder', svg: icons.send, disabled: true });
  const ctxIcon = h('span', { class: 'composer-ctx__icon', 'aria-hidden': 'true' });
  const ctxText = h('span', { class: 'composer-ctx__text' });
  const ctxBar = h('div', { class: 'composer-ctx', hidden: true }, ctxIcon, ctxText,
    h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Vazgeç', svg: icons.close, onclick: () => clearCtx() }));
  function setCtx(kind, m) {
    ctxBar.hidden = false;
    ctxBar.dataset.kind = kind;
    ctxIcon.textContent = kind === 'reply' ? '↩️' : '✏️';
    fill(ctxText, h('b', {}, kind === 'reply' ? `${userName(m.uid)} yanıtlanıyor` : 'Mesajı düzenliyorsun'), h('span', {}, m.text));
  }
  function clearCtx() {
    const wasEdit = !!editTarget;
    replyTarget = null; editTarget = null; ctxBar.hidden = true;
    if (wasEdit) { input.value = readDraft(); refresh(); }
  }
  function startReply(m) {
    if (editTarget) clearCtx();
    replyTarget = m; setCtx('reply', m); input.focus();
  }
  function startEdit(m) {
    writeDraft();
    replyTarget = null; editTarget = m; setCtx('edit', m);
    input.value = m.text; refresh(); input.focus();
    input.selectionStart = input.selectionEnd = input.value.length;
  }

  const insert = (text) => {
    const { selectionStart: a = input.value.length, selectionEnd: b = input.value.length } = input;
    input.value = input.value.slice(0, a) + text + input.value.slice(b);
    input.selectionStart = input.selectionEnd = a + text.length;
    input.dispatchEvent(new Event('input'));
    input.focus();
  };
  const emojiPanel = h('div', { class: 'composer__emoji', hidden: true }, emojiPicker(insert));
  const emojiBtn = h('button', { class: 'composer__btn', type: 'button', 'aria-label': 'Emoji', 'aria-expanded': 'false', svg: icons.smile, onclick: () => {
    emojiPanel.hidden = !emojiPanel.hidden; emojiBtn.setAttribute('aria-expanded', String(!emojiPanel.hidden));
  } });
  const presetBtn = h('button', { class: 'composer__btn composer__btn--emoji', type: 'button', 'aria-label': 'Romantik hazır mesajlar', onclick: () => {
    const modal = openModal({ title: '💌 Hazır mesajlar', content: h('div', { class: 'preset-list' },
      PRESET_MESSAGES.map((t) => h('button', { class: 'preset', type: 'button', onclick: () => { modal.close(); insert(input.value && !/\s$/.test(input.value) ? ` ${t}` : t); } }, t))) });
  } }, '💌');
  // Son tuştan 6 sn sonra yazma bitti sayılır (düşünürken/öneri seçerken gösterge kaybolmasın)
  const stopTyping = debounce(() => setTyping(uid, false), 6000);
  const activity = () => { if (input.value.trim()) { setTyping(uid, true); stopTyping(); } };
  const autosize = () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 140)}px`; };
  const refresh = () => { autosize(); sendBtn.disabled = !input.value.trim(); };
  input.addEventListener('input', () => {
    refresh(); saveDraft();
    if (input.value.trim()) activity(); else { stopTyping.cancel(); setTyping(uid, false); }
  });
  // iPhone klavyesi: öneri seçme/tuş olayları da 'yazıyor' sayılır
  ['keydown', 'compositionupdate', 'compositionend'].forEach((ev) => input.addEventListener(ev, () => setTimeout(activity, 0)));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !ctxBar.hidden) { e.preventDefault(); clearCtx(); return; }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); form.requestSubmit(); }
  });
  const form = h('form', { class: 'composer', onsubmit: async (e) => {
    e.preventDefault();
    const text = input.value;
    if (!text.trim()) return;
    if (text.length > LIMITS.message) { toast(`Mesaj en fazla ${LIMITS.message} karakter olabilir.`, { type: 'error' }); return; }
    if (editTarget) {
      const m = editTarget;
      if (text.trim() === m.text.trim()) { clearCtx(); return; }
      try { await editMessage(m.id, text); clearCtx(); toast('Mesaj düzenlendi'); } catch (err) { toast(errorMessage(err), { type: 'error' }); }
      return;
    }
    // Aynı metne çift dokunuş/Enter ile iki kez gönderilmesin
    const now = Date.now();
    if (text === lastSent.text && now - lastSent.at < 1500) return;
    lastSent = { text, at: now };
    try {
      const r = sendMessage(uid, text, replyTarget);
      track(r.id, r.text, r.replyTo, r.done);
      input.value = ''; saveDraft.cancel(); try { localStorage.removeItem(draftKey); } catch {}
      refresh(); emojiPanel.hidden = true;
      replyTarget = null; ctxBar.hidden = true;
      stopTyping.cancel(); setTyping(uid, false);
      input.focus();
    } catch (err) { toast(err.message, { type: 'error' }); }
  } }, emojiBtn, presetBtn, input, sendBtn);

  let lastSent = { text: '', at: 0 };
  scope.add(() => { stopTyping.cancel(); setTyping(uid, false); saveDraft.cancel(); writeDraft(); });
  // Uygulama arka plana alınınca "yazıyor" göstergesi kalksın, taslak kaydedilsin
  scope.on(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden') { stopTyping.cancel(); setTyping(uid, false); writeDraft(); } });
  page.classList.add('chat-page');
  add(page, head, pinBar, h('div', { class: 'chat-body' }, scroller, empty, downBtn), emojiPanel, ctxBar, form);
  // Taslak: kaldığın yerden devam
  const draft = readDraft();
  if (draft) { input.value = draft; refresh(); }
  empty.hidden = true;
  scope.timeout(() => { if (!msgs.size) empty.hidden = false; }, 1500);
  input.focus({ preventScroll: true });
}
