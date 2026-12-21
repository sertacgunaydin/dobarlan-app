// Ana Uygulama Kontrolcüsü — Navigasyon, Haftalık Şerit, Header, PWA Kurulumu
import {
  getState,
  getAccountsInfo,
  getLatestWeight,
  getNextMilestone,
  hasDayActivity
} from './store.js';
import { applyThemeToDocument } from './theme.js';
import { getMediaUrl } from './db.js';
import { icon } from './icons.js';
import {
  toISODate,
  addDays,
  getWeekDates,
  formatLongDate,
  formatNumber,
  escapeHtml,
  showToast
} from './utils.js';
import { startReminderLoop } from './notifications.js';
import { renderTodayView, openEnergySosModal } from './views/today.js';
import { renderNutritionView } from './views/nutrition.js';
import { renderWorkoutView } from './views/workout.js';
import { renderProgressView, destroyProgressCharts } from './views/progress.js';
import { renderTransformView } from './views/transform.js';
import { openSettingsModal } from './views/settings.js';

const TABS = [
  { id: 'today', label: 'Bugün', iconName: 'today' },
  { id: 'nutrition', label: 'Beslenme', iconName: 'nutrition' },
  { id: 'workout', label: 'Antrenman', iconName: 'workout' },
  { id: 'progress', label: 'Gelişim', iconName: 'progress' },
  { id: 'transform', label: 'Dönüşüm', iconName: 'transform' }
];

let activeTab = 'today';
let selectedDate = toISODate();
let weekAnchorDate = toISODate();
let deferredInstallPrompt = null;

function hydrateStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach(el => {
    const name = el.dataset.icon;
    if (name) el.innerHTML = icon(name);
  });
}

function renderNavs() {
  const sidebarNav = document.getElementById('sidebarNav');
  const bottomNav = document.getElementById('bottomNav');

  const navMarkup = TABS.map(t => `
    <button type="button" class="nav-item ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}" aria-current="${activeTab === t.id ? 'page' : 'false'}">
      ${icon(t.iconName)}
      <span>${t.label}</span>
    </button>
  `).join('');

  if (sidebarNav) sidebarNav.innerHTML = navMarkup;
  if (bottomNav) bottomNav.innerHTML = navMarkup;

  document.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      navigate(btn.dataset.tab);
    });
  });
}

async function renderHeaderAndSidebarStat() {
  const { profile } = getState();
  const currentW = getLatestWeight();
  const nextMs = getNextMilestone();
  const avatarUrl = profile.avatarMediaId ? await getMediaUrl(profile.avatarMediaId) : null;

  const avatarEl = document.getElementById('headerAvatar');
  if (avatarEl) {
    avatarEl.innerHTML = avatarUrl
      ? `<img src="${avatarUrl}" alt="${escapeHtml(profile.name)}" />`
      : escapeHtml((profile.name || 'D').slice(0, 1).toUpperCase());
  }

  const nameEl = document.getElementById('greetingName');
  const subEl = document.getElementById('greetingSub');
  const accInfo = getAccountsInfo();
  if (nameEl) nameEl.textContent = `Merhaba, ${profile.name || 'Dostum'}`;
  if (subEl) {
    subEl.textContent = nextMs.completedAll
      ? `Güncel: ${formatNumber(currentW)} kg • Büyük hedef tamamlandı!`
      : `Güncel: ${formatNumber(currentW)} kg • Sıradaki hedef: ${formatNumber(nextMs.targetKg)} kg (${nextMs.title})`;
  }

  const usersLabel = document.getElementById('sidebarUsersLabel');
  if (usersLabel) {
    usersLabel.textContent = accInfo.users.length > 1
      ? `${profile.name} (${accInfo.users.length} kişi)`
      : 'Kullanıcı Ekle / Değiştir';
  }

  // PC Sidebar Mini Özet
  const miniEl = document.getElementById('sidebarMiniStat');
  if (miniEl) {
    const startW = Number(profile.startWeight) || 100;
    const targetW = Number(profile.targetWeight) || 80;
    const pct = Math.max(0, Math.min(100, Math.round(((startW - currentW) / Math.max(0.1, startW - targetW)) * 100)));
    miniEl.innerHTML = `
      <div class="row-between">
        <span class="small">Güncel Kilo</span>
        <strong class="neon-text">${formatNumber(currentW)} kg</strong>
      </div>
      <div class="progress-track mt-8" style="height:7px;">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
      <div class="row-between mt-8">
        <span class="small">${formatNumber(startW)} kg</span>
        <span class="small">Hedef ${formatNumber(targetW)} kg</span>
      </div>
    `;
  }
}

function renderWeekStrip() {
  const strip = document.getElementById('weekStrip');
  const banner = document.getElementById('selectedDateBanner');
  const bannerLabel = document.getElementById('selectedDateLabel');
  if (!strip) return;

  const todayIso = toISODate();
  const weekDays = getWeekDates(weekAnchorDate);

  strip.innerHTML = weekDays.map(d => {
    const isToday = d.iso === todayIso;
    const isSelected = d.iso === selectedDate;
    const isFuture = d.iso > todayIso;
    const activeLog = hasDayActivity(d.iso);
    return `
      <button type="button"
        class="week-day ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''} ${activeLog ? 'has-log' : ''} ${isFuture ? 'is-future' : ''}"
        data-pick-date="${d.iso}" role="tab" aria-selected="${isSelected}">
        <span class="week-day-name">${d.dayName}</span>
        <span class="week-day-num">${d.dayNum}</span>
        <span class="week-day-dot"></span>
      </button>
    `;
  }).join('');

  strip.querySelectorAll('[data-pick-date]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedDate = btn.dataset.pickDate;
      renderWeekStrip();
      renderActiveView();
    });
  });

  if (banner && bannerLabel) {
    if (selectedDate !== todayIso) {
      bannerLabel.textContent = `Seçili gün: ${formatLongDate(selectedDate)}`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }
}

function makeCtx() {
  return {
    get selectedDate() { return selectedDate; },
    navigate,
    rerender: () => renderAll(),
    openSettings: (section = null) => openSettingsModal(makeCtx(), section)
  };
}

async function renderActiveView(params = {}) {
  const main = document.getElementById('mainView');
  if (!main) return;
  const ctx = makeCtx();

  if (activeTab !== 'progress') {
    destroyProgressCharts();
  }

  // Yumuşak geçiş animasyonunu yeniden tetikle
  main.style.animation = 'none';
  void main.offsetWidth;
  main.style.animation = '';

  if (activeTab === 'today') {
    await renderTodayView(main, ctx);
  } else if (activeTab === 'nutrition') {
    await renderNutritionView(main, ctx, params);
  } else if (activeTab === 'workout') {
    await renderWorkoutView(main, ctx);
  } else if (activeTab === 'progress') {
    renderProgressView(main, ctx);
  } else if (activeTab === 'transform') {
    await renderTransformView(main, ctx);
  }
}

async function renderAll(params = {}) {
  applyThemeToDocument(getState().theme);
  renderNavs();
  renderWeekStrip();
  await renderHeaderAndSidebarStat();
  await renderActiveView(params);
}

export function navigate(tabId, params = {}) {
  if (!TABS.some(t => t.id === tabId)) return;
  activeTab = tabId;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  renderNavs();
  renderActiveView(params);
}

function bindGlobalEvents() {
  document.getElementById('headerSettingsBtn')?.addEventListener('click', () => openSettingsModal(makeCtx()));
  document.getElementById('sidebarSettingsBtn')?.addEventListener('click', () => openSettingsModal(makeCtx()));
  document.getElementById('headerUsersBtn')?.addEventListener('click', () => openSettingsModal(makeCtx(), 'users'));
  document.getElementById('sidebarUsersBtn')?.addEventListener('click', () => openSettingsModal(makeCtx(), 'users'));
  document.getElementById('headerGreeting')?.addEventListener('click', () => openSettingsModal(makeCtx(), 'profile'));
  document.getElementById('headerEnergyBtn')?.addEventListener('click', () => openEnergySosModal(makeCtx()));

  document.getElementById('weekPrevBtn')?.addEventListener('click', () => {
    weekAnchorDate = addDays(weekAnchorDate, -7);
    renderWeekStrip();
  });

  document.getElementById('weekNextBtn')?.addEventListener('click', () => {
    weekAnchorDate = addDays(weekAnchorDate, 7);
    renderWeekStrip();
  });

  document.getElementById('jumpTodayBtn')?.addEventListener('click', () => {
    const t = toISODate();
    selectedDate = t;
    weekAnchorDate = t;
    renderWeekStrip();
    renderActiveView();
  });

  // PWA Install Prompt
  const sidebarInstallBtn = document.getElementById('sidebarInstallBtn');
  const mobileInstallBtn = document.getElementById('mobileInstallBtn');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    sidebarInstallBtn?.classList.remove('hidden');
    mobileInstallBtn?.classList.remove('hidden');
  });

  const handleInstall = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('Dobarlan ana ekranına ekleniyor 🎉');
      sidebarInstallBtn?.classList.add('hidden');
      mobileInstallBtn?.classList.add('hidden');
    }
    deferredInstallPrompt = null;
  };

  sidebarInstallBtn?.addEventListener('click', handleInstall);
  mobileInstallBtn?.addEventListener('click', handleInstall);

  // URL kısayoluyla gelen sekme (manifest shortcuts)
  const urlTab = new URLSearchParams(window.location.search).get('tab');
  if (urlTab && TABS.some(t => t.id === urlTab)) {
    activeTab = urlTab;
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      if (reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            nw.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });
    }).catch(err => {
      console.warn('Service Worker kayıt uyarısı:', err);
    });
  }
}

async function init() {
  hydrateStaticIcons();
  bindGlobalEvents();
  await renderAll();
  startReminderLoop();
  registerServiceWorker();
}

init();
