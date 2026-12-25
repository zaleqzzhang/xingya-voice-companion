import type { ModeId, Settings } from '../types';
import { MODE_MAP } from '../data/content';
import { isCloudTtsConfigured, synthesizeSpeech, transcribeAudio } from './api';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

interface RecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface RecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<RecognitionResultLike>;
}

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type RecognitionCtor = new () => RecognitionLike;

export function recognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const speechWindow = window as typeof window & { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition);
}

export function browserSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function recognitionCtor(): RecognitionCtor | null {
  const speechWindow = window as typeof window & { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

export function speechErrorMessage(code?: string): string {
  if (code === 'not-allowed' || code === 'service-not-allowed') return '麦克风权限没有打开。请在地址栏允许麦克风，或者继续用文字聊天。';
  if (code === 'no-speech') return '刚才没有听清。靠近麦克风，慢慢说一次就好。';
  if (code === 'audio-capture') return '没有找到可用麦克风。文字聊天一样可以陪我探索。';
  if (code === 'network') return '浏览器语音服务暂时连不上，可以先打字，或让家长配置云端听写。';
  return '语音暂时不可用，文字输入和其他功能不受影响。';
}

export class VoiceEngine {
  private recognition: RecognitionLike | null = null;
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private audio: HTMLAudioElement | null = null;
  private audioUrl: string | null = null;
  private abort: AbortController | null = null;
  private token = 0;
  private stopped = false;
  private recordingTimer: ReturnType<typeof setTimeout> | null = null;

  onState: (state: VoiceState) => void = () => undefined;
  onInterim: (text: string) => void = () => undefined;
  onResult: (text: string) => void = () => undefined;
  onError: (message: string) => void = () => undefined;
  onFinished: () => void = () => undefined;

  stop(): void {
    this.stopped = true;
    this.token += 1;
    this.abort?.abort();
    this.abort = null;
    if (this.recognition) {
      this.recognition.onend = null;
      this.recognition.onresult = null;
      this.recognition.onerror = null;
      try { this.recognition.abort(); } catch { /* already stopped */ }
      this.recognition = null;
    }
    if (this.recordingTimer) clearTimeout(this.recordingTimer);
    this.recordingTimer = null;
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.onstop = null;
      try { this.recorder.stop(); } catch { /* already stopped */ }
    }
    this.recorder = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio = null;
    }
    if (this.audioUrl) URL.revokeObjectURL(this.audioUrl);
    this.audioUrl = null;
    if (browserSpeechSupported()) window.speechSynthesis.cancel();
    this.onInterim('');
    this.onState('idle');
  }

  async listen(settings: Settings, mode: ModeId): Promise<void> {
    this.stop();
    this.stopped = false;
    const currentToken = this.token;
    const Ctor = recognitionCtor();
    if (Ctor) {
      const recognition = new Ctor();
      this.recognition = recognition;
      recognition.lang = mode === 'english' ? 'en-US' : 'zh-CN';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      let finalText = '';
      recognition.onstart = () => this.onState('listening');
      recognition.onresult = (event) => {
        let interim = '';
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          if (result.isFinal) finalText += result[0].transcript;
          else interim += result[0].transcript;
        }
        this.onInterim(interim || finalText);
      };
      recognition.onerror = (event) => {
        if (this.stopped || currentToken !== this.token) return;
        if (event.error === 'aborted') return;
        this.onError(speechErrorMessage(event.error));
        this.onState('error');
      };
      recognition.onend = () => {
        if (this.stopped || currentToken !== this.token) return;
        this.recognition = null;
        this.onInterim('');
        if (finalText.trim()) {
          this.onState('thinking');
          this.onResult(finalText.trim());
        } else this.onState('idle');
      };
      try { recognition.start(); } catch { this.onError('麦克风没有启动成功，请再点一次，或先用文字。'); this.onState('error'); }
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.onError('当前浏览器不支持语音输入，请使用文字，或换最新版 Chrome / Edge。');
      this.onState('error');
      return;
    }
    if (!settings.llm.apiKey || !settings.llm.sttModel) {
      this.onError('当前浏览器需要云端听写。请家长在设置中连接大模型，或者直接用文字聊天。');
      this.onState('error');
      return;
    }
    try {
      this.onState('listening');
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (this.stopped || currentToken !== this.token) { this.stream.getTracks().forEach((track) => track.stop()); return; }
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
      this.recorder = recorder;
      this.chunks = [];
      recorder.ondataavailable = (event) => { if (event.data.size) this.chunks.push(event.data); };
      recorder.onstop = () => {
        this.stream?.getTracks().forEach((track) => track.stop());
        this.stream = null;
        if (this.stopped || currentToken !== this.token) return;
        void this.transcribe(new Blob(this.chunks, { type: recorder.mimeType }), settings, mode, currentToken);
      };
      recorder.start(250);
      this.recordingTimer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 30000);
    } catch {
      this.stream?.getTracks().forEach((track) => track.stop());
      this.stream = null;
      this.onError(speechErrorMessage('not-allowed'));
      this.onState('error');
    }
  }

  stopListening(): void {
    if (this.recognition) { try { this.recognition.stop(); } catch { this.stop(); } return; }
    if (this.recorder?.state === 'recording') {
      if (this.recordingTimer) clearTimeout(this.recordingTimer);
      this.recordingTimer = null;
      this.recorder.stop();
      this.onState('thinking');
    }
  }

  private async transcribe(blob: Blob, settings: Settings, mode: ModeId, token: number): Promise<void> {
    this.onState('thinking');
    this.abort = new AbortController();
    try {
      const text = await transcribeAudio(settings.llm, blob, mode === 'english' ? 'en' : 'zh', this.abort.signal);
      if (this.stopped || token !== this.token) return;
      this.onResult(text);
    } catch (error) {
      if (this.stopped || token !== this.token) return;
      this.onError(error instanceof Error ? error.message : '听写失败，请再试一次。');
      this.onState('error');
    }
  }

  async speak(text: string, settings: Settings, mode: ModeId, preset?: string): Promise<void> {
    this.stop();
    this.stopped = false;
    const token = this.token;
    this.onState('speaking');
    if (preset) {
      const played = await this.playUrl(new URL(`audio/${preset}`, document.baseURI).href, token);
      if (played) return;
    }
    if (isCloudTtsConfigured(settings.llm)) {
      this.abort = new AbortController();
      try {
        const blob = await synthesizeSpeech(settings.llm, text, mode, this.abort.signal);
        if (this.stopped || token !== this.token) return;
        this.audioUrl = URL.createObjectURL(blob);
        const played = await this.playUrl(this.audioUrl, token);
        if (played) return;
      } catch (error) {
        if (this.stopped || token !== this.token) return;
        this.onError('自然语音暂时不可用，已尝试设备语音。文字内容不会丢失。');
      }
    }
    if (this.stopped || token !== this.token) return;
    if (!browserSpeechSupported()) {
      this.onError('当前设备没有可用朗读声音，请阅读文字，或连接云端语音。');
      this.onState('idle');
      this.onFinished();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = mode === 'english' ? 'en-US' : 'zh-CN';
    utterance.rate = settings.voiceRate * (mode === 'english' ? 0.9 : 1);
    utterance.pitch = mode === 'chat' ? 1.08 : mode === 'homework' ? 0.95 : 1;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.filter((voice) => voice.lang.startsWith(mode === 'english' ? 'en' : 'zh'));
    const index = mode === 'chat' ? 1 : mode === 'homework' ? 2 : 0;
    utterance.voice = preferred[index % Math.max(1, preferred.length)] ?? preferred[0] ?? null;
    utterance.onend = () => {
      if (this.stopped || token !== this.token) return;
      this.onState('idle');
      this.onFinished();
    };
    utterance.onerror = () => {
      if (this.stopped || token !== this.token) return;
      this.onState('idle');
      this.onFinished();
    };
    window.speechSynthesis.speak(utterance);
  }

  private playUrl(url: string, token: number): Promise<boolean> {
    return new Promise((resolve) => {
      const audio = new Audio(url);
      this.audio = audio;
      let settled = false;
      const finish = (played: boolean) => {
        if (settled) return;
        settled = true;
        if (this.audio === audio) this.audio = null;
        if (this.stopped || token !== this.token) { resolve(false); return; }
        if (played) { this.onState('idle'); this.onFinished(); }
        resolve(played);
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      void audio.play().catch(() => finish(false));
    });
  }
}

export function modeAudio(mode: ModeId): string { return MODE_MAP[mode].audio; }
