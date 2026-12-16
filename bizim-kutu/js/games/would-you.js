// OYUN — Hangisini Seçerdin? İki seçenekten birini aynı anda, gizlice seçersiniz.
import { shuffle } from '../utils/helpers.js';
import { sealedGame } from './sealed.js';
import { WOULD_YOU } from './pair-data.js';

export const ROUNDS = 10;
export const pickWouldYou = (n = ROUNDS) => shuffle(WOULD_YOU.map((_, i) => i)).slice(0, n);

export default sealedGame({
  rounds: ROUNDS, coop: true,
  pick: () => pickWouldYou(),
  prompt: (i) => ({ sub: 'Hangisini seçerdin?', title: `${WOULD_YOU[i][0]} mı, ${WOULD_YOU[i][1]} mi?` }),
  options: (i) => [['a', `🅰️ ${WOULD_YOU[i][0]}`], ['b', `🅱️ ${WOULD_YOU[i][1]}`]],
  label: (i, v) => (v === 'a' ? WOULD_YOU[i][0] : v === 'b' ? WOULD_YOU[i][1] : '—'),
  judge: (i, a, { api }) => {
    const match = a[api.me] === a[api.partner] && a[api.me] !== '-';
    return { match, note: match ? 'Aynı seçim! 💞' : 'Farklı seçtiniz — neden, anlatın 😊' };
  },
});
