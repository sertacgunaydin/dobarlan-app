// Merkezi LocalStorage Durum Yönetimi (Store)
import {
  DEFAULT_PROFILE,
  DEFAULT_RULES,
  DEFAULT_REMINDERS,
  DEFAULT_FAVORITE_MEALS,
  DEFAULT_PROGRAMS,
  MILESTONE_OFFSETS
} from './data.js';
import { toISODate, uid } from './utils.js';

const STORAGE_KEY = 'dobarlan_app_state_v1';

function createInitialState() {
  return {
    version: 1,
    profile: { ...DEFAULT_PROFILE },
    rules: DEFAULT_RULES.map(r => ({ ...r })),
    dailyLogs: {}, // { 'YYYY-MM-DD': { waterCups, checkedRuleIds: [], note, weight, workoutDone, workoutSummary } }
    measurements: [], // [{ id, date, weight, waist, hip, chest, arm, note }]
    favorites: DEFAULT_FAVORITE_MEALS.map(m => ({ ...m })),
    programs: JSON.parse(JSON.stringify(DEFAULT_PROGRAMS)),
    activeProgramId: DEFAULT_PROGRAMS[0].id,
    workoutHistory: [], // [{ id, date, programName, durationSec, rounds, repNote, completedAt }]
    milestones: {}, // { 'ms_0': { mediaId, note, date, sourceType: 'real'|'ai' } }
    reminders: JSON.parse(JSON.stringify(DEFAULT_REMINDERS)),
    ai: {
      apiKey: '',
      model: 'gemini-3.5-flash-lite',
      chatHistory: [] // [{ id, role: 'user'|'assistant', text, hasImage, ts }]
    }
  };
}

let state = loadState();
const listeners = new Set();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      reminders: {
        morningWeigh: { ...base.reminders.morningWeigh, ...(parsed.reminders?.morningWeigh || {}) },
        morningWorkout: { ...base.reminders.morningWorkout, ...(parsed.reminders?.morningWorkout || {}) },
        waterInterval: { ...base.reminders.waterInterval, ...(parsed.reminders?.waterInterval || {}) },
        eveningCutoff: { ...base.reminders.eveningCutoff, ...(parsed.reminders?.eveningCutoff || {}) }
      },
      ai: { ...base.ai, ...(parsed.ai || {}) },
      rules: Array.isArray(parsed.rules) && parsed.rules.length ? parsed.rules : base.rules,
      programs: Array.isArray(parsed.programs) && parsed.programs.length ? parsed.programs : base.programs
    };
  } catch {
    return createInitialState();
  }
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('LocalStorage kayıt hatası:', e);
  }
  listeners.forEach(fn => fn(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getState() {
  return state;
}

// --- Günlük Kayıtlar ---
export function getDayLog(dateIso) {
  if (!state.dailyLogs[dateIso]) {
    return {
      waterCups: 0,
      checkedRuleIds: [],
      note: '',
      weight: null,
      workoutDone: false,
      workoutSummary: ''
    };
  }
  return state.dailyLogs[dateIso];
}

function ensureDayLog(dateIso) {
  if (!state.dailyLogs[dateIso]) {
    state.dailyLogs[dateIso] = {
      waterCups: 0,
      checkedRuleIds: [],
      note: '',
      weight: null,
      workoutDone: false,
      workoutSummary: ''
    };
  }
  return state.dailyLogs[dateIso];
}

export function setWaterCups(dateIso, cups) {
  const log = ensureDayLog(dateIso);
  log.waterCups = Math.max(0, Math.min(30, cups));
  // Su hedefine ulaşınca ilgili kuralı otomatik işaretle
  const waterRule = state.rules.find(r => r.autoKey === 'water');
  if (waterRule) {
    if (log.waterCups >= (state.profile.waterGoalCups || 10)) {
      if (!log.checkedRuleIds.includes(waterRule.id)) log.checkedRuleIds.push(waterRule.id);
    }
  }
  saveState();
}

export function toggleRule(dateIso, ruleId) {
  const log = ensureDayLog(dateIso);
  const idx = log.checkedRuleIds.indexOf(ruleId);
  if (idx >= 0) log.checkedRuleIds.splice(idx, 1);
  else log.checkedRuleIds.push(ruleId);
  saveState();
}

export function addRule(text) {
  const clean = text.trim();
  if (!clean) return;
  state.rules.push({ id: uid('rule'), text: clean });
  saveState();
}

export function deleteRule(ruleId) {
  state.rules = state.rules.filter(r => r.id !== ruleId);
  Object.values(state.dailyLogs).forEach(log => {
    if (Array.isArray(log.checkedRuleIds)) {
      log.checkedRuleIds = log.checkedRuleIds.filter(id => id !== ruleId);
    }
  });
  saveState();
}

export function setDayNote(dateIso, note) {
  const log = ensureDayLog(dateIso);
  log.note = note;
  saveState();
}

export function appendToDayNote(dateIso, addition) {
  const log = ensureDayLog(dateIso);
  log.note = log.note ? `${log.note}\n\n${addition}` : addition;
  saveState();
}

// Hızlı kilo girişi: hem günün kaydına hem Gelişim ölçümlerine işler
export function logQuickWeight(dateIso, weightVal) {
  const w = Number(weightVal);
  if (!Number.isFinite(w) || w < 30 || w > 300) return false;
  const rounded = Math.round(w * 10) / 10;

  const log = ensureDayLog(dateIso);
  log.weight = rounded;

  const weighRule = state.rules.find(r => r.autoKey === 'weigh');
  if (weighRule && !log.checkedRuleIds.includes(weighRule.id)) {
    log.checkedRuleIds.push(weighRule.id);
  }

  // Aynı tarihte ölçüm varsa kilosunu güncelle, yoksa ekle
  const existing = state.measurements.find(m => m.date === dateIso);
  if (existing) {
    existing.weight = rounded;
  } else {
    state.measurements.push({
      id: uid('ms'),
      date: dateIso,
      weight: rounded,
      waist: null,
      hip: null,
      chest: null,
      arm: null,
      note: 'Sabah hızlı tartım'
    });
  }
  sortMeasurements();
  saveState();
  return true;
}

// --- Ölçümler & İstatistikler ---
function sortMeasurements() {
  state.measurements.sort((a, b) => a.date.localeCompare(b.date));
}

export function saveMeasurement(entry) {
  const clean = {
    id: entry.id || uid('meas'),
    date: entry.date || toISODate(),
    weight: entry.weight !== '' && entry.weight != null ? Number(entry.weight) : null,
    waist: entry.waist !== '' && entry.waist != null ? Number(entry.waist) : null,
    hip: entry.hip !== '' && entry.hip != null ? Number(entry.hip) : null,
    chest: entry.chest !== '' && entry.chest != null ? Number(entry.chest) : null,
    arm: entry.arm !== '' && entry.arm != null ? Number(entry.arm) : null,
    note: (entry.note || '').trim()
  };

  const idx = state.measurements.findIndex(m => m.id === clean.id || m.date === clean.date);
  if (idx >= 0) {
    state.measurements[idx] = { ...state.measurements[idx], ...clean };
  } else {
    state.measurements.push(clean);
  }

  if (clean.weight != null) {
    const log = ensureDayLog(clean.date);
    log.weight = clean.weight;
  }
  sortMeasurements();
  saveState();
}

export function deleteMeasurement(id) {
  state.measurements = state.measurements.filter(m => m.id !== id);
  saveState();
}

export function getLatestWeight() {
  const withWeight = state.measurements.filter(m => m.weight != null);
  if (withWeight.length) {
    return withWeight[withWeight.length - 1].weight;
  }
  return Number(state.profile.startWeight) || 100;
}

/**
 * Sıradaki kısa hedef aşamasını hesaplar (Başlangıç, -3, -5, -8, -10, -13, -15, -17, -20 kg)
 */
export function getNextMilestone() {
  const start = Number(state.profile.startWeight) || 100;
  const current = getLatestWeight();
  const lost = Math.max(0, start - current);

  for (const ms of MILESTONE_OFFSETS) {
    if (ms.offsetKg === 0) continue;
    const targetKg = Math.round((start - ms.offsetKg) * 10) / 10;
    if (lost < ms.offsetKg - 0.05) {
      const remaining = Math.max(0, Math.round((current - targetKg) * 10) / 10);
      return {
        ...ms,
        targetKg,
        remaining,
        lost: Math.round(lost * 10) / 10,
        meta: state.milestones[ms.id] || {}
      };
    }
  }
  // Hepsi tamamlandıysa son aşama
  const last = MILESTONE_OFFSETS[MILESTONE_OFFSETS.length - 1];
  return {
    ...last,
    targetKg: Math.round((start - last.offsetKg) * 10) / 10,
    remaining: 0,
    lost: Math.round(lost * 10) / 10,
    completedAll: true,
    meta: state.milestones[last.id] || {}
  };
}

// --- Favori Öğünler ---
export function addFavoriteMeal(meal) {
  state.favorites.unshift({
    id: uid('fav'),
    title: meal.title.trim(),
    note: (meal.note || '').trim(),
    tags: meal.tags || [],
    mediaId: meal.mediaId || null,
    createdAt: Date.now()
  });
  saveState();
}

export function deleteFavoriteMeal(id) {
  const found = state.favorites.find(f => f.id === id);
  state.favorites = state.favorites.filter(f => f.id !== id);
  saveState();
  return found?.mediaId || null;
}

// --- Antrenman Programları & Geçmiş ---
export function getActiveProgram() {
  return state.programs.find(p => p.id === state.activeProgramId) || state.programs[0];
}

export function setActiveProgram(programId) {
  state.activeProgramId = programId;
  saveState();
}

export function updateProgram(programId, patch) {
  const p = state.programs.find(item => item.id === programId);
  if (!p) return;
  Object.assign(p, patch);
  saveState();
}

export function addProgram(program) {
  const item = {
    id: uid('prog'),
    name: program.name.trim(),
    description: (program.description || '').trim(),
    workSec: Number(program.workSec) || 30,
    restSec: Number(program.restSec) || 30,
    rounds: Number(program.rounds) || 1,
    exercises: program.exercises || []
  };
  state.programs.push(item);
  state.activeProgramId = item.id;
  saveState();
  return item;
}

export function deleteProgram(programId) {
  if (state.programs.length <= 1) return false;
  state.programs = state.programs.filter(p => p.id !== programId);
  if (state.activeProgramId === programId) {
    state.activeProgramId = state.programs[0].id;
  }
  saveState();
  return true;
}

export function addExerciseToProgram(programId, exercise) {
  const p = state.programs.find(item => item.id === programId);
  if (!p) return;
  p.exercises.push({
    id: uid('ex'),
    phase: exercise.phase || 'main',
    name: exercise.name.trim(),
    durationSec: exercise.durationSec ? Number(exercise.durationSec) : undefined,
    animType: exercise.animType || 'generic',
    cue: (exercise.cue || '').trim(),
    mediaId: exercise.mediaId || null,
    mediaUrl: (exercise.mediaUrl || '').trim()
  });
  saveState();
}

export function updateExerciseInProgram(programId, exId, patch) {
  const p = state.programs.find(item => item.id === programId);
  if (!p) return;
  const ex = p.exercises.find(e => e.id === exId);
  if (!ex) return;
  Object.assign(ex, patch);
  saveState();
}

export function deleteExerciseFromProgram(programId, exId) {
  const p = state.programs.find(item => item.id === programId);
  if (!p) return null;
  const found = p.exercises.find(e => e.id === exId);
  p.exercises = p.exercises.filter(e => e.id !== exId);
  saveState();
  return found?.mediaId || null;
}

export function recordCompletedWorkout({ dateIso, programName, durationSec, rounds, repNote }) {
  const d = dateIso || toISODate();
  state.workoutHistory.unshift({
    id: uid('wh'),
    date: d,
    programName,
    durationSec,
    rounds,
    repNote: (repNote || '').trim(),
    completedAt: Date.now()
  });

  const log = ensureDayLog(d);
  log.workoutDone = true;
  log.workoutSummary = `${programName} (${Math.max(1, Math.round(durationSec / 60))} dk${repNote ? ' • ' + repNote : ''})`;
  const workoutRule = state.rules.find(r => r.autoKey === 'workout');
  if (workoutRule && !log.checkedRuleIds.includes(workoutRule.id)) {
    log.checkedRuleIds.push(workoutRule.id);
  }
  saveState();
}

// --- Dönüşüm Aşamaları ---
export function updateMilestone(msId, patch) {
  state.milestones[msId] = {
    ...(state.milestones[msId] || {}),
    ...patch
  };
  saveState();
}

// --- Profil, Hatırlatıcılar, AI ---
export function updateProfile(patch) {
  state.profile = { ...state.profile, ...patch };
  saveState();
}

export function updateReminders(patch) {
  state.reminders = { ...state.reminders, ...patch };
  saveState();
}

export function updateAiSettings(patch) {
  state.ai = { ...state.ai, ...patch };
  saveState();
}

export function pushAiMessage(msg) {
  state.ai.chatHistory.push({
    id: uid('msg'),
    role: msg.role,
    text: msg.text,
    hasImage: Boolean(msg.hasImage),
    ts: Date.now()
  });
  // Hafızayı şişirmemek için son 40 mesajı tut
  if (state.ai.chatHistory.length > 40) {
    state.ai.chatHistory = state.ai.chatHistory.slice(-40);
  }
  saveState();
}

export function clearAiHistory() {
  state.ai.chatHistory = [];
  saveState();
}

// --- Dışa / İçe Aktarma & Sıfırlama ---
export function exportStateSnapshot() {
  return JSON.parse(JSON.stringify(state));
}

export function importStateSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || !snapshot.profile) {
    throw new Error('Geçersiz yedek dosyası formatı.');
  }
  const base = createInitialState();
  state = {
    ...base,
    ...snapshot,
    profile: { ...base.profile, ...(snapshot.profile || {}) },
    ai: { ...base.ai, ...(snapshot.ai || {}) }
  };
  saveState();
}

export function resetAllState() {
  state = createInitialState();
  saveState();
}

export function hasDayActivity(dateIso) {
  const log = state.dailyLogs[dateIso];
  if (!log) return false;
  return (
    log.waterCups > 0 ||
    (log.checkedRuleIds && log.checkedRuleIds.length > 0) ||
    log.weight != null ||
    log.workoutDone ||
    Boolean(log.note && log.note.trim())
  );
}
