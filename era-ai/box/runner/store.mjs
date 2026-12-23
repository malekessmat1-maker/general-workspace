import { mkdir, open, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * What the runner must not forget: one directory per accepted job in ERA_BOX_JOBS_DIR, holding the job's input
 * files (`in/`, mounted read-only into its container) and its record (`job.json`: where to report, the one-time
 * token, its deadline and how far it got). A restarted runner carries on from these. Only root can read them, no
 * job sees the record, and the directory goes as soon as the job is over and Era knows how it ended.
 */
export function jobStore(root) {
  const dir = (name) => path.join(root, name);
  const inputs = (name) => path.join(dir(name), "in");

  /** Makes sure the names in a directory are on the disk itself, as `flush` does for a file's content. */
  async function syncDir(where) {
    const fh = await open(where, "r");
    try {
      await fh.sync();
    } finally {
      await fh.close();
    }
  }

  /** Writes a job's record whole or not at all, and to the disk itself: it has to survive a power cut. */
  async function save(record) {
    const file = path.join(dir(record.job.name), "job.json");
    await writeFile(`${file}.new`, JSON.stringify(record), { mode: 0o600, flush: true });
    await rename(`${file}.new`, file);
    await syncDir(dir(record.job.name));
  }

  const remove = (name) => rm(dir(name), { recursive: true, force: true });

  return {
    inputs,
    save,
    remove,
    init: () => mkdir(root, { recursive: true, mode: 0o700 }),
    /** Stores a newly accepted job: its input files, then its record. */
    async create(record, files) {
      const { name } = record.job;
      await remove(name);
      const into = inputs(name);
      await mkdir(dir(name), { mode: 0o700 }); // only `in/` is mounted into the job, which isn't root
      await mkdir(into, { mode: 0o755 });
      for (const f of files) {
        const dest = path.join(into, f.path);
        if (!dest.startsWith(`${into}/`)) throw new Error("bad path");
        await mkdir(path.dirname(dest), { recursive: true, mode: 0o755 });
        await writeFile(dest, f.content, { mode: 0o644, flush: true });
      }
      await save(record);
      await syncDir(root);
    },
    removeInputs: (name) => rm(inputs(name), { recursive: true, force: true }),
    /** Every job directory left by an earlier run: { name, record }; record is null when there's no usable one. */
    async load() {
      const found = [];
      for (const name of await readdir(root)) {
        let record = null;
        try {
          record = JSON.parse(await readFile(path.join(dir(name), "job.json"), "utf8"));
        } catch {
          // stopped before the record was written (the job was never accepted), or not a job of this version
        }
        found.push({ name, record: record?.version === 1 && record.job?.name === name ? record : null });
      }
      return found;
    },
  };
}
