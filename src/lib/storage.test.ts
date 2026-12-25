import { describe, expect, it } from 'vitest';
import { localDateKey, recordActivity } from './storage';
import { DEFAULT_PROGRESS } from './storage';

describe('local progress', () => {
  it('records activity and stars', () => {
    const next = recordActivity(DEFAULT_PROGRESS, 'explore', 'space');
    expect(next.stars).toBe(1);
    expect(next.discoveries).toContain('space');
    expect(next.days).toContain(localDateKey());
  });

  it('does not duplicate discovery ids', () => {
    const first = recordActivity(DEFAULT_PROGRESS, 'explore', 'space');
    const second = recordActivity(first, 'explore', 'space');
    expect(second.discoveries.filter((id) => id === 'space')).toHaveLength(1);
  });
});
