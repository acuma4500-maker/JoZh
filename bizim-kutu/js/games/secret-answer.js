// OYUN — Gizli Cevap. Aynı soruya ikiniz de yazarsınız; cevaplar veritabanı kurallarıyla
// mühürlüdür: karşı taraf KENDİ cevabını yazmadan seninkini okuyamaz. Sonra ikisi birden açılır.
import { shuffle } from '../utils/helpers.js';
import { allQuestions } from '../utils/questions-data.js';
import { sealedGame } from './sealed.js';

export const ROUNDS = 6;
const norm = (s) => String(s || '').trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');

export default sealedGame({
  rounds: ROUNDS, coop: true, summaryTitle: 'Gizli cevaplar açıldı 💌',
  // Sorular 1000'lik soru havuzundan seçilir; metin durumda saklanır (iki cihaz aynı soruyu görür).
  pick: async () => shuffle(await allQuestions()).slice(0, ROUNDS).map((q) => q.text),
  prompt: (q) => ({ sub: 'Cevabını yaz; ikiniz de yazınca aynı anda açılır 🔒', title: q }),
  options: () => null,
  judge: (q, a, { api }) => {
    const match = norm(a[api.me]) === norm(a[api.partner]);
    return { match, note: match ? 'Birebir aynı cevap! 😍' : '' };
  },
});
