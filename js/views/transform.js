// 5. DÖNÜŞÜM & MOTİVASYON — 9 Aşamalı Galeri & İnteraktif Before/After Kaydırıcı
import {
  getState,
  getLatestWeight,
  getNextMilestone,
  updateMilestone
} from '../store.js';
import { MILESTONE_OFFSETS } from '../data.js';
import { saveMedia, getMediaUrl, deleteMedia } from '../db.js';
import { icon } from '../icons.js';
import {
  escapeHtml,
  formatNumber,
  toISODate,
  openModal,
  showToast,
  processMediaFile,
  uid
} from '../utils.js';

let leftStageId = 'ms_0';
let rightStageId = 'ms_8';

export async function renderTransformView(container, ctx) {
  const state = getState();
  const startW = Number(state.profile.startWeight) || 100;
  const currentW = getLatestWeight();
  const lostKg = Math.max(0, Math.round((startW - currentW) * 10) / 10);
  const nextMs = getNextMilestone();

  // Tüm aşama fotoğraflarını IndexedDB'den yükle
  const urls = {};
  for (const ms of MILESTONE_OFFSETS) {
    const meta = state.milestones[ms.id];
    if (meta?.mediaId) {
      urls[ms.id] = await getMediaUrl(meta.mediaId);
    }
  }

  const stageLabel = (ms) => {
    const kg = Math.round((startW - ms.offsetKg) * 10) / 10;
    return `${ms.title} (${formatNumber(kg)} kg)`;
  };

  const leftMs = MILESTONE_OFFSETS.find(m => m.id === leftStageId) || MILESTONE_OFFSETS[0];
  const rightMs = MILESTONE_OFFSETS.find(m => m.id === rightStageId) || MILESTONE_OFFSETS[3];
  const leftUrl = urls[leftMs.id];
  const rightUrl = urls[rightMs.id];
  const diffBetween = Math.abs(rightMs.offsetKg - leftMs.offsetKg);

  container.innerHTML = `
    <div class="stack">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h1 class="section-title">Dönüşüm &amp; Motivasyon</h1>
          <p class="section-subtitle">Kısa aşamalarla ilerle, AI hedef görsellerini veya kendi fotoğraflarını karşılaştır</p>
        </div>
        <span class="card-badge neon">Toplam Kayıp: -${formatNumber(lostKg)} kg</span>
      </div>

      <!-- BEFORE / AFTER SLIDER KARŞILAŞTIRMA KARTI -->
      <section class="card card-accent">
        <div class="card-header">
          <h2 class="card-title">${icon('transform')} Before / After Karşılaştırıcı</h2>
          <span class="card-badge neon">Fark: ${diffBetween} kg</span>
        </div>

        <div class="grid-2" style="gap:10px;margin-bottom:14px;">
          <div class="field">
            <label for="baLeftSelect">Sol (Önce) Aşaması</label>
            <select id="baLeftSelect" class="select">
              ${MILESTONE_OFFSETS.map(ms => `
                <option value="${ms.id}" ${ms.id === leftStageId ? 'selected' : ''}>
                  ${escapeHtml(stageLabel(ms))} ${urls[ms.id] ? '📷' : ''}
                </option>
              `).join('')}
            </select>
          </div>
          <div class="field">
            <label for="baRightSelect">Sağ (Sonra / Hedef) Aşaması</label>
            <select id="baRightSelect" class="select">
              ${MILESTONE_OFFSETS.map(ms => `
                <option value="${ms.id}" ${ms.id === rightStageId ? 'selected' : ''}>
                  ${escapeHtml(stageLabel(ms))} ${urls[ms.id] ? '📷' : ''}
                </option>
              `).join('')}
            </select>
          </div>
        </div>

        ${leftUrl && rightUrl ? `
          <div class="ba-slider-wrap" id="baSlider">
            <div class="ba-img-layer">
              <img src="${rightUrl}" alt="${escapeHtml(rightMs.title)}" />
            </div>
            <div class="ba-img-layer ba-before-layer" id="baBeforeLayer">
              <img src="${leftUrl}" alt="${escapeHtml(leftMs.title)}" />
            </div>
            <div class="ba-tag left">${escapeHtml(stageLabel(leftMs))}</div>
            <div class="ba-tag right">${escapeHtml(stageLabel(rightMs))}</div>
            <div class="ba-divider" id="baDivider">
              <div class="ba-handle">⇄</div>
            </div>
          </div>
          <div class="small" style="text-align:center;margin-top:8px;">Parmağınla veya fareyle sağa-sola kaydırarak dönüşümü karşılaştır.</div>
        ` : `
          <div class="empty-state">
            <div style="font-size:26px;margin-bottom:6px;">📸</div>
            <div style="font-weight:700;color:var(--text-primary);margin-bottom:6px;">Karşılaştırma için her iki aşamaya da fotoğraf ekle</div>
            <div class="muted" style="margin-bottom:12px;">
              ${!leftUrl ? `<strong>${escapeHtml(stageLabel(leftMs))}</strong> fotoğrafı eksik. ` : ''}
              ${!rightUrl ? `<strong>${escapeHtml(stageLabel(rightMs))}</strong> fotoğrafı eksik.` : ''}
            </div>
            <div class="row-wrap" style="justify-content:center;">
              ${!leftUrl ? `<button type="button" class="btn btn-neon btn-sm" data-open-ms="${leftMs.id}">${escapeHtml(leftMs.title)} Fotoğrafı Ekle</button>` : ''}
              ${!rightUrl ? `<button type="button" class="btn btn-neon-soft btn-sm" data-open-ms="${rightMs.id}">${escapeHtml(rightMs.title)} Fotoğrafı Ekle</button>` : ''}
            </div>
          </div>
        `}
      </section>

      <!-- 9 SABİT DÖNÜŞÜM AŞAMASI GALERİSİ -->
      <div class="row-between">
        <h2 style="margin:0;font-size:17px;font-weight:800;">Aşamalı Dönüşüm Galerisi</h2>
        <span class="small">Kartlara dokunarak fotoğraf &amp; not ekle</span>
      </div>

      <div class="milestone-grid">
        ${MILESTONE_OFFSETS.map(ms => {
          const targetKg = Math.round((startW - ms.offsetKg) * 10) / 10;
          const meta = state.milestones[ms.id] || {};
          const imgUrl = urls[ms.id];
          const isReached = ms.offsetKg === 0 || lostKg >= ms.offsetKg - 0.05;
          const isNext = !nextMs.completedAll && nextMs.id === ms.id;

          return `
            <article class="card milestone-card ${isNext ? 'is-next' : isReached ? 'is-reached' : ''}">
              <div class="milestone-photo" data-open-ms="${ms.id}">
                ${imgUrl
                  ? `<img src="${imgUrl}" alt="${escapeHtml(ms.title)}" loading="lazy" />`
                  : `${icon('camera')}<span style="font-size:12px;font-weight:600;">Fotoğraf Yükle</span>`}
                <span class="milestone-status-pill ${isNext ? 'next' : isReached ? 'reached' : ''}">
                  ${ms.offsetKg === 0 ? 'Başlangıç' : isReached ? 'Ulaşıldı ✓' : isNext ? 'Sıradaki Hedef' : ms.title}
                </span>
                ${meta.sourceType ? `
                  <span style="position:absolute;bottom:8px;right:8px;padding:3px 8px;border-radius:99px;font-size:10.5px;font-weight:700;background:rgba(13,14,13,0.82);color:${meta.sourceType === 'ai' ? 'var(--amber)' : 'var(--neon)'};border:1px solid var(--border-strong);">
                    ${meta.sourceType === 'ai' ? 'AI Hedef' : 'Gerçek'}
                  </span>
                ` : ''}
              </div>
              <div class="milestone-footer">
                <div class="row-between">
                  <strong style="font-size:15px;">${escapeHtml(ms.title)}</strong>
                  <span class="neon-text" style="font-weight:800;font-size:13.5px;">${formatNumber(targetKg)} kg</span>
                </div>
                <div class="small" style="min-height:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  ${escapeHtml(meta.note || ms.subtitle)}
                </div>
                <button type="button" class="btn btn-ghost btn-sm btn-block mt-8" data-open-ms="${ms.id}">
                  ${imgUrl ? 'Düzenle / Değiştir' : 'Fotoğraf Ekle'}
                </button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </div>
  `;

  // Selectors
  container.querySelector('#baLeftSelect')?.addEventListener('change', (e) => {
    leftStageId = e.target.value;
    renderTransformView(container, ctx);
  });
  container.querySelector('#baRightSelect')?.addEventListener('change', (e) => {
    rightStageId = e.target.value;
    renderTransformView(container, ctx);
  });

  // Milestone modal triggers
  container.querySelectorAll('[data-open-ms]').forEach(el => {
    el.addEventListener('click', () => {
      const ms = MILESTONE_OFFSETS.find(m => m.id === el.dataset.openMs);
      if (ms) openMilestoneModal(ms, startW, () => renderTransformView(container, ctx));
    });
  });

  // Slider drag logic (touch + mouse pointer events)
  const slider = container.querySelector('#baSlider');
  if (slider) {
    const beforeLayer = slider.querySelector('#baBeforeLayer');
    const divider = slider.querySelector('#baDivider');
    let dragging = false;

    const setPos = (clientX) => {
      const rect = slider.getBoundingClientRect();
      const pct = Math.max(2, Math.min(98, ((clientX - rect.left) / rect.width) * 100));
      beforeLayer.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      divider.style.left = `${pct}%`;
    };

    slider.addEventListener('pointerdown', (e) => {
      dragging = true;
      slider.setPointerCapture(e.pointerId);
      setPos(e.clientX);
    });
    slider.addEventListener('pointermove', (e) => {
      if (dragging) setPos(e.clientX);
    });
    slider.addEventListener('pointerup', () => { dragging = false; });
    slider.addEventListener('pointercancel', () => { dragging = false; });
  }
}

async function openMilestoneModal(ms, startW, onSaved) {
  const meta = getState().milestones[ms.id] || {};
  const existingUrl = meta.mediaId ? await getMediaUrl(meta.mediaId) : null;
  const targetKg = Math.round((startW - ms.offsetKg) * 10) / 10;
  let pickedFile = null;

  const contentHtml = `
    <form id="msForm" class="stack" style="gap:14px;">
      <div class="row-between" style="background:var(--bg-card);padding:12px 14px;border-radius:14px;border:1px solid var(--border);">
        <div>
          <div class="small">Hedef Aşaması</div>
          <strong style="font-size:17px;">${escapeHtml(ms.title)} — ${formatNumber(targetKg)} kg</strong>
        </div>
        <span class="chip chip-neon">${escapeHtml(ms.subtitle)}</span>
      </div>

      <div style="text-align:center;">
        <img id="msPreview" src="${existingUrl || ''}" class="${existingUrl ? '' : 'hidden'}"
          style="width:100%;max-height:260px;object-fit:contain;border-radius:16px;background:#101210;border:1px solid var(--border-strong);" alt="Önizleme" />
      </div>

      <div class="field">
        <label for="msFileInput">Fotoğraf Seç veya Çek (Cihaz IndexedDB'de saklanır)</label>
        <input type="file" id="msFileInput" accept="image/*" class="input" style="padding:9px;" />
      </div>

      <div class="grid-2" style="gap:10px;">
        <div class="field">
          <label for="msSourceType">Görsel Türü</label>
          <select id="msSourceType" class="select">
            <option value="real" ${(meta.sourceType || 'real') === 'real' ? 'selected' : ''}>Gerçek Fotoğrafım</option>
            <option value="ai" ${meta.sourceType === 'ai' ? 'selected' : ''}>AI Ara Hedef Görseli</option>
          </select>
        </div>
        <div class="field">
          <label for="msDate">Tarih</label>
          <input type="date" id="msDate" class="input" value="${meta.date || toISODate()}" />
        </div>
      </div>

      <div class="field">
        <label for="msNote">Motivasyon Notu</label>
        <input type="text" id="msNote" class="input" value="${escapeHtml(meta.note || '')}" placeholder="Ör. Bu gömleğin içine rahatça giriyorum!" />
      </div>

      <div class="row" style="gap:8px;">
        <button type="submit" class="btn btn-neon btn-lg" style="flex:1;">Kaydet</button>
        ${meta.mediaId ? `<button type="button" class="btn btn-danger btn-lg" id="msDeleteImgBtn">Fotoğrafı Sil</button>` : ''}
      </div>
    </form>
  `;

  openModal({
    title: `${ms.title} Aşaması`,
    contentHtml,
    onMount(body, close) {
      const fileInput = body.querySelector('#msFileInput');
      const preview = body.querySelector('#msPreview');

      fileInput?.addEventListener('change', () => {
        const f = fileInput.files?.[0];
        if (!f) return;
        pickedFile = f;
        preview.src = URL.createObjectURL(f);
        preview.classList.remove('hidden');
      });

      body.querySelector('#msDeleteImgBtn')?.addEventListener('click', async () => {
        if (!confirm('Bu aşamadaki fotoğrafı silmek istiyor musun?')) return;
        if (meta.mediaId) await deleteMedia(meta.mediaId);
        updateMilestone(ms.id, { mediaId: null });
        showToast('Fotoğraf kaldırıldı');
        close();
        onSaved();
      });

      body.querySelector('#msForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        let mediaId = meta.mediaId || null;

        if (pickedFile) {
          try {
            const processed = await processMediaFile(pickedFile, 1200, 0.84);
            if (mediaId) await deleteMedia(mediaId);
            mediaId = uid('msimg');
            await saveMedia(mediaId, processed.blob, processed);
          } catch (err) {
            showToast(err.message || 'Fotoğraf kaydedilemedi', 'error');
            return;
          }
        }

        updateMilestone(ms.id, {
          mediaId,
          sourceType: body.querySelector('#msSourceType').value,
          date: body.querySelector('#msDate').value,
          note: body.querySelector('#msNote').value.trim()
        });
        showToast(`${ms.title} aşaması güncellendi ✓`);
        close();
        onSaved();
      });
    }
  });
}
