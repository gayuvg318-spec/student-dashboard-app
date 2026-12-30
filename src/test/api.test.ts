import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/lib/api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('authenticated API requests', () => {
  it('uses the full API URL and attaches the stored bearer token', async () => {
    vi.stubGlobal('window', {
      localStorage: { getItem: (key: string) => key === 'studentHub.token' ? 'test.jwt.token' : null },
      dispatchEvent: vi.fn(),
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [{ id: 1 }],
    }));

    await expect(apiRequest('/students')).resolves.toEqual([{ id: 1 }]);

    const call = vi.mocked(fetch).mock.calls[0];
    expect(call).toBeDefined();
    if (!call) throw new Error('Expected the API request to be made.');
    const [url, options] = call;
    expect(url).toBe('http://localhost:3000/api/students');
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer test.jwt.token');
  });
});
