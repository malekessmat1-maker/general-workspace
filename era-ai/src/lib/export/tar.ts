/** A forward-only tar (ustar) reader over a stream: the editable project's overlays arrive as one tar (lib/export/overlays.ts). */

/**
 * Reads a tar stream one entry at a time, forward only: `next(name)` skips to that entry and returns its bytes as a
 * stream (the caller must read it to the end before asking for the next), or null when the tar has no such entry
 * after this point.
 */
export class TarReader {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private buf = new Uint8Array(0);
  private done = false;

  constructor(stream: ReadableStream<Uint8Array>) {
    this.reader = stream.getReader();
  }

  private async fill(n: number): Promise<boolean> {
    while (this.buf.length < n && !this.done) {
      const { done, value } = await this.reader.read();
      if (done) {
        this.done = true;
        break;
      }
      const merged = new Uint8Array(this.buf.length + value.length);
      merged.set(this.buf);
      merged.set(value, this.buf.length);
      this.buf = merged;
    }
    return this.buf.length >= n;
  }

  private take(n: number): Uint8Array {
    const out = this.buf.subarray(0, n);
    this.buf = this.buf.subarray(n);
    return out;
  }

  private async header(): Promise<{ name: string; size: number } | null> {
    if (!(await this.fill(512))) return null;
    const h = this.take(512);
    if (h.every((b) => b === 0)) return null;
    const str = (a: number, b: number) => new TextDecoder().decode(h.subarray(a, b)).replace(/\0[\s\S]*$/, "").trim();
    return { name: str(0, 100), size: parseInt(str(124, 136) || "0", 8) };
  }

  /** The bytes of `size` (and the padding after), as a stream. */
  private body(size: number, keep: boolean): ReadableStream<Uint8Array> | Promise<void> {
    let left = size;
    const pad = (512 - (size % 512)) % 512;
    const step = async (): Promise<Uint8Array | null> => {
      if (left === 0) {
        if (pad) await this.fill(pad).then(() => this.take(Math.min(pad, this.buf.length)));
        return null;
      }
      if (!this.buf.length && !(await this.fill(1))) throw new Error("The overlays file ended early.");
      const n = Math.min(left, this.buf.length, 4 * 1024 * 1024);
      left -= n;
      return this.take(n).slice();
    };
    if (!keep) {
      return (async () => {
        while ((await step()) !== null);
      })();
    }
    return new ReadableStream<Uint8Array>({
      async pull(c) {
        const chunk = await step();
        if (chunk === null) c.close();
        else c.enqueue(chunk);
      },
    });
  }

  async next(name: string): Promise<ReadableStream<Uint8Array> | null> {
    for (;;) {
      const h = await this.header();
      if (!h) return null;
      if (h.name === name) return this.body(h.size, true) as ReadableStream<Uint8Array>;
      await this.body(h.size, false);
    }
  }
}

