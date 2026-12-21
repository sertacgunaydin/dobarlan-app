// Tema Motoru — Koyu & Soft Açık Tema + Özgür Vurgu/Buton Rengi ve Otomatik Kontrast Hesabı

export const DEFAULT_THEME_SETTINGS = {
  mode: 'dark', // 'dark' | 'light'
  accent: '#B4F82D'
};

export const PRESET_ACCENT_COLORS = [
  { hex: '#B4F82D', name: 'Neon Lime' },
  { hex: '#22C55E', name: 'Zümrüt Yeşil' },
  { hex: '#14B8A6', name: 'Adaçayı Turkuaz' },
  { hex: '#06B6D4', name: 'Okyanus Mavi' },
  { hex: '#3B82F6', name: 'Safir Mavi' },
  { hex: '#8B5CF6', name: 'Lavanta Mor' },
  { hex: '#EC4899', name: 'Gül Pembe' },
  { hex: '#F97316', name: 'Enerji Turuncu' },
  { hex: '#EAB308', name: 'Altın Sarı' }
];

function hexToRgb(hex) {
  const clean = String(hex || '#B4F82D').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 180, g: 248, b: 45 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)]
    .map(v => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function shiftColor(hex, factor) {
  // factor > 0 açıklaştırır, factor < 0 koyulaştırır (-1..1)
  const { r, g, b } = hexToRgb(hex);
  if (factor >= 0) {
    return rgbToHex(r + (255 - r) * factor, g + (255 - g) * factor, b + (255 - b) * factor);
  }
  const k = 1 + factor;
  return rgbToHex(r * k, g * k, b * k);
}

// WCAG bağıl parlaklık (0 = siyah, 1 = beyaz)
function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

export function getThemePalette(themeSettings = DEFAULT_THEME_SETTINGS) {
  const mode = themeSettings?.mode === 'light' ? 'light' : 'dark';
  const accent = /^#[0-9a-fA-F]{6}$/.test(themeSettings?.accent || '')
    ? themeSettings.accent.toUpperCase()
    : DEFAULT_THEME_SETTINGS.accent;

  const { r, g, b } = hexToRgb(accent);
  const lum = relativeLuminance(accent);

  // Buton üstü yazı rengi otomatik siyah veya beyaz
  const textOnAccent = lum > 0.44 ? '#0E120F' : '#FFFFFF';
  const accentHover = lum > 0.55 ? shiftColor(accent, -0.09) : shiftColor(accent, 0.14);

  // Açık temada çok parlak renkler (ör. neon sarı/lime) beyaz kartta metin/ikon olarak okunabilsin diye koyulaştırılmış metin tonu
  let accentInk = accent;
  if (mode === 'light') {
    if (lum > 0.52) accentInk = shiftColor(accent, -0.44);
    else if (lum > 0.34) accentInk = shiftColor(accent, -0.26);
  } else {
    if (lum < 0.14) accentInk = shiftColor(accent, 0.35);
  }

  const inkRgb = hexToRgb(accentInk);

  return {
    mode,
    accent,
    accentRgb: `${r}, ${g}, ${b}`,
    accentHover,
    accentInk,
    accentInkRgb: `${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}`,
    textOnAccent,
    isLight: mode === 'light'
  };
}

export function applyThemeToDocument(themeSettings = DEFAULT_THEME_SETTINGS) {
  const p = getThemePalette(themeSettings);
  const root = document.documentElement;

  root.setAttribute('data-theme', p.mode);
  root.style.setProperty('--neon', p.accent);
  root.style.setProperty('--neon-rgb', p.accentRgb);
  root.style.setProperty('--neon-hover', p.accentHover);
  root.style.setProperty('--accent-ink', p.accentInk);
  root.style.setProperty('--accent-ink-rgb', p.accentInkRgb);
  root.style.setProperty('--text-on-neon', p.textOnAccent);

  if (p.isLight) {
    root.style.setProperty('--neon-dim', `rgba(${p.accentInkRgb}, 0.12)`);
    root.style.setProperty('--neon-glow', `rgba(${p.accentRgb}, 0.28)`);
    root.style.setProperty('--neon-border', `rgba(${p.accentInkRgb}, 0.34)`);
  } else {
    root.style.setProperty('--neon-dim', `rgba(${p.accentRgb}, 0.14)`);
    root.style.setProperty('--neon-glow', `rgba(${p.accentRgb}, 0.30)`);
    root.style.setProperty('--neon-border', `rgba(${p.accentRgb}, 0.36)`);
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', p.isLight ? '#F4F6F3' : '#0B0D0C');
  }

  return p;
}
