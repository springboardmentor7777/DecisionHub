
import { getToken, onMessage } from "firebase/messaging";
import { messagingPromise } from "../firebase/firebase.js";
import {
  registerDeviceToken,
  removeDeviceToken,
} from "./decisionApi.js";

export async function enablePushNotifications(authToken) {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    throw new Error("Your browser does not support push notifications.");
  }

  if (!import.meta.env.VITE_FIREBASE_VAPID_KEY) {
    throw new Error("Firebase VAPID key is not configured.");
  }

  const messaging = await messagingPromise;

  if (!messaging) {
    throw new Error("Firebase messaging is not supported by this browser.");
  }

  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    throw new Error("Notification permission was not granted.");
  }

  const serviceWorkerRegistration =
    await navigator.serviceWorker.register("/firebase-messaging-sw.js");

  const fcmToken = await getToken(messaging, {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration,
  });

  if (!fcmToken) {
    throw new Error("Could not generate an FCM registration token.");
  }

  await registerDeviceToken(authToken, fcmToken);

  return fcmToken;
}

export async function disablePushNotifications(authToken) {
  const messaging = await messagingPromise;

  if (!messaging) {
    return;
  }

  const fcmToken = await getToken(messaging, {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
  });

  if (fcmToken) {
    await removeDeviceToken(authToken, fcmToken);
  }
}

export async function listenForForegroundMessages(callback) {
  const messaging = await messagingPromise;

  if (!messaging) {
    return () => {};
  }

  return onMessage(messaging, callback);
}
