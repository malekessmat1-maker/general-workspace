/**
 * A stream read front to back in the slices Epoch's multipart upload asks for (one part at a time), so nothing
 * beyond one part is held in memory. `open` is called on the first read.
 */
export function sequentialReader(open: () => Promise<ReadableStream<Uint8Array> | null>): (start: number, end: number) => Promise<Uint8Array> {
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let pos = 0;
  let pending = new Uint8Array(0);
  return async (start, end) => {
    if (start !== pos) throw new Error("the file is read in order");
    if (!reader) {
      const stream = await open();
      if (!stream) throw new Error("the file is no longer available");
      reader = stream.getReader();
    }
    const want = end - start;
    const chunks: Uint8Array[] = [pending];
    let have = pending.length;
    while (have < want) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      have += value.length;
    }
    const all = new Uint8Array(have);
    let o = 0;
    for (const c of chunks) {
      all.set(c, o);
      o += c.length;
    }
    pending = all.slice(want);
    pos = end;
    return all.slice(0, want);
  };
}

/** Wraps a request body so it can't exceed `max` bytes (a lying Content-Length can't make Era read more). */
export function capped(stream: ReadableStream<Uint8Array>, max: number): ReadableStream<Uint8Array> {
  let seen = 0;
  return stream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, ctl) {
        seen += chunk.length;
        if (seen > max) ctl.error(new Error("the upload is larger than it said"));
        else ctl.enqueue(chunk);
      },
    }),
  );
}
