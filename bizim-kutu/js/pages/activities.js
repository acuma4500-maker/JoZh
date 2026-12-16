// Romantik aktiviteler: fikir listesi, rastgele öneri, buluşma olarak planlama. (Veri yalnızca uygulamada; sunucuya yazılan tek şey planlanan buluşmadır.)
import { h, fill, add, randomInt } from '../utils/helpers.js';
import { toast, errorMessage } from '../utils/ui.js';
import { createItem } from '../services/firestore.js';
import { pageHead, tabBar } from '../utils/page-kit.js';

export const ACTIVITIES = {
  home: ['🏠 Evde', [
    'Mum ışığında ev yapımı akşam yemeği', 'Battaniye kalesi kurup film gecesi', 'Birlikte yeni bir tatlı tarifi denemek', 'Eski fotoğraflarımıza bakıp hikâyelerini anlatmak',
    'Evde mini spa: yüz maskesi ve masaj', 'Pijamalı kahvaltı ve uzun sohbet', 'Birlikte bir yapboz bitirmek', 'Salonda yavaş dans, en sevdiğimiz şarkılarla',
    'Evde karaoke gecesi', 'Birbirimize mektup yazıp aynı anda okumak', 'Masa oyunu turnuvası', 'Balkonda yıldızlara bakıp hayal kurmak',
    'Birlikte bir çalma listesi hazırlamak', 'Dünyadan bir mutfak seçip o ülkenin yemeğini yapmak', 'Evde fotoğraf çekimi: tema seçip pozlar', 'Tek bir şehri belgeselden gezip bir sonraki tatili planlamak',
  ]],
  out: ['🌆 Dışarıda', [
    'Gün batımında sahil yürüyüşü', 'Hiç gitmediğimiz bir semtte kaybolmak', 'Bir sanat galerisi ya da müze', 'Açık havada piknik',
    'Bir konser ya da sokak müziği gecesi', 'Bisiklet turu', 'Bir çömlek ya da resim atölyesi', 'Gece yarısı tatlı turu',
    'Yıldız gözlemi için şehir dışına çıkmak', 'Botanik bahçesi ya da büyük bir park', 'Bir kitapçıda birbirimize kitap seçmek', 'Lunapark ya da eğlence parkı',
    'Bir köy kahvaltısı', 'Vapur turu ve simit-çay', 'Yeni bir kafede ikimize ait bir köşe bulmak', 'Sinemada gece seansı',
  ]],
  distance: ['📱 Uzaktan', [
    'Birlikte İzle ile aynı anda film', 'Görüntülü aramada aynı yemeği yapmak', 'Uyumadan önce birbirimize masal okumak', 'Oyun Merkezi\'nde turnuva gecesi',
    'Aynı anda aynı şarkıyı dinleyip yorumlamak', 'Birbirimize sürpriz kargo göndermek', 'Gökyüzünün fotoğrafını aynı saatte çekip paylaşmak', 'Geleceğe mektup yazıp kapsüle koymak',
    'Soru-Cevap\'tan 10 soru cevaplamak', 'Sanal müze turu', 'Aynı kitabı okuyup bölüm bölüm konuşmak', 'Birlikte bir hayal panosu hazırlamak',
  ]],
  free: ['💸 Bedava', [
    'Uzun bir yürüyüş ve derin sohbet', 'Parkta kitap okumak', 'Gün doğumunu izlemek', 'Birbirimize 10 iltifat yazmak',
    'Eski mesajlarımızı okumak', 'Bir gün boyunca telefonsuz zaman', 'Birlikte ilk buluştuğumuz yere gitmek', 'Sokak hayvanlarını beslemek',
    'Evde dans dersi videosu izleyip denemek', 'Birlikte bir yapılacaklar listesi yazmak', 'Kumsalda taş toplamak', 'Bir "evet günü" yapmak',
  ]],
  special: ['🎉 Özel günler', [
    'Yıl dönümünde ilk buluşmayı yeniden canlandırmak', 'Sürpriz hazine avı', 'Bir günlük minik tatil', 'Kendi el yapımı hediyelerimizi vermek',
    'Bir fotoğraf albümü hazırlamak', 'Özel bir restoranda rezervasyon', 'Gecesi şarkılarla dolu bir yolculuk', 'Birlikte bir ağaç dikmek',
  ]],
};

export default async function activities(page) {
  let cat = 'all';
  let picked = null;
  const body = h('div', { class: 'stack' });
  const tabs = tabBar([['all', '✨ Hepsi'], ...Object.entries(ACTIVITIES).map(([k, [l]]) => [k, l])], cat, (v) => { cat = v; picked = null; draw(); });
  add(page, pageHead('Romantik Aktiviteler', 'Ne yapsak? Bir fikir seç, buluşma olarak planla.'), tabs.el, body);
  const pool = () => (cat === 'all' ? Object.values(ACTIVITIES).flatMap(([, l]) => l) : ACTIVITIES[cat][1]);

  async function plan(title) {
    try { await createItem('plans', { title: title.slice(0, 80), date: '', time: '', city: '', place: '', mapUrl: '', budget: 0, status: 'planning', activities: [title.slice(0, 120)], prep: [], gifts: [], notes: '', memoryId: '' }); toast('Buluşmalara eklendi 💑', { action: { label: 'Aç', onClick: () => { location.hash = '#/plans'; } } }); }
    catch (e) { toast(errorMessage(e), { type: 'error' }); }
  }
  function draw() {
    const list = pool();
    fill(body,
      h('section', { class: 'card activity-pick' },
        h('button', { class: 'btn btn--primary btn--block', type: 'button', onclick: () => { picked = list[randomInt(list.length)]; draw(); } }, '🎲 Bana bir fikir ver'),
        picked ? h('div', { class: 'stack pop-in' }, h('h3', { class: 'activity-pick__text' }, picked), h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => plan(picked) }, '💑 Buluşma olarak planla')) : null),
      h('ul', { class: 'activity-list' }, list.map((a) => h('li', { class: 'card activity' }, h('span', {}, a), h('button', { class: 'btn btn--ghost btn--sm', type: 'button', 'aria-label': `${a} planla`, onclick: () => plan(a) }, 'Planla')))));
  }
  draw();
}
