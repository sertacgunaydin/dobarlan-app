// Notification API & Uygulama İçi Hatırlatıcı Zamanlayıcısı
import { getState } from './store.js';
import { toISODate, escapeHtml } from './utils.js';

const FIRED_KEY = 'dobarlan_fired_reminders_v1';
let timerId = null;

function getFiredMap() {
  try {
    return JSON.parse(localStorage.getItem(FIRED_KEY) || '{}');
  } catch {
    return {};
  }
}

function markFired(key) {
  const map = getFiredMap();
  const today = toISODate();
  // Eski günleri temizle
  for (const k of Object.keys(map)) {
    if (!k.startsWith(today)) delete map[k];
  }
  map[key] = true;
  localStorage.setItem(FIRED_KEY, JSON.stringify(map));
}

export function getNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  return await Notification.requestPermission();
}

export async function sendAppNotification(title, body) {
  // 1) Uygulama içi şık neon bildirim şeridi
  showInAppReminderBanner(title, body);

  // 2) Tarayıcı / PWA sistem bildirimi
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: './icons/icon-192.png',
          badge: './icons/icon-192.png',
          vibrate: [120, 60, 120],
          tag: 'dobarlan-reminder'
        });
        return;
      }
      new Notification(title, { body, icon: './icons/icon-192.png' });
    } catch {
      // Fallback zaten gösterildi
    }
  }
}

export function showInAppReminderBanner(title, body) {
  const el = document.getElementById('reminderBanner');
  if (!el) return;
  el.innerHTML = `
    <div>
      <div style="font-weight:800;font-size:13.5px;color:var(--neon);">${escapeHtml(title)}</div>
      <div style="font-size:12.5px;color:var(--text-primary);margin-top:2px;">${escapeHtml(body)}</div>
    </div>
    <button type="button" class="btn btn-sm btn-ghost" id="closeReminderBanner">Tamam</button>
  `;
  el.classList.remove('hidden');
  el.querySelector('#closeReminderBanner')?.addEventListener('click', () => {
    el.classList.add('hidden');
  });
  setTimeout(() => {
    el.classList.add('hidden');
  }, 12000);
}

function checkReminders() {
  const { reminders, profile } = getState();
  if (!reminders) return;
  const now = new Date();
  const today = toISODate(now);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const currentHM = `${hh}:${mm}`;
  const fired = getFiredMap();

  // 1. Sabah tartılma ve hedef görseli
  if (reminders.morningWeigh?.enabled && reminders.morningWeigh.time === currentHM) {
    const key = `${today}_morningWeigh_${currentHM}`;
    if (!fired[key]) {
      markFired(key);
      sendAppNotification(
        'Sabah Başlangıcı 🌅',
        `Günaydın ${profile.name || ''}! Sabah tartını kaydet ve sıradaki hedef görseline göz at.`
      );
    }
  }

  // 2. Sabah antrenman saati
  if (reminders.morningWorkout?.enabled && reminders.morningWorkout.time === currentHM) {
    const key = `${today}_morningWorkout_${currentHM}`;
    if (!fired[key]) {
      markFired(key);
      sendAppNotification(
        'Sabah Antrenman Vakti 💪',
        '10 dakikalık eklem dostu sabah hareketlerin seni bekliyor. Haydi başla!'
      );
    }
  }

  // 3. Akşam 19:00 sonrası yemek/şeker yok
  if (reminders.eveningCutoff?.enabled && reminders.eveningCutoff.time === currentHM) {
    const key = `${today}_eveningCutoff_${currentHM}`;
    if (!fired[key]) {
      markFired(key);
      sendAppNotification(
        '19:00 Karatay Kuralı 🌙',
        'Mutfak kapandı! Bundan sonra sadece su, şekersiz bitki çayı veya sade maden suyu.'
      );
    }
  }

  // 4. Su içme aralığı (tam saatlerde)
  if (reminders.waterInterval?.enabled && now.getMinutes() === 0) {
    const startH = Number(reminders.waterInterval.startHour ?? 8);
    const endH = Number(reminders.waterInterval.endHour ?? 20);
    const step = Math.max(1, Number(reminders.waterInterval.intervalHours || 2));
    const h = now.getHours();
    if (h >= startH && h <= endH && (h - startH) % step === 0) {
      const key = `${today}_water_${h}`;
      if (!fired[key]) {
        markFired(key);
        sendAppNotification(
          'Su İçme Hatırlatması 💧',
          '1 bardak (250 ml) suyunu iç ve Dobarlan su sayacına +1 ekle!'
        );
      }
    }
  }
}

export function startReminderLoop() {
  if (timerId) clearInterval(timerId);
  checkReminders();
  timerId = setInterval(checkReminders, 30000); // Her 30 sn kontrol
}
