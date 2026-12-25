import { describe, expect, it } from 'vitest';
import { buildEndpoint, validateSettings } from './api';
import { DEFAULT_SETTINGS } from './storage';

describe('API helpers', () => {
  it('normalizes endpoint paths', () => {
    expect(buildEndpoint('https://example.com/v1/chat/completions', '/audio/speech')).toBe('https://example.com/v1/audio/speech');
  });

  it('requires key and model', () => {
    expect(validateSettings(DEFAULT_SETTINGS.llm)).toContain('API Key');
  });
});
