// 2. BESLENME EKRANI — AI Karatay Uzmanı, Acil Öneriler, Favori Öğün Galerisi & Karatay Rehberi
import {
  getState,
  addFavoriteMeal,
  deleteFavoriteMeal,
  pushAiMessage,
  clearAiHistory,
  appendToDayNote
} from '../store.js';
import {
  KARATAY_PRINCIPLES,
  KARATAY_ALLOWED,
  KARATAY_AVOID,
  CRAVING_TIPS
} from '../data.js';
import { saveMedia, getMediaUrl, deleteMedia } from '../db.js';
import { askKaratayAI } from '../gemini.js';
import { icon } from '../icons.js';
import {
  escapeHtml,
  openModal,
  showToast,
  processMediaFile,
  blobToBase64,
  uid
} from '../utils.js';

let currentSubTab = 'ai';
let currentTipFilter = 'all';
let currentFavFilter = 'all';
let pendingAiImage = null; // { dataUrl, mimeType }
let aiLoading = false;

const MEAL_TAGS = ['Kahvaltı', 'Öğle', 'Akşam Yemeği', 'Acil Destek', 'İçecek', 'Atıştırmalık', 'Tok Tutan'];

export async function renderNutritionView(container, ctx, params = {}) {
  if (params.subTab) currentSubTab = params.subTab;

  container.innerHTML = `
    <div class="stack">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h1 class="section-title">Beslenme &amp; Karatay</h1>
          <p class="section-subtitle">İnsülini dengede tut, doğal yağ ve proteinle uzun süre tok kal</p>
        </div>
      </div>

      <div class="pill-tabs" role="tablist">
        <button type="button" class="pill-tab ${currentSubTab === 'ai' ? 'active' : ''}" data-subtab="ai">
          ${icon('sparkle')} AI Karatay Uzmanı
        </button>
        <button type="button" class="pill-tab ${currentSubTab === 'tips' ? 'active' : ''}" data-subtab="tips">
          ${icon('bolt')} Acıkınca / Halsizken
        </button>
        <button type="button" class="pill-tab ${currentSubTab === 'favorites' ? 'active' : ''}" data-subtab="favorites">
          ${icon('heart')} Favori Öğünlerim
        </button>
        <button type="button" class="pill-tab ${currentSubTab === 'guide' ? 'active' : ''}" data-subtab="guide">
          ${icon('book')} Karatay Rehberi
        </button>
      </div>

      <div id="nutritionSubContainer"></div>
    </div>
  `;

  container.querySelectorAll('[data-subtab]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentSubTab = btn.dataset.subtab;
      renderNutritionView(container, ctx);
    });
  });

  const subEl = container.querySelector('#nutritionSubContainer');
  if (currentSubTab === 'ai') {
    await renderAiSection(subEl, ctx, params.prefillPrompt || '');
  } else if (currentSubTab === 'tips') {
    renderTipsSection(subEl, ctx);
  } else if (currentSubTab === 'favorites') {
    await renderFavoritesSection(subEl, ctx);
  } else {
    renderGuideSection(subEl);
  }
}

// --- A. GEMINI AI KARATAY UZMANI ---
async function renderAiSection(el, ctx, prefillPrompt = '') {
  const { ai, profile } = getState();
  const hasKey = Boolean((ai.apiKey || '').trim());
  const history = ai.chatHistory || [];

  const quickPrompts = [
    'Sabah kahvaltıda 2 tereyağlı yumurta, peynir, 10 zeytin ve 3 ceviz yedim. Nasıl?',
    'Şu an acıktım ama öğüne 2 saat var, ne yapmalıyım?',
    'Tatlı krizim geldi, Karatay uyumlu ne önerebilirsin?',
    'Akşam 19:00 öncesi pratik ve doyurucu bir Karatay menüsü öner'
  ];

  const messagesHtml = history.length
    ? history.map(m => `
        <div class="ai-msg ${m.role}">
          ${m.hasImage ? `<div class="chip ${m.role === 'user' ? '' : 'chip-neon'}" style="margin-bottom:6px;background:rgba(0,0,0,0.2);color:inherit;border-color:rgba(0,0,0,0.18);">📷 Tabak fotoğrafı eklendi</div>` : ''}
          <div>${escapeHtml(m.text)}</div>
          ${m.role === 'assistant' ? `
            <div class="ai-msg-actions">
              <button type="button" class="btn btn-ghost btn-sm" data-add-note="${escapeHtml(m.id)}">
                ${icon('note')} Günün Notuna Ekle
              </button>
              <button type="button" class="btn btn-ghost btn-sm" data-save-fav="${escapeHtml(m.id)}">
                ${icon('heart')} Favorilere Kaydet
              </button>
            </div>
          ` : ''}
        </div>
      `).join('')
    : `
      <div class="empty-state" style="padding:26px 16px;">
        <div style="font-size:28px;margin-bottom:6px;">🥗</div>
        <div style="font-weight:700;color:var(--text-primary);margin-bottom:4px;">AI Karatay Beslenme Asistanın Hazır</div>
        <div class="muted">Yediğin tabağın fotoğrafını yükle veya ne yediğini yaz; yaklaşık kalori/makro bilgisini, Karatay'a uygunluğunu ve sağlıklı alternatifleri anında analiz etsin.</div>
      </div>
    `;

  el.innerHTML = `
    <div class="stack">
      ${!hasKey ? `
        <div class="card card-accent">
          <div class="row-between" style="flex-wrap:wrap;gap:12px;">
            <div>
              <div style="font-weight:800;font-size:15px;color:var(--neon);">Gemini API Anahtarı Henüz Girilmedi</div>
              <div class="muted" style="margin-top:3px;">AI Karatay Uzmanını aktif etmek için kendi ücretsiz Google AI Studio (Gemini) API anahtarını Ayarlar ekranından girebilirsin. Anahtar sadece senin tarayıcında saklanır.</div>
            </div>
            <button type="button" class="btn btn-neon btn-sm" id="openAiSettingsBtn">API Anahtarı Ekle</button>
          </div>
        </div>
      ` : ''}

      <div class="card ai-chat-shell">
        <div class="card-header" style="margin-bottom:0;">
          <h2 class="card-title">${icon('sparkle')} Karatay AI Uzmanı</h2>
          <div class="row" style="gap:6px;">
            <span class="card-badge neon">${escapeHtml(ai.model || 'gemini-3.5-flash-lite')}</span>
            ${history.length ? `<button type="button" class="btn btn-ghost btn-sm" id="clearChatBtn">Temizle</button>` : ''}
          </div>
        </div>

        <div class="small">Profil bağlamı aktif: ${profile.age} yaş • Başlangıç ~${profile.startWeight} kg • Hedef ${profile.targetWeight} kg</div>

        <div class="ai-messages" id="aiMessagesBox">
          ${messagesHtml}
          ${aiLoading ? `<div class="ai-msg assistant"><span class="neon-text">Karatay Uzmanı analiz ediyor...</span></div>` : ''}
        </div>

        <div class="ai-quick-prompts">
          ${quickPrompts.map(q => `<button type="button" class="ai-prompt-chip" data-prompt="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join('')}
        </div>

        <div class="ai-composer">
          ${pendingAiImage ? `
            <div class="ai-preview-strip">
              <img class="ai-preview-thumb" src="${pendingAiImage.dataUrl}" alt="Yemek önizleme" />
              <div style="flex:1;">
                <div style="font-size:13px;font-weight:700;">Yemek fotoğrafı hazır</div>
                <div class="small">İstersen kısa bir not ekleyip gönderebilirsin.</div>
              </div>
              <button type="button" class="btn btn-danger btn-sm" id="removeAiImgBtn">Kaldır</button>
            </div>
          ` : ''}
          <div class="ai-composer-row">
            <input type="file" id="aiImageInput" accept="image/*" class="hidden" />
            <button type="button" class="icon-btn" id="aiPickImgBtn" title="Yemek fotoğrafı ekle veya çek" aria-label="Fotoğraf ekle">
              ${icon('camera')}
            </button>
            <textarea id="aiPromptInput" rows="2" placeholder="Yediğin öğünü yaz veya tabak fotoğrafı ekle...">${escapeHtml(prefillPrompt)}</textarea>
            <button type="button" class="btn btn-neon" id="aiSendBtn" ${aiLoading ? 'disabled' : ''}>
              ${icon('send')}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  const msgBox = el.querySelector('#aiMessagesBox');
  if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

  el.querySelector('#openAiSettingsBtn')?.addEventListener('click', () => ctx.openSettings());

  el.querySelector('#clearChatBtn')?.addEventListener('click', () => {
    if (confirm('Sohbet geçmişini temizlemek istiyor musun?')) {
      clearAiHistory();
      renderAiSection(el, ctx);
    }
  });

  el.querySelectorAll('[data-prompt]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ta = el.querySelector('#aiPromptInput');
      if (ta) {
        ta.value = btn.dataset.prompt;
        ta.focus();
      }
    });
  });

  el.querySelectorAll('[data-add-note]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = history.find(item => item.id === btn.dataset.addNote);
      if (!m) return;
      appendToDayNote(ctx.selectedDate, `[AI Karatay Uzmanı]\n${m.text}`);
      showToast('Yanıt seçili günün notuna eklendi ✓');
    });
  });

  el.querySelectorAll('[data-save-fav]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = history.find(item => item.id === btn.dataset.saveFav);
      if (!m) return;
      addFavoriteMeal({
        title: 'AI Karatay Önerisi',
        note: m.text.slice(0, 420),
        tags: ['Acil Destek']
      });
      showToast('Favori Öğünlerime kaydedildi ♥');
    });
  });

  const fileInput = el.querySelector('#aiImageInput');
  el.querySelector('#aiPickImgBtn')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const processed = await processMediaFile(file, 1024, 0.8);
      const dataUrl = await blobToBase64(processed.blob);
      pendingAiImage = { dataUrl, mimeType: processed.mimeType };
      const currentText = el.querySelector('#aiPromptInput')?.value || '';
      renderAiSection(el, ctx, currentText);
    } catch (err) {
      showToast(err.message || 'Görsel yüklenemedi', 'error');
    }
  });

  el.querySelector('#removeAiImgBtn')?.addEventListener('click', () => {
    pendingAiImage = null;
    const currentText = el.querySelector('#aiPromptInput')?.value || '';
    renderAiSection(el, ctx, currentText);
  });

  const sendHandler = async () => {
    if (aiLoading) return;
    const ta = el.querySelector('#aiPromptInput');
    const text = (ta?.value || '').trim();
    if (!text && !pendingAiImage) {
      showToast('Lütfen bir soru yaz veya tabak fotoğrafı ekle.', 'error');
      return;
    }
    if (!(getState().ai.apiKey || '').trim()) {
      showToast('Önce Ayarlar ekranından Gemini API anahtarını eklemelisin.', 'error');
      ctx.openSettings();
      return;
    }

    const imgPayload = pendingAiImage;
    pendingAiImage = null;
    pushAiMessage({
      role: 'user',
      text: text || 'Bu yemek fotoğrafını Karatay ilkelerine göre analiz eder misin?',
      hasImage: Boolean(imgPayload)
    });
    aiLoading = true;
    renderAiSection(el, ctx);

    try {
      const reply = await askKaratayAI({
        text,
        imageBase64: imgPayload?.dataUrl,
        imageMime: imgPayload?.mimeType
      });
      pushAiMessage({ role: 'assistant', text: reply });
    } catch (err) {
      pushAiMessage({
        role: 'assistant',
        text: `Bağlantı hatası: ${err.message}\n\nİpucu: Ayarlar bölümünden Gemini API anahtarını ve model seçimini kontrol edebilirsin.`
      });
      showToast('AI yanıtı alınamadı', 'error');
    } finally {
      aiLoading = false;
      renderAiSection(el, ctx);
    }
  };

  el.querySelector('#aiSendBtn')?.addEventListener('click', sendHandler);
  el.querySelector('#aiPromptInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && window.innerWidth >= 720) {
      e.preventDefault();
      sendHandler();
    }
  });
}

// --- B. ACIKINCA / ŞEKERİM DÜŞÜNCE / HALSİZ HİSSEDİNCE ÖNERİLER ---
function renderTipsSection(el, ctx) {
  const filters = [
    { id: 'all', label: 'Tümü' },
    { id: 'acikinca', label: 'Acıkınca' },
    { id: 'halsiz', label: 'Halsiz / Şeker Düşünce' },
    { id: 'tatli', label: 'Tatlı Krizinde' },
    { id: 'aksam', label: 'Akşam 19:00 Sonrası' }
  ];

  const list = currentTipFilter === 'all'
    ? CRAVING_TIPS
    : CRAVING_TIPS.filter(t => t.category === currentTipFilter);

  el.innerHTML = `
    <div class="stack">
      <div class="row-wrap">
        ${filters.map(f => `
          <button type="button" class="btn btn-sm ${currentTipFilter === f.id ? 'btn-neon' : 'btn-ghost'}" data-tip-filter="${f.id}">
            ${escapeHtml(f.label)}
          </button>
        `).join('')}
      </div>

      <div class="grid-3">
        ${list.map(t => `
          <article class="card tip-card">
            <div class="row-between">
              <div class="tip-emoji">${t.emoji}</div>
              <div class="row-wrap" style="justify-content:flex-end;">
                ${t.tags.map(tag => `<span class="chip chip-neon">${escapeHtml(tag)}</span>`).join('')}
              </div>
            </div>
            <h3 style="margin:4px 0 0;font-size:15.5px;font-weight:800;">${escapeHtml(t.title)}</h3>
            <p class="muted" style="margin:0;line-height:1.5;flex:1;">${escapeHtml(t.desc)}</p>
            <button type="button" class="btn btn-ghost btn-sm mt-8" data-copy-fav="${escapeHtml(t.id)}">
              ${icon('heart')} Favorilerime Ekle
            </button>
          </article>
        `).join('')}
      </div>
    </div>
  `;

  el.querySelectorAll('[data-tip-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTipFilter = btn.dataset.tipFilter;
      renderTipsSection(el, ctx);
    });
  });

  el.querySelectorAll('[data-copy-fav]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tip = CRAVING_TIPS.find(t => t.id === btn.dataset.copyFav);
      if (!tip) return;
      addFavoriteMeal({
        title: `${tip.emoji} ${tip.title}`,
        note: tip.desc,
        tags: ['Acil Destek', ...tip.tags]
      });
      showToast('Favori Öğünlerime eklendi ♥');
    });
  });
}

// --- C. BENİM FAVORİ ATIŞTIRMALIKLARIM / ÖĞÜNLERİM ---
async function renderFavoritesSection(el, ctx) {
  const { favorites } = getState();
  const allTags = Array.from(new Set(favorites.flatMap(f => f.tags || [])));
  const filtered = currentFavFilter === 'all'
    ? favorites
    : favorites.filter(f => (f.tags || []).includes(currentFavFilter));

  const photoUrls = {};
  for (const meal of filtered) {
    if (meal.mediaId) {
      photoUrls[meal.id] = await getMediaUrl(meal.mediaId);
    }
  }

  el.innerHTML = `
    <div class="stack">
      <div class="row-between" style="flex-wrap:wrap;gap:10px;">
        <div class="row-wrap">
          <button type="button" class="btn btn-sm ${currentFavFilter === 'all' ? 'btn-neon' : 'btn-ghost'}" data-fav-filter="all">
            Tümü (${favorites.length})
          </button>
          ${allTags.map(tag => `
            <button type="button" class="btn btn-sm ${currentFavFilter === tag ? 'btn-neon' : 'btn-ghost'}" data-fav-filter="${escapeHtml(tag)}">
              ${escapeHtml(tag)}
            </button>
          `).join('')}
        </div>
        <button type="button" class="btn btn-neon" id="addFavoriteMealBtn">
          ${icon('plus')} Yeni Öğün / Atıştırmalık Ekle
        </button>
      </div>

      ${filtered.length ? `
        <div class="grid-3">
          ${filtered.map(meal => `
            <article class="card meal-card">
              <div class="meal-photo">
                ${photoUrls[meal.id]
                  ? `<img src="${photoUrls[meal.id]}" alt="${escapeHtml(meal.title)}" loading="lazy" />`
                  : `<div style="text-align:center;padding:16px;">${icon('nutrition')}<div class="small mt-8">Fotoğraf eklenmemiş</div></div>`}
              </div>
              <div class="meal-body">
                <div class="row-between" style="align-items:flex-start;">
                  <h3 style="margin:0;font-size:15.5px;font-weight:800;">${escapeHtml(meal.title)}</h3>
                  <button type="button" class="rule-del-btn" data-del-fav="${escapeHtml(meal.id)}" title="Sil" aria-label="Sil">
                    ${icon('trash')}
                  </button>
                </div>
                <p class="muted" style="margin:0;line-height:1.5;flex:1;">${escapeHtml(meal.note || 'Not yok')}</p>
                <div class="row-wrap mt-8">
                  ${(meal.tags || []).map(t => `<span class="chip chip-neon">${escapeHtml(t)}</span>`).join('')}
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      ` : `
        <div class="empty-state">
          <div style="font-weight:700;color:var(--text-primary);margin-bottom:6px;">Bu filtrede favori öğün yok</div>
          <div class="muted">Beğendiğin kahvaltı, akşam yemeği veya acil atıştırmalıkları fotoğraflı olarak arşivle; "Bugün ne yesem?" derdine son ver.</div>
        </div>
      `}
    </div>
  `;

  el.querySelectorAll('[data-fav-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentFavFilter = btn.dataset.favFilter;
      renderFavoritesSection(el, ctx);
    });
  });

  el.querySelectorAll('[data-del-fav]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Bu favori öğünü galeriden silmek istiyor musun?')) return;
      const mediaId = deleteFavoriteMeal(btn.dataset.delFav);
      if (mediaId) await deleteMedia(mediaId);
      showToast('Favori öğün silindi');
      renderFavoritesSection(el, ctx);
    });
  });

  el.querySelector('#addFavoriteMealBtn')?.addEventListener('click', () => {
    openAddFavoriteModal(() => renderFavoritesSection(el, ctx));
  });
}

function openAddFavoriteModal(onSaved) {
  let selectedFile = null;
  const chosenTags = new Set(['Kahvaltı']);

  const contentHtml = `
    <form id="favMealForm" class="stack" style="gap:14px;">
      <div class="field">
        <label for="favTitle">Öğün / Atıştırmalık Adı *</label>
        <input type="text" id="favTitle" class="input" required placeholder="Ör. Tereyağlı Sucuklu Yumurta & Ceviz" />
      </div>

      <div class="field">
        <label for="favNote">Malzemeler / Kısa Not</label>
        <textarea id="favNote" class="textarea" placeholder="İçindekiler, porsiyon veya hazırlanış notun..."></textarea>
      </div>

      <div class="field">
        <label>Etiketler</label>
        <div class="row-wrap" id="favTagsPicker">
          ${MEAL_TAGS.map(t => `
            <button type="button" class="btn btn-sm ${chosenTags.has(t) ? 'btn-neon' : 'btn-ghost'}" data-pick-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label for="favPhotoFile">Fotoğraf (İsteğe bağlı — Cihazda saklanır)</label>
        <input type="file" id="favPhotoFile" accept="image/*" class="input" style="padding:9px;" />
        <img id="favPhotoPreview" class="hidden" style="width:100%;max-height:190px;object-fit:cover;border-radius:14px;margin-top:6px;border:1px solid var(--border-strong);" alt="Önizleme" />
      </div>

      <button type="submit" class="btn btn-neon btn-lg btn-block">Galeriye Kaydet</button>
    </form>
  `;

  openModal({
    title: 'Yeni Favori Öğün Ekle',
    contentHtml,
    onMount(body, close) {
      body.querySelectorAll('[data-pick-tag]').forEach(btn => {
        btn.addEventListener('click', () => {
          const tag = btn.dataset.pickTag;
          if (chosenTags.has(tag)) {
            chosenTags.delete(tag);
            btn.className = 'btn btn-sm btn-ghost';
          } else {
            chosenTags.add(tag);
            btn.className = 'btn btn-sm btn-neon';
          }
        });
      });

      const fileInput = body.querySelector('#favPhotoFile');
      const preview = body.querySelector('#favPhotoPreview');
      fileInput?.addEventListener('change', () => {
        const f = fileInput.files?.[0];
        if (!f) return;
        selectedFile = f;
        preview.src = URL.createObjectURL(f);
        preview.classList.remove('hidden');
      });

      body.querySelector('#favMealForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = body.querySelector('#favTitle').value.trim();
        const note = body.querySelector('#favNote').value.trim();
        if (!title) return;

        let mediaId = null;
        if (selectedFile) {
          try {
            const processed = await processMediaFile(selectedFile, 1100, 0.82);
            mediaId = uid('favimg');
            await saveMedia(mediaId, processed.blob, processed);
          } catch (err) {
            showToast(err.message || 'Fotoğraf kaydedilemedi', 'error');
            return;
          }
        }

        addFavoriteMeal({
          title,
          note,
          tags: Array.from(chosenTags),
          mediaId
        });
        showToast('Favori öğün galeriye eklendi ✓');
        close();
        onSaved();
      });
    }
  });
}

// --- D. KARATAY REHBERİ ---
function renderGuideSection(el) {
  el.innerHTML = `
    <div class="stack">
      <div class="grid-2">
        ${KARATAY_PRINCIPLES.map(p => `
          <article class="card">
            <span class="card-badge neon">${escapeHtml(p.badge)}</span>
            <h3 style="margin:10px 0 6px;font-size:16px;font-weight:800;">${escapeHtml(p.title)}</h3>
            <p class="muted" style="margin:0;line-height:1.55;">${escapeHtml(p.text)}</p>
          </article>
        `).join('')}
      </div>

      <div class="guide-do-dont">
        <section class="card" style="border-color:var(--neon-border);">
          <div class="card-header">
            <h3 class="card-title" style="color:var(--neon);">${icon('check')} Serbest Sağlıklı Yağlar &amp; Proteinler</h3>
          </div>
          <ul class="guide-list good">
            ${KARATAY_ALLOWED.map(item => `<li><span class="dot"></span><span>${escapeHtml(item)}</span></li>`).join('')}
          </ul>
        </section>

        <section class="card" style="border-color:rgba(255,94,108,0.32);">
          <div class="card-header">
            <h3 class="card-title" style="color:var(--danger);">${icon('close')} Uzak Durulacaklar</h3>
          </div>
          <ul class="guide-list bad">
            ${KARATAY_AVOID.map(item => `<li><span class="dot"></span><span>${escapeHtml(item)}</span></li>`).join('')}
          </ul>
        </section>
      </div>
    </div>
  `;
}
