// 4. GELİŞİM VE ÖLÇÜMLER — Kilo, Mezura Formu & Neon Yeşil Chart.js Grafikleri
import {
  getState,
  getAccordionOpen,
  setAccordionOpen,
  getLatestWeight,
  getNextMilestone,
  saveMeasurement,
  deleteMeasurement
} from '../store.js';
import { getThemePalette } from '../theme.js';
import { icon } from '../icons.js';
import {
  escapeHtml,
  toISODate,
  addDays,
  formatShortDate,
  formatNumber,
  showToast
} from '../utils.js';

let weightChartInstance = null;
let secondaryChartInstance = null;
let rangeDays = 30; // 7, 30, 90, 0 (tümü)
let secondaryMode = 'tape'; // 'tape' | 'habits'

export function destroyProgressCharts() {
  if (weightChartInstance) {
    weightChartInstance.destroy();
    weightChartInstance = null;
  }
  if (secondaryChartInstance) {
    secondaryChartInstance.destroy();
    secondaryChartInstance = null;
  }
}

export function renderProgressView(container, ctx) {
  destroyProgressCharts();
  const state = getState();
  const profile = state.profile;
  const startW = Number(profile.startWeight) || 100;
  const targetW = Number(profile.targetWeight) || 80;
  const currentW = getLatestWeight();
  const diffTotal = Math.round((currentW - startW) * 10) / 10;
  const toGoal = Math.max(0, Math.round((currentW - targetW) * 10) / 10);
  const nextMs = getNextMilestone();

  const heightM = (Number(profile.heightCm) || 175) / 100;
  const bmi = heightM > 0 ? (currentW / (heightM * heightM)).toFixed(1) : '—';

  const totalToLose = Math.max(0.1, startW - targetW);
  const overallPct = Math.max(0, Math.min(100, Math.round(((startW - currentW) / totalToLose) * 100)));

  const sortedDesc = [...state.measurements].sort((a, b) => b.date.localeCompare(a.date));
  const formOpen = getAccordionOpen('progressForm', sortedDesc.length === 0);
  const histOpen = getAccordionOpen('progressHistory', sortedDesc.length > 0 && sortedDesc.length <= 5);

  container.innerHTML = `
    <div class="stack">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <h1 class="section-title">Gelişim &amp; Ölçümler</h1>
          <p class="section-subtitle">Kilo ve mezura trendlerini takip et; rakamlar küçük adımlarla büyük sonuçlar doğurur</p>
        </div>
      </div>

      <!-- ÖZET KARTLARI -->
      <div class="grid-stats">
        <div class="stat-card">
          <span class="stat-label">Başlangıç Kilosu</span>
          <span class="stat-value">${formatNumber(startW)} <span style="font-size:14px;font-weight:600;color:var(--text-secondary);">kg</span></span>
          <span class="stat-sub">Hedef: ${formatNumber(targetW)} kg</span>
        </div>

        <div class="stat-card" style="border-color:var(--neon-border);">
          <span class="stat-label">Güncel Kilo</span>
          <span class="stat-value neon">${formatNumber(currentW)} <span style="font-size:14px;font-weight:600;color:var(--text-secondary);">kg</span></span>
          <span class="stat-sub">${diffTotal <= 0 ? `${formatNumber(diffTotal)} kg değişim` : `+${formatNumber(diffTotal)} kg`}</span>
        </div>

        <div class="stat-card">
          <span class="stat-label">Sıradaki Kısa Hedef</span>
          <span class="stat-value">${formatNumber(nextMs.targetKg)} <span style="font-size:14px;font-weight:600;color:var(--text-secondary);">kg</span></span>
          <span class="stat-sub">${nextMs.completedAll ? 'Tümü tamamlandı 🎉' : `${escapeHtml(nextMs.title)} • ${formatNumber(nextMs.remaining)} kg kaldı`}</span>
        </div>

        <div class="stat-card">
          <span class="stat-label">Ana Hedefe Kalan</span>
          <span class="stat-value">${formatNumber(toGoal)} <span style="font-size:14px;font-weight:600;color:var(--text-secondary);">kg</span></span>
          <span class="stat-sub">VKİ: ${bmi} • İlerleme %${overallPct}</span>
        </div>
      </div>

      <!-- GRAFİKLER (PC'de 2 sütun) -->
      <div class="grid-2">
        <!-- 1. Kilo Değişim Eğrisi (Line Chart) -->
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">${icon('progress')} Kilo Değişim Grafiği</h2>
            <div class="row" style="gap:4px;">
              ${[
                { d: 7, l: '7G' },
                { d: 30, l: '30G' },
                { d: 90, l: '90G' },
                { d: 0, l: 'Tümü' }
              ].map(r => `
                <button type="button" class="btn btn-sm ${rangeDays === r.d ? 'btn-neon' : 'btn-ghost'}" style="padding:4px 8px;font-size:11.5px;" data-range="${r.d}">
                  ${r.l}
                </button>
              `).join('')}
            </div>
          </div>
          <div class="chart-box">
            <canvas id="weightLineChart"></canvas>
          </div>
        </section>

        <!-- 2. Mezura / Haftalık Uyum Sütun Grafiği (Bar Chart) -->
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">${icon('scale')} ${secondaryMode === 'tape' ? 'Mezura Ölçümleri (cm)' : 'Son 14 Gün Su & Uyum'}</h2>
            <div class="row" style="gap:4px;">
              <button type="button" class="btn btn-sm ${secondaryMode === 'tape' ? 'btn-neon' : 'btn-ghost'}" style="padding:4px 9px;font-size:11.5px;" data-sec-mode="tape">Mezura</button>
              <button type="button" class="btn btn-sm ${secondaryMode === 'habits' ? 'btn-neon' : 'btn-ghost'}" style="padding:4px 9px;font-size:11.5px;" data-sec-mode="habits">Alışkanlık</button>
            </div>
          </div>
          <div class="chart-box">
            <canvas id="secondaryBarChart"></canvas>
          </div>
        </section>
      </div>

      <!-- TARİHLİ KİLO VE MEZURA GİRİŞ FORMU (Akordiyon) -->
      <section class="card acc-card ${formOpen ? 'is-open' : ''}" data-p-acc="progressForm">
        <button type="button" class="acc-trigger" data-p-toggle="progressForm" aria-expanded="${formOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('plus')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title">Yeni Kilo &amp; Mezura Ölçümü Ekle</div>
              <div class="acc-sub">Kilo, bel, kalça, göğüs ve kol ölçümleri (istediğin alanları doldur)</div>
            </div>
          </div>
          <div class="acc-trigger-right"><span class="acc-chevron">${icon('chevronDown')}</span></div>
        </button>

        <div class="acc-body">
          <form id="measurementForm" class="stack" style="gap:12px;">
            <div class="grid-3" style="gap:10px;">
              <div class="field">
                <label for="mDate">Tarih</label>
                <input type="date" id="mDate" class="input" value="${ctx.selectedDate}" required />
              </div>
              <div class="field">
                <label for="mWeight">Kilo (kg)</label>
                <input type="number" id="mWeight" step="0.1" min="30" max="260" class="input" placeholder="${formatNumber(currentW)}" inputmode="decimal" />
              </div>
              <div class="field">
                <label for="mWaist">Bel (cm)</label>
                <input type="number" id="mWaist" step="0.5" min="40" max="200" class="input" placeholder="Ör. 108" inputmode="decimal" />
              </div>
              <div class="field">
                <label for="mHip">Kalça (cm)</label>
                <input type="number" id="mHip" step="0.5" min="50" max="200" class="input" placeholder="Ör. 112" inputmode="decimal" />
              </div>
              <div class="field">
                <label for="mChest">Göğüs (cm)</label>
                <input type="number" id="mChest" step="0.5" min="50" max="200" class="input" placeholder="Ör. 110" inputmode="decimal" />
              </div>
              <div class="field">
                <label for="mArm">Kol (cm)</label>
                <input type="number" id="mArm" step="0.5" min="15" max="80" class="input" placeholder="Ör. 36" inputmode="decimal" />
              </div>
            </div>

            <div class="row" style="flex-wrap:wrap;gap:10px;">
              <input type="text" id="mNote" class="input" style="flex:1;min-width:200px;" placeholder="Kısa not (ör. Sabah aç karnına, mezura rahat)..." />
              <button type="submit" class="btn btn-neon">Ölçümü Kaydet</button>
            </div>
          </form>
        </div>
      </section>

      <!-- ÖLÇÜM GEÇMİŞİ TABLOSU (Akordiyon) -->
      <section class="card acc-card ${histOpen ? 'is-open' : ''}" data-p-acc="progressHistory">
        <button type="button" class="acc-trigger" data-p-toggle="progressHistory" aria-expanded="${histOpen}">
          <div class="acc-trigger-left">
            <div class="acc-icon">${icon('note')}</div>
            <div class="acc-title-wrap">
              <div class="acc-title">Ölçüm Geçmişi</div>
              <div class="acc-sub">${sortedDesc.length} tarihli kayıt</div>
            </div>
          </div>
          <div class="acc-trigger-right">
            <span class="card-badge neon">${sortedDesc.length} kayıt</span>
            <span class="acc-chevron">${icon('chevronDown')}</span>
          </div>
        </button>

        <div class="acc-body">
          ${sortedDesc.length ? `
            <div class="data-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Kilo</th>
                    <th>Bel</th>
                    <th>Kalça</th>
                    <th>Göğüs</th>
                    <th>Kol</th>
                    <th>Not</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  ${sortedDesc.map(m => `
                    <tr>
                      <td><strong>${formatShortDate(m.date)}</strong></td>
                      <td class="neon-text" style="font-weight:700;">${m.weight != null ? `${formatNumber(m.weight)} kg` : '—'}</td>
                      <td>${m.waist != null ? `${formatNumber(m.waist)} cm` : '—'}</td>
                      <td>${m.hip != null ? `${formatNumber(m.hip)} cm` : '—'}</td>
                      <td>${m.chest != null ? `${formatNumber(m.chest)} cm` : '—'}</td>
                      <td>${m.arm != null ? `${formatNumber(m.arm)} cm` : '—'}</td>
                      <td class="muted" style="max-width:180px;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(m.note || '—')}</td>
                      <td>
                        <button type="button" class="rule-del-btn" data-del-meas="${escapeHtml(m.id)}" title="Sil" aria-label="Sil">
                          ${icon('trash')}
                        </button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `
            <div class="empty-state">
              Henüz kayıtlı ölçüm yok. Yukarıdan ilk kilo ve mezura ölçümlerini girerek grafiklerini canlandır!
            </div>
          `}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-p-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.pToggle;
      const card = container.querySelector(`[data-p-acc="${key}"]`);
      if (!card) return;
      const open = card.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(open));
      setAccordionOpen(key, open);
    });
  });

  // Event listeners
  container.querySelectorAll('[data-range]').forEach(btn => {
    btn.addEventListener('click', () => {
      rangeDays = Number(btn.dataset.range);
      renderProgressView(container, ctx);
    });
  });

  container.querySelectorAll('[data-sec-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      secondaryMode = btn.dataset.secMode;
      renderProgressView(container, ctx);
    });
  });

  container.querySelector('#measurementForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const date = container.querySelector('#mDate').value;
    const weight = container.querySelector('#mWeight').value;
    const waist = container.querySelector('#mWaist').value;
    const hip = container.querySelector('#mHip').value;
    const chest = container.querySelector('#mChest').value;
    const arm = container.querySelector('#mArm').value;
    const note = container.querySelector('#mNote').value;

    if (!weight && !waist && !hip && !chest && !arm) {
      showToast('En az bir kilo veya mezura ölçümü girin.', 'error');
      return;
    }
    saveMeasurement({ date, weight, waist, hip, chest, arm, note });
    showToast('Ölçüm başarıyla kaydedildi ✓');
    ctx.rerender();
  });

  container.querySelectorAll('[data-del-meas]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (confirm('Bu ölçüm kaydını silmek istiyor musun?')) {
        deleteMeasurement(btn.dataset.delMeas);
        showToast('Kayıt silindi');
        ctx.rerender();
      }
    });
  });

  // Chart.js grafiklerini çiz
  drawWeightLineChart(container.querySelector('#weightLineChart'), state);
  drawSecondaryBarChart(container.querySelector('#secondaryBarChart'), state);
}

function drawWeightLineChart(canvas, state) {
  if (!canvas || typeof window.Chart === 'undefined') return;
  const ctx2d = canvas.getContext('2d');
  const pal = getThemePalette(state.theme);
  const lineCol = pal.isLight ? pal.accentInk : pal.accent;
  const tickCol = pal.isLight ? '#5B6A5E' : '#8A938A';
  const legendCol = pal.isLight ? '#48574B' : '#A3ACA3';
  const gridCol = pal.isLight ? 'rgba(24,38,28,0.08)' : 'rgba(255,255,255,0.05)';
  const tipBg = pal.isLight ? '#FFFFFF' : '#131613';
  const tipTitle = pal.isLight ? '#1B241D' : '#F5F7F5';
  const pointBg = pal.isLight ? '#FFFFFF' : '#0D0E0D';

  const today = toISODate();
  const minIso = rangeDays > 0 ? addDays(today, -rangeDays) : '';
  let points = state.measurements
    .filter(m => m.weight != null && (!minIso || m.date >= minIso))
    .map(m => ({ label: formatShortDate(m.date), value: m.weight }));

  if (points.length === 0) {
    points = [{ label: 'Başlangıç', value: Number(state.profile.startWeight) || 100 }];
  }

  const labels = points.map(p => p.label);
  const values = points.map(p => p.value);
  const targetVal = Number(state.profile.targetWeight) || 80;
  const nextTargetVal = getNextMilestone().targetKg;

  const grad = ctx2d.createLinearGradient(0, 0, 0, 260);
  grad.addColorStop(0, `rgba(${pal.isLight ? pal.accentInkRgb : pal.accentRgb}, 0.28)`);
  grad.addColorStop(1, `rgba(${pal.isLight ? pal.accentInkRgb : pal.accentRgb}, 0.0)`);

  weightChartInstance = new window.Chart(ctx2d, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Kilo (kg)',
          data: values,
          borderColor: lineCol,
          backgroundColor: grad,
          borderWidth: 3,
          fill: true,
          tension: 0.35,
          pointBackgroundColor: pointBg,
          pointBorderColor: lineCol,
          pointBorderWidth: 2.5,
          pointRadius: 5,
          pointHoverRadius: 7
        },
        {
          label: `Sıradaki Hedef (${nextTargetVal} kg)`,
          data: labels.map(() => nextTargetVal),
          borderColor: `rgba(${pal.accentInkRgb}, 0.42)`,
          borderDash: [6, 6],
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: { color: legendCol, font: { family: 'Plus Jakarta Sans', size: 11.5 } }
        },
        tooltip: {
          backgroundColor: tipBg,
          titleColor: tipTitle,
          bodyColor: lineCol,
          borderColor: `rgba(${pal.accentInkRgb}, 0.38)`,
          borderWidth: 1,
          padding: 10
        }
      },
      scales: {
        x: {
          grid: { color: gridCol },
          ticks: { color: tickCol, font: { size: 11 } }
        },
        y: {
          suggestedMin: Math.min(...values, nextTargetVal, targetVal) - 2,
          suggestedMax: Math.max(...values) + 2,
          grid: { color: gridCol },
          ticks: {
            color: tickCol,
            font: { size: 11 },
            callback: v => `${v} kg`
          }
        }
      }
    }
  });
}

function drawSecondaryBarChart(canvas, state) {
  if (!canvas || typeof window.Chart === 'undefined') return;
  const ctx2d = canvas.getContext('2d');
  const pal = getThemePalette(state.theme);
  const barCol = pal.isLight ? pal.accentInk : pal.accent;
  const mutedBar = pal.isLight ? 'rgba(24, 38, 28, 0.16)' : 'rgba(255, 255, 255, 0.16)';
  const tickCol = pal.isLight ? '#5B6A5E' : '#8A938A';
  const legendCol = pal.isLight ? '#48574B' : '#A3ACA3';
  const gridCol = pal.isLight ? 'rgba(24,38,28,0.08)' : 'rgba(255,255,255,0.05)';
  const tipBg = pal.isLight ? '#FFFFFF' : '#131613';
  const tipTitle = pal.isLight ? '#1B241D' : '#F5F7F5';
  const waterCol = pal.isLight ? 'rgba(2, 132, 199, 0.65)' : 'rgba(85, 214, 255, 0.55)';

  if (secondaryMode === 'tape') {
    const withTape = state.measurements.filter(m => m.waist || m.hip || m.chest || m.arm);
    const latest = withTape[withTape.length - 1] || {};
    const first = withTape[0] || {};
    const hasCompare = withTape.length >= 2;

    const labels = ['Bel', 'Kalça', 'Göğüs', 'Kol'];
    const latestData = [latest.waist || 0, latest.hip || 0, latest.chest || 0, latest.arm || 0];
    const firstData = [first.waist || 0, first.hip || 0, first.chest || 0, first.arm || 0];

    const datasets = hasCompare
      ? [
          {
            label: `İlk (${formatShortDate(first.date)})`,
            data: firstData,
            backgroundColor: mutedBar,
            borderRadius: 8,
            maxBarThickness: 32
          },
          {
            label: `Son (${formatShortDate(latest.date)})`,
            data: latestData,
            backgroundColor: barCol,
            borderRadius: 8,
            maxBarThickness: 32
          }
        ]
      : [
          {
            label: latest.date ? `Güncel (${formatShortDate(latest.date)})` : 'Mezura (cm)',
            data: latestData,
            backgroundColor: barCol,
            borderRadius: 10,
            maxBarThickness: 42
          }
        ];

    secondaryChartInstance = new window.Chart(ctx2d, {
      type: 'bar',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: legendCol, font: { size: 11.5 } } },
          tooltip: {
            backgroundColor: tipBg,
            titleColor: tipTitle,
            bodyColor: barCol,
            borderColor: `rgba(${pal.accentInkRgb}, 0.35)`,
            borderWidth: 1,
            callbacks: { label: c => `${c.dataset.label}: ${c.raw} cm` }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: legendCol, font: { size: 12, weight: '600' } }
          },
          y: {
            beginAtZero: true,
            grid: { color: gridCol },
            ticks: { color: tickCol, callback: v => `${v} cm` }
          }
        }
      }
    });
  } else {
    const today = toISODate();
    const totalRules = Math.max(1, state.rules.length);
    const labels = [];
    const rulePcts = [];
    const waterCups = [];

    for (let i = 13; i >= 0; i--) {
      const iso = addDays(today, -i);
      const log = state.dailyLogs[iso];
      labels.push(formatShortDate(iso));
      const done = log?.checkedRuleIds ? state.rules.filter(r => log.checkedRuleIds.includes(r.id)).length : 0;
      rulePcts.push(Math.round((done / totalRules) * 100));
      waterCups.push(log?.waterCups || 0);
    }

    secondaryChartInstance = new window.Chart(ctx2d, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Karatay Uyum (%)',
            data: rulePcts,
            backgroundColor: barCol,
            borderRadius: 6,
            yAxisID: 'y'
          },
          {
            label: 'Su (Bardak)',
            data: waterCups,
            backgroundColor: waterCol,
            borderRadius: 6,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: legendCol, font: { size: 11.5 } } }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: tickCol, font: { size: 10 } }
          },
          y: {
            beginAtZero: true,
            max: 100,
            grid: { color: gridCol },
            ticks: { color: tickCol, callback: v => `%${v}` }
          },
          y1: {
            beginAtZero: true,
            position: 'right',
            grid: { display: false },
            ticks: { color: pal.isLight ? '#0284C7' : '#55D6FF' }
          }
        }
      }
    });
  }
}
