/**
 * A streaming ZIP writer: entries are stored (not compressed: video doesn't shrink), written as they arrive with a
 * data descriptor after each, so a multi-hundred-megabyte project streams through without being held in memory.
 * Plain ZIP (no ZIP64): the caller keeps the archive under 4 GiB.
 */

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(data: Uint8Array, prev = 0): number {
  let c = (prev ^ 0xffffffff) >>> 0;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export const MAX_ZIP_BYTES = 4_000_000_000;

export type ZipEntry = { name: string; data: Uint8Array | string | (() => Promise<ReadableStream<Uint8Array> | null>) };

const enc = new TextEncoder();

function dosTime(d: Date): { time: number; date: number } {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/**
 * The archive as a stream. An entry whose stream can't be opened (null) is left out and reported to `onMissing`.
 * Fails the stream if it would pass MAX_ZIP_BYTES.
 */
export function zipStream(entries: ZipEntry[], opts: { onMissing?: (name: string) => void; now?: Date } = {}): ReadableStream<Uint8Array> {
  const { time, date } = dosTime(opts.now ?? new Date());
  const central: Uint8Array[] = [];
  let offset = 0;
  let count = 0;
  let i = 0;

  async function pull(ctrl: ReadableStreamDefaultController<Uint8Array>): Promise<void> {
      const push = (b: Uint8Array) => {
        offset += b.length;
        if (offset > MAX_ZIP_BYTES) throw new Error("The project is larger than 4 GB.");
        ctrl.enqueue(b);
      };
      if (i >= entries.length) {
        const cdStart = offset;
        let cdSize = 0;
        for (const c of central) {
          ctrl.enqueue(c);
          cdSize += c.length;
        }
        const end = new Uint8Array(22);
        const v = new DataView(end.buffer);
        v.setUint32(0, 0x06054b50, true);
        v.setUint16(8, count, true);
        v.setUint16(10, count, true);
        v.setUint32(12, cdSize, true);
        v.setUint32(16, cdStart, true);
        ctrl.enqueue(end);
        ctrl.close();
        return;
      }
      const e = entries[i++];
      let source: ReadableStream<Uint8Array> | null;
      if (typeof e.data === "function") {
        source = await e.data().catch(() => null);
        if (!source) {
          // Nothing enqueued: the stream only pulls again when asked, so move on to the next entry now.
          opts.onMissing?.(e.name);
          return pull(ctrl);
        }
      } else {
        const bytes = typeof e.data === "string" ? enc.encode(e.data) : e.data;
        source = new ReadableStream({ start(c) { c.enqueue(bytes); c.close(); } });
      }
      const name = enc.encode(e.name);
      const headerAt = offset;
      const lh = new Uint8Array(30 + name.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0808, true); // data descriptor follows; UTF-8 name
      lv.setUint16(8, 0, true); // stored
      lv.setUint16(10, time, true);
      lv.setUint16(12, date, true);
      lv.setUint16(26, name.length, true);
      lh.set(name, 30);
      push(lh);
      let crc = 0, size = 0;
      const reader = source.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value?.length) continue;
        crc = crc32(value, crc);
        size += value.length;
        push(value);
      }
      const dd = new Uint8Array(16);
      const dv = new DataView(dd.buffer);
      dv.setUint32(0, 0x08074b50, true);
      dv.setUint32(4, crc, true);
      dv.setUint32(8, size, true);
      dv.setUint32(12, size, true);
      push(dd);
      const ch = new Uint8Array(46 + name.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0808, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, time, true);
      cv.setUint16(14, date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, name.length, true);
      cv.setUint32(42, headerAt, true);
      ch.set(name, 46);
      central.push(ch);
      count++;
  }

  return new ReadableStream<Uint8Array>({ pull });
}
