import { describe, expect, it } from 'vitest';
import { englishFeedback, getEnglishReply, normalizeEnglish } from './english';

describe('English practice', () => {
  it('normalizes punctuation and case', () => {
    expect(normalizeEnglish('  I like CATS! ')).toBe('i like cats');
  });

  it('gives gentle grammar feedback', () => {
    expect(englishFeedback('I likes cats')).toContain('I like');
  });

  it('supports animal conversation', () => {
    const reply = getEnglishReply('I like pandas', 'animals');
    expect(reply.text).toContain('panda');
    expect(reply.translation).toBeTruthy();
  });

  it('supports ice cream role play', () => {
    const reply = getEnglishReply('Chocolate, please.', 'ice-cream');
    expect(reply.text).toContain('scoop');
  });
});
