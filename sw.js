/* زبون: يعرض إشعارات المتجر ويفتح لوحة الطلبات عند الضغط. لا يخزّن أي ملفات. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(a=>{for(const c of a)if('focus'in c){c.navigate?.(new URL('./#orders',self.registration.scope).href).catch?.(()=>{});return c.focus()}return self.clients.openWindow('./#orders')}))});
