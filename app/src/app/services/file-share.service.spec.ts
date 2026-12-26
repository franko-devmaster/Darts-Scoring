import { TestBed } from '@angular/core/testing';
import { FileShareService } from './file-share.service';

describe('FileShareService', () => {
  const file = new File(['{}'], 'flechettes.json', { type: 'application/json' });
  const click = vi.fn();
  let sut: FileShareService;
  const sharing = (canShare: boolean, share: () => Promise<void>) =>
    vi.stubGlobal('navigator', { canShare: () => canShare, share });

  beforeEach(() => {
    click.mockReset();
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(click);
    sut = TestBed.inject(FileShareService);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('deliver when sharing works should not download', async () => {
    sharing(true, () => Promise.resolve());
    expect(await sut.deliver(file)).toBe('shared');
    expect(click).not.toHaveBeenCalled();
  });

  it('deliver when the user closes the sheet should do nothing more', async () => {
    sharing(true, () => Promise.reject(new DOMException('', 'AbortError')));
    expect(await sut.deliver(file)).toBe('cancelled');
    expect(click).not.toHaveBeenCalled();
  });

  it('deliver when sharing fails or is not supported should download', async () => {
    sharing(true, () => Promise.reject(new DOMException('', 'NotAllowedError')));
    expect(await sut.deliver(file)).toBe('downloaded');
    sharing(false, () => Promise.resolve());
    expect(await sut.deliver(file)).toBe('downloaded');
    expect(click).toHaveBeenCalledTimes(2);
  });
});
