// APEX GP v10: service worker pembersih -- jika versi lama pernah mendaftarkan SW, berkas ini menggantikannya lalu menghapus diri dan semua cache.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (!k.startsWith('apexgp-glb-')) await caches.delete(k); await self.registration.unregister(); const cl = await self.clients.matchAll(); cl.forEach(c => c.navigate(c.url)); })()));
