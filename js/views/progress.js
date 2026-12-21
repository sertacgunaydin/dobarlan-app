// 4. GELİŞİM VE ÖLÇÜMLER — Kilo, Mezura Formu & Neon Yeşil Chart.js Grafikleri
import {
  getState,
  getLatestWeight,
  getNextMilestone,
  saveMeasurement,
  deleteMeasurement
} from '../store.js';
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

      <!-- TARİHLİ KİLO VE MEZURA GİRİŞ FORMU -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">${icon('plus')} Yeni Kilo &amp; Mezura Ölçümü Ekle</h2>
          <span class="small">Sadece ölçtüğün alanları doldurabilirsin</span>
        </div>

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
      </section>

      <!-- ÖLÇÜM GEÇMİŞİ TABLOSU -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">${icon('note')} Ölçüm Geçmişi</h2>
          <span class="card-badge">${sortedDesc.length} kayıt</span>
        </div>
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
      </section>
    </div>
  `;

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

  const today = toISODate();
  const minIso = rangeDays > 0 ? addDays(today, -rangeDays) : '';
  let points = state.measurements
    .filter(m => m.weight != null && (!minIso || m.date >= minIso))
    .map(m => ({ label: formatShortDate(m.date), value: m.weight }));

  // Henüz veri yoksa başlangıç kilosuyla temiz başlangıç noktası göster
  if (points.length === 0) {
    points = [{ label: 'Başlangıç', value: Number(state.profile.startWeight) || 100 }];
  }

  const labels = points.map(p => p.label);
  const values = points.map(p => p.value);
  const targetVal = Number(state.profile.targetWeight) || 80;
  const nextTargetVal = getNextMilestone().targetKg;

  const grad = ctx2d.createLinearGradient(0, 0, 0, 260);
  grad.addColorStop(0, 'rgba(180, 248, 45, 0.34)');
  grad.addColorStop(1, 'rgba(180, 248, 45, 0.0)');

  weightChartInstance = new window.Chart(ctx2d, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Kilo (kg)',
          data: values,
          borderColor: '#B4F82D',
          backgroundColor: grad,
          borderWidth: 3,
          fill: true,
          tension: 0.35,
          pointBackgroundColor: '#0D0E0D',
          pointBorderColor: '#B4F82D',
          pointBorderWidth: 2.5,
          pointRadius: 5,
          pointHoverRadius: 7
        },
        {
          label: `Sıradaki Hedef (${nextTargetVal} kg)`,
          data: labels.map(() => nextTargetVal),
          borderColor: 'rgba(180, 248, 45, 0.38)',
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
          labels: { color: '#A3ACA3', font: { family: 'Plus Jakarta Sans', size: 11.5 } }
        },
        tooltip: {
          backgroundColor: '#131613',
          titleColor: '#F5F7F5',
          bodyColor: '#B4F82D',
          borderColor: 'rgba(180,248,45,0.35)',
          borderWidth: 1,
          padding: 10
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#8A938A', font: { size: 11 } }
        },
        y: {
          suggestedMin: Math.min(...values, nextTargetVal, targetVal) - 2,
          suggestedMax: Math.max(...values) + 2,
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: {
            color: '#8A938A',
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
            backgroundColor: 'rgba(255, 255, 255, 0.16)',
            borderRadius: 8,
            maxBarThickness: 32
          },
          {
            label: `Son (${formatShortDate(latest.date)})`,
            data: latestData,
            backgroundColor: '#B4F82D',
            borderRadius: 8,
            maxBarThickness: 32
          }
        ]
      : [
          {
            label: latest.date ? `Güncel (${formatShortDate(latest.date)})` : 'Mezura (cm)',
            data: latestData,
            backgroundColor: '#B4F82D',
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
          legend: { labels: { color: '#A3ACA3', font: { size: 11.5 } } },
          tooltip: {
            backgroundColor: '#131613',
            titleColor: '#F5F7F5',
            bodyColor: '#B4F82D',
            borderColor: 'rgba(180,248,45,0.35)',
            borderWidth: 1,
            callbacks: { label: c => `${c.dataset.label}: ${c.raw} cm` }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#A3ACA3', font: { size: 12, weight: '600' } }
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(255,255,255,0.05)' },
            ticks: { color: '#8A938A', callback: v => `${v} cm` }
          }
        }
      }
    });
  } else {
    // Son 14 Gün Su (bardak) ve Kural Uyumu (%)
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
            backgroundColor: '#B4F82D',
            borderRadius: 6,
            yAxisID: 'y'
          },
          {
            label: 'Su (Bardak)',
            data: waterCups,
            backgroundColor: 'rgba(85, 214, 255, 0.55)',
            borderRadius: 6,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#A3ACA3', font: { size: 11.5 } } }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#8A938A', font: { size: 10 } }
          },
          y: {
            beginAtZero: true,
            max: 100,
            grid: { color: 'rgba(255,255,255,0.05)' },
            ticks: { color: '#8A938A', callback: v => `%${v}` }
          },
          y1: {
            beginAtZero: true,
            position: 'right',
            grid: { display: false },
            ticks: { color: '#55D6FF' }
          }
        }
      }
    });
  }
}
