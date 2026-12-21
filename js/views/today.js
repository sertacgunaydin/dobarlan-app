// 1. BUGÜN EKRANI — Sabah Rutini, Su Sayacı, Enerji Desteği, Karatay Kural Kutucukları & Günün Notu
import {
  getState,
  getAccordionOpen,
  setAccordionOpen,
  getDayLog,
  getLatestWeight,
  getNextMilestone,
  setWaterCups,
  toggleRule,
  addRule,
  deleteRule,
  setDayNote,
  logQuickWeight
} from '../store.js';
import { ENERGY_SOS_TIPS } from '../data.js';
import { getMediaUrl } from '../db.js';
import { icon } from '../icons.js';
import { escapeHtml, formatNumber, openModal, showToast } from '../utils.js';

export function openEnergySosModal(ctx) {
  let breathInterval = null;
  let breathing = false;

  const tipsHtml = ENERGY_SOS_TIPS.map(t => `
    <div class="card card-tight" style="background:var(--bg-card-2);">
      <div class="row" style="align-items:flex-start;">
        <div style="font-size:24px;line-height:1.1;">${t.emoji}</div>
        <div>
          <div style="font-weight:700;font-size:14.5px;color:var(--text-primary);">${escapeHtml(t.title)}</div>
          <div class="muted" style="margin-top:3px;line-height:1.45;">${escapeHtml(t.detail)}</div>
        </div>
      </div>
    </div>
  `).join('');

  const contentHtml = `
    <div class="card card-amber card-tight">
      <div style="font-size:13.5px;color:var(--text-primary);line-height:1.5;">
        <strong style="color:var(--amber);">Yalnız değilsin!</strong> Karatay düzeninde vücut şekerden yağ yakımına geçerken ilk haftalarda geçici halsizlik ve su/mineral kaybı çok normaldir. Şekerli bir şeye uzanmadan önce aşağıdakilerden birini uygula:
      </div>
    </div>

    <div class="card card-tight" style="text-align:center;">
      <div style="font-weight:700;font-size:13.5px;margin-bottom:6px;">Hızlı 4-4-6 Nefes Toparlayıcı</div>
      <div id="breathCircle" class="breath-circle">Hazır</div>
      <div id="breathCue" class="small" style="margin-top:6px;">Başlat'a dokun, 1 dakika derin nefesle sinir sistemini rahatlat.</div>
      <button type="button" class="btn btn-neon-soft btn-sm mt-8" id="toggleBreathBtn">Nefes Egzersizini Başlat</button>
    </div>

    <div class="stack" style="gap:10px;">${tipsHtml}</div>

    <div class="row" style="gap:8px;margin-top:4px;">
      <button type="button" class="btn btn-neon btn-block" id="sosAskAiBtn">
        ${icon('sparkle')}
        <span>AI Karatay Uzmanına Sor</span>
      </button>
    </div>
  `;

  openModal({
    title: 'Halsiz / Yorgun / Bitkinim Desteği',
    contentHtml,
    onMount(body, close) {
      const circle = body.querySelector('#breathCircle');
      const cue = body.querySelector('#breathCue');
      const btn = body.querySelector('#toggleBreathBtn');

      const stopBreath = () => {
        breathing = false;
        if (breathInterval) clearTimeout(breathInterval);
        breathInterval = null;
        if (circle) {
          circle.classList.remove('expand');
          circle.textContent = 'Hazır';
        }
        if (btn) btn.textContent = 'Nefes Egzersizini Başlat';
      };

      const runCycle = () => {
        if (!breathing) return;
        circle.classList.add('expand');
        circle.textContent = 'Nefes Al';
        cue.textContent = 'Burundan yavaşça 4 saniye nefes al...';
        breathInterval = setTimeout(() => {
          if (!breathing) return;
          circle.textContent = 'Tut';
          cue.textContent = '4 saniye nazikçe tut...';
          breathInterval = setTimeout(() => {
            if (!breathing) return;
            circle.classList.remove('expand');
            circle.textContent = 'Ver';
            cue.textContent = 'Ağızdan 6 saniye boyunca yavaşça ver...';
            breathInterval = setTimeout(runCycle, 6000);
          }, 4000);
        }, 4000);
      };

      btn?.addEventListener('click', () => {
        if (breathing) {
          stopBreath();
        } else {
          breathing = true;
          btn.textContent = 'Durdur';
          runCycle();
        }
      });

      body.querySelector('#sosAskAiBtn')?.addEventListener('click', () => {
        stopBreath();
        close();
        ctx.navigate('nutrition', {
          subTab: 'ai',
          prefillPrompt: 'Şu an kendimi biraz halsiz ve yorgun hissediyorum. Karatay ilkelerini bozmadan enerjimi nasıl toparlayabilirim?'
        });
      });
    },
    onClose() {
      breathing = false;
      if (breathInterval) clearTimeout(breathInterval);
    }
  });
}

export async function renderTodayView(container, ctx) {
  const state = getState();
  const dateIso = ctx.selectedDate;
  const log = getDayLog(dateIso);
  const profile = state.profile;
  const latestWeight = getLatestWeight();
  const displayWeight = log.weight != null ? log.weight : latestWeight;
  const nextMs = getNextMilestone();

  const waterGoal = Math.max(1, Number(profile.waterGoalCups) || 10);
  const cupMl = Number(profile.cupMl) || 250;
  const waterPct = Math.min(100, Math.round((log.waterCups / waterGoal) * 100));
  const waterLiters = ((log.waterCups * cupMl) / 1000).toFixed(2).replace(/\.?0+$/, '');
  const goalLiters = ((waterGoal * cupMl) / 1000).toFixed(2).replace(/\.?0+$/, '');

  const totalRules = state.rules.length;
  const doneRules = state.rules.filter(r => log.checkedRuleIds.includes(r.id)).length;
  const rulesPct = totalRules ? Math.round((doneRules / totalRules) * 100) : 0;

  const targetPhotoUrl = nextMs.meta?.mediaId ? await getMediaUrl(nextMs.meta.mediaId) : null;
  const targetMsg = nextMs.completedAll
    ? `Harika! -${nextMs.offsetKg} kg hedefine ulaştın, formunu koru!`
    : `Sadece ${formatNumber(nextMs.remaining)} kg kaldı! ${nextMs.subtitle}`;

  const cupsHtml = Array.from({ length: waterGoal }, (_, i) => `
    <div class="water-cup ${i < log.waterCups ? 'filled' : ''}" title="${i + 1}. bardak"></div>
  `).join('');

  const rulesHtml = state.rules.map(rule => {
    const checked = log.checkedRuleIds.includes(rule.id);
    return `
      <div class="rule-item ${checked ? 'checked' : ''}" data-rule-id="${escapeHtml(rule.id)}">
        <button type="button" class="rule-check-btn" data-toggle-rule="${escapeHtml(rule.id)}" aria-pressed="${checked}" aria-label="${escapeHtml(rule.text)}">
          ${icon('check')}
        </button>
        <div class="rule-text" data-toggle-rule="${escapeHtml(rule.id)}">${escapeHtml(rule.text)}</div>
        <button type="button" class="rule-del-btn" data-del-rule="${escapeHtml(rule.id)}" title="Kuralı sil" aria-label="Kuralı sil">
          ${icon('trash')}
        </button>
      </div>
    `;
  }).join('');

  const morningOpen = getAccordionOpen('todayMorning', true);
  const rulesOpen = getAccordionOpen('todayRules', true);
  const noteOpen = getAccordionOpen('todayNote', true);

  container.innerHTML = `
    <div class="stack">
      <!-- 1. SABAH BAŞLANGIÇ KARTI (Akordiyon) -->
      <section class="card card-accent acc-card ${morningOpen ? 'is-open' : ''}" data-t-acc="todayMorning">
        <button type="button" class="acc-trigger" data-t-toggle="todayMorning" aria-expanded="${morningOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('scale')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title">Sabah Başlangıç Kartı</div>
              <div class="acc-sub">${log.weight != null ? `Bugünkü kilo: ${formatNumber(log.weight)} kg` : 'Sabah namazı sonrası hızlı tartı & hedef görseli'}</div>
            </div>
          </div>
          <div class="acc-trigger-right">
            <span class="card-badge neon">${log.weight != null ? 'Tartıldın ✓' : `${formatNumber(nextMs.targetKg)} kg`}</span>
            <span class="acc-chevron">${icon('chevronDown')}</span>
          </div>
        </button>

        <div class="acc-body">
          <div class="morning-card-grid">
            <div>
              <div class="muted">Günün Kilosunu Hızlıca Gir</div>
              <div class="weight-entry-row">
                <div class="weight-input-wrap">
                  <input type="number" step="0.1" min="30" max="260" id="quickWeightInput" class="input"
                    value="${displayWeight}" placeholder="${latestWeight}" inputmode="decimal" />
                  <span class="weight-unit">kg</span>
                </div>
                <button type="button" class="btn btn-neon" id="saveQuickWeightBtn">Kaydet</button>
              </div>
              <div class="row-wrap mt-8">
                <button type="button" class="btn btn-ghost btn-sm" data-weight-step="-0.5">-0.5</button>
                <button type="button" class="btn btn-ghost btn-sm" data-weight-step="-0.1">-0.1</button>
                <button type="button" class="btn btn-ghost btn-sm" data-weight-step="0.1">+0.1</button>
                <span class="small" style="margin-left:auto;">Başlangıç: <strong>${formatNumber(profile.startWeight)} kg</strong></span>
              </div>
            </div>

            <div class="target-mini-box" id="openTransformFromToday" role="button" tabindex="0" title="Dönüşüm galerisini aç">
              <div class="target-thumb">
                ${targetPhotoUrl
                  ? `<img src="${targetPhotoUrl}" alt="Hedef aşaması" />`
                  : `${icon('camera')}<span style="margin-top:4px;line-height:1.2;">Hedef Görseli Ekle</span>`}
              </div>
              <div class="target-info">
                <div class="target-stage-label">Sıradaki Kısa Hedef (${escapeHtml(nextMs.title)})</div>
                <div class="target-stage-kg">${formatNumber(nextMs.targetKg)} kg</div>
                <div class="target-stage-msg">${escapeHtml(targetMsg)}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. SU SAYACI & HALSİZLİK DESTEĞİ (PC'de 2 sütun) -->
      <div class="grid-2">
        <!-- Günlük Su Sayacı -->
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">${icon('drop')} Günlük Su Sayacı</h2>
            <span class="card-badge ${waterPct >= 100 ? 'neon' : ''}">%${waterPct}</span>
          </div>

          <div class="water-header-vals">
            <div class="water-big">${log.waterCups} <span>/ ${waterGoal} bardak</span></div>
            <div class="water-liters">${waterLiters} L / ${goalLiters} L</div>
          </div>

          <div class="progress-track">
            <div class="progress-fill" style="width:${waterPct}%"></div>
          </div>

          <div class="water-cups" aria-hidden="true">${cupsHtml}</div>

          <div class="water-actions">
            <button type="button" class="btn btn-neon" style="flex:1;" id="addWaterBtn">
              ${icon('plus')} +1 Bardak (${cupMl} ml)
            </button>
            <button type="button" class="btn btn-ghost" id="subWaterBtn" aria-label="1 bardak azalt" ${log.waterCups <= 0 ? 'disabled' : ''}>
              ${icon('minus')}
            </button>
          </div>
        </section>

        <!-- Halsiz / Yorgun Hızlı Destek + Antrenman Durumu -->
        <div class="stack" style="gap:14px;">
          <section class="card card-amber energy-sos-card" id="todayEnergySosCard" role="button" tabindex="0">
            <div class="row" style="gap:14px;">
              <div class="energy-sos-icon">${icon('bolt')}</div>
              <div>
                <div style="font-size:15.5px;font-weight:800;color:var(--amber);">Halsiz / Yorgun / Bitkinim</div>
                <div class="muted" style="margin-top:2px;">Şekerli kaçamak yapmadan Karatay uyumlu hızlı toparlama önerilerini aç</div>
              </div>
            </div>
            <span style="color:var(--amber);flex-shrink:0;">${icon('chevronRight')}</span>
          </section>

          <section class="card card-tight">
            <div class="row-between">
              <div class="row">
                <div class="acc-icon" style="width:42px;height:42px;border-radius:13px;">
                  ${icon('workout')}
                </div>
                <div>
                  <div style="font-weight:700;font-size:14.5px;">Sabah Hafif Antrenman</div>
                  <div class="muted">${log.workoutDone ? escapeHtml(log.workoutSummary || 'Tamamlandı ✓') : '10 dk, eklem dostu başlangıç programı'}</div>
                </div>
              </div>
              <button type="button" class="btn ${log.workoutDone ? 'btn-neon-soft' : 'btn-neon'} btn-sm" id="todayGoWorkoutBtn">
                ${log.workoutDone ? 'Tekrar' : 'Başla'}
              </button>
            </div>
          </section>
        </div>
      </div>

      <!-- 3. KARATAY UYUMLU GÜNLÜK KURAL KUTUCUKLARI (Akordiyon) -->
      <section class="card acc-card ${rulesOpen ? 'is-open' : ''}" data-t-acc="todayRules">
        <button type="button" class="acc-trigger" data-t-toggle="todayRules" aria-expanded="${rulesOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('check')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title">Karatay Günlük Kuralları</div>
              <div class="acc-sub">${doneRules} / ${totalRules} tamamlandı • Kendi kuralını ekleyip silebilirsin</div>
            </div>
          </div>
          <div class="acc-trigger-right">
            <span class="card-badge ${rulesPct === 100 && totalRules > 0 ? 'neon' : ''}">%${rulesPct}</span>
            <span class="acc-chevron">${icon('chevronDown')}</span>
          </div>
        </button>

        <div class="acc-body">
          <div class="progress-track" style="margin-bottom:14px;">
            <div class="progress-fill" style="width:${rulesPct}%"></div>
          </div>

          <div class="rules-list">
            ${rulesHtml || '<div class="empty-state">Henüz günlük kural eklenmemiş. Aşağıdan yeni bir kural ekleyebilirsin.</div>'}
          </div>

          <form class="add-rule-row" id="addRuleForm">
            <input type="text" id="newRuleInput" class="input" placeholder="Yeni alışkanlık veya kural ekle (ör. 20 dk yürüyüş)..." maxlength="140" />
            <button type="submit" class="btn btn-neon-soft">${icon('plus')} Ekle</button>
          </form>
        </div>
      </section>

      <!-- 4. GÜNÜN NOTU & AI KARATAY UZMANINA SOR (Akordiyon) -->
      <section class="card acc-card ${noteOpen ? 'is-open' : ''}" data-t-acc="todayNote">
        <button type="button" class="acc-trigger" data-t-toggle="todayNote" aria-expanded="${noteOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('note')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title">Günün Notu &amp; AI Asistan</div>
              <div class="acc-sub">${log.note ? escapeHtml(log.note.slice(0, 60)) : 'Bugünkü hislerini, öğünlerini veya AI notlarını yaz'}</div>
            </div>
          </div>
          <div class="acc-trigger-right">
            <span class="acc-chevron">${icon('chevronDown')}</span>
          </div>
        </button>

        <div class="acc-body">
          <div class="row-wrap" style="margin-bottom:10px;">
            <button type="button" class="btn btn-neon-soft btn-sm" id="todayAskAiBtn">
              ${icon('sparkle')} AI Karatay Uzmanına Sor
            </button>
            <button type="button" class="btn btn-ghost btn-sm" id="todaySavedAiBtn">
              ${icon('bookmark')} Kayıtlı AI Cevaplarım (${(state.ai?.savedAnswers || []).length})
            </button>
          </div>
          <textarea id="dayNoteTextarea" class="textarea" placeholder="Bugün nasıl hissettin? Neler yedin, enerjin nasıldı?">${escapeHtml(log.note || '')}</textarea>
          <div class="row-between mt-8">
            <span class="small" id="noteSaveStatus">Değişiklikler otomatik olarak bu güne kaydedilir.</span>
            <button type="button" class="btn btn-ghost btn-sm" id="saveNoteBtn">Notu Kaydet</button>
          </div>
        </div>
      </section>
    </div>
  `;

  // Akordiyon aç/kapa
  container.querySelectorAll('[data-t-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.tToggle;
      const card = container.querySelector(`[data-t-acc="${key}"]`);
      if (!card) return;
      const open = card.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(open));
      setAccordionOpen(key, open);
    });
  });

  // Event bindings
  const weightInput = container.querySelector('#quickWeightInput');
  container.querySelectorAll('[data-weight-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const step = Number(btn.dataset.weightStep);
      const cur = Number(weightInput.value) || latestWeight;
      weightInput.value = (Math.round((cur + step) * 10) / 10).toFixed(1);
    });
  });

  container.querySelector('#saveQuickWeightBtn')?.addEventListener('click', () => {
    const val = weightInput.value;
    if (logQuickWeight(dateIso, val)) {
      showToast(`Kilo kaydedildi: ${formatNumber(val)} kg`);
      ctx.rerender();
    } else {
      showToast('Lütfen 30 ile 300 kg arasında geçerli bir değer girin.', 'error');
    }
  });

  container.querySelector('#openTransformFromToday')?.addEventListener('click', () => {
    ctx.navigate('transform');
  });

  container.querySelector('#addWaterBtn')?.addEventListener('click', () => {
    const next = log.waterCups + 1;
    setWaterCups(dateIso, next);
    if (next === waterGoal) {
      showToast('Harika! Günlük su hedefine ulaştın 💧');
    }
    ctx.rerender();
  });

  container.querySelector('#subWaterBtn')?.addEventListener('click', () => {
    setWaterCups(dateIso, log.waterCups - 1);
    ctx.rerender();
  });

  container.querySelector('#todayEnergySosCard')?.addEventListener('click', () => {
    openEnergySosModal(ctx);
  });

  container.querySelector('#todayGoWorkoutBtn')?.addEventListener('click', () => {
    ctx.navigate('workout');
  });

  container.querySelectorAll('[data-toggle-rule]').forEach(el => {
    el.addEventListener('click', () => {
      toggleRule(dateIso, el.dataset.toggleRule);
      ctx.rerender();
    });
  });

  container.querySelectorAll('[data-del-rule]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('Bu kuralı tüm günler listesinden silmek istiyor musun?')) {
        deleteRule(btn.dataset.delRule);
        showToast('Kural silindi');
        ctx.rerender();
      }
    });
  });

  container.querySelector('#addRuleForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = container.querySelector('#newRuleInput');
    const txt = input.value.trim();
    if (!txt) return;
    addRule(txt);
    showToast('Yeni kural eklendi');
    ctx.rerender();
  });

  const noteArea = container.querySelector('#dayNoteTextarea');
  const noteStatus = container.querySelector('#noteSaveStatus');
  let noteTimer = null;
  noteArea?.addEventListener('input', () => {
    clearTimeout(noteTimer);
    noteStatus.textContent = 'Yazılıyor...';
    noteTimer = setTimeout(() => {
      setDayNote(dateIso, noteArea.value);
      noteStatus.textContent = 'Kaydedildi ✓';
    }, 500);
  });

  container.querySelector('#saveNoteBtn')?.addEventListener('click', () => {
    setDayNote(dateIso, noteArea.value);
    noteStatus.textContent = 'Kaydedildi ✓';
    showToast('Günün notu kaydedildi');
  });

  container.querySelector('#todayAskAiBtn')?.addEventListener('click', () => {
    ctx.navigate('nutrition', { subTab: 'ai', aiMode: 'chat' });
  });

  container.querySelector('#todaySavedAiBtn')?.addEventListener('click', () => {
    ctx.navigate('nutrition', { subTab: 'ai', aiMode: 'saved' });
  });
}
