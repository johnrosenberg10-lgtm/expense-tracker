// Budget alerts: an in-app toast always, plus a system notification when permitted.
// Note: these are local notifications fired while the app is open (no push server).
// iPhone requires the app to be added to the Home Screen (iOS 16.4+) for notifications.

import { toast } from './components/toast.js';

export const notificationsSupported = () => 'Notification' in window;

export const notificationPermission = () =>
  notificationsSupported() ? Notification.permission : 'unsupported';

export async function enableNotifications() {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.requestPermission();
}

export async function notify(title, body, { kind = 'warn', url = './' } = {}) {
  toast(`${title}: ${body}`, kind, 5000);
  if (notificationPermission() !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const options = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: title, data: { url } };
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch (err) {
    console.warn('Notification failed', err);
  }
}
