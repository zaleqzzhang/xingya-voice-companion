import { useState } from 'react';
import { ArrowRight, Check, Lightbulb, RotateCcw, X } from 'lucide-react';
import { QUIZ } from '../data/content';

export default function HomeworkPractice({ onSend, onComplete }: { onSend: (text: string) => void; onComplete: () => void }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const question = QUIZ[index];
  const correct = selected === question.answer;
  const next = () => { setIndex((index + 1) % QUIZ.length); setSelected(null); setHint(false); setSubmitted(false); };
  return (
    <section className="homework-practice panel">
      <div className="panel-heading"><div><span className="eyebrow">一步一步来</span><h2>思路小练习</h2></div><span className="soft-badge amber"><Lightbulb size={14} /> {index + 1} / {QUIZ.length}</span></div>
      <span className="subject-label">{question.subject}</span>
      <h3 className="quiz-question">{question.prompt}</h3>
      <div className="quiz-options" role="radiogroup" aria-label="选择答案">{question.options.map((option, optionIndex) => <button key={option} role="radio" aria-checked={selected === optionIndex} className={`quiz-option ${selected === optionIndex ? 'selected' : ''} ${submitted && optionIndex === question.answer ? 'correct' : ''} ${submitted && selected === optionIndex && !correct ? 'incorrect' : ''}`} onClick={() => { setSelected(optionIndex); setSubmitted(false); }}><span>{String.fromCharCode(65 + optionIndex)}</span>{option}{submitted && optionIndex === question.answer && <Check size={18} />}{submitted && selected === optionIndex && !correct && <X size={18} />}</button>)}</div>
      {hint && <div className="hint-box"><Lightbulb size={18} /><p>{question.hint}</p></div>}
      {submitted && <div className={`practice-feedback ${correct ? 'success' : ''}`} role="status">{correct ? <Check size={18} /> : <Lightbulb size={18} />}<p>{correct ? question.explanation : '还差一点点，看看提示，再选一次。出错也是发现思路的好机会。'}</p></div>}
      <div className="button-row"><button className="button button-primary" disabled={selected === null} onClick={() => { setSubmitted(true); if (correct) onComplete(); }}>{submitted && correct ? '再检查一次' : '检查思路'}</button><button className="button button-quiet" onClick={() => setHint(!hint)}><Lightbulb size={16} />{hint ? '收起提示' : '给我提示'}</button>{submitted && correct && <button className="text-button" onClick={next}>下一题<ArrowRight size={16} /></button>}</div>
      <button className="homework-help" onClick={() => onSend(question.prompt)}><RotateCcw size={15} />还想听星芽一步一步讲解</button>
    </section>
  );
}
