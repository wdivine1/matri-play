const CACHE_NAME = 'matri-v2';
const DB_NAME = 'matri-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'offline-data';

const urlsToCache = [
  '/',
  '/auth',
  '/static/js/bundle.js',
  '/static/css/main.css',
  '/manifest.json'
];

// Install service worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
});

// Fetch event handler for offline support.
// Navigations stay on the network so a password-reset link is never served from an old cached page.
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Return cached version or fetch from network
        return response || fetch(event.request);
      })
  );
});

// Background sync for health check-ins
self.addEventListener('sync', (event) => {
  if (event.tag === 'health-checkin-sync') {
    event.waitUntil(syncHealthCheckins());
  }
  if (event.tag === 'doula-ping-sync') {
    event.waitUntil(syncDoulaPings());
  }
});

// IndexedDB helper functions
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
}

async function getOfflineData(type) {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(`offline-${type}`);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const data = request.result;
        resolve(data ? JSON.parse(data) : []);
      };
    });
  } catch (error) {
    console.error('Error getting offline data:', error);
    return [];
  }
}

async function removeOfflineData(type, id) {
  try {
    const data = await getOfflineData(type);
    const filtered = data.filter(item => item.id !== id);
    
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(JSON.stringify(filtered), `offline-${type}`);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (error) {
    console.error('Error removing offline data:', error);
  }
}

async function syncHealthCheckins() {
  // Sync offline health check-ins when back online
  const offlineData = await getOfflineData('health-checkins');
  for (const checkin of offlineData) {
    try {
      // Note: These functions would need to be implemented to actually sync
      // For now, this is a placeholder structure
      await removeOfflineData('health-checkins', checkin.id);
    } catch (error) {
      console.error('Failed to sync health checkin:', error);
    }
  }
}

async function syncDoulaPings() {
  // Sync offline doula pings when back online
  const offlineData = await getOfflineData('doula-pings');
  for (const ping of offlineData) {
    try {
      // Note: These functions would need to be implemented to actually sync
      // For now, this is a placeholder structure
      await removeOfflineData('doula-pings', ping.id);
    } catch (error) {
      console.error('Failed to sync doula ping:', error);
    }
  }
}