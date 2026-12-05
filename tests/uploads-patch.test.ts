import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  requireWriteAccess: vi.fn(),
  updateImage: vi.fn(),
  removeImage: vi.fn(),
  putImage: vi.fn(),
  deleteImage: vi.fn(),
  signedFileUrl: vi.fn((key: string) => `/files/${key}`),
  audit: vi.fn(),
  dbSelectResults: [] as unknown[][],
  insertedValues: [] as Record<string, unknown>[],
  deletedCalls: 0,
}));

vi.mock('@/lib/auth/session', () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock('@/lib/entitlement', () => ({ requireWriteAccess: mocks.requireWriteAccess }));
vi.mock('@/lib/services/images', () => ({
  updateImage: mocks.updateImage,
  removeImage: mocks.removeImage,
}));
vi.mock('@/lib/storage', () => ({
  MAX_IMAGE_BYTES: 8 * 1024 * 1024,
  putImage: mocks.putImage,
  deleteImage: mocks.deleteImage,
  signedFileUrl: mocks.signedFileUrl,
}));
vi.mock('@/lib/audit', () => ({ audit: mocks.audit }));
vi.mock('@/lib/db', () => {
  const dbc = {
    select: () => ({
      from: () => ({
        where: () => {
          const rows = mocks.dbSelectResults.shift() ?? [];
          return {
            limit: async () => rows,
            then: (resolve: (value: unknown[]) => unknown, reject?: (reason: unknown) => unknown) =>
              Promise.resolve(rows).then(resolve, reject),
          };
        },
      }),
    }),
    insert: () => ({
      values: (vals: Record<string, unknown>) => {
        mocks.insertedValues.push(vals);
        return {
          returning: async () => [
            {
              id: '33333333-3333-4333-8333-333333333333',
              createdAt: new Date('2026-01-01T00:00:00Z'),
              ...vals,
            },
          ],
        };
      },
    }),
    delete: () => ({
      where: async () => {
        mocks.deletedCalls += 1;
      },
    }),
  };
  return {
    db: vi.fn(async () => dbc),
    getDb: vi.fn(() => dbc),
    getSystemDb: vi.fn(() => dbc),
    systemDb: vi.fn(async () => dbc),
    withTenant: vi.fn(async (_userId: string, fn: (db: typeof dbc) => Promise<unknown>) => fn(dbc)),
  };
});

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

describe('trade image thumbnails (images service)', () => {
  const TRADE_ID = '44444444-4444-4444-8444-444444444444';

  beforeEach(() => {
    mocks.putImage.mockReset();
    mocks.deleteImage.mockReset().mockResolvedValue(undefined);
    mocks.signedFileUrl.mockClear();
    mocks.audit.mockReset().mockResolvedValue(undefined);
    mocks.dbSelectResults.length = 0;
    mocks.insertedValues.length = 0;
    mocks.deletedCalls = 0;
  });

  it('stores a distinct thumbKey when thumbData is provided and removes both keys', async () => {
    const { addTradeImage, removeImage } = await vi.importActual<typeof import('@/lib/services/images')>(
      '@/lib/services/images'
    );

    const fullKey = `${OWNER}/full-image.webp`;
    const thumbKey = `${OWNER}/thumb-image.webp`;

    mocks.dbSelectResults.push([{ id: TRADE_ID }], [{ bytes: 0 }], [{ bytes: 100_000_000 }], [{ max: -1 }]);
    mocks.putImage
      .mockResolvedValueOnce({ key: fullKey, byteSize: 4096, contentType: 'image/webp' })
      .mockResolvedValueOnce({ key: thumbKey, byteSize: 512, contentType: 'image/webp' });

    const fullBuf = Buffer.from('full-image-bytes');
    const thumbBuf = Buffer.from('thumb-image-bytes');
    const created = await addTradeImage(OWNER, fullBuf, {
      tradeId: TRADE_ID,
      caption: 'Entry',
      category: 'entry',
      thumbData: thumbBuf,
    });

    expect(mocks.putImage).toHaveBeenCalledTimes(2);
    expect(mocks.putImage).toHaveBeenNthCalledWith(1, OWNER, fullBuf);
    expect(mocks.putImage).toHaveBeenNthCalledWith(2, OWNER, thumbBuf);
    expect(mocks.insertedValues[0]?.storageKey).toBe(fullKey);
    expect(mocks.insertedValues[0]?.thumbKey).toBe(thumbKey);
    expect(created.url).toBe(`/files/${fullKey}`);
    expect(created.thumbUrl).toBe(`/files/${thumbKey}`);

    mocks.dbSelectResults.push([{ storageKey: fullKey, thumbKey }]);
    await removeImage(OWNER, IMAGE);

    expect(mocks.deletedCalls).toBe(1);
    expect(mocks.deleteImage).toHaveBeenCalledTimes(2);
    expect(mocks.deleteImage).toHaveBeenNthCalledWith(1, fullKey);
    expect(mocks.deleteImage).toHaveBeenNthCalledWith(2, thumbKey);
  });
});
