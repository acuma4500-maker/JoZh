// Çevrim içi durum hesapları (saf fonksiyonlar; birim testli).
import { lastSeenText } from './dates.js';

const TYPING_STALE_MS = 8000;

/** Sayfa yolundan aktivite. */
export function activityOf(route) {
  if (route.startsWith('/play')) return 'game';
  if (route === '/watch') return 'youtube';
  if (route === '/chat') return 'chat';
  return '';
}

/** Bağlantı kayıtlarından kişinin durumu (saf fonksiyon; birim testli). */
export function summarize(p, typing, now = Date.now()) {
  const conns = Object.values(p?.connections || {}).map((c) => (c === true ? { state: 'active', act: '', at: 0 } : c)).filter(Boolean);
  const online = conns.length > 0;
  const active = conns.filter((c) => c.state !== 'away').sort((a, b) => (b.at || 0) - (a.at || 0));
  return {
    online,
    state: !online ? 'offline' : active.length ? 'active' : 'away',
    act: active[0]?.act || '',
    typing: !!(online && typing?.typing && now - (typing.ts || 0) < TYPING_STALE_MS),
    dnd: !!p?.dnd,
    hide: !!p?.hide,
    lastSeen: p?.lastSeen || 0,
  };
}

/** Kısa durum metni: "🟢 Çevrim içi", "🟡 Uzakta", "🎮 Oyun oynuyor", "Son görülme 5 dakika önce"… */
export function presenceText(p, now = Date.now()) {
  if (!p || !p.online) return p ? lastSeenText(p.lastSeen, now) : 'Çevrim dışı';
  if (p.dnd) return '❤️ Rahatsız etmeyin';
  if (p.hide) return p.state === 'away' ? '🟡 Uzakta' : '🟢 Çevrim içi';
  if (p.typing) return '💬 Mesaj yazıyor';
  if (p.state === 'away') return '🟡 Uzakta';
  if (p.act === 'game') return '🎮 Oyun oynuyor';
  if (p.act === 'youtube') return '📺 YouTube izliyor';
  if (p.act === 'movie') return '🍿 Film izliyor';
  return '🟢 Çevrim içi';
}
export const dotClass = (p) => (!p?.online ? 'dot--off' : p.dnd ? 'dot--dnd' : p.state === 'away' ? 'dot--away' : 'dot--on');

