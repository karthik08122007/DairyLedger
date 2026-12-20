self.addEventListener("push",event=>event.waitUntil(self.registration.showNotification("DairyLedger",{body:"Open your shop to see updates.",icon:"/192.png"})))
self.addEventListener("notificationclick",event=>{event.notification.close();event.waitUntil(self.clients.openWindow("/"))})
