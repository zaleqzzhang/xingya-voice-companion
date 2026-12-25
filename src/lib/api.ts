import type { ChatMessage, LlmSettings, ModeId } from '../types';
import { SYSTEM_PROMPT, cleanReply } from './safety';

export type EndpointPath = '/chat/completions' | '/audio/transcriptions' | '/audio/speech';

export function buildEndpoint(baseUrl: string, path: EndpointPath): string {
  const url = new URL(baseUrl.trim());
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/(?:chat\/completions|audio\/transcriptions|audio\/speech|responses)$/i, '').replace(/\/+$/, '');
  url.pathname += path;
  return url.toString();
}

export function validateSettings(settings: LlmSettings): string | null {
  if (!settings.apiKey.trim()) return '请先填写家长提供的 API Key。';
  if (!settings.model.trim()) return '请填写对话模型名称。';
  let url: URL;
  try { url = new URL(settings.baseUrl.trim()); } catch { return '接口地址格式不正确，请填写完整的 https:// 地址。'; }
  if (!['http:', 'https:'].includes(url.protocol)) return '接口地址需要使用 http:// 或 https://。';
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && url.protocol === 'http:' && !local) return '线上页面需要 HTTPS 接口，请给网关配置受信任的证书。';
  return null;
}

export function isAiConfigured(settings: LlmSettings): boolean {
  return Boolean(settings.apiKey.trim() && settings.model.trim() && settings.baseUrl.trim());
}

export function isCloudTtsConfigured(settings: LlmSettings): boolean {
  return isAiConfigured(settings) && Boolean(settings.ttsModel.trim() && settings.ttsVoice.trim());
}

async function errorDetail(response: Response): Promise<string> {
  try {
    const body = await response.json() as { error?: { message?: string } | string; message?: string };
    const detail = typeof body.error === 'string' ? body.error : body.error?.message ?? body.message;
    return typeof detail === 'string' ? detail.slice(0, 180) : '';
  } catch { return ''; }
}

function httpError(status: number, detail = ''): Error {
  const hints: Record<number, string> = {
    400: '请求参数不兼容，请检查模型名称和接口设置。',
    401: 'API Key 未通过验证，请家长检查是否过期。',
    403: '服务拒绝访问，请检查权限和网关的网页跨域白名单。',
    404: '接口或模型不存在，请确认地址填到 /v1。',
    429: '大模型有点忙，请稍后再试；现在仍可使用离线内容。',
  };
  return new Error(`${hints[status] ?? `服务返回错误（${status}），请稍后再试。`}${detail ? ` ${detail}` : ''}`);
}

export async function requestAiReply(
  settings: LlmSettings,
  mode: ModeId,
  history: ChatMessage[],
  grade: string,
  signal?: AbortSignal,
  image?: string,
): Promise<string> {
  const invalid = validateSettings(settings);
  if (invalid) throw new Error(invalid);
  const messages: Array<{ role: string; content: unknown }> = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'system', content: `当前模式：${mode}。孩子年级段：${grade}。只按当前模式回答。` },
    ...history.slice(-10).map((message, index, recent) => ({
      role: message.role,
      content: image && index === recent.length - 1 && message.role === 'user'
        ? [{ type: 'text', text: `${message.content}\n请只根据照片中可见的题目帮助我，不推断个人身份。` }, { type: 'image_url', image_url: { url: image } }]
        : message.content,
    })),
  ];
  const endpoint = buildEndpoint(settings.baseUrl, '/chat/completions');
  const send = async (modern: boolean) => {
    try {
      return await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey.trim()}` },
        body: JSON.stringify({
          model: settings.model.trim(), messages, stream: false,
          ...(modern ? { max_completion_tokens: 1200 } : { temperature: 0.6, max_tokens: 650 }),
        }),
        signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      throw new Error('暂时连不上大模型。请检查网络、HTTPS 证书和网关跨域设置；离线内容仍可使用。');
    }
  };
  let response = await send(false);
  let detail = response.ok ? '' : await errorDetail(response);
  if ((response.status === 400 || response.status === 422) && /max_tokens|max_completion_tokens|temperature|unsupported.*parameter/i.test(detail)) {
    response = await send(true);
    detail = response.ok ? '' : await errorDetail(response);
  }
  if (!response.ok) throw httpError(response.status, detail);
  const data = await response.json() as { choices?: { message?: { content?: string | { text?: string }[] }; text?: string }[] };
  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  const raw = typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => part.text ?? '').join('') : choice?.text ?? '';
  if (!raw.trim()) throw new Error('模型没有返回文字，请检查模型名称或输出额度。');
  return cleanReply(raw);
}

export async function testConnection(settings: LlmSettings): Promise<void> {
  const invalid = validateSettings(settings);
  if (invalid) throw new Error(invalid);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(buildEndpoint(settings.baseUrl, '/chat/completions'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey.trim()}` },
      body: JSON.stringify({ model: settings.model.trim(), messages: [{ role: 'user', content: '请只回复：连接成功' }], max_tokens: 100 }),
      signal: controller.signal,
    });
    if (!response.ok) throw httpError(response.status, await errorDetail(response));
    const data = await response.json() as { choices?: { message?: { content?: string } }[] };
    if (!data.choices?.[0]?.message?.content) throw new Error('接口已响应，但没有文字，请检查模型。');
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('连接超时，请检查网络或模型服务。');
    throw error;
  } finally { clearTimeout(timer); }
}

export async function synthesizeSpeech(settings: LlmSettings, text: string, mode: ModeId, signal?: AbortSignal): Promise<Blob> {
  const invalid = validateSettings(settings);
  if (invalid) throw new Error(invalid);
  if (!settings.ttsModel.trim()) throw new Error('请先填写语音合成模型。');
  const voice = mode === 'english' ? settings.englishVoice : mode === 'homework' ? settings.tutorVoice : mode === 'chat' ? settings.chatVoice : settings.ttsVoice;
  if (!voice.trim()) throw new Error('当前模式还没有配置音色。');
  const wavFirst = /gemini|hunyuan/i.test(settings.ttsModel);
  const send = async (format: 'mp3' | 'wav') => fetch(buildEndpoint(settings.baseUrl, '/audio/speech'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey.trim()}` },
    body: JSON.stringify({ model: settings.ttsModel.trim(), voice: voice.trim(), input: text.slice(0, 900), response_format: format, speed: 0.95 }),
    signal,
  });
  let response = await send(wavFirst ? 'wav' : 'mp3');
  if (!response.ok && !wavFirst && response.status === 400 && /format|mp3|wav|pcm/i.test(await errorDetail(response))) response = await send('wav');
  if (!response.ok) throw httpError(response.status);
  const blob = await response.blob();
  if (blob.size < 300 || (!blob.type.includes('audio') && !blob.type.includes('octet-stream'))) throw new Error('服务没有返回可播放的音频。');
  return blob;
}

export async function transcribeAudio(settings: LlmSettings, audio: Blob, language: string, signal?: AbortSignal): Promise<string> {
  const invalid = validateSettings(settings);
  if (invalid) throw new Error(invalid);
  if (!settings.sttModel.trim()) throw new Error('请先填写语音识别模型。');
  if (audio.size < 200) throw new Error('录音太短啦，请靠近麦克风再说一次。');
  const form = new FormData();
  const extension = audio.type.includes('mp4') ? 'mp4' : audio.type.includes('wav') ? 'wav' : audio.type.includes('ogg') ? 'ogg' : 'webm';
  form.append('file', audio, `xingya.${extension}`);
  form.append('model', settings.sttModel.trim());
  form.append('language', language);
  form.append('response_format', 'json');
  const response = await fetch(buildEndpoint(settings.baseUrl, '/audio/transcriptions'), {
    method: 'POST', headers: { Authorization: `Bearer ${settings.apiKey.trim()}` }, body: form, signal,
  });
  if (!response.ok) throw httpError(response.status);
  const data = await response.json() as { text?: string };
  if (!data.text?.trim()) throw new Error('没有听清，请靠近麦克风慢慢说一次。');
  return data.text.trim().slice(0, 1200);
}
