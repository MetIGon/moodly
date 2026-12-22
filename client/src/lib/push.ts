import { api, errorMessage } from './api';

export type PushState = 'unsupported' | 'denied' | 'subscribed' | 'off' | 'default';

export function pushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    // BASE_URL учитывает подпуть (на GitHub Pages проект живёт в /<repo>/).
    const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
    return registration;
  } catch (error) {
    console.warn('[moodly] Service Worker не зарегистрирован:', error);
    return null;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export async function getPushState(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = registration ? await registration.pushManager.getSubscription() : null;
    if (subscription) return 'subscribed';
    return Notification.permission === 'default' ? 'default' : 'off';
  } catch {
    return 'off';
  }
}

export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  if (!pushSupported()) {
    return {
      ok: false,
      error: 'На этом устройстве push пока недоступны. Напоминания всё равно будут видны в колокольчике внутри приложения.',
    };
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, error: 'Уведомления не разрешены. Включить их можно в настройках браузера — мы не настаиваем.' };
    }
    const { publicKey } = await api.get<{ publicKey: string }>('/push/key');
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    await api.post('/push/subscribe', {
      subscription: subscription.toJSON(),
      timezone: -new Date().getTimezoneOffset(),
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export async function disablePush(): Promise<{ ok: boolean; error?: string }> {
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = registration ? await registration.pushManager.getSubscription() : null;
    if (subscription) {
      await api.post('/push/unsubscribe', { endpoint: subscription.endpoint }).catch(() => undefined);
      await subscription.unsubscribe();
    } else {
      await api.post('/push/unsubscribe', {}).catch(() => undefined);
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export function reminderSupportedText(): string {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches;
  if (isIOS && !standalone) {
    return 'На iPhone напоминания работают после установки Moodly на экран «Домой» (Поделиться → На экран «Домой»).';
  }
  if (!pushSupported()) {
    return 'Этот браузер не поддерживает push-уведомления. Напоминания всё равно будут видны в колокольчике внутри приложения.';
  }
  if (!window.isSecureContext) {
    return 'Push-уведомления работают только по HTTPS (или на localhost).';
  }
  return '';
}
