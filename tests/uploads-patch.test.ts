import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  requireWriteAccess: vi.fn(),
  updateImage: vi.fn(),
  removeImage: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock('@/lib/entitlement', () => ({ requireWriteAccess: mocks.requireWriteAccess }));
vi.mock('@/lib/services/images', () => ({
  updateImage: mocks.updateImage,
  removeImage: mocks.removeImage,
}));

import { PATCH } from '@/app/api/uploads/[id]/route';

const OWNER = '11111111-1111-4111-8111-111111111111';
const ATTACKER = '22222222-2222-4222-8222-222222222222';
const IMAGE = '33333333-3333-4333-8333-333333333333';

function patchRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost/api/uploads/${IMAGE}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({ id: IMAGE }) };

beforeEach(() => {
  mocks.getSessionUser.mockReset().mockResolvedValue({ id: OWNER, role: 'customer', suspended: false });
  mocks.requireWriteAccess.mockReset().mockResolvedValue({ active: true });
  mocks.updateImage.mockReset().mockResolvedValue({ id: IMAGE, caption: 'entry chart', sortOrder: 2 });
  mocks.removeImage.mockReset().mockResolvedValue(undefined);
});

describe('PATCH /api/uploads/[id]', () => {
  it('rejects an unauthenticated request', async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    const response = await PATCH(patchRequest({ caption: 'entry chart' }), context);
    expect(response.status).toBe(401);
    expect(mocks.updateImage).not.toHaveBeenCalled();
  });

  it('rejects a read-only owner before touching the image', async () => {
    mocks.requireWriteAccess.mockRejectedValue(new Error('Membership required.'));
    const response = await PATCH(patchRequest({ caption: 'entry chart' }), context);
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: 'Membership required.' });
    expect(mocks.updateImage).not.toHaveBeenCalled();
  });

  it('rejects a cross-origin update before authentication', async () => {
    const response = await PATCH(
      patchRequest({ caption: 'entry chart' }, { Origin: 'https://evil.example' }),
      context
    );
    expect(response.status).toBe(403);
    expect(mocks.getSessionUser).not.toHaveBeenCalled();
    expect(mocks.updateImage).not.toHaveBeenCalled();
  });

  it('updates only the signed-in owner, never a client-supplied id', async () => {
    const response = await PATCH(
      patchRequest({ caption: 'entry chart', sortOrder: 2, userId: ATTACKER }),
      context
    );
    expect(response.status).toBe(200);
    expect(mocks.updateImage).toHaveBeenCalledWith(OWNER, IMAGE, { caption: 'entry chart', sortOrder: 2 });
    await expect(response.json()).resolves.toEqual({
      image: { id: IMAGE, caption: 'entry chart', sortOrder: 2 },
    });
  });

  it('returns 404 when the image belongs to another customer', async () => {
    mocks.updateImage.mockRejectedValue(new Error('Screenshot not found.'));
    const response = await PATCH(patchRequest({ caption: 'hijacked' }), context);
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'Screenshot not found.' });
  });

  it('rejects a caption over the stored limit', async () => {
    const response = await PATCH(patchRequest({ caption: 'x'.repeat(281) }), context);
    expect(response.status).toBe(400);
    expect(mocks.updateImage).not.toHaveBeenCalled();
  });

  it('rejects a sort order outside the stored range', async () => {
    const response = await PATCH(patchRequest({ sortOrder: 10_000 }), context);
    expect(response.status).toBe(400);
    expect(mocks.updateImage).not.toHaveBeenCalled();
  });
});
