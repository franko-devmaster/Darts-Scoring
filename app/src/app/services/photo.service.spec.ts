import { TestBed } from '@angular/core/testing';
import { centeredSquare, PhotoService } from './photo.service';

describe('centeredSquare', () => {
  it('when the photo is wide or tall should keep its centre', () => {
    expect(centeredSquare(400, 300)).toEqual({ x: 50, y: 0, side: 300 });
    expect(centeredSquare(300, 400)).toEqual({ x: 0, y: 50, side: 300 });
  });
});

describe('PhotoService', () => {
  it('reduce when the image cannot be decoded should answer null and free the file', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    HTMLImageElement.prototype.decode = vi.fn().mockRejectedValue(new Error('illisible'));
    const sut = TestBed.inject(PhotoService);
    expect(await sut.reduce(new Blob(['texte']))).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo');
  });
});
