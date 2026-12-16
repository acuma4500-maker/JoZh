import test from 'node:test';
import assert from 'node:assert/strict';
import { sortMessages } from '../../js/utils/chat-logic.js';

test('mesajlar sunucu zamanına göre sıralanır; zamanı olmayan (gönderiliyor) sona gider', () => {
  const list = [
    { id: '-c', ts: 300 },
    { id: '-a', ts: 100 },
    { id: '-z' },            // henüz sunucuya ulaşmadı
    { id: '-b', ts: 100 },   // aynı zaman: anahtara göre
    { id: '-d', ts: 200 }
  ];
  assert.deepEqual(sortMessages(list).map((m) => m.id), ['-a', '-b', '-d', '-c', '-z']);
  assert.equal(list[0].id, '-c', 'orijinal dizi değişmez');
});
