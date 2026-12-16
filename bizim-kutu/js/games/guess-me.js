// OYUN — Beni Tahmin Et. Her soruda biri kendisi için doğru seçeneği gizlice işaretler,
// diğeri tahmin eder. Doğru tahmin 1 puan; sıra her soruda değişir.
import { shuffle } from '../utils/helpers.js';
import { otherOf } from './common.js';
import { sealedGame } from './sealed.js';
import { GUESS_ME } from './pair-data.js';

export const ROUNDS = 8;
export const pickGuessMe = (n = ROUNDS) => shuffle(GUESS_ME.map((_, i) => i)).slice(0, n);

/** Saf puanlama: tahmin eden, konu olan kişiyle aynı seçeneği işaretlediyse 1 puan alır. */
export function judgeGuess(answers, subject, players) {
  const guesser = otherOf(players, subject);
  const match = answers[subject] !== '-' && answers[subject] === answers[guesser];
  return { match, points: { [guesser]: match ? 1 : 0 } };
}

export default sealedGame({
  rounds: ROUNDS,
  pick: () => pickGuessMe(),
  prompt: (i, { api, subject, iAmSubject }) => (iAmSubject
    ? { sub: 'Kendin için dürüstçe işaretle 🙈', title: GUESS_ME[i].q }
    : { sub: `${api.name(subject)} kendisi için ne işaretledi? Tahmin et 🤔`, title: `${api.name(subject)}: “${GUESS_ME[i].q}”` }),
  options: (i) => GUESS_ME[i].o.map((t, k) => [String(k), t]),
  label: (i, v) => (v === '-' || v === undefined ? '—' : GUESS_ME[i].o[+v]),
  judge: (i, a, { api, subject }) => {
    const r = judgeGuess(a, subject, [api.me, api.partner]);
    const guesser = otherOf([api.me, api.partner], subject);
    return { ...r, note: r.match ? `${api.name(guesser)} bildi! +1 🎯` : `${api.name(guesser)} bilemedi 🙈` };
  },
});
