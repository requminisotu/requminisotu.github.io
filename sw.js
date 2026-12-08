
const CACHE_VERSION = '2026-12-09-6';
const CACHE_NAME = `energoset-${CACHE_VERSION}`;

const CORE_ASSETS = [
  './',
  'index.html',
  'manifest.json',
  'flutter_bootstrap.js',
  'flutter.js',
  'main.dart.js',
  'version.json',
  'favicon.png',
  'icons/Icon-192.png',
  'icons/Icon-512.png',
  'icons/Icon-maskable-192.png',
  'icons/Icon-maskable-512.png',
  'icons/apple-touch-icon-180.png',
  'assets/AssetManifest.bin',
  'assets/AssetManifest.bin.json',
  'assets/FontManifest.json',
  'assets/fonts/MaterialIcons-Regular.otf',
  'assets/packages/cupertino_icons/assets/CupertinoIcons.ttf',
  'assets/shaders/ink_sparkle.frag',
  'assets/shaders/stretch_effect.frag',
  'assets/assets/audio/bg_music.wav',
  'assets/assets/audio/error.wav',
  'assets/assets/audio/rotate.wav',
  'assets/assets/audio/win.wav',
  'assets/assets/images/bg_game.svg',
  'assets/assets/images/hospital.svg',
  'assets/assets/images/house.svg',
  'assets/assets/images/logo.svg',
  'assets/assets/images/mascot.svg',
  'assets/assets/images/mascot_ai.jpg',
  'assets/assets/images/menu_bg.svg',
  'assets/assets/images/school.svg',
  'assets/assets/images/sun.svg',
  'assets/assets/images/waster_lamp.svg',
  'assets/assets/images/waster_tv.svg',
  'assets/assets/images/water.svg',
  'assets/assets/images/wind.svg',
  'assets/assets/images/icons/hospital.png',
  'assets/assets/images/icons/house.png',
  'assets/assets/images/icons/school.png',
  'assets/assets/images/icons/sun.png',
  'assets/assets/images/icons/waster_lamp.png',
  'assets/assets/images/icons/waster_tv.png',
  'assets/assets/images/icons/water.png',
  'assets/assets/images/icons/wind.png',
  'assets/assets/images/menu/mascot_bear.png',
  'assets/assets/images/menu/menu_background.png',
  'assets/assets/images/menu/title_lamp.png',
  'assets/assets/images/rules/background.png',
  'assets/assets/images/rules/bear.png',
  'assets/assets/images/wires/straight.png',
  'assets/assets/images/wires/corner.png',
  'assets/assets/images/wires/tee.png',
  'assets/assets/images/wires/cross.png',
  'assets/assets/images/ending/ending_city_night.png',
  'assets/assets/images/ending/ending_star_core.png',
  'assets/assets/images/ending/ending_star.png',
  'assets/assets/images/ending/ending_constellation.png',
  'assets/assets/images/ending/ending_medal.png',
  'assets/assets/images/ending/ending_diploma_frame.png',
  'canvaskit/canvaskit.js',
  'canvaskit/canvaskit.wasm',
  'canvaskit/chromium/canvaskit.js',
  'canvaskit/chromium/canvaskit.wasm',
  'canvaskit/skwasm.js',
  'canvaskit/skwasm.wasm',
];

const NETWORK_FIRST = [
  '/main.dart.js',
  '/flutter_bootstrap.js',
  '/flutter.js',
  '/manifest.json',
  '/version.json',
  '/index.html',
];

const LARGE_ASSET = /(main\.dart\.js|canvaskit\.wasm|skwasm\.wasm)$/;

async function addWithRetry(cache, url, attempts, useReload) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const request = new Request(url, useReload ? { cache: 'reload' } : undefined);
      const response = await fetch(request);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await cache.put(request, response);
      return true;
    } catch (error) {
      if (attempt === attempts) {
        console.warn('[SW] не удалось закэшировать', url, error);
        return false;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
  return false;
}

async function precache(cache, urls) {
  const small = urls.filter((url) => !LARGE_ASSET.test(url));
  const large = urls.filter((url) => LARGE_ASSET.test(url));

  const queue = [...small];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        await addWithRetry(cache, queue.shift(), 2, true);
      }
    }),
  );

  for (const url of large) {

    await addWithRetry(cache, url, 3, true);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await precache(cache, CORE_ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
    );
    await self.clients.claim();
  })());
});

function isNetworkFirst(url) {

  return NETWORK_FIRST.some((name) =>
    url.pathname.endsWith(name.replace(/^\
  );
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;

    const index = await cache.match('index.html', { ignoreSearch: true });
    if (index) return index;

    return new Response('Нет сети — попробуйте позже.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const hasRange = request.headers.has('range');

  if (hasRange) {

    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) {
      try {
        return await sliceCached(request, cached);
      } catch (error) {
        return cached;
      }
    }
  }

  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    return new Response('Ресурс недоступен офлайн.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function sliceCached(request, cached) {
  const buffer = await cached.arrayBuffer();
  const total = buffer.byteLength;
  const match = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
  if (!match) return cached;

  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : total - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return cached;
  end = Math.min(end, total - 1);

  if (start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }

  const chunk = buffer.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(chunk.byteLength),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=31536000',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.toLowerCase().endsWith('.apk')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  if (isNetworkFirst(url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});
