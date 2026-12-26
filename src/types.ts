export type ModeId = 'explore' | 'english' | 'homework' | 'chat';
export type GradeBand = 'lower' | 'middle' | 'upper';
export type TopicId = 'space' | 'nature' | 'geography' | 'history';

export interface Mode {
  id: ModeId;
  label: string;
  role: string;
  description: string;
  greeting: string;
  color: string;
  soft: string;
  voice: string;
  voiceName: string;
  audio: string;
  image: string;
  prompts: string[];
}

export interface Topic {
  id: TopicId;
  label: string;
  title: string;
  subtitle: string;
  image: string;
  question: string;
  answer: string;
  fact: string;
  color: string;
  audio?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: ModeId;
  source?: 'curated' | 'ai' | 'safety' | 'greeting';
  audio?: string;
  suggestions?: string[];
  notice?: string;
  image?: string;
  createdAt: number;
}

export interface LlmSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  sttModel: string;
  ttsModel: string;
  ttsVoice: string;
  englishVoice: string;
  tutorVoice: string;
  chatVoice: string;
}

export interface Settings {
  nickname: string;
  grade: GradeBand;
  autoSpeak: boolean;
  continuous: boolean;
  voiceRate: number;
  breakReminder: boolean;
  llm: LlmSettings;
}

export interface SavedItem {
  id: string;
  title: string;
  content: string;
  mode: ModeId;
  image?: string;
  savedAt: number;
}

export interface Progress {
  stars: number;
  discoveries: string[];
  practiced: string[];
  days: string[];
  totalQuestions: number;
  englishTurns: number;
}

export interface EnglishScene {
  id: string;
  title: string;
  chinese: string;
  level: string;
  image: string;
  opening: string;
  translation: string;
  phrases: { english: string; chinese: string }[];
  replies: { match: string; text: string; translation: string; tip?: string }[];
}

export interface QuizQuestion {
  id: string;
  subject: string;
  prompt: string;
  options: string[];
  answer: number;
  hint: string;
  explanation: string;
}

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}
