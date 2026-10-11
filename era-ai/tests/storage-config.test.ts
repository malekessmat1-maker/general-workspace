import { test } from "node:test";
import assert from "node:assert/strict";
import { formatBytes, resolveVideoType, safeFileName } from "../src/lib/storage/config.ts";

test("accepts supported video types, by MIME or extension", () => {
  assert.equal(resolveVideoType("a.mp4", "video/mp4"), "video/mp4");
  assert.equal(resolveVideoType("clip.MKV", ""), "video/x-matroska");
  assert.equal(resolveVideoType("cut.mov", "application/octet-stream"), "video/quicktime");
  assert.equal(resolveVideoType("evil.exe", "application/x-msdownload"), null);
  assert.equal(resolveVideoType("photo.jpg", "image/jpeg"), null);
});

test("sanitises file names (no traversal, no odd characters)", () => {
  assert.equal(safeFileName("../../etc/passwd"), "etc-passwd");
  assert.equal(safeFileName("My Clip (final).mp4"), "My-Clip-final-.mp4");
  assert.equal(safeFileName("..."), "footage");
});

test("formats bytes", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(5 * 1024 ** 3), "5.0 GB");
});
