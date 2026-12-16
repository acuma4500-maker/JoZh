// Şemaya dayalı form ve doğrulama. Şema alanları Firestore kurallarındaki sınırlarla aynıdır.
// Alan türleri: text, textarea, date, time, select, number, url, list, checklist, emoji, toggle
import { h, add, fill } from './helpers.js';
import { field, counted, emojiPicker, errorMessage, setLoading } from './ui.js';
import { cleanText, isISODate } from './validation.js';

const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const isHttpsUrl = (s) => /^https:\/\/[^\s<>"']{3,}$/i.test(s);

/**
 * Saf doğrulama: ham değerleri şemaya göre temizler.
 * Döner: { ok: true, data } ya da { ok: false, error, key }
 */
export function validateRecord(schema, raw) {
  const data = {};
  for (const f of schema) {
    const label = f.label || f.key;
    let v = raw[f.key];
    switch (f.type) {
      case 'text': case 'textarea': case 'url': {
        v = cleanText(v ?? '', Infinity, { multiline: f.type === 'textarea' });
        if (f.required && !v) return { ok: false, key: f.key, error: `${label} boş bırakılamaz.` };
        if (f.max && v.length > f.max) return { ok: false, key: f.key, error: `${label} en fazla ${f.max} karakter olabilir.` };
        if (f.type === 'url' && v && !isHttpsUrl(v)) return { ok: false, key: f.key, error: `${label} https:// ile başlayan bir bağlantı olmalı.` };
        break;
      }
      case 'date':
        v = String(v ?? '');
        if (!v && f.required) return { ok: false, key: f.key, error: `${label} seç.` };
        if (v && !isISODate(v)) return { ok: false, key: f.key, error: `Geçerli bir ${label.toLowerCase()} seç.` };
        break;
      case 'time':
        v = String(v ?? '');
        if (v && !isTime(v)) return { ok: false, key: f.key, error: `Geçerli bir saat seç.` };
        if (!v && f.required) return { ok: false, key: f.key, error: `${label} seç.` };
        break;
      case 'select': {
        const vals = f.options.map((o) => String(o[0]));
        v = v === undefined || v === null || v === '' ? String(f.default ?? f.options[0][0]) : String(v);
        if (!vals.includes(v)) return { ok: false, key: f.key, error: `${label} geçersiz.` };
        if (typeof f.options[0][0] === 'number') v = Number(v);
        break;
      }
      case 'number': {
        if (v === '' || v === undefined || v === null) { if (f.required) return { ok: false, key: f.key, error: `${label} gir.` }; v = f.default ?? 0; break; }
        v = Number(String(v).replace(',', '.'));
        if (!Number.isFinite(v)) return { ok: false, key: f.key, error: `${label} bir sayı olmalı.` };
        v = f.integer === false ? Math.round(v * 100) / 100 : Math.round(v);
        if (f.min !== undefined && v < f.min) return { ok: false, key: f.key, error: `${label} en az ${f.min} olmalı.` };
        if (f.max !== undefined && v > f.max) return { ok: false, key: f.key, error: `${label} en fazla ${f.max} olabilir.` };
        break;
      }
      case 'list': {
        const arr = Array.isArray(v) ? v : String(v ?? '').split('\n');
        v = arr.map((x) => cleanText(x, f.itemMax || 120, { multiline: false })).filter(Boolean);
        if (v.length > (f.maxItems || 30)) return { ok: false, key: f.key, error: `${label} en fazla ${f.maxItems || 30} madde olabilir.` };
        break;
      }
      case 'checklist': {
        const arr = Array.isArray(v) ? v : [];
        v = arr.map((x) => ({ t: cleanText(x?.t ?? '', f.itemMax || 120, { multiline: false }), done: !!x?.done })).filter((x) => x.t);
        if (v.length > (f.maxItems || 40)) return { ok: false, key: f.key, error: `${label} en fazla ${f.maxItems || 40} madde olabilir.` };
        break;
      }
      case 'emoji':
        v = String(v || f.default || '💗').slice(0, 16);
        break;
      case 'toggle':
        v = !!v;
        break;
      default:
        throw new Error(`Bilinmeyen alan türü: ${f.type}`);
    }
    data[f.key] = v;
  }
  return { ok: true, data };
}

/** Düzenlenebilir kontrol listesi (alt görevler, hazırlık listesi). */
function checklistInput(items = [], placeholder = 'Yeni madde') {
  let list = items.map((x) => ({ ...x }));
  const box = h('div', { class: 'checklist' });
  const input = h('input', { class: 'input', placeholder, maxLength: 120, enterkeyhint: 'done' });
  const addItem = () => { const t = input.value.trim(); if (!t) return; list.push({ t, done: false }); input.value = ''; draw(); input.focus(); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } });
  const rows = h('div', { class: 'checklist__rows' });
  function draw() {
    fill(rows, ...list.map((it, i) => h('div', { class: `checklist__row${it.done ? ' is-done' : ''}` },
      h('input', { type: 'checkbox', checked: it.done, 'aria-label': `${it.t} tamamlandı`, onchange: (e) => { it.done = e.target.checked; draw(); } }),
      h('span', {}, it.t),
      h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': `${it.t} sil`, onclick: () => { list.splice(i, 1); draw(); } }, '✕'))));
  }
  draw();
  add(box, rows, h('div', { class: 'row' }, input, h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: addItem }, 'Ekle')));
  return { el: box, get value() { return list; } };
}

/**
 * Şemadan form oluşturur. onSubmit(data) bir söz döndürür; hata olursa formda gösterilir.
 */
export function buildForm({ schema, values = {}, submitLabel = 'Kaydet', onSubmit, extra = null }) {
  const getters = {};
  const nodes = [];
  let row = [];
  const flush = () => { if (row.length) { nodes.push(row.length > 1 ? h('div', { class: 'grid-2' }, row) : row[0]); row = []; } };
  for (const f of schema) {
    const v = values[f.key] ?? f.default;
    let control, node;
    switch (f.type) {
      case 'textarea':
        control = h('textarea', { class: 'input', rows: String(f.rows || 3), placeholder: f.placeholder || '', value: v ?? '' });
        node = field(f.label, f.max ? counted(control, f.max) : control, f.hint);
        if (f.max) control.id ||= node.querySelector('textarea').id;
        getters[f.key] = () => control.value; break;
      case 'select':
        control = h('select', { class: 'input' }, f.options.map(([val, lab]) => h('option', { value: String(val), selected: String(v ?? f.options[0][0]) === String(val) }, lab)));
        node = field(f.label, control, f.hint); getters[f.key] = () => control.value; break;
      case 'list':
        control = h('textarea', { class: 'input', rows: '3', placeholder: f.placeholder || 'Her satıra bir madde', value: Array.isArray(v) ? v.join('\n') : '' });
        node = field(f.label, control, f.hint || 'Her satıra bir madde yaz.'); getters[f.key] = () => control.value; break;
      case 'checklist': {
        const cl = checklistInput(Array.isArray(v) ? v : [], f.placeholder);
        node = h('div', { class: 'field' }, h('span', { class: 'field__label' }, f.label), cl.el); getters[f.key] = () => cl.value; break;
      }
      case 'emoji': {
        let cur = v || f.default || '💗';
        const btn = h('button', { class: 'emoji-choice', type: 'button', 'aria-label': `${f.label}: ${cur}` }, cur);
        const picker = emojiPicker((e) => { cur = e; btn.textContent = e; btn.setAttribute('aria-label', `${f.label}: ${e}`); picker.hidden = true; }, f.set);
        picker.hidden = true; btn.addEventListener('click', () => { picker.hidden = !picker.hidden; });
        node = h('div', { class: 'field' }, h('span', { class: 'field__label' }, f.label), btn, picker); getters[f.key] = () => cur; break;
      }
      case 'toggle':
        control = h('input', { type: 'checkbox', checked: !!v });
        node = h('label', { class: 'check-row' }, control, h('span', {}, f.label)); getters[f.key] = () => control.checked; break;
      default: {
        const type = { text: 'text', url: 'url', date: 'date', time: 'time', number: 'number' }[f.type];
        control = h('input', { class: 'input', type, value: v ?? '', placeholder: f.placeholder || '', inputmode: f.type === 'number' ? 'decimal' : undefined, step: f.type === 'number' ? 'any' : undefined, maxLength: f.max || undefined });
        node = field(f.label, control, f.hint); getters[f.key] = () => control.value;
      }
    }
    if (f.half) { row.push(node); if (row.length === 2) flush(); } else { flush(); nodes.push(node); }
  }
  flush();
  const err = h('p', { class: 'form-error', role: 'alert' });
  const save = h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, submitLabel);
  const form = h('form', { class: 'form', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    err.textContent = '';
    const raw = Object.fromEntries(Object.entries(getters).map(([k, g]) => [k, g()]));
    const res = validateRecord(schema, raw);
    if (!res.ok) { err.textContent = res.error; return; }
    setLoading(save, true, 'Kaydediliyor…');
    try { await onSubmit(res.data); } catch (e2) { err.textContent = errorMessage(e2); } finally { setLoading(save, false); }
  } }, nodes, extra, err, save);
  return form;
}
