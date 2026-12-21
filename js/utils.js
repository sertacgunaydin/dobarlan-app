// Yardımcı fonksiyonlar: Tarih, Güvenli HTML, Görsel Sıkıştırma, Ses ve Modal/Toast

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// AI yanıtlarındaki basit Markdown'ı (**kalın**, listeler, başlıklar) güvenli HTML'e çevirir
export function formatAiMarkdown(raw = '') {
  const safe = escapeHtml(raw);
  const lines = safe.split('\n');
  let html = '';
  let inList = false;

  const inlineFormat = (txt) => txt
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="ai-inline-code">$1</code>');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inList) { html += '</ul>'; inList = false; }
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const numMatch = line.match(/^\d+\.\s+(.*)$/);
    const headingMatch = line.match(/^#{1,3}\s+(.*)$/);

    if (headingMatch) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<div class="ai-md-h">${inlineFormat(headingMatch[1])}</div>`;
    } else if (bulletMatch || numMatch) {
      if (!inList) { html += '<ul class="ai-md-list">'; inList = true; }
      html += `<li>${inlineFormat((bulletMatch || numMatch)[1])}</li>`;
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<p class="ai-md-p">${inlineFormat(line)}</p>`;
    }
  }
  if (inList) html += '</ul>';
  return html || `<p class="ai-md-p">${inlineFormat(safe)}</p>`;
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

// Yerel saat dilimine göre YYYY-MM-DD
export function toISODate(date = new Date()) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso, delta) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + delta);
  return toISODate(d);
}

// Pazartesi başlangıçlı 7 günlük hafta dizisi
export function getWeekDates(anchorIso) {
  const d = parseISODate(anchorIso);
  const dayOfWeek = d.getDay(); // 0=Paz, 1=Pzt ...
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  d.setDate(d.getDate() + diffToMon);
  const days = [];
  const names = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(d);
    cur.setDate(d.getDate() + i);
    days.push({
      iso: toISODate(cur),
      dayName: names[i],
      dayNum: cur.getDate(),
      month: cur.getMonth() + 1
    });
  }
  return days;
}

const TR_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const TR_MONTHS_LONG = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const TR_DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

export function formatShortDate(iso) {
  const d = parseISODate(iso);
  return `${d.getDate()} ${TR_MONTHS[d.getMonth()]}`;
}

export function formatLongDate(iso) {
  const d = parseISODate(iso);
  return `${d.getDate()} ${TR_MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}, ${TR_DAYS[d.getDay()]}`;
}

export function formatTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function formatNumber(n, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  return Number(n).toFixed(digits).replace(/\.0$/, '');
}

/**
 * Fotoğrafları kaliteli ama tarayıcı dostu boyuta sıkıştırır (max 1200px, JPEG 0.82).
 * GIF veya video dosyaları doğrudan Blob olarak döner.
 */
export async function processMediaFile(file, maxDim = 1280, quality = 0.82) {
  if (!file) return null;
  if (file.type.startsWith('video/') || file.type === 'image/gif') {
    return { blob: file, mimeType: file.type, kind: file.type.startsWith('video/') ? 'video' : 'image' };
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen görsel veya video dosyası seçin.');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Görsel işlenemedi.'));
    i.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  return { blob: blob || file, mimeType: 'image/jpeg', kind: 'image' };
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function base64ToBlob(dataUrl) {
  const [header, data] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const bin = atob(data);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

// Toast bildirimi
export function showToast(message, type = 'success', duration = 2800) {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.innerHTML = `<span style="color:${type === 'error' ? 'var(--danger)' : 'var(--neon)'};font-size:16px;">${type === 'error' ? '!' : '✓'}</span><span>${escapeHtml(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, duration);
}

// Modal / Bottom Sheet yönetimi
let currentModalCleanup = null;

export function openModal({ title, contentHtml, onMount, onClose }) {
  closeModal();
  const root = document.getElementById('modalRoot');
  if (!root) return;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  root.innerHTML = `
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-header">
        <h2 class="modal-title">${escapeHtml(title)}</h2>
        <button type="button" class="icon-btn" id="modalCloseBtn" aria-label="Kapat">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="modal-body" id="modalBody">${contentHtml}</div>
    </div>
  `;

  const closeHandler = () => closeModal();
  root.querySelector('#modalCloseBtn')?.addEventListener('click', closeHandler);
  root.addEventListener('click', (e) => {
    if (e.target === root) closeHandler();
  });

  const escHandler = (e) => {
    if (e.key === 'Escape') closeHandler();
  };
  document.addEventListener('keydown', escHandler);

  currentModalCleanup = () => {
    document.removeEventListener('keydown', escHandler);
    if (onClose) onClose();
  };

  if (onMount) onMount(root.querySelector('#modalBody'), closeHandler);
}

export function closeModal() {
  const root = document.getElementById('modalRoot');
  if (!root) return;
  if (currentModalCleanup) {
    const fn = currentModalCleanup;
    currentModalCleanup = null;
    fn();
  }
  root.classList.add('hidden');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
}

// Web Audio API ile temiz egzersiz uyarı sesleri (harici ses dosyası gerekmez)
let audioCtx = null;

export function playTone(type = 'tick') {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const playNote = (freq, start, dur, vol = 0.14) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    if (type === 'countdown') {
      playNote(580, 0, 0.12, 0.12);
    } else if (type === 'start') {
      playNote(660, 0, 0.12, 0.16);
      playNote(880, 0.13, 0.22, 0.18);
    } else if (type === 'rest') {
      playNote(520, 0, 0.15, 0.14);
      playNote(420, 0.16, 0.2, 0.12);
    } else if (type === 'finish') {
      playNote(523.25, 0, 0.14, 0.18);
      playNote(659.25, 0.15, 0.14, 0.18);
      playNote(783.99, 0.30, 0.16, 0.18);
      playNote(1046.5, 0.48, 0.35, 0.22);
    }
  } catch {
    // Ses çalınamazsa sessiz geç
  }
}

export function vibrate(pattern = 120) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    // Desteklenmiyorsa sessiz geç
  }
}
