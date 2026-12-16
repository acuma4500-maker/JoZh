// Romantik hazır içerikler (sabit liste; yapay zekâ tarafından üretilmez, cihazda saklanır).

/** Sohbet için romantik hazır mesajlar. */
export const PRESET_MESSAGES = [
  'Seni çok seviyorum ❤️',
  'Şu an yanımda olsan keşke 🥺',
  'Aklım hep sende 💭',
  'Günaydın güzel insan ☀️ Günün seninle başlasın',
  'İyi geceler aşkım, rüyalarında ben olayım 🌙',
  'Seninle her şey daha güzel 💗',
  'Sesini duymayı çok özledim 📞',
  'Bugün de seni seçiyorum 💍',
  'Gülüşün aklıma geldi, gülümsedim 😊',
  'Sana sarılmak istiyorum 🫂',
  'Bizim kutumuz en sevdiğim yer 📦',
  'Seninle yaşlanmak istiyorum 👵🏻👴🏻',
];

/** Hızlı sevgi butonları (varsayılan). */
export const LOVE_PRESETS = [
  { id: 'love', emoji: '❤️', text: 'Seni seviyorum' },
  { id: 'miss', emoji: '🥺', text: 'Seni özledim' },
  { id: 'hug', emoji: '🫂', text: 'Sana sarılmak istiyorum' },
  { id: 'kiss', emoji: '😘', text: 'Sana öpücük gönderdim' },
  { id: 'think', emoji: '💭', text: 'Aklımdasın' },
  { id: 'call', emoji: '📞', text: 'Müsait olunca beni ara' },
  { id: 'morning', emoji: '☀️', text: 'Günaydın aşkım' },
  { id: 'night', emoji: '🌙', text: 'İyi geceler aşkım' },
  { id: 'near', emoji: '💗', text: 'Yanında olmak istiyorum' },
  { id: 'movie', emoji: '🍿', text: 'Birlikte film izleyelim' },
  { id: 'game', emoji: '🎮', text: 'Oyun oynayalım' },
];

/** Günlük sevgi mesajları (tarihe göre sırayla seçilir). */
export const DAILY_LOVE = [
  'Birlikte geçen her gün, kutumuza eklenen yeni bir hazine.',
  'Bugün ona küçük bir sürpriz yapmaya ne dersin?',
  'Sevgi, her gün yeniden seçmektir.',
  'En güzel yer: yan yana olduğunuz yer.',
  'Bugün birbirinize bir iltifat edin 💐',
  'Küçük şeyler büyük mutluluklardır: bir mesaj, bir gülümseme.',
  'Aranızdaki mesafe ne olursa olsun, kalpleriniz aynı yerde.',
  'Bugün ilk tanıştığınız günü hatırlayın 💭',
  'Birlikte güldüğünüz her an, en değerli anınız.',
  'Bugün "iyi ki varsın" demenin tam zamanı.',
  'Sevgi paylaştıkça çoğalır.',
  'Bir şarkı seçin ve aynı anda dinleyin 🎶',
  'Hayallerinizi konuşmak için harika bir gün.',
  'Ona neden onu sevdiğini bir cümleyle söyle.',
];

/** Günün romantik görevi (tarihe göre sırayla seçilir). */
export const DAILY_TASKS = [
  'Birbirinize en sevdiğiniz ortak anınızı yazın 📖',
  'Birbirinize bir şarkı önerin 🎵',
  'Bugün bir fotoğrafınızı hatırlayıp hikâyesini anlatın 📸',
  'Partnerine 3 güzel özelliğini söyle 💐',
  'Birlikte bir sonraki buluşmanızı hayal edin ✈️',
  'Birbirinize sesli "seni seviyorum" deyin 📞',
  'Bugün birlikte bir oyun oynayın 🎮',
  'Ona küçük bir sürpriz not bırak 💌',
  'Birlikte izlemek istediğiniz bir film seçin 🍿',
  'Bugün birbirinize teşekkür edin 🙏',
  'Gelecekte birlikte yapmak istediğiniz 1 şeyi yazın 🌟',
  'İlk mesajlaşmanızı hatırlayın 💬',
];

/** Tarihe göre sabit seçim (aynı gün iki cihazda aynı içerik). */
export function pickForDay(list, date = new Date()) {
  const n = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return list[((n % list.length) + list.length) % list.length];
}
