// Sayfa/oyun modüllerinin saf fonksiyonlarını Node'da test edebilmek için asgari tarayıcı taklidi.
// (Firebase yalnızca başlatılır; ağ isteği yapılmaz.)
const store = new Map();
globalThis.location ??= { hostname: 'localhost', protocol: 'http:', host: 'localhost', origin: 'http://localhost', href: 'http://localhost/', hash: '', search: '', pathname: '/' };
globalThis.window ??= globalThis;
globalThis.localStorage ??= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage ??= globalThis.localStorage;
globalThis.document ??= { documentElement: { dataset: {}, classList: { contains: () => false, toggle() {} } }, addEventListener() {}, querySelector: () => null, visibilityState: 'visible' };
globalThis.addEventListener ??= () => {};
