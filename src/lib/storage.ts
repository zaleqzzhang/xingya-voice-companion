import type { ChatMessage, ModeId, Progress, SavedItem, Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  nickname: '小小探索家',
  grade: 'middle',
  autoSpeak: false,
  continuous: false,
  voiceRate: 1,
  breakReminder: true,
  llm: {
    baseUrl: '', apiKey: '', model: '',
    sttModel: 'tencent/wand-asr-v1', ttsModel: 'tencent/minimax-speech-2.8-hd',
    ttsVoice: 'Chinese (Mandarin)_Warm_Girl', englishVoice: 'English_Graceful_Lady',
    tutorVoice: 'Chinese (Mandarin)_Gentle_Youth', chatVoice: 'Chinese (Mandarin)_Warm_Bestie',
  },
};

export const DEFAULT_PROGRESS: Progress = { stars: 0, discoveries: [], practiced: [], days: [], totalQuestions: 0, englishTurns: 0 };
const PREFIX = 'xingya-companion-v1';

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(`${PREFIX}-${key}`) ?? 'null'); } catch { return null; }
}

function write(key: string, value: unknown): boolean {
  try { localStorage.setItem(`${PREFIX}-${key}`, JSON.stringify(value)); return true; } catch { return false; }
}

export function loadSettings(): Settings {
  const raw = read('settings') as Partial<Settings> | null;
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_SETTINGS);
  return {
    ...DEFAULT_SETTINGS,
    nickname: typeof raw.nickname === 'string' ? raw.nickname.slice(0, 12) : DEFAULT_SETTINGS.nickname,
    grade: ['lower', 'middle', 'upper'].includes(raw.grade ?? '') ? raw.grade! : 'middle',
    autoSpeak: typeof raw.autoSpeak === 'boolean' ? raw.autoSpeak : false,
    continuous: typeof raw.continuous === 'boolean' ? raw.continuous : false,
    breakReminder: typeof raw.breakReminder === 'boolean' ? raw.breakReminder : true,
    voiceRate: typeof raw.voiceRate === 'number' && Number.isFinite(raw.voiceRate) ? Math.min(1.3, Math.max(0.7, raw.voiceRate)) : 1,
    llm: { ...DEFAULT_SETTINGS.llm, ...(raw.llm && typeof raw.llm === 'object' ? raw.llm : {}) },
  };
}

export function saveSettings(settings: Settings): boolean { return write('settings', settings); }

export function loadProgress(): Progress {
  const raw = read('progress') as Partial<Progress> | null;
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_PROGRESS);
  const strings = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 500) : [];
  const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return {
    stars: number(raw.stars), discoveries: strings(raw.discoveries), practiced: strings(raw.practiced), days: strings(raw.days).slice(-366),
    totalQuestions: number(raw.totalQuestions), englishTurns: number(raw.englishTurns),
  };
}

export function saveProgress(progress: Progress): boolean { return write('progress', progress); }

export function loadChats(): Record<ModeId, ChatMessage[]> {
  const raw = read('chats') as Record<string, unknown> | null;
  const result = {} as Record<ModeId, ChatMessage[]>;
  for (const mode of ['explore', 'english', 'homework', 'chat'] as ModeId[]) {
    const items = raw?.[mode];
    result[mode] = Array.isArray(items) ? items.filter((item): item is ChatMessage =>
      item && typeof item === 'object' && typeof item.id === 'string' && ['user', 'assistant'].includes(item.role) &&
      typeof item.content === 'string' && item.mode === mode && typeof item.createdAt === 'number',
    ).slice(-60) : [];
  }
  return result;
}

export function saveChats(chats: Record<ModeId, ChatMessage[]>): boolean {
  return write('chats', Object.fromEntries(Object.entries(chats).map(([mode, messages]) => [mode, messages.slice(-60).map(({ image, ...message }) => ({ ...message, ...(image ? { hasImage: true } : {}) }))])));
}

export function loadSaved(): SavedItem[] {
  const raw = read('saved');
  return Array.isArray(raw) ? raw.filter((item): item is SavedItem => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.content === 'string' && ['explore', 'english', 'homework', 'chat'].includes(item.mode)).slice(0, 100) : [];
}

export function saveSaved(items: SavedItem[]): boolean { return write('saved', items.slice(0, 100)); }

export function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function recordActivity(progress: Progress, mode: ModeId, itemId?: string): Progress {
  const today = localDateKey();
  return {
    ...progress,
    stars: progress.stars + 1,
    totalQuestions: progress.totalQuestions + 1,
    englishTurns: progress.englishTurns + (mode === 'english' ? 1 : 0),
    days: progress.days.includes(today) ? progress.days : [...progress.days, today].slice(-366),
    discoveries: mode === 'explore' && itemId && !progress.discoveries.includes(itemId) ? [...progress.discoveries, itemId] : progress.discoveries,
    practiced: mode === 'english' && itemId && !progress.practiced.includes(itemId) ? [...progress.practiced, itemId] : progress.practiced,
  };
}
