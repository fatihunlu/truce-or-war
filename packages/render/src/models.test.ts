import { describe, expect, it } from 'vitest';
import { unzipped } from './models.js';

const plain = new Uint8Array([3, 0, 0, 0, 7, 0, 0, 0, 1, 2, 3]);
const bufferOf = (bytes: Uint8Array): ArrayBuffer => new Uint8Array(bytes).buffer;
const gzipped = (bytes: Uint8Array): Promise<ArrayBuffer> => new Response(new Blob([bufferOf(bytes)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();

describe('the model file as it comes from the host (decision 0086)', () => {
  it('is unpacked when it is gzipped', async () => {
    expect(new Uint8Array(await unzipped(await gzipped(plain)))).toEqual(plain);
  });

  it('is taken as it is when the host has unpacked it on the way', async () => {
    expect(new Uint8Array(await unzipped(bufferOf(plain)))).toEqual(plain);
    expect((await unzipped(new ArrayBuffer(0))).byteLength).toBe(0);
  });
});
