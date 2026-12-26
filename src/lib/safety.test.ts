import { describe, expect, it } from 'vitest';
import { cleanReply, detectSensitiveInfo, hasDistress, safetyReply } from './safety';

describe('child safety guard', () => {
  it('blocks phone numbers and secrets before model calls', () => {
    const phone = ['138', '0000', '0000'].join('');
    expect(detectSensitiveInfo(`我的电话是${phone}`)).toBe(true);
    expect(detectSensitiveInfo('我的密码是abc123')).toBe(true);
    expect(safetyReply('我家住在阳光路1号')).toContain('隐私');
  });

  it('responds to distress with trusted-adult guidance', () => {
    expect(hasDistress('有人打我')).toBe(true);
    expect(safetyReply('有人打我')).toContain('信任');
  });

  it('removes links and markdown from replies', () => {
    const result = cleanReply('# 标题 https://example.com **重点**');
    expect(result).not.toContain('https://');
    expect(result).not.toContain('#');
  });
});
