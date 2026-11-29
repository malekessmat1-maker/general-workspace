import { test } from "node:test";
import assert from "node:assert/strict";
import { formatBytes, hasTraversalSegment, ownKey, ownUploadKey, resolveVideoType, safeFileName } from "../src/lib/storage/config.ts";

test("security (part-C C-2): hasTraversalSegment / ownKey / ownUploadKey reject '.' and '..' path segments", () => {
  assert.equal(hasTraversalSegment("uploads/me/../victim/clip.mp4"), true);
  assert.equal(hasTraversalSegment("uploads/me/./clip.mp4"), true);
  assert.equal(hasTraversalSegment("uploads/me/2026-11-01/a..b.mp4"), false, "a dot inside a filename is fine");
  assert.equal(hasTraversalSegment("uploads/me/clip.mp4"), false);

  assert.equal(ownKey("uploads/me/clip.mp4", "uploads", "me"), true);
  assert.equal(ownKey("uploads/me/../victim/clip.mp4", "uploads", "me"), false, "the classic bypass: passes startsWith, but escapes the prefix");
  assert.equal(ownKey("uploads/someone-else/clip.mp4", "uploads", "me"), false);

  assert.equal(ownUploadKey("uploads/me/2026-11-01/ab12cd34-clip.mp4", "me"), true);
  assert.equal(ownUploadKey("uploads/me/../victim/2026-11-01/ab12cd34-clip.mp4", "me"), false);
});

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
