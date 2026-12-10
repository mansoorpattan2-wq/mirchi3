const CACHE_NAME = "mirchi-rakshak-offline-v3";

const PRECACHE_URLS = [
  "/",
  "/home",
  "/scan",
  "/chat",
  "/market",
  "/weather",
  "/profile",
  "/history",
  "/advisor",
  "/tools",
  "/manifest.webmanifest",
  "/mirchi-icon.svg",
  "/favicon.ico",
  "/models/chili-disease/model.json",
  "/models/chili-disease/classes.txt",
  "/models/evidential-mobilenetv3/model_int8.onnx",
  "/models/evidential-mobilenetv3/metadata.json",
  "/ort/ort-wasm-simd-threaded.mjs",
  "/ort/ort-wasm-simd-threaded.wasm",
  "/demo-scans/healthy-leaf.jpg",
  "/demo-scans/curl-virus.jpg",
  "/demo-scans/bacterial-spot.jpg",
  "/demo-scans/cercospora-leaf-spot.jpg",
  "/demo-scans/nutrient-deficiency.jpg",
  "/demo-scans/powdery-mildew.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache server function RPC calls
  if (url.pathname.startsWith("/_serverFn") || url.pathname.startsWith("/api/")) {
    return;
  }

  // Cache-first for static build assets, images, and TFJS model files
  const isStaticAsset =
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/models/") ||
    /\.(js|css|png|jpg|jpeg|svg|ico|bin|json|woff2?)$/i.test(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  // Network-first with cached fallback for page navigation
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match("/home") || caches.match("/"))
        )
    );
  }
});
