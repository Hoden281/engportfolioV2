// A tile of random specks in one grey, for ink that lets the paper through.
export const GRAIN = 256;

export function grain(shade = 0) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = GRAIN;
  const ctx = tile.getContext('2d');
  const data = ctx.createImageData(GRAIN, GRAIN);
  for (let i = 0; i < data.data.length; i += 4) data.data.set([shade, shade, shade, 105 * Math.random() ** 2.2], i);
  ctx.putImageData(data, 0, 0);
  return tile;
}
