import { TestBed } from '@angular/core/testing';
import { GithubFileService, SyncFailure } from './github-file.service';

const access = { repo: 'moi/donnees', token: 'cle123' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('GithubFileService', () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  let sut: GithubFileService;

  beforeEach(() => {
    fetch.mockReset();
    vi.stubGlobal('fetch', fetch);
    sut = TestBed.inject(GithubFileService);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('write then read should keep the accents', async () => {
    fetch.mockResolvedValueOnce(json({}, 201));
    expect(await sut.write(access, 'Zoé, François', undefined)).toBe('saved');
    const { content } = JSON.parse(String(fetch.mock.calls[0][1]?.body)) as { content: string };
    fetch.mockResolvedValueOnce(json({ content: `${content}\n`, encoding: 'base64', sha: 'a' }));
    expect(await sut.read(access)).toEqual({ text: 'Zoé, François', sha: 'a' });
  });

  it('read when the file is over 1 MB should fetch its raw form', async () => {
    fetch.mockResolvedValueOnce(json({ content: '', encoding: 'none', sha: 'a' }));
    fetch.mockResolvedValueOnce(new Response('brut'));
    expect(await sut.read(access)).toEqual({ text: 'brut', sha: 'a' });
  });

  it('read when nothing was ever sent should return null', async () => {
    fetch.mockResolvedValueOnce(json({}, 404));
    expect(await sut.read(access)).toBeNull();
  });

  it.each([409, 422])(
    'write when another device wrote first (%i) should report it',
    async (code) => {
      fetch.mockResolvedValueOnce(json({}, code));
      expect(await sut.write(access, '', 'a')).toBe('conflict');
    },
  );

  it.each([
    [401, 'denied'],
    [403, 'denied'],
    [500, 'failed'],
  ])('read when GitHub answers %i should fail as %s', async (code, reason) => {
    fetch.mockResolvedValueOnce(json({}, code));
    await expect(sut.read(access)).rejects.toMatchObject({ reason });
  });

  it('read when the network is down should fail as offline', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(sut.read(access)).rejects.toEqual(new SyncFailure('offline'));
  });

  it('check should accept a private repository only', async () => {
    fetch.mockResolvedValueOnce(json({ private: true }));
    await expect(sut.check(access)).resolves.toBeUndefined();
    fetch.mockResolvedValueOnce(json({ private: false }));
    await expect(sut.check(access)).rejects.toMatchObject({ reason: 'public' });
    fetch.mockResolvedValueOnce(json({}));
    await expect(sut.check(access)).rejects.toMatchObject({ reason: 'public' });
  });
});
