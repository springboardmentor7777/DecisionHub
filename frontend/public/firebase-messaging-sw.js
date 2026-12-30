
importScripts(
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js"
);
importScripts(
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js"
);

firebase.initializeApp({
  apiKey: "YOUR_EXISTING_API_KEY",
  authDomain: "YOUR_EXISTING_AUTH_DOMAIN",
  projectId: "YOUR_EXISTING_PROJECT_ID",
  storageBucket: "YOUR_EXISTING_STORAGE_BUCKET",
  messagingSenderId: "YOUR_EXISTING_SENDER_ID",
  appId: "YOUR_EXISTING_APP_ID",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.data?.title || "DecisionHub";

  const options = {
    body: payload.data?.body || "You have a new notification.",
    icon: "/favicon.svg",
    data: {
      url: payload.data?.url || "/",
    },
  };

  self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    clients.openWindow(event.notification.data?.url || "/")
  );
});
