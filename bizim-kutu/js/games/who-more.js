// OYUN — Kim Daha Çok? İkiniz de aynı anda "kim daha çok…" sorusuna birinizi seçersiniz.
// Seçimler mühürlüdür (RTDB kuralları): karşı taraf seçmeden kimse göremez.
import { shuffle } from '../utils/helpers.js';
import { sealedGame } from './sealed.js';
import { WHO_MORE } from './pair-data.js';

export const ROUNDS = 10;
export const pickWhoMore = (n = ROUNDS) => shuffle(WHO_MORE.map((_, i) => i)).slice(0, n);

export default sealedGame({
  rounds: ROUNDS, coop: true,
  pick: () => pickWhoMore(),
  prompt: (i) => ({ sub: 'Birinizi seçin 👇', title: `Kim daha çok ${WHO_MORE[i]}?` }),
  options: (i, { api }) => [[api.me, `${api.emoji(api.me)} Ben`], [api.partner, `${api.emoji(api.partner)} ${api.name(api.partner)}`]],
  label: (i, v, { api }) => (v === '-' || !v ? '—' : api.name(v)),
  judge: (i, a, { api }) => {
    const match = a[api.me] === a[api.partner];
    return { match, note: match ? 'Aynı kişiyi seçtiniz 💞' : 'Farklı düşündünüz 😄 Kim haklı, tartışın!' };
  },
});
