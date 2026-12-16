// Küçük arayüz sesleri (WebAudio, dosya indirmez). Profilde "Sesler" kapalıysa hiç çalmaz.
let ctx = null;
const TONES = { pop: [660, 0.06], ok: [880, 0.09], win: [1046, 0.18], bad: [220, 0.12], tick: [1320, 0.03] };

export function soundOn() { return document.documentElement.dataset.sound === 'on'; }

export function playSound(kind = 'pop') {
  if (!soundOn()) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const [freq, dur] = TONES[kind] || TONES.pop;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur + 0.02);
  } catch { /* ses desteklenmiyorsa sessiz geç */ }
}
