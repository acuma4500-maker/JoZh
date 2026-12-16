# games/ RTDB kurallarını 2.0 oyunları için günceller (tek seferlik; idempotent).
import json
P = 'firebase/database.rules.json'
r = json.load(open(P))
g = r['rules']['games']
OLD = '^(xox|know-me|truth-dare|emoji|memory|story|questions)$'
NEW = '^(xox|know-me|truth-dare|emoji|memory|story|questions|who-more|guess-me|would-you|word-chain|battleship|connect4|draw-guess|secret-answer|couple-quiz)$'
s = json.dumps(g, ensure_ascii=False).replace(OLD, NEW)
g = json.loads(s)
V = g.pop('.read', None) or g['invitations']['.read']
ME = "root.child('pinTry').child(auth.uid).child('person').val()"
for k in ('invitations', 'sessions', 'scores', 'history'):
    g[k] = {'.read': V, **{kk: vv for kk, vv in g[k].items() if kk != '.read'}}
PLAYER = lambda sid: f"root.child('games').child('sessions').child({sid}).child('players').child({ME}).val() === true"
STATUS = lambda sid: f"root.child('games').child('sessions').child({sid}).child('status').val()"
# Oyun içi emoji tepkisi
sess = g['sessions']['$sid']
sess['react'] = {'$p': {
    '.validate': f"$p === {ME} && newData.hasChildren(['e', 'at']) && newData.child('e').isString() && newData.child('e').val().length >= 1 && newData.child('e').val().length <= 16 && newData.child('at').val() === now",
    'e': {'.validate': True}, 'at': {'.validate': True}, '$other': {'.validate': False}}}
other = sess.pop('$other'); sess['$other'] = other
# Mühürlü cevaplar: sahibi her zaman okur; diğer oyuncu ancak KENDİ cevabı da yazılmışsa okur.
g['sealed'] = {'$sid': {'$round': {'$p': {
    '.read': f"{V} && ($p === {ME} || ({PLAYER('$sid')} && data.parent().child({ME}).exists()))",
    '.write': f"{V} && $p === {ME} && ((!data.exists() && newData.exists() && {PLAYER('$sid')} && {STATUS('$sid')} === 'active') || (data.exists() && !newData.exists() && {STATUS('$sid')} !== 'active'))",
    '.validate': "$round.matches(/^r[0-9]{1,4}q[0-9]{1,3}$/) && newData.isString() && newData.val().length >= 1 && newData.val().length <= 500"}}}}
g['sealed']['$sid']['.write'] = f"{V} && !newData.exists() && (root.child('games').child('sessions').child($sid).child('players').child({ME}).val() === true || !root.child('games').child('sessions').child($sid).child('status').exists()) && root.child('games').child('sessions').child($sid).child('status').val() !== 'active'"
# Gizli oyuncu verisi (Amiral Battı gemileri, Çiz-Tahmin kelimesi): yalnızca sahibi okur/yazar.
g['private'] = {'$sid': {'$p': {
    '.read': f"{V} && $p === {ME}",
    '.write': f"{V} && $p === {ME} && (!newData.exists() || {PLAYER('$sid')})",
    '.validate': "newData.hasChildren(['v'])",
    'v': {'.validate': 'newData.isString() && newData.val().length <= 2000'},
    '$other': {'.validate': False}}}}
# Çizim koordinatları: oyuncular okur; yalnızca o turun çizeni çizgi ekler.
g['draw'] = {'$sid': {
    '.read': f"{V} && {PLAYER('$sid')}",
    '.write': f"{V} && !newData.exists() && ({PLAYER('$sid')} || {STATUS('$sid')} === null)",
    '$turn': {
        '.write': f"{V} && !newData.exists() && {PLAYER('$sid')}",
        '$k': {
            '.write': f"{V} && !data.exists() && {PLAYER('$sid')} && {STATUS('$sid')} === 'active' && root.child('games').child('sessions').child($sid).child('state').child('drawer').val() === {ME} && $turn === 't' + root.child('games').child('sessions').child($sid).child('state').child('turnNo').val()",
            '.validate': "$turn.matches(/^t[0-9]{1,5}$/) && newData.hasChildren(['c', 'w', 'p'])",
            'c': {'.validate': "newData.isString() && newData.val().matches(/^#[0-9a-fA-F]{6}$/)"},
            'w': {'.validate': 'newData.isNumber() && newData.val() >= 1 && newData.val() <= 40'},
            'p': {'.validate': 'newData.isString() && newData.val().length >= 3 && newData.val().length <= 6000'},
            '$other': {'.validate': False}}}}}
r['rules']['games'] = g
out = json.dumps(r, indent=2, ensure_ascii=False) + '\n'
for f in (P, 'firebase/adimlar/9-database.rules.json'):
    open(f, 'w').write(out)
print('ok')
