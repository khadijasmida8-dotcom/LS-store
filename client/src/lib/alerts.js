// Browser notifications for delivery alerts (shown even when the site is in another tab)
export const alertsSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const alertsEnabled = () => alertsSupported() && Notification.permission === 'granted';

export async function enableAlerts() {
  if (!alertsSupported()) return false;
  if (Notification.permission === 'default') await Notification.requestPermission();
  return Notification.permission === 'granted';
}

// `tag` stops the same message from showing twice
export function showAlert(title, body, tag) {
  if (!alertsEnabled()) return;
  try {
    new Notification(title, { body, tag, icon: '/favicon.png' });
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    // some mobile browsers only allow notifications from a service worker
  }
}
