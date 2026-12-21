// 6. AYARLAR, ÇOKLU KULLANICI, TEMA & RENK SEÇİCİ, HATIRLATICILAR, GEMINI AI & YEDEKLEME (AKORDİYONLU)
import {
  getState,
  getAccountsInfo,
  createUserAccount,
  switchUserAccount,
  deleteUserAccount,
  updateTheme,
  updateProfile,
  updateReminders,
  updateAiSettings,
  exportStateSnapshot,
  importStateSnapshot,
  resetAllState
} from '../store.js';
import {
  DEFAULT_THEME_SETTINGS,
  PRESET_ACCENT_COLORS,
  applyThemeToDocument
} from '../theme.js';
import {
  saveMedia,
  getMediaUrl,
  deleteMedia,
  clearAllMedia,
  exportAllMediaAsBase64,
  importMediaFromBase64
} from '../db.js';
import {
  DEFAULT_GEMINI_MODEL,
  PRESET_GEMINI_MODELS,
  testGeminiConnection,
  fetchAvailableGeminiModels
} from '../gemini.js';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendAppNotification
} from '../notifications.js';
import { icon } from '../icons.js';
import {
  escapeHtml,
  openModal,
  showToast,
  processMediaFile,
  toISODate,
  uid
} from '../utils.js';

function renderSettingsAccordion({ id, iconName, title, subtitle, badge = '', isOpen = false, innerHtml }) {
  return `
    <div class="acc-card acc-modal-item ${isOpen ? 'is-open' : ''}" data-set-acc="${escapeHtml(id)}">
      <button type="button" class="acc-trigger" data-set-acc-toggle="${escapeHtml(id)}" aria-expanded="${isOpen}">
        <div class="acc-trigger-left">
          <div class="acc-icon">${icon(iconName)}</div>
          <div class="acc-title-wrap">
            <div class="acc-title">${escapeHtml(title)}</div>
            <div class="acc-sub">${escapeHtml(subtitle)}</div>
          </div>
        </div>
        <div class="acc-trigger-right">
          ${badge ? `<span class="card-badge neon">${escapeHtml(badge)}</span>` : ''}
          <span class="acc-chevron">${icon('chevronDown')}</span>
        </div>
      </button>
      <div class="acc-body">${innerHtml}</div>
    </div>
  `;
}

export async function openSettingsModal(ctx, openSection = null) {
  const state = getState();
  const { profile, theme, reminders, ai } = state;
  const accountsInfo = getAccountsInfo();
  const avatarUrl = profile.avatarMediaId ? await getMediaUrl(profile.avatarMediaId) : null;
  const curMode = theme?.mode === 'light' ? 'light' : 'dark';
  const curAccent = theme?.accent || DEFAULT_THEME_SETTINGS.accent;

  const perm = getNotificationPermission();
  const permLabel = {
    granted: 'İzin Verildi ✓',
    denied: 'Engelli',
    default: 'İzin Bekliyor',
    unsupported: 'Desteklenmiyor'
  }[perm] || perm;

  // 1. KULLANICILAR AKORDİYONU
  const usersInnerHtml = `
    <div class="stack" style="gap:12px;">
      <div class="small">Her kullanıcının profili, kilosu, kuralları, fotoğrafları, AI sohbeti ve tema tercihi tamamen kendine özel olarak izole saklanır.</div>

      <div class="stack" style="gap:8px;">
        ${accountsInfo.users.map(u => {
          const isActive = u.id === accountsInfo.activeUserId;
          return `
            <div class="user-account-card ${isActive ? 'is-active' : ''}">
              <div class="row" style="min-width:0;">
                <div class="avatar-ring" style="width:36px;height:36px;font-size:14px;">
                  ${escapeHtml((u.name || 'K').slice(0, 1).toUpperCase())}
                </div>
                <div style="min-width:0;">
                  <div style="font-weight:800;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(u.name)}</div>
                  <div class="small">${isActive ? 'Şu an aktif hesap' : 'Geçiş yapmak için dokun'}</div>
                </div>
              </div>
              <div class="row" style="gap:6px;flex-shrink:0;">
                ${isActive
                  ? `<span class="chip chip-neon">Aktif ✓</span>`
                  : `<button type="button" class="btn btn-neon btn-sm" data-switch-user="${escapeHtml(u.id)}">Geç</button>`}
                ${accountsInfo.users.length > 1
                  ? `<button type="button" class="rule-del-btn" data-del-user="${escapeHtml(u.id)}" title="Kullanıcıyı sil" aria-label="Kullanıcıyı sil">${icon('trash')}</button>`
                  : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <button type="button" class="btn btn-neon-soft btn-block" id="toggleNewUserFormBtn">
        ${icon('userPlus')} Yeni Kullanıcı Ekle (Eşin / Aile / Arkadaş)
      </button>

      <form id="newUserForm" class="card card-tight stack hidden" style="gap:10px;background:var(--bg-card-2);">
        <div style="font-weight:800;font-size:14px;color:var(--accent-ink);">Yeni Kullanıcı Bilgileri</div>
        <div class="grid-2" style="gap:8px;">
          <div class="field">
            <label for="nuName">İsim *</label>
            <input type="text" id="nuName" class="input" required placeholder="Ör. Ayşe" />
          </div>
          <div class="field">
            <label for="nuAge">Yaş</label>
            <input type="number" id="nuAge" class="input" value="38" min="14" max="100" />
          </div>
          <div class="field">
            <label for="nuHeight">Boy (cm)</label>
            <input type="number" id="nuHeight" class="input" value="165" min="120" max="230" />
          </div>
          <div class="field">
            <label for="nuStartW">Başlangıç Kilo (kg)</label>
            <input type="number" step="0.1" id="nuStartW" class="input" value="75" min="35" max="250" />
          </div>
          <div class="field">
            <label for="nuTargetW">Hedef Kilo (kg)</label>
            <input type="number" step="0.1" id="nuTargetW" class="input" value="62" min="35" max="220" />
          </div>
          <div class="field">
            <label for="nuTheme">Başlangıç Teması</label>
            <select id="nuTheme" class="select">
              <option value="light">Soft Açık Tema</option>
              <option value="dark">Koyu Tema</option>
            </select>
          </div>
        </div>
        <label class="row" style="font-size:12.5px;color:var(--text-secondary);cursor:pointer;">
          <input type="checkbox" id="nuCopyApi" checked style="width:16px;height:16px;accent-color:var(--neon);" />
          <span>Mevcut Gemini API anahtarını bu kullanıcıya da kopyala</span>
        </label>
        <div class="row" style="gap:8px;">
          <button type="submit" class="btn btn-neon" style="flex:1;">Kullanıcıyı Oluştur &amp; Geç</button>
          <button type="button" class="btn btn-ghost" id="cancelNewUserBtn">İptal</button>
        </div>
      </form>
    </div>
  `;

  // 2. TEMA & BUTON RENGİ AKORDİYONU
  const themeInnerHtml = `
    <div class="stack" style="gap:14px;">
      <div class="field">
        <label>Görünüm Modu</label>
        <div class="theme-mode-grid">
          <button type="button" class="theme-mode-card ${curMode === 'dark' ? 'active' : ''}" data-pick-mode="dark">
            <span style="color:var(--accent-ink);">${icon('moon')}</span>
            <div>
              <div style="font-weight:800;font-size:13.5px;">Koyu Tema</div>
              <div class="small">Derin antrasit &amp; yüksek kontrast</div>
            </div>
          </button>
          <button type="button" class="theme-mode-card ${curMode === 'light' ? 'active' : ''}" data-pick-mode="light">
            <span style="color:var(--accent-ink);">${icon('sun')}</span>
            <div>
              <div style="font-weight:800;font-size:13.5px;">Soft Açık Tema</div>
              <div class="small">Ferah adaçayı-krem &amp; göz dostu</div>
            </div>
          </button>
        </div>
      </div>

      <div class="field">
        <label>Hazır Buton &amp; Vurgu Renkleri</label>
        <div class="color-swatches">
          ${PRESET_ACCENT_COLORS.map(c => `
            <button type="button"
              class="color-swatch ${curAccent.toUpperCase() === c.hex ? 'active' : ''}"
              style="background:${c.hex};"
              title="${escapeHtml(c.name)}"
              aria-label="${escapeHtml(c.name)}"
              data-pick-accent="${c.hex}"></button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label for="accentColorPicker">Özgür Renk Seçici (İstediğin herhangi bir buton rengi)</label>
        <div class="color-picker-row">
          <input type="color" id="accentColorPicker" class="color-picker-native" value="${escapeHtml(curAccent)}" />
          <div style="flex:1;">
            <div style="font-weight:800;font-size:14px;" id="accentHexLabel">${escapeHtml(curAccent)}</div>
            <div class="small">Buton üstü yazı rengi okunabilirliğe göre otomatik ayarlanır.</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="resetThemeBtn">Varsayılan</button>
        </div>
      </div>

      <button type="button" class="btn btn-neon btn-block" id="saveThemeBtn">Tema &amp; Rengi Kalıcı Kaydet</button>
      <div class="small">Tema ve renk ayarların cihazında saklanır; uygulamaya gelen yeni güncellemelerde asla sıfırlanmaz.</div>
    </div>
  `;

  // 3. PROFİL BİLGİLERİ AKORDİYONU
  const profileInnerHtml = `
    <div class="stack" style="gap:12px;">
      <div class="row" style="gap:14px;">
        <div class="avatar-ring" id="setAvatarPreview" style="width:60px;height:60px;font-size:21px;">
          ${avatarUrl ? `<img src="${avatarUrl}" alt="Profil" />` : escapeHtml((profile.name || 'D').slice(0, 1).toUpperCase())}
        </div>
        <div class="stack" style="gap:6px;flex:1;">
          <input type="file" id="setAvatarFile" accept="image/*" class="hidden" />
          <div class="row-wrap">
            <button type="button" class="btn btn-ghost btn-sm" id="setPickAvatarBtn">${icon('camera')} Fotoğraf Değiştir</button>
            ${profile.avatarMediaId ? `<button type="button" class="btn btn-danger btn-sm" id="setDelAvatarBtn">Kaldır</button>` : ''}
          </div>
          <span class="small">Fotoğraf sadece bu cihazda saklanır.</span>
        </div>
      </div>

      <form id="profileForm" class="stack" style="gap:10px;">
        <div class="grid-2" style="gap:10px;">
          <div class="field">
            <label for="pName">İsim / Hitap</label>
            <input type="text" id="pName" class="input" value="${escapeHtml(profile.name || '')}" placeholder="Ör. Sertaç" />
          </div>
          <div class="field">
            <label for="pAge">Yaş</label>
            <input type="number" id="pAge" class="input" min="14" max="100" value="${profile.age || 43}" />
          </div>
          <div class="field">
            <label for="pHeight">Boy (cm)</label>
            <input type="number" id="pHeight" class="input" min="120" max="230" value="${profile.heightCm || 175}" />
          </div>
          <div class="field">
            <label for="pWater">Günlük Su Hedefi (Bardak × 250ml)</label>
            <input type="number" id="pWater" class="input" min="4" max="24" value="${profile.waterGoalCups || 10}" />
          </div>
          <div class="field">
            <label for="pStartW">Başlangıç Kilosu (kg)</label>
            <input type="number" step="0.1" id="pStartW" class="input" min="35" max="260" value="${profile.startWeight || 100}" />
          </div>
          <div class="field">
            <label for="pTargetW">Hedef Kilo (kg)</label>
            <input type="number" step="0.1" id="pTargetW" class="input" min="35" max="220" value="${profile.targetWeight || 80}" />
          </div>
        </div>
        <button type="submit" class="btn btn-neon btn-block mt-8">Profili Kaydet</button>
      </form>
    </div>
  `;

  // 4. HATIRLATICILAR AKORDİYONU
  const remindersInnerHtml = `
    <div class="stack" style="gap:10px;">
      <div class="row-wrap">
        <button type="button" class="btn btn-neon-soft btn-sm" id="reqNotifBtn">${icon('bell')} Bildirim İzni İste</button>
        <button type="button" class="btn btn-ghost btn-sm" id="testNotifBtn">Test Bildirimi Gönder</button>
        <span class="card-badge ${perm === 'granted' ? 'neon' : ''}" id="notifPermBadge" style="margin-left:auto;">${escapeHtml(permLabel)}</span>
      </div>

      <div class="switch-row">
        <div>
          <div style="font-weight:700;font-size:13.5px;">Sabah Tartılma &amp; Hedef Görseli</div>
          <div class="small">Sabah namazı sonrası tartı hatırlatması</div>
        </div>
        <div class="row" style="gap:8px;">
          <input type="time" id="remWeighTime" class="input" style="width:105px;padding:6px 8px;" value="${reminders.morningWeigh?.time || '06:00'}" />
          <label class="switch">
            <input type="checkbox" id="remWeighEn" ${reminders.morningWeigh?.enabled ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>
      </div>

      <div class="switch-row">
        <div>
          <div style="font-weight:700;font-size:13.5px;">Sabah Antrenman Saati</div>
          <div class="small">10 dk eklem dostu rutin</div>
        </div>
        <div class="row" style="gap:8px;">
          <input type="time" id="remWorkTime" class="input" style="width:105px;padding:6px 8px;" value="${reminders.morningWorkout?.time || '06:30'}" />
          <label class="switch">
            <input type="checkbox" id="remWorkEn" ${reminders.morningWorkout?.enabled ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>
      </div>

      <div class="switch-row">
        <div>
          <div style="font-weight:700;font-size:13.5px;">Su İçme Aralığı (08:00–20:00)</div>
          <div class="small">Düzenli hidrasyon uyarısı</div>
        </div>
        <div class="row" style="gap:8px;">
          <select id="remWaterStep" class="select" style="width:105px;padding:6px 8px;">
            <option value="1" ${reminders.waterInterval?.intervalHours == 1 ? 'selected' : ''}>1 saatte</option>
            <option value="2" ${reminders.waterInterval?.intervalHours == 2 ? 'selected' : ''}>2 saatte</option>
            <option value="3" ${reminders.waterInterval?.intervalHours == 3 ? 'selected' : ''}>3 saatte</option>
          </select>
          <label class="switch">
            <input type="checkbox" id="remWaterEn" ${reminders.waterInterval?.enabled ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>
      </div>

      <div class="switch-row">
        <div>
          <div style="font-weight:700;font-size:13.5px;">Akşam Yemek/Şeker Yok</div>
          <div class="small">19:00 sonrası mutfak kapanışı</div>
        </div>
        <div class="row" style="gap:8px;">
          <input type="time" id="remEveTime" class="input" style="width:105px;padding:6px 8px;" value="${reminders.eveningCutoff?.time || '19:00'}" />
          <label class="switch">
            <input type="checkbox" id="remEveEn" ${reminders.eveningCutoff?.enabled ? 'checked' : ''} />
            <span class="switch-slider"></span>
          </label>
        </div>
      </div>

      <button type="button" class="btn btn-neon-soft btn-block" id="saveRemindersBtn">Hatırlatıcıları Kaydet</button>
    </div>
  `;

  // 5. GEMINI AI AKORDİYONU
  const curModel = (ai.model || DEFAULT_GEMINI_MODEL).trim();
  const existsInPreset = PRESET_GEMINI_MODELS.some(m => m.id === curModel);
  const modelOptionsList = existsInPreset
    ? PRESET_GEMINI_MODELS
    : [{ id: curModel, label: `${curModel} (Kayıtlı)` }, ...PRESET_GEMINI_MODELS];

  const aiInnerHtml = `
    <div class="stack" style="gap:10px;">
      <div class="small">API anahtarın sadece bu cihazda saklanır, hiçbir sunucuya gönderilmez.</div>

      <div class="field">
        <label for="aiApiKey">Gemini API Anahtarı</label>
        <div class="row" style="gap:6px;">
          <input type="password" id="aiApiKey" class="input" value="${escapeHtml(ai.apiKey || '')}" placeholder="AIzaSy..." autocomplete="off" />
          <button type="button" class="icon-btn" id="toggleKeyVisBtn" title="Göster/Gizle">${icon('eye')}</button>
        </div>
      </div>

      <div class="field">
        <div class="row-between">
          <label for="aiModelSelect">Gemini Modeli</label>
          <button type="button" class="link-neon" id="fetchModelsBtn" style="font-size:12px;">Hesabımdaki Modelleri Getir</button>
        </div>
        <select id="aiModelSelect" class="select">
          ${modelOptionsList.map(m => `<option value="${escapeHtml(m.id)}" ${curModel === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
          <option value="__custom__">Özel model adı gir...</option>
        </select>
      </div>

      <div class="field hidden" id="customModelField">
        <label for="aiCustomModelInput">Özel Model Kodu (Ör. gemini-3.5-flash-lite)</label>
        <input type="text" id="aiCustomModelInput" class="input" placeholder="gemini-3.5-flash-lite" />
      </div>

      <div class="row" style="gap:8px;">
        <button type="button" class="btn btn-neon-soft" style="flex:1;" id="saveAiBtn">AI Ayarlarını Kaydet</button>
        <button type="button" class="btn btn-ghost" id="testAiBtn">Bağlantıyı Test Et</button>
      </div>

      <div id="aiTestStatusBox" class="hidden" style="padding:10px 12px;border-radius:12px;font-size:12.5px;line-height:1.45;word-break:break-word;"></div>
    </div>
  `;

  // 6. YEDEKLEME & VERİ YÖNETİMİ AKORDİYONU
  const backupInnerHtml = `
    <div class="stack" style="gap:10px;">
      <div class="small">Aktif kullanıcının tüm verilerini, tema tercihini ve kayıtlı AI cevaplarını JSON dosyasıyla başka cihaza aktarabilirsin.</div>

      <div class="grid-2" style="gap:8px;">
        <button type="button" class="btn btn-neon-soft btn-block" id="exportFullBtn">
          ${icon('download')} Tam Yedek (Fotoğraflı)
        </button>
        <button type="button" class="btn btn-ghost btn-block" id="exportLightBtn">
          ${icon('download')} Hafif Yedek (Veri)
        </button>
      </div>

      <input type="file" id="importJsonInput" accept="application/json,.json" class="hidden" />
      <button type="button" class="btn btn-ghost btn-block" id="importJsonBtn">
        ${icon('upload')} JSON Yedekten Geri Yükle
      </button>

      <button type="button" class="btn btn-ghost btn-block" id="refreshAppCacheBtn">
        ${icon('sparkle')} Güncellemeleri Denetle (Veriler Korunur)
      </button>

      <button type="button" class="btn btn-danger btn-block mt-8" id="resetAllBtn">
        ${icon('trash')} Aktif Kullanıcının Verilerini Sıfırla
      </button>
    </div>
  `;

  const contentHtml = `
    <div class="stack" style="gap:10px;">
      ${renderSettingsAccordion({
        id: 'users',
        iconName: 'users',
        title: 'Kullanıcılar & Profil Değiştir',
        subtitle: `Aktif: ${profile.name} • Her kullanıcının verileri ayrı tutulur`,
        badge: `${accountsInfo.users.length} kişi`,
        isOpen: openSection === 'users',
        innerHtml: usersInnerHtml
      })}
      ${renderSettingsAccordion({
        id: 'theme',
        iconName: 'palette',
        title: 'Tema & Buton Rengi',
        subtitle: `${curMode === 'light' ? 'Soft Açık Tema' : 'Koyu Tema'} • Vurgu: ${curAccent}`,
        isOpen: openSection === 'theme',
        innerHtml: themeInnerHtml
      })}
      ${renderSettingsAccordion({
        id: 'profile',
        iconName: 'edit',
        title: 'Profil Bilgileri',
        subtitle: `${profile.name} • ${profile.age} yaş • ${profile.startWeight} → ${profile.targetWeight} kg`,
        isOpen: openSection === 'profile',
        innerHtml: profileInnerHtml
      })}
      ${renderSettingsAccordion({
        id: 'reminders',
        iconName: 'bell',
        title: 'Hatırlatıcılar',
        subtitle: `Tartı ${reminders.morningWeigh?.time || '06:00'} • Antrenman ${reminders.morningWorkout?.time || '06:30'} • 19:00 kuralı`,
        badge: perm === 'granted' ? 'Açık' : '',
        isOpen: openSection === 'reminders',
        innerHtml: remindersInnerHtml
      })}
      ${renderSettingsAccordion({
        id: 'ai',
        iconName: 'sparkle',
        title: 'Gemini AI Karatay Uzmanı',
        subtitle: ai.apiKey ? `Bağlı • Model: ${curModel}` : 'API anahtarı henüz girilmedi',
        badge: ai.apiKey ? 'Aktif' : '',
        isOpen: openSection === 'ai',
        innerHtml: aiInnerHtml
      })}
      ${renderSettingsAccordion({
        id: 'backup',
        iconName: 'download',
        title: 'Yedekleme & Güncelleme',
        subtitle: 'JSON dışa/içe aktar, önbellek tazele',
        isOpen: openSection === 'backup',
        innerHtml: backupInnerHtml
      })}
    </div>
  `;

  openModal({
    title: 'Ayarlar & Özelleştirme',
    contentHtml,
    onMount(body, close) {
      // Akordiyon aç/kapa
      body.querySelectorAll('[data-set-acc-toggle]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.setAccToggle;
          const card = body.querySelector(`[data-set-acc="${id}"]`);
          if (!card) return;
          const nowOpen = card.classList.toggle('is-open');
          btn.setAttribute('aria-expanded', String(nowOpen));
        });
      });

      // --- 1. KULLANICILAR ---
      body.querySelectorAll('[data-switch-user]').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetId = btn.dataset.switchUser;
          if (switchUserAccount(targetId)) {
            applyThemeToDocument(getState().theme);
            showToast(`"${getState().profile.name}" hesabına geçildi ✓`);
            close();
            ctx.rerender();
          }
        });
      });

      body.querySelectorAll('[data-del-user]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const targetId = btn.dataset.delUser;
          const u = accountsInfo.users.find(x => x.id === targetId);
          if (!confirm(`"${u?.name || 'Bu kullanıcı'}" hesabını ve tüm kişisel kayıtlarını silmek istiyor musun?`)) return;
          const { deleted, mediaIds } = deleteUserAccount(targetId);
          if (deleted) {
            for (const mid of mediaIds) await deleteMedia(mid);
            applyThemeToDocument(getState().theme);
            showToast('Kullanıcı hesabı silindi');
            ctx.rerender();
            openSettingsModal(ctx, 'users');
          }
        });
      });

      const newUserForm = body.querySelector('#newUserForm');
      body.querySelector('#toggleNewUserFormBtn')?.addEventListener('click', () => {
        newUserForm?.classList.toggle('hidden');
        if (!newUserForm?.classList.contains('hidden')) {
          body.querySelector('#nuName')?.focus();
        }
      });
      body.querySelector('#cancelNewUserBtn')?.addEventListener('click', () => {
        newUserForm?.classList.add('hidden');
      });
      newUserForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        try {
          createUserAccount({
            name: body.querySelector('#nuName').value,
            age: body.querySelector('#nuAge').value,
            heightCm: body.querySelector('#nuHeight').value,
            startWeight: body.querySelector('#nuStartW').value,
            targetWeight: body.querySelector('#nuTargetW').value,
            themeMode: body.querySelector('#nuTheme').value,
            accentColor: curAccent,
            copyApiKey: body.querySelector('#nuCopyApi').checked
          });
          applyThemeToDocument(getState().theme);
          showToast(`Hoş geldin ${getState().profile.name}! Yeni profil aktif ✓`);
          close();
          ctx.rerender();
        } catch (err) {
          showToast(err.message || 'Kullanıcı oluşturulamadı', 'error');
        }
      });

      // --- 2. TEMA & BUTON RENGİ ---
      let draftMode = curMode;
      let draftAccent = curAccent;
      const colorPicker = body.querySelector('#accentColorPicker');
      const hexLabel = body.querySelector('#accentHexLabel');

      const previewDraftTheme = () => {
        applyThemeToDocument({ mode: draftMode, accent: draftAccent });
        if (colorPicker) colorPicker.value = draftAccent;
        if (hexLabel) hexLabel.textContent = draftAccent.toUpperCase();
        body.querySelectorAll('[data-pick-mode]').forEach(el => {
          el.classList.toggle('active', el.dataset.pickMode === draftMode);
        });
        body.querySelectorAll('[data-pick-accent]').forEach(el => {
          el.classList.toggle('active', el.dataset.pickAccent.toUpperCase() === draftAccent.toUpperCase());
        });
      };

      body.querySelectorAll('[data-pick-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          draftMode = btn.dataset.pickMode;
          previewDraftTheme();
          updateTheme({ mode: draftMode, accent: draftAccent });
          ctx.rerender();
        });
      });

      body.querySelectorAll('[data-pick-accent]').forEach(btn => {
        btn.addEventListener('click', () => {
          draftAccent = btn.dataset.pickAccent;
          previewDraftTheme();
          updateTheme({ mode: draftMode, accent: draftAccent });
          ctx.rerender();
        });
      });

      colorPicker?.addEventListener('input', () => {
        draftAccent = colorPicker.value.toUpperCase();
        previewDraftTheme();
      });

      colorPicker?.addEventListener('change', () => {
        draftAccent = colorPicker.value.toUpperCase();
        updateTheme({ mode: draftMode, accent: draftAccent });
        ctx.rerender();
      });

      body.querySelector('#saveThemeBtn')?.addEventListener('click', () => {
        updateTheme({ mode: draftMode, accent: draftAccent });
        applyThemeToDocument({ mode: draftMode, accent: draftAccent });
        showToast('Tema ve buton rengi kalıcı olarak kaydedildi ✓');
        ctx.rerender();
      });

      body.querySelector('#resetThemeBtn')?.addEventListener('click', () => {
        draftMode = DEFAULT_THEME_SETTINGS.mode;
        draftAccent = DEFAULT_THEME_SETTINGS.accent;
        previewDraftTheme();
        updateTheme({ mode: draftMode, accent: draftAccent });
        showToast('Varsayılan koyu & neon yeşil temaya dönüldü');
        ctx.rerender();
      });

      // --- 3. PROFİL ---
      const avatarInput = body.querySelector('#setAvatarFile');
      body.querySelector('#setPickAvatarBtn')?.addEventListener('click', () => avatarInput?.click());
      avatarInput?.addEventListener('change', async () => {
        const f = avatarInput.files?.[0];
        if (!f) return;
        try {
          const processed = await processMediaFile(f, 400, 0.84);
          if (profile.avatarMediaId) await deleteMedia(profile.avatarMediaId);
          const id = uid('avatar');
          await saveMedia(id, processed.blob, processed);
          updateProfile({ avatarMediaId: id });
          const url = await getMediaUrl(id);
          const prev = body.querySelector('#setAvatarPreview');
          if (prev && url) prev.innerHTML = `<img src="${url}" alt="Profil" />`;
          showToast('Profil fotoğrafı güncellendi ✓');
          ctx.rerender();
        } catch (err) {
          showToast(err.message || 'Fotoğraf yüklenemedi', 'error');
        }
      });

      body.querySelector('#setDelAvatarBtn')?.addEventListener('click', async () => {
        if (profile.avatarMediaId) await deleteMedia(profile.avatarMediaId);
        updateProfile({ avatarMediaId: null });
        showToast('Profil fotoğrafı kaldırıldı');
        ctx.rerender();
        openSettingsModal(ctx, 'profile');
      });

      body.querySelector('#profileForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        updateProfile({
          name: body.querySelector('#pName').value.trim() || 'Dostum',
          age: Number(body.querySelector('#pAge').value) || 43,
          heightCm: Number(body.querySelector('#pHeight').value) || 175,
          waterGoalCups: Math.max(4, Number(body.querySelector('#pWater').value) || 10),
          startWeight: Number(body.querySelector('#pStartW').value) || 100,
          targetWeight: Number(body.querySelector('#pTargetW').value) || 80
        });
        showToast('Profil bilgileri kaydedildi ✓');
        ctx.rerender();
      });

      // --- 4. HATIRLATICILAR ---
      body.querySelector('#reqNotifBtn')?.addEventListener('click', async () => {
        const res = await requestNotificationPermission();
        const badge = body.querySelector('#notifPermBadge');
        if (badge) {
          badge.textContent = res === 'granted' ? 'İzin Verildi ✓' : res === 'denied' ? 'Engelli' : res;
          badge.className = `card-badge ${res === 'granted' ? 'neon' : ''}`;
        }
        showToast(res === 'granted' ? 'Bildirim izni verildi ✓' : 'Bildirim izni verilmedi; uygulama içi hatırlatıcılar aktif.', res === 'granted' ? 'success' : 'error');
      });

      body.querySelector('#testNotifBtn')?.addEventListener('click', () => {
        sendAppNotification('Dobarlan Test Bildirimi 🌿', 'Harika! Hatırlatıcıların aktif ve çalışıyor.');
      });

      body.querySelector('#saveRemindersBtn')?.addEventListener('click', () => {
        updateReminders({
          morningWeigh: {
            ...reminders.morningWeigh,
            enabled: body.querySelector('#remWeighEn').checked,
            time: body.querySelector('#remWeighTime').value || '06:00'
          },
          morningWorkout: {
            ...reminders.morningWorkout,
            enabled: body.querySelector('#remWorkEn').checked,
            time: body.querySelector('#remWorkTime').value || '06:30'
          },
          waterInterval: {
            ...reminders.waterInterval,
            enabled: body.querySelector('#remWaterEn').checked,
            intervalHours: Number(body.querySelector('#remWaterStep').value) || 2
          },
          eveningCutoff: {
            ...reminders.eveningCutoff,
            enabled: body.querySelector('#remEveEn').checked,
            time: body.querySelector('#remEveTime').value || '19:00'
          }
        });
        showToast('Hatırlatıcı ayarları kaydedildi ✓');
      });

      // --- 5. GEMINI AI ---
      const modelSelect = body.querySelector('#aiModelSelect');
      const customField = body.querySelector('#customModelField');
      const customInput = body.querySelector('#aiCustomModelInput');
      const statusBox = body.querySelector('#aiTestStatusBox');

      const getSelectedModel = () => {
        if (modelSelect.value === '__custom__') {
          return (customInput.value || '').trim() || DEFAULT_GEMINI_MODEL;
        }
        return modelSelect.value;
      };

      const showAiStatus = (msg, ok = true) => {
        if (!statusBox) return;
        statusBox.classList.remove('hidden');
        statusBox.style.background = ok ? 'var(--neon-dim)' : 'var(--danger-dim)';
        statusBox.style.border = ok ? '1px solid var(--neon-border)' : '1px solid rgba(220,38,38,0.38)';
        statusBox.style.color = ok ? 'var(--accent-ink)' : 'var(--danger)';
        statusBox.textContent = msg;
      };

      modelSelect?.addEventListener('change', () => {
        if (modelSelect.value === '__custom__') {
          customField.classList.remove('hidden');
          customInput.focus();
        } else {
          customField.classList.add('hidden');
        }
      });

      body.querySelector('#toggleKeyVisBtn')?.addEventListener('click', () => {
        const inp = body.querySelector('#aiApiKey');
        inp.type = inp.type === 'password' ? 'text' : 'password';
      });

      body.querySelector('#fetchModelsBtn')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const key = body.querySelector('#aiApiKey').value.trim();
        if (!key) {
          showAiStatus('Önce yukarıya Gemini API anahtarını yapıştır.', false);
          return;
        }
        btn.disabled = true;
        btn.textContent = 'Yükleniyor...';
        try {
          const models = await fetchAvailableGeminiModels(key);
          if (!models.length) {
            showAiStatus('Bu anahtarla kullanılabilir metin/görsel modeli bulunamadı.', false);
          } else {
            modelSelect.innerHTML = models
              .map(m => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.id)} (${escapeHtml(m.displayName)})</option>`)
              .join('') + `<option value="__custom__">Özel model adı gir...</option>`;
            customField.classList.add('hidden');
            showAiStatus(`Hesabınla uyumlu ${models.length} model listelendi! İlk sıradaki "${models[0].id}" seçildi.`, true);
          }
        } catch (err) {
          showAiStatus(`Modeller alınamadı: ${err.message}`, false);
        } finally {
          btn.disabled = false;
          btn.textContent = 'Hesabımdaki Modelleri Getir';
        }
      });

      body.querySelector('#saveAiBtn')?.addEventListener('click', () => {
        const chosenModel = getSelectedModel();
        updateAiSettings({
          apiKey: body.querySelector('#aiApiKey').value.trim(),
          model: chosenModel
        });
        showAiStatus(`Ayarlar kaydedildi ✓ (Model: ${chosenModel})`, true);
        showToast('Gemini AI ayarları kaydedildi ✓');
        ctx.rerender();
      });

      body.querySelector('#testAiBtn')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const key = body.querySelector('#aiApiKey').value.trim();
        const model = getSelectedModel();
        btn.disabled = true;
        btn.textContent = 'Test ediliyor...';
        try {
          const activeModel = await testGeminiConnection(key, model);
          updateAiSettings({ apiKey: key, model: activeModel });
          showAiStatus(`Bağlantı başarılı ✓ Aktif model: ${activeModel} (Otomatik kaydedildi)`, true);
          showToast('Gemini API bağlantısı başarılı ✓');
          ctx.rerender();
        } catch (err) {
          showAiStatus(`Hata (${model}): ${err.message}`, false);
          showToast('Bağlantı testi başarısız', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Bağlantıyı Test Et';
        }
      });

      // --- 6. YEDEKLEME & ÖNBELLEK ---
      const triggerDownload = (obj, suffix) => {
        const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dobarlan-${(profile.name || 'kullanici').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${toISODate()}-${suffix}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };

      body.querySelector('#exportFullBtn')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
          const media = await exportAllMediaAsBase64();
          triggerDownload({
            app: 'dobarlan-pwa',
            exportedAt: new Date().toISOString(),
            state: exportStateSnapshot(),
            media
          }, 'tam');
          showToast('Fotoğraflı tam yedek indirildi ✓');
        } catch (err) {
          showToast('Yedekleme hatası: ' + err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });

      body.querySelector('#exportLightBtn')?.addEventListener('click', () => {
        triggerDownload({
          app: 'dobarlan-pwa',
          exportedAt: new Date().toISOString(),
          state: exportStateSnapshot()
        }, 'veri');
        showToast('Veri yedeği indirildi ✓');
      });

      const importInput = body.querySelector('#importJsonInput');
      body.querySelector('#importJsonBtn')?.addEventListener('click', () => importInput?.click());
      importInput?.addEventListener('change', async () => {
        const f = importInput.files?.[0];
        if (!f) return;
        try {
          const text = await f.text();
          const parsed = JSON.parse(text);
          const snap = parsed.state || parsed;
          importStateSnapshot(snap);
          if (parsed.media && typeof parsed.media === 'object') {
            await importMediaFromBase64(parsed.media);
          }
          applyThemeToDocument(getState().theme);
          showToast('Yedek başarıyla geri yüklendi ✓');
          close();
          ctx.rerender();
        } catch (err) {
          showToast('Geri yükleme başarısız: ' + (err.message || 'Geçersiz dosya'), 'error');
        }
      });

      body.querySelector('#refreshAppCacheBtn')?.addEventListener('click', async () => {
        try {
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
          }
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.update().catch(() => {})));
          }
          showToast('Uygulama önbelleği temizlendi, yenileniyor...');
          setTimeout(() => window.location.reload(), 500);
        } catch {
          window.location.reload();
        }
      });

      body.querySelector('#resetAllBtn')?.addEventListener('click', async () => {
        if (!confirm(`"${profile.name}" hesabının tüm kayıtları silinecek (diğer kullanıcılar etkilenmez). Emin misin?`)) return;
        if (!confirm('Son onay: Gerçekten sıfırlansın mı?')) return;
        resetAllState();
        showToast('Aktif kullanıcı verileri sıfırlandı');
        close();
        ctx.rerender();
      });
    }
  });
}
