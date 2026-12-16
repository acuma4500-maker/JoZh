// Ana sayfa: birliktelik sayacı, hızlı sevgi butonları ve kişiselleştirilebilir kartlar.
// Kartların sırası ve görünürlüğü kişiye özeldir (prefs.home).
import { getState, subscribe } from '../state.js';
import { userName, userEmoji, START_DATE, ALLOWED_UIDS } from '../constants.js';
import { h, fill, add } from '../utils/helpers.js';
import { icons } from '../utils/icons.js';
import { toast, openModal, confirmDialog, errorMessage, emptyState } from '../utils/ui.js';
import { relationDuration, nextAnniversary, nextMonthiversary, pad2, formatLongDate, formatTime, dayLabel, formatISODate, dueLabel, relativeTime } from '../utils/dates.js';
import { col, listen, query, orderBy, limit } from '../services/firestore.js';
import { isInviteLive } from '../services/games.js';
import { gameById } from '../games/registry.js';
import { questionOfDay } from '../utils/questions-data.js';
import { LOVE_PRESETS, DAILY_LOVE, DAILY_TASKS, pickForDay } from '../utils/romance-data.js';
import { sendLove, subscribeLove, subscribeCustom, addCustom, removeCustom, MAX_CUSTOM } from '../services/love.js';
import { presenceText, dotClass } from '../services/presence.js';
import { NOTIF_EMOJI } from '../services/notifications.js';
import { arrangeCards, fullOrder, moveItem } from '../utils/home-logic.js';
import { rtdb } from '../firebase-config.js';
import { ref, onValue, rtdbQuery, orderByChild, limitToLast } from '../vendor/firebase.js';
import { updatePrefs } from '../app.js';
import { on } from '../features.js';
import { listenCol } from '../services/shared.js';
import { nextPlan } from './plans.js';
import { moodOf } from './mood.js';
import { todayISO } from '../utils/dates.js';
import { nextOccurrence, anniversaryEvents, countdownText, diffDays, addDays } from '../utils/calendar-logic.js';

const STATUS_TR = { watchlist: 'İzlemek istediklerimiz', watching: 'İzliyoruz', watched: 'İzlediklerimiz' };

/** Kart kataloğu: [id, başlık, açıklama, bölüm] (bölüm kapalıysa kart hiç görünmez). */
export const HOME_CARDS = [
  ['counter', 'Birliktelik sayacı', 'Yıl, ay, gün, saat… ve yaklaşan dönümler'],
  ['love', 'Hızlı sevgi', 'Tek dokunuşla "Seni seviyorum"'],
  ['presence', 'Çevrim içi durumlar', 'Kim nerede, ne yapıyor'],
  ['message', 'Son mesaj', 'Sohbetteki son mesaj', 'chat'],
  ['dailyLove', 'Günlük sevgi mesajı', 'Her gün yeni bir söz'],
  ['question', 'Günün sorusu', 'Birbirinize sorun'],
  ['dailyTask', 'Günün romantik görevi', 'Her gün küçük bir jest'],
  ['special', 'Yaklaşan özel günler', 'Aylık dönüm ve yıl dönümü'],
  ['games', 'Bekleyen oyun davetleri', '', 'games'],
  ['randomMemory', 'Rastgele bir anımız', '', 'memories'],
  ['memory', 'Son anı', '', 'memories'],
  ['tasks', 'Yaklaşan yapılacaklar', '', 'tasks'],
  ['movie', 'İzlenecek film veya dizi', '', 'movies'],
  ['nextPlan', 'Yaklaşan buluşma', 'Geri sayımla bir sonraki buluşma'],
  ['events', 'Takvimde yaklaşanlar', 'Önümüzdeki günlerin etkinlikleri'],
  ['mood', 'Bugünkü ruh hallerimiz', 'İkimiz bugün nasılız?'],
  ['continue', 'İzlemeye devam et', 'Birlikte İzle\'de son açılan video', 'watch'],
  ['activity', 'Son aktivitelerimiz', 'Sana gelen son bildirimler', 'notifications'],
];
const CARD_IDS = HOME_CARDS.filter(([, , , f]) => on(f)).map(([id]) => id);
const titleOf = (id) => HOME_CARDS.find(([x]) => x === id)?.[1] || id;

export default async function home(page, { scope }) {
  const { uid, partnerUid } = getState();
  const startDate = new Date(START_DATE.year, START_DATE.month - 1, START_DATE.day);
  const muted = (t) => h('p', { class: 'muted' }, t);
  const cards = {}; // id → element

  // ---------- Sayaç ----------
  {
    const dEl = h('span', { class: 'counter-days__num' }, '0');
    const counterLabel = h('span', { class: 'counter-days__label' }, 'gündür birlikteyiz');
    const ymd = { y: h('b', {}, '0'), mo: h('b', {}, '0'), d: h('b', {}, '0') };
    const tiles = { h: h('b', {}, '00'), m: h('b', {}, '00'), s: h('b', {}, '00') };
    const ymdRow = h('div', { class: 'ymd' },
      h('div', { class: 'ymd__item' }, ymd.y, h('small', {}, 'yıl')),
      h('div', { class: 'ymd__item' }, ymd.mo, h('small', {}, 'ay')),
      h('div', { class: 'ymd__item' }, ymd.d, h('small', {}, 'gün')));
    const nextLine = h('p', { class: 'hero__next' });
    const tick = () => {
      const now = new Date();
      const d = relationDuration(now);
      ymdRow.hidden = d.future;
      if (d.future) {
        dEl.textContent = d.days.toLocaleString('tr-TR'); counterLabel.textContent = 'gün kaldı';
      } else {
        dEl.textContent = d.totalDays.toLocaleString('tr-TR'); counterLabel.textContent = 'gündür birlikteyiz';
        ymd.y.textContent = d.years; ymd.mo.textContent = d.months; ymd.d.textContent = d.days;
      }
      tiles.h.textContent = pad2(d.hours); tiles.m.textContent = pad2(d.minutes); tiles.s.textContent = pad2(d.seconds);
    };
    const drawNext = () => {
      const now = new Date();
      const mv = nextMonthiversary(now), an = nextAnniversary(now);
      const when = (n) => (n === 0 ? 'bugün 🎉' : n === 1 ? 'yarın' : `${n} gün sonra`);
      fill(nextLine, an.daysLeft <= mv.daysLeft
        ? `🎂 ${an.years}. yıl dönümümüz ${when(an.daysLeft)}`
        : `💞 ${mv.months}. ayımız ${when(mv.daysLeft)} · 🎂 ${an.years}. yıl dönümü ${when(an.daysLeft)}`);
    };
    tick(); drawNext();
    scope.interval(tick, 1000);
    scope.interval(drawNext, 60000);
    cards.counter = h('section', { class: 'hero home-card--wide', 'aria-label': 'Birliktelik sayacı' },
      h('div', { class: 'hero__glow', 'aria-hidden': 'true' }),
      h('h2', { class: 'hero__title' }, 'Bizim Kutu ', h('span', { class: 'heartbeat inline-heart', 'aria-hidden': 'true' }, '❤️')),
      h('p', { class: 'hero__names' }, ALLOWED_UIDS.map(userName).join(' & ')),
      h('div', { class: 'counter', role: 'timer', 'aria-live': 'off', 'aria-label': 'Birliktelik sayacı' },
        h('div', { class: 'counter-days' }, dEl, counterLabel),
        ymdRow,
        h('div', { class: 'counter-tiles' },
          h('div', { class: 'tile' }, tiles.h, h('small', {}, 'saat')),
          h('div', { class: 'tile' }, tiles.m, h('small', {}, 'dakika')),
          h('div', { class: 'tile' }, tiles.s, h('small', {}, 'saniye')))),
      h('p', { class: 'hero__since' }, `${formatLongDate(startDate)}'ten beri`),
      nextLine,
      h('p', { class: 'hero__note' }, `Başlangıç saati bilinmediği için ${formatLongDate(startDate)} saat 00.00 (bu cihazın saati) kabul edildi.`));
  }

  // ---------- Kart iskeleti ----------
  const card = (id, href, icon, cls = '') => {
    const body = h('div', { class: 'home-card__body' }, h('div', { class: 'sk sk--line' }), h('div', { class: 'sk sk--line sk--short' }));
    const el = h(href ? 'a' : 'section', { class: `home-card ${cls}`, href: href || undefined, dataset: { card: id } },
      h('div', { class: 'home-card__head' }, h('span', { class: 'home-card__icon', svg: icons[icon] }), h('span', { class: 'home-card__title' }, titleOf(id))), body);
    cards[id] = el;
    return { el, set: (...nodes) => fill(body, ...nodes) };
  };

  // ---------- Hızlı sevgi ----------
  {
    const grid = h('div', { class: 'love-grid' });
    let custom = [];
    const drawLove = () => fill(grid, ...[...LOVE_PRESETS.map((p) => ({ ...p, key: p.id })), ...custom.map((c) => ({ ...c, key: `c-${c.id}` }))].map((b) =>
      h('button', { class: 'love-btn', type: 'button', onclick: (e) => fire(b, e.currentTarget) }, h('span', { 'aria-hidden': 'true' }, b.emoji), h('span', {}, b.text))));
    async function fire(b, btn) {
      btn.disabled = true;
      try {
        await sendLove(uid, b);
        btn.classList.add('is-sent');
        const p = getState().presence[partnerUid];
        toast(p?.dnd ? `Gönderildi 💗 ${userName(partnerUid)} rahatsız etmeyin modunda, açınca görecek.` : `${b.emoji} ${userName(partnerUid)}'a gönderildi`);
      } catch (e) { toast(e.code === 'cooldown' ? `⏳ ${e.message}` : errorMessage(e), { type: e.code === 'cooldown' ? 'info' : 'error' }); }
      finally { setTimeout(() => { btn.disabled = false; btn.classList.remove('is-sent'); }, 1200); }
    }
    scope.add(subscribeCustom(uid, (list) => { custom = list; drawLove(); }));
    drawLove();
    const c = card('love', null, 'heart', 'home-card--wide home-card--love');
    c.set(grid, h('div', { class: 'row row--end' },
      h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => openCustom() }, '＋ Kendi butonlarım'),
      h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => openHistory() }, '🕒 Geçmiş')));
    function openCustom() {
      const emo = h('input', { class: 'input input--emoji', maxlength: '16', placeholder: '🌹', 'aria-label': 'Emoji', required: true });
      const txt = h('input', { class: 'input', maxlength: '60', placeholder: 'Örn. Bugün çok güzelsin', 'aria-label': 'Mesaj', required: true });
      const listEl = h('div', { class: 'stack' });
      const drawList = () => fill(listEl, custom.length ? custom.map((x) => h('div', { class: 'row custom-love' }, h('span', {}, `${x.emoji} ${x.text}`),
        h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': `${x.text} butonunu sil`, svg: icons.trash, onclick: async () => {
          try { await removeCustom(uid, x.id); custom = custom.filter((y) => y.id !== x.id); drawList(); } catch (e) { toast(errorMessage(e), { type: 'error' }); }
        } }))) : muted('Henüz kendi butonun yok.'));
      drawList();
      openModal({ title: 'Kendi sevgi butonlarım', content: h('div', { class: 'stack' }, listEl,
        h('form', { class: 'stack', onsubmit: async (e) => {
          e.preventDefault();
          if (custom.length >= MAX_CUSTOM) return toast(`En fazla ${MAX_CUSTOM} buton ekleyebilirsin.`, { type: 'error' });
          try { await addCustom(uid, emo.value, txt.value); emo.value = ''; txt.value = ''; toast('Buton eklendi 💗'); setTimeout(drawList, 300); } catch (er) { toast(errorMessage(er), { type: 'error' }); }
        } }, h('div', { class: 'row' }, emo, txt), h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, 'Ekle'))) });
    }
    function openHistory() {
      const box = h('div', { class: 'love-history' }, muted('Yükleniyor…'));
      const modal = openModal({ title: '💗 Sevgi geçmişimiz', content: box, onClose: () => off() });
      const off = subscribeLove((list) => {
        if (!list.length) return fill(box, emptyState({ emoji: '💌', title: 'Henüz sevgi gönderilmedi', text: 'Bir butona dokun, o hemen görsün.' }));
        fill(box, ...[...list].reverse().map((e) => h('div', { class: `love-history__item${e.from === uid ? ' is-me' : ''}` },
          h('span', { class: 'love-history__emoji', 'aria-hidden': 'true' }, e.emoji),
          h('span', {}, h('b', {}, userName(e.from)), ` ${e.text}`),
          h('small', { class: 'muted' }, typeof e.at === 'number' ? `${dayLabel(e.at)} ${formatTime(e.at)}` : ''))));
      }, 100);
      return modal;
    }
  }

  // ---------- Çevrim içi ----------
  {
    const row = h('div', { class: 'presence-row' });
    const draw = () => {
      const pr = getState().presence;
      fill(row, ...ALLOWED_UIDS.map((u) => {
        const p = pr[u];
        return h('div', { class: 'presence-card' },
          h('span', { class: 'presence-card__avatar', 'aria-hidden': 'true' }, userEmoji(u), h('span', { class: `dot ${dotClass(p)}` })),
          h('div', {}, h('strong', {}, userName(u) + (u === uid ? ' (sen)' : '')), h('small', {}, presenceText(p))));
      }));
    };
    draw();
    scope.add(subscribe(draw, ['presence']));
    scope.interval(draw, 30000);
    cards.presence = h('div', { class: 'home-card--wide home-card--bare', dataset: { card: 'presence' } }, row);
  }

  // ---------- Son mesaj ----------
  if (on('chat')) {
    const c = card('message', '#/chat', 'chat', 'home-card--wide');
    const draw = () => {
      const s = getState();
      const m = [...s.recentMessages].reverse().find((x) => !x.deleted);
      if (!m) return c.set(muted('Henüz mesaj yok. İlk "seni seviyorum"u sen yaz 💌'));
      c.set(h('p', { class: 'home-card__text' }, h('strong', {}, `${userName(m.uid)}: `), m.text),
        h('small', { class: 'muted' }, typeof m.ts === 'number' ? `${dayLabel(m.ts)} ${formatTime(m.ts)}` : 'gönderiliyor…'),
        s.unreadMessages ? h('span', { class: 'pill pill--primary' }, `${s.unreadMessages} okunmamış`) : null);
    };
    draw(); scope.add(subscribe(draw, ['recentMessages', 'unreadMessages']));
  }

  // ---------- Günlük içerikler (sabit listeden, tarihe göre) ----------
  card('dailyLove', null, 'heart', 'home-card--wide home-card--accent').set(h('p', { class: 'home-card__text home-card__love' }, pickForDay(DAILY_LOVE)));
  card('dailyTask', null, 'sparkles').set(h('p', { class: 'home-card__text' }, pickForDay(DAILY_TASKS)), h('small', { class: 'muted' }, 'Bugün birlikte deneyin'));
  {
    const c = card('question', on('games') ? '#/games' : null, 'sparkles', 'home-card--wide home-card--accent');
    questionOfDay().then((q) => c.set(h('p', { class: 'home-card__text home-card__quote' }, `“${q.text}”`), h('small', { class: 'muted' }, `${q.emoji} ${q.categoryName} · ${on('games') ? 'Soru Cevap oyununda birlikte cevaplayın' : 'Bugün birbirinize sorun 💬'}`)))
      .catch(() => c.set(muted('Soru yüklenemedi.')));
  }

  // ---------- Özel günler (yalnızca bilinen tarihler: ilişki başlangıcı) ----------
  {
    const c = card('special', null, 'calendar');
    const draw = () => {
      const now = new Date();
      const mv = nextMonthiversary(now), an = nextAnniversary(now);
      const row = (emoji, label, date, n) => h('p', { class: 'home-card__text' }, `${emoji} ${label}`, h('small', { class: 'muted' }, ` · ${formatLongDate(date)} · ${n === 0 ? 'bugün' : `${n} gün`}`));
      c.set(row('💞', `${mv.months}. ayımız`, mv.date, mv.daysLeft), row('🎂', `${an.years}. yıl dönümümüz`, an.date, an.daysLeft),
        h('small', { class: 'muted' }, 'Doğum günü gibi diğer özel günler ortak takvim eklendiğinde burada görünecek.'));
    };
    draw(); scope.interval(draw, 60000);
  }

  // ---------- Oyun davetleri ----------
  if (on('games')) {
    const c = card('games', '#/games', 'game');
    const draw = () => {
      const live = getState().invites.filter((i) => isInviteLive(i));
      const incoming = live.filter((i) => i.to === uid);
      if (!live.length) return c.set(muted('Bekleyen davet yok. Hadi bir oyun başlat 🎮'));
      c.set(...live.slice(0, 2).map((i) => h('p', { class: 'home-card__text' },
        `${gameById(i.game)?.emoji || '🎮'} ${i.to === uid ? `${userName(i.from)} seni ${gameById(i.game)?.name} oynamaya çağırıyor` : `${gameById(i.game)?.name} daveti bekliyor`}`)),
        incoming.length ? h('span', { class: 'pill pill--primary' }, 'Yanıtla') : null);
    };
    draw(); scope.add(subscribe(draw, ['invites'])); scope.interval(draw, 10000);
  }

  const fail = (c) => () => c.set(muted('Yüklenemedi. Bağlantını kontrol et.'));

  // ---------- Anılar ----------
  if (on('memories')) {
    const cLast = card('memory', '#/memories', 'book');
    const cRand = card('randomMemory', '#/memories', 'book');
    let all = [], pick = null;
    const drawRand = () => {
      if (!all.length) return cRand.set(muted('Anı defteriniz boş. İlk anınızı yazın 📖'));
      if (!pick || !all.some((m) => m.id === pick.id)) pick = all[Math.floor(Math.random() * all.length)];
      cRand.set(h('p', { class: 'home-card__text' }, `${pick.emoji || '💗'} ${pick.title}`), h('small', { class: 'muted' }, formatISODate(pick.date)),
        all.length > 1 ? h('button', { class: 'chip', type: 'button', onclick: (e) => { e.preventDefault(); e.stopPropagation(); const others = all.filter((m) => m.id !== pick.id); pick = others[Math.floor(Math.random() * others.length)]; drawRand(); } }, '🎲 Başka bir anı') : null);
    };
    scope.add(listen(query(col('memories'), orderBy('createdAt', 'desc'), limit(200)), (raw) => {
      const list = raw.filter((x) => !x.trashedAt);
      all = list;
      const m = list[0];
      if (!m) cLast.set(muted('İlk anınızı deftere yazın 📖'));
      else cLast.set(h('p', { class: 'home-card__text' }, `${m.emoji || '💗'} ${m.title}`), h('small', { class: 'muted' }, formatISODate(m.date)));
      drawRand();
    }, () => { fail(cLast)(); fail(cRand)(); }));
  }

  // ---------- Yapılacaklar ----------
  if (on('tasks')) {
    const c = card('tasks', '#/tasks', 'tasks');
    scope.add(listen(query(col('tasks'), orderBy('createdAt', 'desc'), limit(100)), (all) => {
      const open = all.filter((x) => !x.done && !x.trashedAt);
      const dated = open.filter((x) => x.dueDate).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
      const list = [...dated, ...open.filter((x) => !x.dueDate)].slice(0, 3);
      if (!list.length) return c.set(muted('Bekleyen görev yok ✨'));
      c.set(...list.map((t) => h('p', { class: 'home-card__text' }, t.title,
        h('small', { class: `muted${t.dueDate && dueLabel(t.dueDate).includes('gecikti') ? ' text-danger' : ''}` }, ` · ${t.dueDate ? dueLabel(t.dueDate) : 'Son tarih yok'}`))));
    }, fail(c)));
  }

  // ---------- Film ----------
  if (on('movies')) {
    const c = card('movie', '#/movies', 'film');
    scope.add(listen(query(col('movies'), orderBy('createdAt', 'desc'), limit(100)), (all) => {
      const items = all.filter((x) => !x.trashedAt && (x.status === 'watching' || x.status === 'watchlist'));
      const m = items.find((x) => x.status === 'watching') || items[0];
      if (!m) return c.set(muted('Listeye bir film ekleyin 🍿'));
      c.set(h('p', { class: 'home-card__text' }, `${m.kind === 'dizi' ? '📺' : '🎬'} ${m.title}`), h('small', { class: 'muted' }, STATUS_TR[m.status]));
    }, fail(c)));
  }

  // ---------- İzlemeye devam et ----------
  if (on('watch')) {
    const c = card('continue', '#/watch', 'tv');
    scope.add(onValue(rtdbQuery(ref(rtdb, 'watch/history'), orderByChild('at'), limitToLast(1)), (snap) => {
      let v = null; snap.forEach((x) => { v = x.val(); });
      if (!v) return c.set(muted('Birlikte İzle\'de bir YouTube linki açın 📺'));
      c.set(h('p', { class: 'home-card__text' }, `▶️ ${v.title || 'YouTube videosu'}`), h('small', { class: 'muted' }, `${userName(v.by)} açtı · ${relativeTime(v.at)}`));
    }, () => fail(c)()));
  }

  // ---------- Son aktiviteler ----------
  if (on('notifications')) {
    const c = card('activity', '#/notifications', 'bell', 'home-card--wide');
    const draw = () => {
      const list = getState().notifications.slice(0, 4);
      if (!list.length) return c.set(muted('Henüz aktivite yok.'));
      c.set(...list.map((n) => h('p', { class: 'home-card__text activity-line' }, `${NOTIF_EMOJI[n.type] || '🔔'} ${n.title}`, h('small', { class: 'muted' }, ` · ${relativeTime(n.createdAt)}`))));
    };
    draw(); scope.add(subscribe(draw, ['notifications']));
  }

  // ---------- Yaklaşan buluşma (geri sayım) ----------
  {
    const c = card('nextPlan', '#/plans', 'calendar');
    const today = todayISO();
    scope.add(listenCol('plans', {}, (list) => {
      const p = nextPlan(list, today);
      if (!p) return c.set(muted('Planlanmış buluşma yok. Bir tane planlayın 💑'));
      const n = diffDays(today, p.date);
      c.set(h('p', { class: 'home-card__text' }, `💑 ${p.title}`),
        h('p', { class: 'countdown' }, h('b', {}, n === 0 ? 'Bugün!' : String(n)), n === 0 ? '' : ' gün kaldı'),
        h('small', { class: 'muted' }, `${formatISODate(p.date)}${p.time ? ` ${p.time}` : ''}${p.place ? ` · ${p.place}` : ''}`));
    }, fail(c)));
  }

  // ---------- Takvimde yaklaşanlar ----------
  {
    const c = card('events', '#/calendar', 'calendar');
    const today = todayISO();
    scope.add(listenCol('events', { order: 'date', dir: 'asc', max: 300 }, (list) => {
      const up = [];
      for (const ev of list) { if (ev.done) continue; const d = nextOccurrence(ev, today); if (d && diffDays(today, d) <= 30) up.push({ ev, d }); }
      for (const a of anniversaryEvents(today, addDays(today, 30))) up.push({ ev: a, d: a.date });
      up.sort((a, b) => (a.d < b.d ? -1 : 1));
      if (!up.length) return c.set(muted('Önümüzdeki 30 günde etkinlik yok.'));
      c.set(...up.slice(0, 3).map(({ ev, d }) => h('p', { class: 'home-card__text' }, ev.title, h('small', { class: 'muted' }, ` · ${countdownText(d, today)}`))));
    }, fail(c)));
  }

  // ---------- Ruh hali ----------
  {
    const c = card('mood', '#/mood', 'heart');
    const today = todayISO();
    scope.add(listen(query(col('moods'), orderBy('date', 'desc'), limit(4)), (list) => {
      const row = (u) => { const m = list.find((x) => x.uid === u && x.date === today); const mo = m && moodOf(m.mood); return h('p', { class: 'home-card__text' }, `${userEmoji(u)} ${u === uid ? 'Sen' : userName(u)}: `, mo ? `${mo[1]} ${mo[2]}` : h('span', { class: 'muted' }, 'henüz paylaşılmadı')); };
      c.set(row(uid), row(partnerUid));
    }, fail(c)));
  }

  // ---------- Yerleşim ----------
  const grid = h('div', { class: 'home-grid' });
  const drawGrid = () => fill(grid, ...arrangeCards(CARD_IDS, getState().prefs.home).map((id) => cards[id]).filter(Boolean));
  drawGrid();
  scope.add(subscribe(drawGrid, ['prefs']));

  function openEdit() {
    let order = fullOrder(CARD_IDS, getState().prefs.home);
    let hidden = new Set(getState().prefs.home?.hidden || []);
    const listEl = h('div', { class: 'card-editor' });
    const draw = () => fill(listEl, ...order.map((id, i) => h('div', { class: `card-editor__row${hidden.has(id) ? ' is-hidden' : ''}` },
      h('label', { class: 'card-editor__check' }, h('input', { type: 'checkbox', checked: !hidden.has(id), onchange: (e) => { if (e.target.checked) hidden.delete(id); else hidden.add(id); draw(); } }), h('span', {}, titleOf(id))),
      h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': `${titleOf(id)} yukarı`, disabled: i === 0, onclick: () => { order = moveItem(order, id, -1); draw(); } }, '↑'),
      h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': `${titleOf(id)} aşağı`, disabled: i === order.length - 1, onclick: () => { order = moveItem(order, id, 1); draw(); } }, '↓'))));
    draw();
    const modal = openModal({ title: 'Ana sayfayı düzenle', content: h('div', { class: 'stack' },
      h('p', { class: 'muted small' }, 'Kartları sırala, istemediklerini gizle. Yalnızca senin ana sayfanı etkiler.'), listEl,
      h('div', { class: 'row' },
        h('button', { class: 'btn btn--ghost', type: 'button', onclick: async () => {
          if (!(await confirmDialog({ title: 'Varsayılana dönülsün mü?', message: 'Tüm kartlar varsayılan sırayla görünecek.', confirmText: 'Sıfırla' }))) return;
          order = [...CARD_IDS]; hidden = new Set(); draw();
        } }, 'Sıfırla'),
        h('button', { class: 'btn btn--primary', type: 'button', onclick: async () => {
          try { await updatePrefs({ home: { order, hidden: [...hidden] } }); modal.close(); toast('Ana sayfa kaydedildi ✨'); } catch (e) { toast(errorMessage(e), { type: 'error' }); }
        } }, 'Kaydet'))) });
  }

  add(page, grid, h('div', { class: 'center' }, h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: openEdit }, '✏️ Ana sayfayı düzenle')));
}
