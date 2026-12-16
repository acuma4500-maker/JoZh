// "Ortak Alan": tüm ortak bölümlere tek yerden ulaşım (mobilde alt menüdeki son sekme).
import { h, add } from '../utils/helpers.js';
import { icons } from '../utils/icons.js';
import { on } from '../features.js';

export const SPACE_GROUPS = [
  ['Birlikte', [
    ['#/memories', '📖', 'Anı Defteri', 'Anılarımız, yorumlar', 'memories'],
    ['#/timeline', '🕰️', 'Zaman Çizelgesi', 'Tanıştığımız günden bugüne', 'memories'],
    ['#/calendar', '🗓️', 'Takvim', 'Ortak takvimimiz'],
    ['#/plans', '💑', 'Buluşmalar', 'Sıradaki buluşmamız'],
    ['#/mood', '💭', 'Ruh Hali', 'Bugün nasılız?'],
    ['#/letters', '💌', 'Mektuplar', 'Geleceğe mektup, kapsül'],
  ]],
  ['Biz', [
    ['#/about', '💞', 'Birbirimizi Tanıyalım', 'Bilgi kartlarımız'],
    ['#/goals', '🌠', 'Hayallerimiz', 'Hedefler ve hayaller'],
    ['#/savings', '🐷', 'Birikim & Bütçe', 'Plan ve kayıt'],
    ['#/tasks', '📝', 'Yapılacaklar', 'Ortak görevler', 'tasks'],
    ['#/questions', '💬', 'Soru-Cevap', 'Günün sorusu, 1000 soru'],
    ['#/activities', '🎡', 'Romantik Aktiviteler', 'Ne yapsak?'],
  ]],
  ['Eğlence & İzleme', [
    ['#/watch', '📺', 'Birlikte İzle', 'Link ile video, aynı anda', 'watch'],
    ['#/movies', '🎬', 'Film & Dizi Listesi', 'İzleme listemiz', 'movies'],
    ['#/games', '🎮', 'Oyun Merkezi', '16 oyun', 'games'],
  ]],
  ['Güvenlik & Ayarlar', [
    ['#/vault', '🔐', 'Özel Kasa', 'Şifreli notlar', 'vault'],
    ['#/stats', '📊', 'İstatistiklerimiz', 'Sayılarla biz', 'stats'],
    ['#/notifications', '🔔', 'Bildirimler', 'Son olanlar', 'notifications'],
    ['#/trash', '🗑️', 'Çöp Kutusu', '30 gün içinde geri al'],
    ['#/backup', '💾', 'Yedekleme', 'Dışa / içe aktar'],
    ['#/profile', '⚙️', 'Profil & Ayarlar', 'Tema, bildirim, görünüm'],
  ]],
];

export default async function more(page) {
  add(page, h('div', { class: 'page-head' }, h('div', {}, h('h2', { class: 'page-title' }, 'Ortak Alan'), h('p', { class: 'page-sub' }, 'Her şey bir dokunuş uzağında.'))),
    SPACE_GROUPS.map(([title, items]) => h('section', { class: 'stack' }, h('h3', { class: 'section-title' }, title),
      h('div', { class: 'more-grid' }, items.filter((x) => on(x[4])).map(([href, emoji, name, sub]) => h('a', { class: 'more-item card', href },
        h('span', { class: 'more-item__icon', 'aria-hidden': 'true' }, emoji), h('strong', {}, name), h('small', { class: 'muted' }, sub)))))));
  void icons;
}
