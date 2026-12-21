// 2. BESLENME EKRANI — Gelişmiş AI Karatay Uzmanı, Kayıtlı AI Cevaplarım, Acil Öneriler, Favori Galeri & Akordiyonlu Karatay Rehberi
import {
  getState,
  getAccordionOpen,
  setAccordionOpen,
  addFavoriteMeal,
  deleteFavoriteMeal,
  pushAiMessage,
  clearAiHistory,
  saveAiAnswer,
  updateSavedAiAnswer,
  deleteSavedAiAnswer,
  appendToDayNote
} from '../store.js';
import {
  KARATAY_PRINCIPLES,
  KARATAY_ALLOWED,
  KARATAY_AVOID,
  CRAVING_TIPS
} from '../data.js';
import { saveMedia, getMediaUrl, deleteMedia } from '../db.js';
import { askKaratayAI, DEFAULT_GEMINI_MODEL } from '../gemini.js';
import { icon } from '../icons.js';
import {
  escapeHtml,
  formatAiMarkdown,
  formatShortDate,
  toISODate,
  copyToClipboard,
  openModal,
  showToast,
  processMediaFile,
  blobToBase64,
  uid
} from '../utils.js';

let currentSubTab = 'ai';
let currentAiMode = 'chat'; // 'chat' | 'saved'
let currentTipFilter = 'all';
let currentFavFilter = 'all';
let savedSearchQuery = '';
let savedCategoryFilter = 'Tümü';
let pendingAiImage = null; // { dataUrl, mimeType }
let aiLoading = false;

const MEAL_TAGS = ['Kahvaltı', 'Öğle', 'Akşam Yemeği', 'Acil Destek', 'İçecek', 'Atıştırmalık', 'Tok Tutan'];
const AI_SAVE_CATEGORIES = ['Beslenme', 'Tarif', 'Halsizlik / Kriz', 'Antrenman', 'Karatay Bilgisi', 'Diğer'];

const AI_PROMPT_GROUPS = [
  {
    group: 'Kahvaltı & Öğün',
    items: [
      'Sabah kahvaltıda 2 tereyağlı yumurta, peynir, 10 zeytin ve 3 ceviz yedim. Nasıl?',
      'Akşam 19:00 öncesi pratik, doyurucu ve ekonomik 3 Karatay akşam yemeği öner',
      'Dışarıda lokantada yemek zorunda kalırsam Karatay uyumlu ne seçmeliyim?'
    ]
  },
  {
    group: 'Halsizlik & Kriz Anı',
    items: [
      'Şu an acıktım ama öğüne 2 saat var, insülini bozmadan ne yapmalıyım?',
      'Tatlı krizim geldi, Karatay uyumlu sağlıklı bir alternatif ne olabilir?',
      'Bugün biraz halsiz ve başım dönüyor gibi, su ve kaya tuzu dışında ne önerirsin?'
    ]
  },
  {
    group: 'Kilo & Alışkanlık',
    items: [
      'Kilo vermem birkaç gündür duraksadı (plato), Karatay düzeninde neyi kontrol etmeliyim?',
      'Akşam 19:00 kuralını uygularken gece acıkmamak için akşam tabağım nasıl olmalı?',
      'Sabah 10 dakikalık eklem dostu antrenmandan önce mi sonra mı kahvaltı yapmalıyım?'
    ]
  }
];

export async function renderNutritionView(container, ctx, params = {}) {
  if (params.subTab) currentSubTab = params.subTab;
  if (params.aiMode) currentAiMode = params.aiMode;

  container.innerHTML = `
    <div class="stack">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h1 class="section-title">Beslenme &amp; Karatay</h1>
          <p class="section-subtitle">İnsülini dengede tut, AI uzmanına sor ve önemli cevapları bilgi bankana kaydet</p>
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

// --- A. GEMINI AI KARATAY UZMANI (SOHBET + KAYITLI CEVAPLARIM) ---
async function renderAiSection(el, ctx, prefillPrompt = '') {
  const { ai, profile } = getState();
  const savedCount = (ai.savedAnswers || []).length;

  el.innerHTML = `
    <div class="stack">
      <div class="ai-mode-bar" role="tablist">
        <button type="button" class="ai-mode-btn ${currentAiMode === 'chat' ? 'active' : ''}" data-ai-mode="chat">
          ${icon('sparkle')} Sohbet (${(ai.chatHistory || []).length})
        </button>
        <button type="button" class="ai-mode-btn ${currentAiMode === 'saved' ? 'active' : ''}" data-ai-mode="saved">
          ${icon('bookmark')} Kayıtlı Cevaplarım (${savedCount})
        </button>
      </div>

      <div id="aiModeBody"></div>
    </div>
  `;

  el.querySelectorAll('[data-ai-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentAiMode = btn.dataset.aiMode;
      renderAiSection(el, ctx);
    });
  });

  const bodyEl = el.querySelector('#aiModeBody');
  if (currentAiMode === 'saved') {
    renderSavedAiAnswers(bodyEl, el, ctx);
  } else {
    renderAiChat(bodyEl, el, ctx, prefillPrompt);
  }
}

function findPrecedingQuestion(history, msgId) {
  const idx = history.findIndex(m => m.id === msgId);
  if (idx <= 0) return '';
  for (let i = idx - 1; i >= 0; i--) {
    if (history[i].role === 'user') return history[i].text;
  }
  return '';
}

function renderAiChat(bodyEl, parentEl, ctx, prefillPrompt = '') {
  const { ai, profile } = getState();
  const hasKey = Boolean((ai.apiKey || '').trim());
  const history = ai.chatHistory || [];
  const promptsOpen = getAccordionOpen('aiPrompts', false);
  const totalPrompts = AI_PROMPT_GROUPS.reduce((acc, g) => acc + g.items.length, 0);

  const messagesHtml = history.length
    ? history.map(m => {
        const isSaved = m.role === 'assistant' && (ai.savedAnswers || []).some(s => s.answer === m.text);
        return `
          <div class="ai-msg ${m.role}">
            ${m.hasImage ? `<div class="chip" style="margin-bottom:6px;background:rgba(0,0,0,0.16);color:inherit;border-color:rgba(0,0,0,0.14);">📷 Tabak fotoğrafı eklendi</div>` : ''}
            <div>${m.role === 'assistant' ? formatAiMarkdown(m.text) : escapeHtml(m.text)}</div>
            ${m.role === 'assistant' ? `
              <div class="ai-msg-actions">
                <button type="button" class="btn ${isSaved ? 'btn-neon-soft' : 'btn-ghost'} btn-sm" data-bookmark-msg="${escapeHtml(m.id)}">
                  ${icon('bookmark')} ${isSaved ? 'Kaydedildi ✓' : 'Cevabı Kaydet'}
                </button>
                <button type="button" class="btn btn-ghost btn-sm" data-add-note="${escapeHtml(m.id)}">
                  ${icon('note')} Günün Notuna
                </button>
                <button type="button" class="btn btn-ghost btn-sm" data-save-fav="${escapeHtml(m.id)}">
                  ${icon('heart')} Favoriye
                </button>
                <button type="button" class="btn btn-ghost btn-sm" data-copy-msg="${escapeHtml(m.id)}" title="Kopyala">
                  ${icon('copy')}
                </button>
              </div>
            ` : ''}
          </div>
        `;
      }).join('')
    : `
      <div class="empty-state" style="padding:30px 18px;">
        <div style="font-size:30px;margin-bottom:8px;">🥗</div>
        <div style="font-weight:800;font-size:15.5px;color:var(--text-primary);margin-bottom:6px;">AI Karatay Beslenme Asistanın Hazır</div>
        <div class="muted" style="max-width:440px;margin:0 auto;">İstediğin kadar soru sorabilir, yemek tabağının fotoğrafını gönderebilir ve beğendiğin cevapları <strong>"Cevabı Kaydet"</strong> butonuyla kendi bilgi bankanda saklayabilirsin.</div>
      </div>
    `;

  bodyEl.innerHTML = `
    <div class="stack" style="gap:12px;">
      ${!hasKey ? `
        <div class="card card-accent">
          <div class="row-between" style="flex-wrap:wrap;gap:12px;">
            <div>
              <div style="font-weight:800;font-size:15px;color:var(--accent-ink);">Gemini API Anahtarı Henüz Girilmedi</div>
              <div class="muted" style="margin-top:3px;">AI Karatay Uzmanını aktif etmek için Ayarlar ekranından kendi API anahtarını ekleyebilirsin.</div>
            </div>
            <button type="button" class="btn btn-neon btn-sm" id="openAiSettingsBtn">API Anahtarı Ekle</button>
          </div>
        </div>
      ` : ''}

      <!-- AÇILIR/KAPANIR HAZIR SORU ÖNERİLERİ AKORDİYONU (Varsayılan kapalı, ekranda yer kaplamaz) -->
      <section class="card acc-card ${promptsOpen ? 'is-open' : ''}" id="aiPromptsAcc">
        <button type="button" class="acc-trigger" id="aiPromptsToggle" aria-expanded="${promptsOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('sparkle')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title">Hazır Soru Önerileri</div>
              <div class="acc-sub">Tıkla, ne soracağını düşünmeden tek dokunuşla seç</div>
            </div>
          </div>
          <div class="acc-trigger-right">
            <span class="card-badge neon">${totalPrompts} öneri</span>
            <span class="acc-chevron">${icon('chevronDown')}</span>
          </div>
        </button>
        <div class="acc-body">
          <div class="stack" style="gap:12px;">
            ${AI_PROMPT_GROUPS.map(g => `
              <div>
                <div class="small" style="font-weight:700;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.04em;">${escapeHtml(g.group)}</div>
                <div class="ai-quick-prompts">
                  ${g.items.map(q => `<button type="button" class="ai-prompt-chip" data-prompt="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- GENİŞ SOHBET ALANI -->
      <div class="card ai-chat-shell">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">${icon('sparkle')} Karatay AI Sohbeti</h2>
            <div class="small" style="margin-top:2px;">Profil: ${escapeHtml(profile.name)} • ${profile.age} yaş • Hedef ${profile.targetWeight} kg</div>
          </div>
          <div class="row" style="gap:6px;">
            <span class="card-badge neon">${escapeHtml(ai.model || DEFAULT_GEMINI_MODEL)}</span>
            ${history.length ? `<button type="button" class="btn btn-ghost btn-sm" id="clearChatBtn">Temizle</button>` : ''}
          </div>
        </div>

        <div class="ai-messages" id="aiMessagesBox">
          ${messagesHtml}
          ${aiLoading ? `<div class="ai-msg assistant"><span class="neon-text" style="font-weight:700;">Karatay Uzmanı düşünüyor ve analiz ediyor...</span></div>` : ''}
        </div>

        <div class="ai-composer">
          ${pendingAiImage ? `
            <div class="ai-preview-strip">
              <img class="ai-preview-thumb" src="${pendingAiImage.dataUrl}" alt="Yemek önizleme" />
              <div style="flex:1;">
                <div style="font-size:13px;font-weight:700;">Yemek fotoğrafı eklendi</div>
                <div class="small">İstersen kısa bir not yazıp gönderebilirsin.</div>
              </div>
              <button type="button" class="btn btn-danger btn-sm" id="removeAiImgBtn">Kaldır</button>
            </div>
          ` : ''}
          <div class="ai-composer-row">
            <input type="file" id="aiImageInput" accept="image/*" class="hidden" />
            <button type="button" class="icon-btn" id="aiPickImgBtn" title="Yemek fotoğrafı ekle veya çek" aria-label="Fotoğraf ekle">
              ${icon('camera')}
            </button>
            <textarea id="aiPromptInput" rows="2" placeholder="Aklındaki soruyu yaz veya yediğin tabağın fotoğrafını ekle...">${escapeHtml(prefillPrompt)}</textarea>
            <button type="button" class="btn btn-neon" id="aiSendBtn" ${aiLoading ? 'disabled' : ''} title="Gönder">
              ${icon('send')}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  const msgBox = bodyEl.querySelector('#aiMessagesBox');
  if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

  // Hazır soru önerileri akordiyonu
  bodyEl.querySelector('#aiPromptsToggle')?.addEventListener('click', () => {
    const acc = bodyEl.querySelector('#aiPromptsAcc');
    const isOpen = acc.classList.toggle('is-open');
    bodyEl.querySelector('#aiPromptsToggle').setAttribute('aria-expanded', String(isOpen));
    setAccordionOpen('aiPrompts', isOpen);
  });

  bodyEl.querySelector('#openAiSettingsBtn')?.addEventListener('click', () => ctx.openSettings('ai'));

  bodyEl.querySelector('#clearChatBtn')?.addEventListener('click', () => {
    if (confirm('Sohbet ekranını temizlemek istiyor musun? (Kayıtlı Cevaplarım bölümündekiler silinmez.)')) {
      clearAiHistory();
      renderAiSection(parentEl, ctx);
    }
  });

  bodyEl.querySelectorAll('[data-prompt]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ta = bodyEl.querySelector('#aiPromptInput');
      if (ta) {
        ta.value = btn.dataset.prompt;
        ta.focus();
        ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      // Seçince öneri kutusunu nazikçe kapat ki sohbet geniş kalsın
      const acc = bodyEl.querySelector('#aiPromptsAcc');
      if (acc) {
        acc.classList.remove('is-open');
        bodyEl.querySelector('#aiPromptsToggle')?.setAttribute('aria-expanded', 'false');
        setAccordionOpen('aiPrompts', false);
      }
    });
  });

  // Cevabı Kaydet (Kayıtlı Cevaplarım modalı)
  bodyEl.querySelectorAll('[data-bookmark-msg]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = history.find(item => item.id === btn.dataset.bookmarkMsg);
      if (!m) return;
      const question = findPrecedingQuestion(history, m.id);
      openSaveAiAnswerModal({
        question,
        answer: m.text,
        onSaved: () => renderAiSection(parentEl, ctx)
      });
    });
  });

  bodyEl.querySelectorAll('[data-add-note]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = history.find(item => item.id === btn.dataset.addNote);
      if (!m) return;
      appendToDayNote(ctx.selectedDate, `[AI Karatay Uzmanı]\n${m.text}`);
      showToast('Yanıt seçili günün notuna eklendi ✓');
    });
  });

  bodyEl.querySelectorAll('[data-save-fav]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = history.find(item => item.id === btn.dataset.saveFav);
      if (!m) return;
      addFavoriteMeal({
        title: 'AI Karatay Önerisi',
        note: m.text.slice(0, 460),
        tags: ['Acil Destek']
      });
      showToast('Favori Öğünlerime kaydedildi ♥');
    });
  });

  bodyEl.querySelectorAll('[data-copy-msg]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const m = history.find(item => item.id === btn.dataset.copyMsg);
      if (!m) return;
      const ok = await copyToClipboard(m.text);
      showToast(ok ? 'Cevap panoya kopyalandı ✓' : 'Kopyalanamadı', ok ? 'success' : 'error');
    });
  });

  const fileInput = bodyEl.querySelector('#aiImageInput');
  bodyEl.querySelector('#aiPickImgBtn')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const processed = await processMediaFile(file, 1024, 0.8);
      const dataUrl = await blobToBase64(processed.blob);
      pendingAiImage = { dataUrl, mimeType: processed.mimeType };
      const currentText = bodyEl.querySelector('#aiPromptInput')?.value || '';
      renderAiChat(bodyEl, parentEl, ctx, currentText);
    } catch (err) {
      showToast(err.message || 'Görsel yüklenemedi', 'error');
    }
  });

  bodyEl.querySelector('#removeAiImgBtn')?.addEventListener('click', () => {
    pendingAiImage = null;
    const currentText = bodyEl.querySelector('#aiPromptInput')?.value || '';
    renderAiChat(bodyEl, parentEl, ctx, currentText);
  });

  const sendHandler = async () => {
    if (aiLoading) return;
    const ta = bodyEl.querySelector('#aiPromptInput');
    const text = (ta?.value || '').trim();
    if (!text && !pendingAiImage) {
      showToast('Lütfen bir soru yaz veya tabak fotoğrafı ekle.', 'error');
      return;
    }
    if (!(getState().ai.apiKey || '').trim()) {
      showToast('Önce Ayarlar ekranından Gemini API anahtarını eklemelisin.', 'error');
      ctx.openSettings('ai');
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
    renderAiSection(parentEl, ctx);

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
        text: `Bağlantı hatası: ${err.message}\n\nİpucu: Ayarlar → Gemini AI bölümünden "Hesabımdaki Modelleri Getir" diyerek uyumlu modeli seçebilirsin.`
      });
      showToast('AI yanıtı alınamadı', 'error');
    } finally {
      aiLoading = false;
      renderAiSection(parentEl, ctx);
    }
  };

  bodyEl.querySelector('#aiSendBtn')?.addEventListener('click', sendHandler);
  bodyEl.querySelector('#aiPromptInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && window.innerWidth >= 720) {
      e.preventDefault();
      sendHandler();
    }
  });
}

function openSaveAiAnswerModal({ existing = null, question = '', answer = '', onSaved }) {
  const defaultTitle = existing?.title
    || (question ? question.slice(0, 62) + (question.length > 62 ? '...' : '') : 'AI Karatay Önerisi');

  const contentHtml = `
    <form id="saveAiAnsForm" class="stack" style="gap:12px;">
      <div class="field">
        <label for="saTitle">Hatırlatıcı Başlık *</label>
        <input type="text" id="saTitle" class="input" required value="${escapeHtml(defaultTitle)}" placeholder="Ör. Tatlı krizi için tarçınlı yoğurt tarifi" />
      </div>

      <div class="field">
        <label for="saCat">Kategori</label>
        <select id="saCat" class="select">
          ${AI_SAVE_CATEGORIES.map(c => `<option value="${escapeHtml(c)}" ${(existing?.category || 'Beslenme') === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
      </div>

      <div class="field">
        <label for="saNote">Kendi Kısa Notun (İsteğe bağlı)</label>
        <input type="text" id="saNote" class="input" value="${escapeHtml(existing?.note || '')}" placeholder="Ör. Akşam çok işe yaradı, mutlaka tekrar uygula" />
      </div>

      <div class="field">
        <label for="saAnswer">Kaydedilecek Cevap</label>
        <textarea id="saAnswer" class="textarea" style="min-height:130px;">${escapeHtml(existing?.answer || answer)}</textarea>
      </div>

      <button type="submit" class="btn btn-neon btn-lg btn-block">
        ${icon('bookmark')} ${existing ? 'Değişiklikleri Kaydet' : 'Kayıtlı Cevaplarıma Ekle'}
      </button>
    </form>
  `;

  openModal({
    title: existing ? 'Kayıtlı AI Cevabını Düzenle' : 'AI Cevabını Bilgi Bankana Kaydet',
    contentHtml,
    onMount(body, close) {
      body.querySelector('#saveAiAnsForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = body.querySelector('#saTitle').value.trim();
        const category = body.querySelector('#saCat').value;
        const note = body.querySelector('#saNote').value.trim();
        const ans = body.querySelector('#saAnswer').value.trim();
        if (!title || !ans) return;

        if (existing) {
          updateSavedAiAnswer(existing.id, { title, category, note, answer: ans });
          showToast('Kayıtlı cevap güncellendi ✓');
        } else {
          saveAiAnswer({ title, category, question, answer: ans, note });
          showToast('Kayıtlı Cevaplarım bölümüne eklendi 📌');
        }
        close();
        if (onSaved) onSaved();
      });
    }
  });
}

// --- A2. KAYITLI AI CEVAPLARIM (ARANABİLİR, KATEGORİLİ AKORDİYON BİLGİ BANKASI) ---
function renderSavedAiAnswers(bodyEl, parentEl, ctx) {
  const { ai } = getState();
  const list = ai.savedAnswers || [];
  const q = savedSearchQuery.trim().toLowerCase();

  const filtered = list.filter(item => {
    const catOk = savedCategoryFilter === 'Tümü' || item.category === savedCategoryFilter;
    if (!catOk) return false;
    if (!q) return true;
    return (
      (item.title || '').toLowerCase().includes(q) ||
      (item.answer || '').toLowerCase().includes(q) ||
      (item.question || '').toLowerCase().includes(q) ||
      (item.note || '').toLowerCase().includes(q)
    );
  });

  bodyEl.innerHTML = `
    <div class="stack" style="gap:12px;">
      <div class="card card-tight stack" style="gap:10px;">
        <div class="row" style="gap:8px;">
          <div class="search-input-wrap" style="flex:1;">
            ${icon('search')}
            <input type="search" id="savedAiSearch" class="input" value="${escapeHtml(savedSearchQuery)}" placeholder="Kayıtlı cevaplarda ara (ör. yumurta, halsizlik, tarif)..." />
          </div>
          <button type="button" class="btn btn-neon-soft btn-sm" id="addManualAiNoteBtn">${icon('plus')} Ekle</button>
        </div>

        <div class="row-wrap">
          ${['Tümü', ...AI_SAVE_CATEGORIES].map(c => `
            <button type="button" class="btn btn-sm ${savedCategoryFilter === c ? 'btn-neon' : 'btn-ghost'}" data-sa-cat="${escapeHtml(c)}">
              ${escapeHtml(c)}
            </button>
          `).join('')}
        </div>
      </div>

      ${filtered.length ? `
        <div class="stack" style="gap:10px;">
          ${filtered.map((item, idx) => {
            const dateStr = formatShortDate(toISODate(new Date(item.createdAt || Date.now())));
            return `
              <article class="card acc-card ${idx === 0 ? 'is-open' : ''}" data-sa-card="${escapeHtml(item.id)}">
                <button type="button" class="acc-trigger" data-sa-toggle="${escapeHtml(item.id)}" aria-expanded="${idx === 0}">
                  <div class="acc-trigger-left">
                    <div class="acc-icon">${icon('bookmark')}</div>
                    <div class="acc-title-wrap">
                      <div class="acc-title">${escapeHtml(item.title)}</div>
                      <div class="acc-sub">${escapeHtml(item.category)} • ${dateStr}${item.note ? ' • ' + escapeHtml(item.note) : ''}</div>
                    </div>
                  </div>
                  <div class="acc-trigger-right">
                    <span class="acc-chevron">${icon('chevronDown')}</span>
                  </div>
                </button>
                <div class="acc-body">
                  ${item.question ? `
                    <div style="padding:8px 11px;border-radius:11px;background:var(--bg-card-2);border:1px solid var(--border);margin-bottom:10px;font-size:12.5px;color:var(--text-secondary);">
                      <strong>Sorun:</strong> ${escapeHtml(item.question)}
                    </div>
                  ` : ''}
                  ${item.note ? `
                    <div style="margin-bottom:10px;">
                      <span class="chip chip-neon">Notun: ${escapeHtml(item.note)}</span>
                    </div>
                  ` : ''}
                  <div style="font-size:14px;line-height:1.58;">${formatAiMarkdown(item.answer)}</div>
                  <div class="ai-msg-actions">
                    <button type="button" class="btn btn-neon-soft btn-sm" data-sa-followup="${escapeHtml(item.id)}">
                      ${icon('sparkle')} Devam Sorusu Sor
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" data-sa-tonote="${escapeHtml(item.id)}">
                      ${icon('note')} Günün Notuna
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" data-sa-copy="${escapeHtml(item.id)}">
                      ${icon('copy')} Kopyala
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" data-sa-edit="${escapeHtml(item.id)}">
                      ${icon('edit')} Düzenle
                    </button>
                    <button type="button" class="btn btn-danger btn-sm" data-sa-del="${escapeHtml(item.id)}">
                      ${icon('trash')}
                    </button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="empty-state">
          <div style="font-size:28px;margin-bottom:6px;">📌</div>
          <div style="font-weight:800;color:var(--text-primary);margin-bottom:5px;">
            ${list.length ? 'Aramana uygun kayıtlı cevap bulunamadı' : 'Henüz kayıtlı AI cevabın yok'}
          </div>
          <div class="muted">Sohbet ekranında beğendiğin herhangi bir AI yanıtının altındaki <strong>"Cevabı Kaydet"</strong> butonuna bastığında burada kategorili ve aranabilir şekilde saklanır; aklına geldiğinde hemen açıp bakabilirsin.</div>
        </div>
      `}
    </div>
  `;

  // Arama
  const searchInput = bodyEl.querySelector('#savedAiSearch');
  searchInput?.addEventListener('input', () => {
    savedSearchQuery = searchInput.value;
    const pos = searchInput.selectionStart;
    renderSavedAiAnswers(bodyEl, parentEl, ctx);
    const nextInp = bodyEl.querySelector('#savedAiSearch');
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(pos, pos);
    }
  });

  bodyEl.querySelectorAll('[data-sa-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      savedCategoryFilter = btn.dataset.saCat;
      renderSavedAiAnswers(bodyEl, parentEl, ctx);
    });
  });

  bodyEl.querySelector('#addManualAiNoteBtn')?.addEventListener('click', () => {
    openSaveAiAnswerModal({
      answer: '',
      onSaved: () => renderAiSection(parentEl, ctx)
    });
  });

  bodyEl.querySelectorAll('[data-sa-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = bodyEl.querySelector(`[data-sa-card="${btn.dataset.saToggle}"]`);
      if (!card) return;
      const open = card.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(open));
    });
  });

  bodyEl.querySelectorAll('[data-sa-followup]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = list.find(x => x.id === btn.dataset.saFollowup);
      if (!item) return;
      currentAiMode = 'chat';
      renderAiSection(parentEl, ctx, `"${item.title}" konusuyla ilgili biraz daha detay veya pratik alternatif verebilir misin?`);
    });
  });

  bodyEl.querySelectorAll('[data-sa-tonote]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = list.find(x => x.id === btn.dataset.saTonote);
      if (!item) return;
      appendToDayNote(ctx.selectedDate, `[${item.title}]\n${item.answer}`);
      showToast('Günün notuna eklendi ✓');
    });
  });

  bodyEl.querySelectorAll('[data-sa-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const item = list.find(x => x.id === btn.dataset.saCopy);
      if (!item) return;
      const ok = await copyToClipboard(`${item.title}\n\n${item.answer}`);
      showToast(ok ? 'Panoya kopyalandı ✓' : 'Kopyalanamadı', ok ? 'success' : 'error');
    });
  });

  bodyEl.querySelectorAll('[data-sa-edit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = list.find(x => x.id === btn.dataset.saEdit);
      if (!item) return;
      openSaveAiAnswerModal({
        existing: item,
        onSaved: () => renderAiSection(parentEl, ctx)
      });
    });
  });

  bodyEl.querySelectorAll('[data-sa-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('Bu kayıtlı cevabı bilgi bankandan silmek istiyor musun?')) return;
      deleteSavedAiAnswer(btn.dataset.saDel);
      showToast('Kayıt silindi');
      renderAiSection(parentEl, ctx);
    });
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
          <div class="muted">Beğendiğin kahvaltı, akşam yemeği veya acil atıştırmalıkları fotoğraflı olarak arşivle.</div>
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

// --- D. AKORDİYONLU KARATAY REHBERİ ---
function renderGuideSection(el) {
  const pOpen = getAccordionOpen('guidePrinciples', true);
  const aOpen = getAccordionOpen('guideAllowed', true);
  const bOpen = getAccordionOpen('guideAvoid', false);

  el.innerHTML = `
    <div class="stack" style="gap:12px;">
      <section class="card acc-card ${pOpen ? 'is-open' : ''}" data-g-acc="guidePrinciples">
        <button type="button" class="acc-trigger" data-g-toggle="guidePrinciples" aria-expanded="${pOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('book')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title">Prof. Dr. Canan Karatay'ın 4 Temel İlkesi</div>
              <div class="acc-sub">2-3 ana öğün, 4-5 saat açlık, 19:00 kuralı ve sağlıklı yağlar</div>
            </div>
          </div>
          <div class="acc-trigger-right"><span class="acc-chevron">${icon('chevronDown')}</span></div>
        </button>
        <div class="acc-body">
          <div class="grid-2">
            ${KARATAY_PRINCIPLES.map(p => `
              <article class="card card-tight" style="background:var(--bg-card-2);">
                <span class="card-badge neon">${escapeHtml(p.badge)}</span>
                <h3 style="margin:9px 0 5px;font-size:15px;font-weight:800;">${escapeHtml(p.title)}</h3>
                <p class="muted" style="margin:0;line-height:1.52;">${escapeHtml(p.text)}</p>
              </article>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="card acc-card ${aOpen ? 'is-open' : ''}" style="border-color:var(--neon-border);" data-g-acc="guideAllowed">
        <button type="button" class="acc-trigger" data-g-toggle="guideAllowed" aria-expanded="${aOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('check')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title" style="color:var(--accent-ink);">Serbest Sağlıklı Yağlar &amp; Proteinler</div>
              <div class="acc-sub">${KARATAY_ALLOWED.length} temel besin grubu</div>
            </div>
          </div>
          <div class="acc-trigger-right"><span class="acc-chevron">${icon('chevronDown')}</span></div>
        </button>
        <div class="acc-body">
          <ul class="guide-list good">
            ${KARATAY_ALLOWED.map(item => `<li><span class="dot"></span><span>${escapeHtml(item)}</span></li>`).join('')}
          </ul>
        </div>
      </section>

      <section class="card acc-card ${bOpen ? 'is-open' : ''}" style="border-color:rgba(220,38,38,0.28);" data-g-acc="guideAvoid">
        <button type="button" class="acc-trigger" data-g-toggle="guideAvoid" aria-expanded="${bOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon" style="background:var(--danger-dim);color:var(--danger);">${icon('close')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title" style="color:var(--danger);">Uzak Durulacaklar</div>
              <div class="acc-sub">${KARATAY_AVOID.length} kaçınılması gereken gıda grubu</div>
            </div>
          </div>
          <div class="acc-trigger-right"><span class="acc-chevron">${icon('chevronDown')}</span></div>
        </button>
        <div class="acc-body">
          <ul class="guide-list bad">
            ${KARATAY_AVOID.map(item => `<li><span class="dot"></span><span>${escapeHtml(item)}</span></li>`).join('')}
          </ul>
        </div>
      </section>
    </div>
  `;

  el.querySelectorAll('[data-g-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.gToggle;
      const card = el.querySelector(`[data-g-acc="${key}"]`);
      if (!card) return;
      const open = card.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(open));
      setAccordionOpen(key, open);
    });
  });
}
