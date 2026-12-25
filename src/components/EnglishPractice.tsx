import { useState } from 'react';
import { ArrowRight, Check, Headphones, MessageCircle, RotateCcw, Sparkles } from 'lucide-react';
import { ENGLISH_SCENES } from '../data/content';
import { normalizeEnglish } from '../lib/english';

interface Props {
  onSend: (text: string, sceneId?: string) => void;
  onSpeak: (text: string) => void;
  onProgress: (sceneId: string) => void;
}

export default function EnglishPractice({ onSend, onSpeak, onProgress }: Props) {
  const [sceneId, setSceneId] = useState('animals');
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [attempt, setAttempt] = useState('');
  const [feedback, setFeedback] = useState('');
  const [completed, setCompleted] = useState(false);
  const scene = ENGLISH_SCENES.find((entry) => entry.id === sceneId)!;
  const phrase = scene.phrases[phraseIndex];
  const check = () => {
    const target = normalizeEnglish(phrase.english);
    const spoken = normalizeEnglish(attempt);
    if (!spoken) { setFeedback('先输入你说的话，或点“开始跟读”。'); return; }
    const targetWords = target.split(' ');
    const spokenWords = new Set(spoken.split(' '));
    const matched = targetWords.filter((word) => spokenWords.has(word)).length;
    const similarity = matched / targetWords.length;
    if (similarity >= 0.8) {
      setFeedback(similarity === 1 ? 'Great job! 句子完整，表达清楚！' : 'Nice try! 关键词都说到啦，再听一遍会更熟练。');
      setCompleted(true);
      onProgress(scene.id);
    } else setFeedback('再试一次就好！先听示范，慢慢说完整句子。这里做的是文本相似度检查，不是专业发音评分。');
  };
  return (
    <section className="english-practice panel">
      <div className="panel-heading"><div><span className="eyebrow">LET’S TALK</span><h2>今天，开口说一句</h2></div><span className="soft-badge blue"><Headphones size={14} /> 情景口语</span></div>
      <div className="scene-tabs" role="tablist" aria-label="英语练习场景">{ENGLISH_SCENES.map((entry) => <button key={entry.id} role="tab" aria-selected={sceneId === entry.id} onClick={() => { setSceneId(entry.id); setPhraseIndex(0); setAttempt(''); setFeedback(''); setCompleted(false); }}>{entry.chinese}</button>)}</div>
      <div className="practice-scene"><img src={`./media/${scene.image}`} alt={scene.chinese} /><div><span>{scene.level}</span><h3>{scene.title}</h3><p>{scene.translation}</p></div></div>
      <div className="phrase-card"><span className="eyebrow">跟读第 {phraseIndex + 1} / {scene.phrases.length} 句</span><p className="english-phrase">{phrase.english}</p><p className="muted">{phrase.chinese}</p><button className="button button-soft" onClick={() => onSpeak(phrase.english)}><Headphones size={17} />听示范</button></div>
      <label className="practice-input">把你说的句子写下来<input value={attempt} onChange={(event) => { setAttempt(event.target.value); setCompleted(false); }} placeholder="也可以点击下方麦克风，语音转成文字" onKeyDown={(event) => { if (event.key === 'Enter') check(); }} /></label>
      {feedback && <p className={`practice-feedback ${completed ? 'success' : ''}`} role="status">{completed && <Check size={17} />}{feedback}</p>}
      <div className="button-row"><button className="button button-primary" onClick={check}><Sparkles size={17} />检查句子</button><button className="button button-quiet" onClick={() => { setPhraseIndex((phraseIndex + 1) % scene.phrases.length); setAttempt(''); setFeedback(''); setCompleted(false); }}>{phraseIndex === scene.phrases.length - 1 ? <RotateCcw size={16} /> : <ArrowRight size={16} />}{phraseIndex === scene.phrases.length - 1 ? '再练一轮' : '下一句'}</button><button className="text-button" onClick={() => onSend(scene.opening === 'Hi! My name is Xingya. What do you like to do?' ? 'Help me introduce myself.' : scene.id === 'ice-cream' ? 'How do I order ice cream?' : 'Let’s talk about animals!', scene.id)}><MessageCircle size={16} />和星芽对话</button></div>
      <p className="fine-print">跟读检查只核对转写文本，不评价口音。大胆开口，比说得完美更重要。</p>
    </section>
  );
}
