import { describe, expect, it } from 'vitest';
import { getKnowledgeReply, solveArithmetic } from './knowledge';

describe('offline knowledge', () => {
  it('answers Saturn rings accurately', () => {
    const reply = getKnowledgeReply('土星的光环是什么做的？', 'explore');
    expect(reply.text).toContain('冰块');
    expect(reply.suggestions.length).toBeGreaterThan(0);
  });

  it('explains seasons without the distance misconception', () => {
    const reply = getKnowledgeReply('为什么会有四季？', 'explore');
    expect(reply.text).toContain('倾斜');
    expect(reply.text).toContain('不是');
  });

  it('guides homework with hints', () => {
    const reply = getKnowledgeReply('这道数学题怎么想？', 'homework');
    expect(reply.text).toContain('已知条件');
  });

  it('solves arithmetic and rejects division by zero', () => {
    expect(solveArithmetic('12 + 8')).toContain('20');
    expect(solveArithmetic('9 ÷ 0')).toContain('不能');
  });
});
