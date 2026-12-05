import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  buildDataExport: vi.fn(),
  buildDataExportArchive: vi.fn(),
  audit: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock('@/lib/services/export', () => ({
  buildDataExport: mocks.buildDataExport,
  buildDataExportArchive: mocks.buildDataExportArchive,
}));
vi.mock('@/lib/audit', () => ({ audit: mocks.audit }));

import { GET } from '@/app/api/export/route';

const OWNER = '11111111-1111-4111-8111-111111111111';
const ATTACKER = '22222222-2222-4222-8222-222222222222';

beforeEach(() => {
  mocks.getSessionUser.mockReset().mockResolvedValue({ id: OWNER, role: 'customer', suspended: false });
  mocks.buildDataExport.mockReset();
  mocks.buildDataExportArchive.mockReset();
  mocks.audit.mockReset().mockResolvedValue(undefined);
});

describe('GET /api/export?format=archive', () => {
  it('requires a session before building an archive', async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    const response = await GET(new Request('http://localhost/api/export?format=archive'));
    expect(response.status).toBe(401);
    expect(mocks.buildDataExportArchive).not.toHaveBeenCalled();
  });

  it('streams the signed-in owner’s ZIP without a redirect or public URL', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([0x50, 0x4b, 0x05, 0x06]));
        controller.close();
      },
    });
    mocks.buildDataExportArchive.mockResolvedValue({
      stream,
      filename: 'high-times-tradings-archive-2026-12-02.zip',
      screenshotCount: 2,
    });

    const response = await GET(new Request(`http://localhost/api/export?format=archive&userId=${ATTACKER}`));

    expect(response.status).toBe(200);
    expect(mocks.buildDataExportArchive).toHaveBeenCalledWith(OWNER);
    expect(response.headers.get('Content-Type')).toBe('application/zip');
    expect(response.headers.get('Content-Disposition')).toContain('high-times-tradings-archive-2026-12-02.zip');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Location')).toBeNull();
    expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: OWNER,
        action: 'data.export',
        metadata: { format: 'archive', screenshots: 2 },
      })
    );
  });
});
