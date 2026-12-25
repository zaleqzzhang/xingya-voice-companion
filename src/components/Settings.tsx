import { useState } from 'react';
import { Check, ChevronDown, Eye, EyeOff, KeyRound, LoaderCircle, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';
import type { Settings as SettingsType } from '../types';
import { testConnection } from '../lib/api';
import { DEFAULT_SETTINGS } from '../lib/storage';
import Modal from './Modal';

interface Props {
  settings: SettingsType;
  onChange: (patch: Partial<SettingsType>) => void;
  onClose: () => void;
}

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: () => void; label: string; description: string }) {
  return (
    <label className="setting-toggle">
      <span><strong>{label}</strong><small>{description}</small></span>
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span className="switch" aria-hidden="true" />
    </label>
  );
}

export default function Settings({ settings, onChange, onClose }: Props) {
  const [draft, setDraft] = useState(settings.llm);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [advanced, setAdvanced] = useState(Boolean(settings.llm.baseUrl));
  const update = (key: keyof typeof draft, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const test = async () => {
    setTesting(true);
    setResult(null);
    try {
      await testConnection(draft);
      onChange({ llm: draft });
      setResult({ ok: true, text: '连接成功，设置已保存。现在可以自由问答啦！' });
    } catch (error) {
      setResult({ ok: false, text: error instanceof Error ? error.message : '连接失败，请检查设置。' });
    } finally { setTesting(false); }
  };
  return (
    <Modal title="家长与语音设置" subtitle="给孩子一点自由探索的空间，也给隐私多一层保护。" onClose={onClose} wide>
      <section className="settings-section">
        <h3><Sparkles size={18} /> 个性化陪伴</h3>
        <div className="form-grid">
          <label>孩子的昵称<input maxLength={12} value={settings.nickname} onChange={(event) => onChange({ nickname: event.target.value })} placeholder="小小探索家" /></label>
          <label>学习阶段<select value={settings.grade} onChange={(event) => onChange({ grade: event.target.value as SettingsType['grade'] })}><option value="lower">小学 1–2 年级</option><option value="middle">小学 3–4 年级</option><option value="upper">小学 5–6 年级</option></select></label>
        </div>
        <Toggle checked={settings.autoSpeak} onChange={() => onChange({ autoSpeak: !settings.autoSpeak })} label="自动朗读回复" description="收到回复后自动播放；默认关闭，避免突然出声。" />
        <Toggle checked={settings.continuous} onChange={() => onChange({ continuous: !settings.continuous })} label="连续语音对话" description="星芽说完后自动继续聆听；随时点停止即可结束。" />
        <Toggle checked={settings.breakReminder} onChange={() => onChange({ breakReminder: !settings.breakReminder })} label="20 分钟休息提醒" description="温柔提醒看看远处、活动身体，不强制打断。" />
        <label className="range-label"><span><Volume2 size={17} /> 设备朗读速度 <b>{settings.voiceRate.toFixed(1)}×</b></span><input type="range" min="0.7" max="1.3" step="0.1" value={settings.voiceRate} onChange={(event) => onChange({ voiceRate: Number(event.target.value) })} /></label>
      </section>
      <section className="settings-section">
        <button className="section-disclosure" onClick={() => setAdvanced(!advanced)} aria-expanded={advanced}><span><KeyRound size={18} /> 连接大模型 <small>家长操作 · 可选</small></span><ChevronDown size={18} className={advanced ? 'rotate-180' : ''} /></button>
        {advanced && <div className="advanced-settings">
          <p className="inline-note">不配置也能使用精选知识、英语场景、作业提示与全部预生成配音。自由问答需要兼容 OpenAI 的服务；费用由接口提供方计算。</p>
          <label>HTTPS 接口地址<input type="url" value={draft.baseUrl} onChange={(event) => update('baseUrl', event.target.value)} placeholder="https://your-gateway.example/v1" autoComplete="off" /></label>
          <label>API Key<div className="password-field"><input type={showKey ? 'text' : 'password'} value={draft.apiKey} onChange={(event) => update('apiKey', event.target.value)} placeholder="由家长填写，不会写入代码仓库" autoComplete="off" /><button className="icon-button" onClick={() => setShowKey(!showKey)} aria-label={showKey ? '隐藏密钥' : '显示密钥'}>{showKey ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          <div className="form-grid">
            <label>对话模型<input value={draft.model} onChange={(event) => update('model', event.target.value)} placeholder="填写服务支持的模型 ID" /></label>
            <label>语音识别模型<input value={draft.sttModel} onChange={(event) => update('sttModel', event.target.value)} /></label>
            <label>语音合成模型<input value={draft.ttsModel} onChange={(event) => update('ttsModel', event.target.value)} /></label>
            <label>探索音色<input value={draft.ttsVoice} onChange={(event) => update('ttsVoice', event.target.value)} /></label>
            <label>英语音色<input value={draft.englishVoice} onChange={(event) => update('englishVoice', event.target.value)} /></label>
            <label>辅导音色<input value={draft.tutorVoice} onChange={(event) => update('tutorVoice', event.target.value)} /></label>
            <label>聊天音色<input value={draft.chatVoice} onChange={(event) => update('chatVoice', event.target.value)} /></label>
          </div>
          {result && <p className={`connection-result ${result.ok ? 'success' : 'error'}`} role="status">{result.text}</p>}
          <div className="button-row"><button className="button button-primary" disabled={testing || !draft.baseUrl || !draft.apiKey || !draft.model} onClick={() => void test()}>{testing ? <LoaderCircle size={17} className="spin" /> : <Check size={17} />}{testing ? '正在连接…' : '测试并保存'}</button><button className="button button-quiet" onClick={() => { setDraft({ ...DEFAULT_SETTINGS.llm }); onChange({ llm: { ...DEFAULT_SETTINGS.llm } }); setResult({ ok: true, text: '已清除密钥并恢复离线设置。' }); }}>清除连接</button></div>
          <p className="fine-print">密钥只保存在当前浏览器，不进入聊天记录或 GitHub。公共设备请用后清除。线上网关必须使用受信任的 HTTPS，并允许本站跨域。浏览器原生听写可能由浏览器厂商处理音频；介意的家长可关闭麦克风权限。</p>
        </div>}
      </section>
      <div className="privacy-callout"><ShieldCheck size={22} /><div><strong>隐私守护一直在线</strong><p>不索取真实身份、学校、住址和联系方式；疑似隐私内容不会发送给大模型。星芽是 AI 学伴，不替代家长、老师或专业人士。</p></div></div>
    </Modal>
  );
}
