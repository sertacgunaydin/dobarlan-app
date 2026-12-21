// 3. ANTRENMAN EKRANI & TAM EKRAN OYNATICI — 43 Yaş / 100 Kg Eklem Dostu Programlar
import {
  getState,
  getAccordionOpen,
  setAccordionOpen,
  getActiveProgram,
  setActiveProgram,
  updateProgram,
  addProgram,
  deleteProgram,
  addExerciseToProgram,
  updateExerciseInProgram,
  deleteExerciseFromProgram,
  recordCompletedWorkout
} from '../store.js';
import { saveMedia, getMediaRecord, getMediaUrl, deleteMedia } from '../db.js';
import { icon, getExerciseSvg } from '../icons.js';
import {
  escapeHtml,
  formatTime,
  formatShortDate,
  openModal,
  showToast,
  processMediaFile,
  playTone,
  vibrate,
  uid
} from '../utils.js';

function isVideoUrl(url = '') {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

// Programın adım adım oynatma kuyruğunu ve toplam süresini hesaplar
export function buildWorkoutQueue(program) {
  const warmups = program.exercises.filter(e => e.phase === 'warmup');
  const mains = program.exercises.filter(e => e.phase === 'main');
  const cooldowns = program.exercises.filter(e => e.phase === 'cooldown');
  const rounds = Math.max(1, Number(program.rounds) || 1);
  const workSec = Math.max(10, Number(program.workSec) || 30);
  const restSec = Math.max(5, Number(program.restSec) || 30);

  const queue = [];

  warmups.forEach(ex => {
    queue.push({
      type: 'warmup',
      label: 'ISINMA',
      durationSec: ex.durationSec || 60,
      exercise: ex,
      round: 0,
      totalRounds: rounds
    });
  });

  for (let r = 1; r <= rounds; r++) {
    mains.forEach((ex, idx) => {
      queue.push({
        type: 'work',
        label: `ÇALIŞMA • TUR ${r}/${rounds}`,
        durationSec: workSec,
        exercise: ex,
        round: r,
        totalRounds: rounds
      });
      const isVeryLastMain = r === rounds && idx === mains.length - 1;
      if (!isVeryLastMain) {
        const nextEx = idx + 1 < mains.length ? mains[idx + 1] : mains[0];
        queue.push({
          type: 'rest',
          label: `DİNLENME • TUR ${r}/${rounds}`,
          durationSec: restSec,
          exercise: nextEx,
          isRest: true,
          round: r,
          totalRounds: rounds
        });
      }
    });
  }

  cooldowns.forEach(ex => {
    queue.push({
      type: 'cooldown',
      label: 'SOĞUMA',
      durationSec: ex.durationSec || 60,
      exercise: ex,
      round: 0,
      totalRounds: rounds
    });
  });

  const totalSec = queue.reduce((acc, step) => acc + step.durationSec, 0);
  return { queue, totalSec };
}

async function resolveExerciseMediaHtml(ex, forPlayer = false) {
  if (ex.mediaId) {
    const rec = await getMediaRecord(ex.mediaId);
    const url = await getMediaUrl(ex.mediaId);
    if (url && rec) {
      if (rec.kind === 'video' || rec.mimeType?.startsWith('video/')) {
        return `<video src="${url}" autoplay loop muted playsinline></video>`;
      }
      return `<img src="${url}" alt="${escapeHtml(ex.name)}" />`;
    }
  }
  if (ex.mediaUrl && ex.mediaUrl.trim()) {
    const safeUrl = escapeHtml(ex.mediaUrl.trim());
    if (isVideoUrl(ex.mediaUrl)) {
      return `<video src="${safeUrl}" autoplay loop muted playsinline></video>`;
    }
    return `<img src="${safeUrl}" alt="${escapeHtml(ex.name)}" loading="lazy" />`;
  }
  return getExerciseSvg(ex.animType || 'generic');
}

export async function renderWorkoutView(container, ctx) {
  const state = getState();
  const program = getActiveProgram();
  const { queue, totalSec } = buildWorkoutQueue(program);
  const totalMin = Math.max(1, Math.round(totalSec / 60));

  // Medya önizlemelerini önceden çöz
  const mediaHtmlMap = {};
  for (const ex of program.exercises) {
    mediaHtmlMap[ex.id] = await resolveExerciseMediaHtml(ex, false);
  }

  const phaseTitle = {
    warmup: 'Isınma',
    main: 'Ana Hareketler',
    cooldown: 'Soğuma'
  };

  const renderPhaseGroup = (phase) => {
    const list = program.exercises.filter(e => e.phase === phase);
    if (!list.length) return '';
    const accKey = `workoutPhase_${phase}`;
    const isOpen = getAccordionOpen(accKey, phase === 'main');
    const subText = phase === 'main'
      ? `${program.workSec} sn çalış / ${program.restSec} sn dinlen × ${program.rounds} tur`
      : 'Eklem hazırlığı ve rahatlama';

    return `
      <section class="card acc-card ${isOpen ? 'is-open' : ''}" data-w-acc="${accKey}">
        <button type="button" class="acc-trigger" data-w-toggle="${accKey}" aria-expanded="${isOpen}">
          <div class="acc-trigger-left">
            <span class="phase-badge ${phase}">${phaseTitle[phase]}</span>
            <div class="acc-title-wrap">
              <div class="acc-title">${phaseTitle[phase]} Hareketleri (${list.length})</div>
              <div class="acc-sub">${subText}</div>
            </div>
          </div>
          <div class="acc-trigger-right"><span class="acc-chevron">${icon('chevronDown')}</span></div>
        </button>
        <div class="acc-body">
          <div class="stack" style="gap:10px;">
            ${list.map(ex => {
              const sec = phase === 'main' ? program.workSec : (ex.durationSec || 60);
              return `
                <article class="card exercise-card" style="background:var(--bg-card-2);box-shadow:none;">
                  <div class="exercise-media-box">${mediaHtmlMap[ex.id]}</div>
                  <div style="min-width:0;">
                    <div class="row-between" style="align-items:flex-start;gap:6px;">
                      <div style="font-weight:800;font-size:15px;color:var(--text-primary);">${escapeHtml(ex.name)}</div>
                      <span class="chip chip-neon" style="flex-shrink:0;">${sec} sn</span>
                    </div>
                    <p class="muted" style="margin:5px 0 10px;line-height:1.42;font-size:13px;">${escapeHtml(ex.cue || 'Kontrollü ve eklemleri zorlamadan uygula.')}</p>
                    <div class="row-wrap" style="gap:6px;">
                      <button type="button" class="btn btn-ghost btn-sm" data-edit-ex="${escapeHtml(ex.id)}">
                        ${icon('video')} Medya / Düzenle
                      </button>
                      <button type="button" class="btn btn-ghost btn-sm" data-del-ex="${escapeHtml(ex.id)}" aria-label="Hareketi sil" style="color:var(--danger);">
                        ${icon('trash')}
                      </button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </div>
      </section>
    `;
  };

  const recentHistory = (state.workoutHistory || []).slice(0, 5);
  const histOpen = getAccordionOpen('workoutHistory', false);

  container.innerHTML = `
    <div class="stack">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h1 class="section-title">Antrenman</h1>
          <p class="section-subtitle">43 yaş / 100 kg dostu, zıplamasız, azdan başlayıp kademeli artan rutin</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="addProgramBtn">
          ${icon('plus')} Yeni Program
        </button>
      </div>

      <!-- Program Seçici -->
      ${state.programs.length > 1 ? `
        <div class="pill-tabs" style="margin-bottom:0;">
          ${state.programs.map(p => `
            <button type="button" class="pill-tab ${p.id === program.id ? 'active' : ''}" data-select-prog="${escapeHtml(p.id)}">
              ${escapeHtml(p.name)}
            </button>
          `).join('')}
        </div>
      ` : ''}

      <!-- Program Başlık, Zorluk / Süre Ayarı ve Başla Butonu -->
      <section class="card card-accent">
        <div class="row-between" style="align-items:flex-start;flex-wrap:wrap;gap:10px;">
          <div>
            <h2 style="margin:0;font-size:18px;font-weight:800;">${escapeHtml(program.name)}</h2>
            <p class="muted" style="margin:4px 0 0;">${escapeHtml(program.description || '')}</p>
          </div>
          <div class="row" style="gap:6px;">
            <span class="card-badge neon">~${totalMin} dk (${formatTime(totalSec)})</span>
            ${state.programs.length > 1 ? `<button type="button" class="btn btn-danger btn-sm" id="deleteProgramBtn">Sil</button>` : ''}
          </div>
        </div>

        <!-- Zorluk / Süre Ayar Paneli -->
        <div class="workout-controls-grid mt-16">
          <div class="stepper-box">
            <div class="stepper-label">Çalışma</div>
            <div class="stepper-row">
              <button type="button" class="stepper-btn" data-prog-step="workSec" data-delta="-5">−</button>
              <span class="stepper-val">${program.workSec} sn</span>
              <button type="button" class="stepper-btn" data-prog-step="workSec" data-delta="5">+</button>
            </div>
          </div>
          <div class="stepper-box">
            <div class="stepper-label">Dinlenme</div>
            <div class="stepper-row">
              <button type="button" class="stepper-btn" data-prog-step="restSec" data-delta="-5">−</button>
              <span class="stepper-val">${program.restSec} sn</span>
              <button type="button" class="stepper-btn" data-prog-step="restSec" data-delta="5">+</button>
            </div>
          </div>
          <div class="stepper-box">
            <div class="stepper-label">Tur Sayısı</div>
            <div class="stepper-row">
              <button type="button" class="stepper-btn" data-prog-step="rounds" data-delta="-1">−</button>
              <span class="stepper-val">${program.rounds} Tur</span>
              <button type="button" class="stepper-btn" data-prog-step="rounds" data-delta="1">+</button>
            </div>
          </div>
        </div>

        <div class="row-wrap mt-12">
          <span class="small">Hızlı Tempo:</span>
          <button type="button" class="btn btn-ghost btn-sm" data-preset="30,30,1">Başlangıç (30/30 ×1)</button>
          <button type="button" class="btn btn-ghost btn-sm" data-preset="30,30,2">Orta (30/30 ×2)</button>
          <button type="button" class="btn btn-ghost btn-sm" data-preset="45,25,2">Güçlü (45/25 ×2)</button>
          <button type="button" class="btn btn-ghost btn-sm" data-preset="60,20,2">İleri (60/20 ×2)</button>
        </div>

        <button type="button" class="btn btn-neon btn-lg btn-block mt-16" id="startWorkoutPlayerBtn" ${queue.length === 0 ? 'disabled' : ''}>
          ${icon('play')} Antrenmana Başla (${formatTime(totalSec)})
        </button>
      </section>

      <!-- Hareket Listesi -->
      <div class="row-between">
        <h3 style="margin:0;font-size:16px;font-weight:800;">Program Hareketleri (${program.exercises.length})</h3>
        <button type="button" class="btn btn-neon-soft btn-sm" id="addExerciseBtn">
          ${icon('plus')} Hareket Ekle
        </button>
      </div>

      ${renderPhaseGroup('warmup')}
      ${renderPhaseGroup('main')}
      ${renderPhaseGroup('cooldown')}

      ${program.exercises.length === 0 ? `<div class="empty-state">Bu programda henüz hareket yok. "Hareket Ekle" ile kendi hareketlerini oluşturabilirsin.</div>` : ''}

      <!-- Son Tamamlanan Antrenmanlar (Akordiyon) -->
      <section class="card acc-card ${histOpen ? 'is-open' : ''}" data-w-acc="workoutHistory">
        <button type="button" class="acc-trigger" data-w-toggle="workoutHistory" aria-expanded="${histOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('trophy')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title">Son Antrenman Geçmişi</div>
              <div class="acc-sub">${state.workoutHistory.length} tamamlanan antrenman</div>
            </div>
          </div>
          <div class="acc-trigger-right"><span class="acc-chevron">${icon('chevronDown')}</span></div>
        </button>
        <div class="acc-body">
          ${recentHistory.length ? `
            <div class="stack" style="gap:8px;">
              ${recentHistory.map(h => `
                <div class="row-between" style="padding:10px 12px;border-radius:12px;background:var(--bg-card-2);">
                  <div>
                    <div style="font-weight:700;font-size:13.5px;">${escapeHtml(h.programName)}</div>
                    <div class="small">${formatShortDate(h.date)} • ${Math.max(1, Math.round(h.durationSec / 60))} dk • ${h.rounds} Tur${h.repNote ? ' • ' + escapeHtml(h.repNote) : ''}</div>
                  </div>
                  <span class="chip chip-neon">Tamamlandı ✓</span>
                </div>
              `).join('')}
            </div>
          ` : `<div class="muted">İlk antrenmanını tamamladığında burada otomatik olarak görünecek.</div>`}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-w-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.wToggle;
      const card = container.querySelector(`[data-w-acc="${key}"]`);
      if (!card) return;
      const open = card.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(open));
      setAccordionOpen(key, open);
    });
  });

  // Event bindings
  container.querySelectorAll('[data-select-prog]').forEach(btn => {
    btn.addEventListener('click', () => {
      setActiveProgram(btn.dataset.selectProg);
      renderWorkoutView(container, ctx);
    });
  });

  container.querySelectorAll('[data-prog-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.progStep;
      const delta = Number(btn.dataset.delta);
      let next = Number(program[key]) + delta;
      if (key === 'workSec') next = Math.max(15, Math.min(120, next));
      if (key === 'restSec') next = Math.max(10, Math.min(90, next));
      if (key === 'rounds') next = Math.max(1, Math.min(5, next));
      updateProgram(program.id, { [key]: next });
      renderWorkoutView(container, ctx);
    });
  });

  container.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [w, r, rnd] = btn.dataset.preset.split(',').map(Number);
      updateProgram(program.id, { workSec: w, restSec: r, rounds: rnd });
      showToast(`Tempo güncellendi: ${w}sn / ${r}sn × ${rnd} tur`);
      renderWorkoutView(container, ctx);
    });
  });

  container.querySelector('#startWorkoutPlayerBtn')?.addEventListener('click', () => {
    openWorkoutPlayer(program, ctx);
  });

  container.querySelector('#addExerciseBtn')?.addEventListener('click', () => {
    openExerciseModal(program.id, null, () => renderWorkoutView(container, ctx));
  });

  container.querySelectorAll('[data-edit-ex]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ex = program.exercises.find(e => e.id === btn.dataset.editEx);
      if (ex) openExerciseModal(program.id, ex, () => renderWorkoutView(container, ctx));
    });
  });

  container.querySelectorAll('[data-del-ex]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Bu hareketi programdan silmek istiyor musun?')) return;
      const mediaId = deleteExerciseFromProgram(program.id, btn.dataset.delEx);
      if (mediaId) await deleteMedia(mediaId);
      showToast('Hareket silindi');
      renderWorkoutView(container, ctx);
    });
  });

  container.querySelector('#addProgramBtn')?.addEventListener('click', () => {
    openNewProgramModal(() => renderWorkoutView(container, ctx));
  });

  container.querySelector('#deleteProgramBtn')?.addEventListener('click', () => {
    if (confirm(`"${program.name}" programını silmek istiyor musun?`)) {
      deleteProgram(program.id);
      showToast('Program silindi');
      renderWorkoutView(container, ctx);
    }
  });
}

// --- HAREKET EKLE / DÜZENLE + VİDEO/GÖRSEL YÜKLEME MODALI ---
function openExerciseModal(programId, ex, onSaved) {
  const isEdit = Boolean(ex);
  let chosenFile = null;
  let removeLocalMedia = false;

  const contentHtml = `
    <form id="exForm" class="stack" style="gap:13px;">
      <div class="field">
        <label for="exName">Hareket Adı *</label>
        <input type="text" id="exName" class="input" required value="${escapeHtml(ex?.name || '')}" placeholder="Ör. Duvar Şınavı" />
      </div>

      <div class="grid-2" style="gap:10px;">
        <div class="field">
          <label for="exPhase">Bölüm</label>
          <select id="exPhase" class="select">
            <option value="warmup" ${ex?.phase === 'warmup' ? 'selected' : ''}>Isınma</option>
            <option value="main" ${(!ex || ex.phase === 'main') ? 'selected' : ''}>Ana Hareket</option>
            <option value="cooldown" ${ex?.phase === 'cooldown' ? 'selected' : ''}>Soğuma</option>
          </select>
        </div>
        <div class="field">
          <label for="exDur">Süre (Isınma/Soğuma sn)</label>
          <input type="number" id="exDur" class="input" min="15" max="300" value="${ex?.durationSec || 60}" />
        </div>
      </div>

      <div class="field">
        <label for="exCue">Uygulama İpucu</label>
        <textarea id="exCue" class="textarea" style="min-height:70px;" placeholder="Nasıl yapılır, nelere dikkat edilmeli?">${escapeHtml(ex?.cue || '')}</textarea>
      </div>

      <div class="divider"></div>

      <div class="field">
        <label for="exMediaUrl">Kısa Video (MP4/WebM), GIF veya Görsel Bağlantısı (URL)</label>
        <input type="url" id="exMediaUrl" class="input" value="${escapeHtml(ex?.mediaUrl || '')}" placeholder="https://.../hareket.mp4 veya .gif" />
      </div>

      <div class="field">
        <label for="exMediaFile">veya Cihazından Görsel / GIF / Kısa Video Seç (IndexedDB)</label>
        <input type="file" id="exMediaFile" accept="image/*,video/mp4,video/webm" class="input" style="padding:9px;" />
        ${ex?.mediaId ? `
          <div class="row-between mt-8">
            <span class="chip chip-neon">Cihazdan kayıtlı medya mevcut</span>
            <button type="button" class="btn btn-danger btn-sm" id="clearLocalMediaBtn">Kayıtlı Medyayı Kaldır</button>
          </div>
        ` : ''}
      </div>

      <button type="submit" class="btn btn-neon btn-lg btn-block">${isEdit ? 'Değişiklikleri Kaydet' : 'Hareketi Ekle'}</button>
    </form>
  `;

  openModal({
    title: isEdit ? 'Hareketi & Medyayı Düzenle' : 'Yeni Hareket Ekle',
    contentHtml,
    onMount(body, close) {
      body.querySelector('#exMediaFile')?.addEventListener('change', (e) => {
        chosenFile = e.target.files?.[0] || null;
      });
      body.querySelector('#clearLocalMediaBtn')?.addEventListener('click', (e) => {
        removeLocalMedia = true;
        e.target.textContent = 'Kaydedilince Kaldırılacak';
        e.target.disabled = true;
      });

      body.querySelector('#exForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = body.querySelector('#exName').value.trim();
        const phase = body.querySelector('#exPhase').value;
        const durationSec = Number(body.querySelector('#exDur').value) || 60;
        const cue = body.querySelector('#exCue').value.trim();
        const mediaUrl = body.querySelector('#exMediaUrl').value.trim();
        if (!name) return;

        let mediaId = ex?.mediaId || null;
        if (removeLocalMedia && mediaId) {
          await deleteMedia(mediaId);
          mediaId = null;
        }
        if (chosenFile) {
          try {
            if (chosenFile.size > 25 * 1024 * 1024) {
              showToast('Video/görsel 25 MB altında olmalıdır.', 'error');
              return;
            }
            const processed = await processMediaFile(chosenFile, 900, 0.82);
            if (mediaId) await deleteMedia(mediaId);
            mediaId = uid('exmed');
            await saveMedia(mediaId, processed.blob, processed);
          } catch (err) {
            showToast(err.message || 'Medya kaydedilemedi', 'error');
            return;
          }
        }

        const payload = {
          name,
          phase,
          durationSec: phase === 'main' ? undefined : durationSec,
          cue,
          mediaUrl,
          mediaId
        };

        if (isEdit) {
          updateExerciseInProgram(programId, ex.id, payload);
          showToast('Hareket güncellendi ✓');
        } else {
          addExerciseToProgram(programId, payload);
          showToast('Yeni hareket eklendi ✓');
        }
        close();
        onSaved();
      });
    }
  });
}

function openNewProgramModal(onSaved) {
  const contentHtml = `
    <form id="newProgForm" class="stack" style="gap:13px;">
      <div class="field">
        <label for="progName">Program Adı *</label>
        <input type="text" id="progName" class="input" required placeholder="Ör. Seviye 2 — Akşam Esnetme" />
      </div>
      <div class="field">
        <label for="progDesc">Kısa Açıklama</label>
        <input type="text" id="progDesc" class="input" placeholder="Ör. Diz dostu 15 dakikalık güçlenme" />
      </div>
      <div class="grid-3" style="gap:10px;">
        <div class="field">
          <label for="progWork">Çalışma (sn)</label>
          <input type="number" id="progWork" class="input" value="35" min="15" max="120" />
        </div>
        <div class="field">
          <label for="progRest">Dinlenme (sn)</label>
          <input type="number" id="progRest" class="input" value="25" min="10" max="90" />
        </div>
        <div class="field">
          <label for="progRounds">Tur</label>
          <input type="number" id="progRounds" class="input" value="2" min="1" max="5" />
        </div>
      </div>
      <button type="submit" class="btn btn-neon btn-lg btn-block">Programı Oluştur</button>
    </form>
  `;

  openModal({
    title: 'Yeni Antrenman Programı',
    contentHtml,
    onMount(body, close) {
      body.querySelector('#newProgForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = body.querySelector('#progName').value.trim();
        if (!name) return;
        addProgram({
          name,
          description: body.querySelector('#progDesc').value.trim(),
          workSec: Number(body.querySelector('#progWork').value) || 30,
          restSec: Number(body.querySelector('#progRest').value) || 30,
          rounds: Number(body.querySelector('#progRounds').value) || 1,
          exercises: []
        });
        showToast('Yeni program oluşturuldu ✓');
        close();
        onSaved();
      });
    }
  });
}

// ==========================================================================
// TAM EKRAN ANTRENMAN OYNATICISI
// ==========================================================================
async function openWorkoutPlayer(program, ctx) {
  const { queue, totalSec } = buildWorkoutQueue(program);
  if (!queue.length) return;

  const root = document.getElementById('playerRoot');
  if (!root) return;

  // Medyaları önceden hazırla
  const mediaCache = {};
  for (const ex of program.exercises) {
    mediaCache[ex.id] = await resolveExerciseMediaHtml(ex, true);
  }

  let stepIndex = 0;
  let remaining = queue[0].durationSec;
  let paused = false;
  let soundOn = true;
  let elapsedTotal = 0;
  let finished = false;
  let tickTimer = null;

  const RING_R = 82;
  const RING_C = 2 * Math.PI * RING_R;

  const cleanup = () => {
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = null;
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  };

  const renderStep = () => {
    if (finished) {
      renderFinishScreen();
      return;
    }

    const step = queue[stepIndex];
    const nextStep = queue[stepIndex + 1];
    const progressPct = Math.round(((stepIndex) / queue.length) * 100);
    const ratio = step.durationSec > 0 ? remaining / step.durationSec : 0;
    const dashOffset = RING_C * (1 - ratio);

    root.innerHTML = `
      <div class="player-inner">
        <div class="player-top">
          <div>
            <span class="phase-badge ${step.isRest ? 'cooldown' : step.type === 'warmup' ? 'warmup' : 'main'}">${escapeHtml(step.label)}</span>
            <span class="small" style="margin-left:8px;">Adım ${stepIndex + 1} / ${queue.length}</span>
          </div>
          <div class="row" style="gap:8px;">
            <button type="button" class="icon-btn" id="plSoundBtn" aria-label="Sesi aç veya kapat" title="Ses">
              ${soundOn ? icon('volumeOn') : icon('volumeOff')}
            </button>
            <button type="button" class="icon-btn" id="plExitBtn" aria-label="Çıkış" title="Çıkış">
              ${icon('close')}
            </button>
          </div>
        </div>

        <div class="progress-track" style="height:6px;">
          <div class="progress-fill" style="width:${progressPct}%"></div>
        </div>

        <div class="player-media-stage">
          ${mediaCache[step.exercise.id] || getExerciseSvg(step.exercise.animType)}
          ${step.isRest ? `<div style="position:absolute;inset:0;background:rgba(13,14,13,0.58);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px;">
            <span class="chip chip-neon">NEFESLEN &amp; HAZIRLAN</span>
            <strong style="font-size:17px;">Sıradaki: ${escapeHtml(step.exercise.name)}</strong>
          </div>` : ''}
        </div>

        <div style="text-align:center;">
          <h2 style="margin:0;font-size:22px;font-weight:800;letter-spacing:-0.02em;">
            ${step.isRest ? 'Dinlenme Arası' : escapeHtml(step.exercise.name)}
          </h2>
          <p class="muted" style="margin:6px auto 0;max-width:460px;font-size:13.5px;">
            ${step.isRest
              ? `Hazırlan: ${escapeHtml(step.exercise.name)} — Derin nefes al, bir yudum su içebilirsin.`
              : escapeHtml(step.exercise.cue || 'Kontrollü, nefesini tutmadan uygula.')}
          </p>
        </div>

        <div class="player-timer-wrap">
          <svg class="player-timer-svg" viewBox="0 0 184 184">
            <circle class="player-timer-bg" cx="92" cy="92" r="${RING_R}" />
            <circle class="player-timer-ring ${step.isRest ? 'is-rest' : ''}" id="plRing"
              cx="92" cy="92" r="${RING_R}"
              stroke-dasharray="${RING_C}"
              stroke-dashoffset="${dashOffset}" />
          </svg>
          <div class="player-timer-text">
            <div class="player-timer-sec" id="plSec">${remaining}</div>
            <div class="player-timer-phase">${step.isRest ? 'DİNLENME' : 'SANİYE'}</div>
          </div>
        </div>

        <div class="player-controls">
          <button type="button" class="player-sub-btn" id="plPrevBtn" title="Önceki adım" ${stepIndex === 0 ? 'disabled' : ''}>
            ${icon('skipPrev')}
          </button>
          <button type="button" class="player-main-btn" id="plPauseBtn" aria-label="${paused ? 'Devam Et' : 'Duraklat'}">
            ${paused ? icon('play') : icon('pause')}
          </button>
          <button type="button" class="player-sub-btn" id="plNextBtn" title="Sonraki adım">
            ${icon('skipNext')}
          </button>
        </div>

        <div class="row-between" style="background:var(--bg-card);border:1px solid var(--border);border-radius:14px;padding:11px 14px;">
          <div>
            <div class="small">Sıradaki Hareket</div>
            <div style="font-weight:700;font-size:13.5px;">
              ${nextStep ? (nextStep.isRest ? `Dinlenme (${nextStep.durationSec} sn)` : escapeHtml(nextStep.exercise.name)) : 'Antrenman Bitişi 🎉'}
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="plAdd10Btn">+10 sn</button>
        </div>
      </div>
    `;

    root.querySelector('#plExitBtn')?.addEventListener('click', () => {
      if (confirm('Antrenmandan çıkmak istiyor musun?')) cleanup();
    });

    root.querySelector('#plSoundBtn')?.addEventListener('click', () => {
      soundOn = !soundOn;
      renderStep();
    });

    root.querySelector('#plPauseBtn')?.addEventListener('click', () => {
      paused = !paused;
      renderStep();
    });

    root.querySelector('#plPrevBtn')?.addEventListener('click', () => {
      if (stepIndex > 0) {
        stepIndex--;
        remaining = queue[stepIndex].durationSec;
        renderStep();
      }
    });

    root.querySelector('#plNextBtn')?.addEventListener('click', () => {
      advanceStep();
    });

    root.querySelector('#plAdd10Btn')?.addEventListener('click', () => {
      remaining += 10;
      queue[stepIndex].durationSec += 10;
      updateTimerDom();
    });
  };

  const updateTimerDom = () => {
    const step = queue[stepIndex];
    if (!step) return;
    const secEl = root.querySelector('#plSec');
    const ringEl = root.querySelector('#plRing');
    if (secEl) secEl.textContent = remaining;
    if (ringEl) {
      const ratio = step.durationSec > 0 ? remaining / step.durationSec : 0;
      ringEl.setAttribute('stroke-dashoffset', String(RING_C * (1 - ratio)));
    }
  };

  const advanceStep = () => {
    if (stepIndex + 1 >= queue.length) {
      finished = true;
      if (tickTimer) clearInterval(tickTimer);
      if (soundOn) playTone('finish');
      vibrate([180, 80, 180, 80, 260]);
      renderFinishScreen();
      return;
    }
    stepIndex++;
    remaining = queue[stepIndex].durationSec;
    if (soundOn) playTone(queue[stepIndex].isRest ? 'rest' : 'start');
    vibrate(queue[stepIndex].isRest ? 100 : [120, 60, 120]);
    renderStep();
  };

  const renderFinishScreen = () => {
    const mins = Math.max(1, Math.round((elapsedTotal || totalSec) / 60));
    root.innerHTML = `
      <div class="player-inner" style="justify-content:center;text-align:center;">
        <div style="width:82px;height:82px;border-radius:50%;background:var(--neon-dim);border:2px solid var(--neon);color:var(--neon);display:flex;align-items:center;justify-content:center;margin:0 auto;box-shadow:0 0 36px rgba(180,248,45,0.35);">
          ${icon('trophy')}
        </div>
        <h2 style="margin:8px 0 0;font-size:26px;font-weight:800;">Harika İş Çıkardın!</h2>
        <p class="muted" style="margin:4px 0 0;">
          <strong>${escapeHtml(program.name)}</strong> tamamlandı (~${mins} dk • ${program.rounds} tur).
        </p>

        <div class="card mt-16" style="text-align:left;">
          <div class="field">
            <label for="plRepNote">Set / Tekrar veya His Notu (İsteğe bağlı)</label>
            <input type="text" id="plRepNote" class="input" placeholder="Ör. 12 duvar şınavı, 10 sandalye çömelme — rahat geçti" />
          </div>
        </div>

        <div class="stack mt-12">
          <button type="button" class="btn btn-neon btn-lg btn-block" id="plSaveFinishBtn">
            ${icon('check')} Günün Kaydına İşle &amp; Bitir
          </button>
          <button type="button" class="btn btn-ghost btn-block" id="plCancelFinishBtn">Kaydetmeden Kapat</button>
        </div>
      </div>
    `;

    root.querySelector('#plSaveFinishBtn')?.addEventListener('click', () => {
      const repNote = root.querySelector('#plRepNote')?.value || '';
      recordCompletedWorkout({
        dateIso: ctx.selectedDate,
        programName: program.name,
        durationSec: Math.max(60, elapsedTotal || totalSec),
        rounds: program.rounds,
        repNote
      });
      cleanup();
      showToast('Antrenman günün kaydına işlendi ✓');
      ctx.rerender();
    });

    root.querySelector('#plCancelFinishBtn')?.addEventListener('click', cleanup);
  };

  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  if (soundOn) playTone('start');
  renderStep();

  tickTimer = setInterval(() => {
    if (paused || finished) return;
    elapsedTotal++;
    remaining--;
    if (remaining > 0 && remaining <= 3 && soundOn) {
      playTone('countdown');
    }
    if (remaining <= 0) {
      advanceStep();
    } else {
      updateTimerDom();
    }
  }, 1000);
}
