// 6. AYARLAR, PROFİL, HATIRLATICILAR, GEMINI AI & YEDEKLEME MODALI
import {
  getState,
  updateProfile,
  updateReminders,
  updateAiSettings,
  exportStateSnapshot,
  importStateSnapshot,
  resetAllState
} from '../store.js';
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

export async function openSettingsModal(ctx) {
  const state = getState();
  const { profile, reminders, ai } = state;
  const avatarUrl = profile.avatarMediaId ? await getMediaUrl(profile.avatarMediaId) : null;
  const perm = getNotificationPermission();
  const permLabel = {
    granted: 'İzin Verildi ✓',
    denied: 'Tarayıcıda Engelli',
    default: 'İzin Bekliyor',
    unsupported: 'Bu Tarayıcı Desteklemiyor'
  }[perm] || perm;

  const contentHtml = `
    <div class="stack" style="gap:18px;">
      <!-- 1. PROFİL BİLGİLERİ -->
      <section class="stack" style="gap:12px;">
        <div class="row-between">
          <h3 style="margin:0;font-size:15.5px;font-weight:800;color:var(--neon);">Profil Bilgileri</h3>
          <span class="small">Arkadaşlarla paylaşıma hazır esnek yapı</span>
        </div>

        <div class="row" style="gap:14px;">
          <div class="avatar-ring" id="setAvatarPreview" style="width:62px;height:62px;font-size:22px;">
            ${avatarUrl ? `<img src="${avatarUrl}" alt="Profil" />` : escapeHtml((profile.name || 'D').slice(0, 1).toUpperCase())}
          </div>
          <div class="stack" style="gap:6px;flex:1;">
            <input type="file" id="setAvatarFile" accept="image/*" class="hidden" />
            <div class="row-wrap">
              <button type="button" class="btn btn-ghost btn-sm" id="setPickAvatarBtn">${icon('camera')} Fotoğraf Değiştir</button>
              ${profile.avatarMediaId ? `<button type="button" class="btn btn-danger btn-sm" id="setDelAvatarBtn">Kaldır</button>` : ''}
            </div>
            <span class="small">Fotoğraf sadece kendi cihazında (IndexedDB) saklanır.</span>
          </div>
        </div>

        <form id="profileForm" class="stack" style="gap:10px;">
          <div class="grid-2" style="gap:10px;">
            <div class="field">
              <label for="pName">İsim / Hitap</label>
              <input type="text" id="pName" class="input" value="${escapeHtml(profile.name || '')}" placeholder="Ör. Ahmet" />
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
      </section>

      <div class="divider"></div>

      <!-- 2. HATIRLATICILAR (NOTIFICATION API) -->
      <section class="stack" style="gap:10px;">
        <div class="row-between" style="flex-wrap:wrap;gap:8px;">
          <h3 style="margin:0;font-size:15.5px;font-weight:800;color:var(--neon);">Hatırlatıcılar</h3>
          <span class="card-badge ${perm === 'granted' ? 'neon' : ''}" id="notifPermBadge">${escapeHtml(permLabel)}</span>
        </div>

        <div class="row-wrap">
          <button type="button" class="btn btn-neon-soft btn-sm" id="reqNotifBtn">${icon('bell')} Bildirim İzni İste</button>
          <button type="button" class="btn btn-ghost btn-sm" id="testNotifBtn">Test Bildirimi Gönder</button>
        </div>

        <div class="switch-row">
          <div>
            <div style="font-weight:700;font-size:13.5px;">Sabah Tartılma &amp; Hedef Görseli</div>
            <div class="small">Sabah namazı sonrası hızlı tartı hatırlatması</div>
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
            <div class="small">10 dk eklem dostu rutin hatırlatması</div>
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
            <div style="font-weight:700;font-size:13.5px;">Akşam Yemek/Şeker Yok Uyarısı</div>
            <div class="small">19:00 sonrası mutfak kapanış bildirimi</div>
          </div>
          <div class="row" style="gap:8px;">
            <input type="time" id="remEveTime" class="input" style="width:105px;padding:6px 8px;" value="${reminders.eveningCutoff?.time || '19:00'}" />
            <label class="switch">
              <input type="checkbox" id="remEveEn" ${reminders.eveningCutoff?.enabled ? 'checked' : ''} />
              <span class="switch-slider"></span>
            </label>
          </div>
        </div>

        <button type="button" class="btn btn-ghost btn-block" id="saveRemindersBtn">Hatırlatıcı Ayarlarını Kaydet</button>
        <div class="small">Not: Sunucusuz PWA yapısında bildirimler uygulama açıkken veya arka planda aktifken tetiklenir.</div>
      </section>

      <div class="divider"></div>

      <!-- 3. GEMINI AI AYARLARI -->
      <section class="stack" style="gap:10px;">
        <h3 style="margin:0;font-size:15.5px;font-weight:800;color:var(--neon);">Gemini AI Karatay Uzmanı</h3>
        <div class="small">API anahtarın hiçbir sunucuya gönderilmez; sadece bu cihazın tarayıcı hafızasında (LocalStorage) saklanır.</div>

        <div class="field">
          <label for="aiApiKey">Gemini API Anahtarı (İsteğe bağlı)</label>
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
            ${(() => {
              const curModel = (ai.model || DEFAULT_GEMINI_MODEL).trim();
              const existsInPreset = PRESET_GEMINI_MODELS.some(m => m.id === curModel);
              const list = existsInPreset
                ? PRESET_GEMINI_MODELS
                : [{ id: curModel, label: `${curModel} (Kayıtlı)` }, ...PRESET_GEMINI_MODELS];
              return list.map(m => `<option value="${escapeHtml(m.id)}" ${curModel === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')
                + `<option value="__custom__">Özel model adı gir...</option>`;
            })()}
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
      </section>

      <div class="divider"></div>

      <!-- 4. YEDEKLEME & GERİ YÜKLEME (JSON) -->
      <section class="stack" style="gap:10px;">
        <h3 style="margin:0;font-size:15.5px;font-weight:800;color:var(--neon);">Yedekleme &amp; Veri Yönetimi</h3>
        <div class="small">Telefon değiştirirken veya bilgisayardan telefona geçerken tüm verilerini JSON dosyası olarak aktarabilirsin.</div>

        <div class="grid-2" style="gap:8px;">
          <button type="button" class="btn btn-neon-soft btn-block" id="exportFullBtn">
            ${icon('download')} Tam Yedek (Fotoğraflı)
          </button>
          <button type="button" class="btn btn-ghost btn-block" id="exportLightBtn">
            ${icon('download')} Hafif Yedek (Sadece Veri)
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
          ${icon('trash')} Tüm Verileri Sıfırla
        </button>
      </section>
    </div>
  `;

  openModal({
    title: 'Ayarlar & Profil',
    contentHtml,
    onMount(body, close) {
      // Avatar seçimi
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
        openSettingsModal(ctx);
      });

      // Profil kaydet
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

      // Bildirimler
      body.querySelector('#reqNotifBtn')?.addEventListener('click', async () => {
        const res = await requestNotificationPermission();
        const badge = body.querySelector('#notifPermBadge');
        if (badge) {
          badge.textContent = res === 'granted' ? 'İzin Verildi ✓' : res === 'denied' ? 'Engelli' : res;
          badge.className = `card-badge ${res === 'granted' ? 'neon' : ''}`;
        }
        if (res === 'granted') {
          showToast('Bildirim izni verildi ✓');
        } else {
          showToast('Tarayıcı bildirim izni verilmedi; uygulama içi hatırlatıcılar yine de çalışır.', 'error');
        }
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

      // Gemini AI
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
        statusBox.style.border = ok ? '1px solid var(--neon-border)' : '1px solid rgba(255,94,108,0.4)';
        statusBox.style.color = ok ? 'var(--neon)' : '#FFD5D9';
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
            showAiStatus(`Hesabınla uyumlu ${models.length} model listelendi! İlk sıradaki "${models[0].id}" seçildi. Şimdi "Bağlantıyı Test Et"e tıkla.`, true);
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
          showAiStatus(`Hata (${model}): ${err.message} — İpucu: Yukarıdan "Hesabımdaki Modelleri Getir"e tıklayıp uyumlu modeli seçebilirsin.`, false);
          showToast('Bağlantı testi başarısız', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Bağlantıyı Test Et';
        }
      });

      // JSON Yedekleme
      const triggerDownload = (obj, suffix) => {
        const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dobarlan-yedek-${toISODate()}-${suffix}.json`;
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
        if (!confirm('TÜM ölçümlerin, günlük kayıtların ve yüklediğin fotoğraflar kalıcı olarak silinecek. Emin misin?')) return;
        if (!confirm('Son onay: Gerçekten sıfırlansın mı? (Öncesinde JSON yedek alabilirsin)')) return;
        await clearAllMedia();
        resetAllState();
        showToast('Tüm veriler sıfırlandı');
        close();
        ctx.rerender();
      });
    }
  });
}
