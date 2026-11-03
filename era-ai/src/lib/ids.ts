import { z } from "zod";
import { eraBackend, type Backend } from "./backend.ts";

/**
 * Ids of jobs, renders, Epoch jobs, billing operations and other rows. On Supabase they are uuids. On Convex, rows
 * created there have Convex document ids (lowercase base32, ~32 characters) while imported rows answer to both their
 * old uuid and their Convex id (docs/convex/MIGRATION.md §1). Customer ids stay uuids on both backends: check those
 * with z.uuid(), not with this.
 *
 * On Supabase only uuids are accepted, exactly as before (a Convex-shaped id would only fail in the database).
 */
export const CONVEX_ID = /^[0-9a-z]{25,40}$/;

const uuid = z.uuid();

export function isRowId(value: unknown, backend: Backend = eraBackend()): value is string {
  if (typeof value !== "string") return false;
  if (uuid.safeParse(value).success) return true;
  return backend === "convex" && CONVEX_ID.test(value);
}

const LOOSE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** isRowId for the places that checked with the plain 8-4-4-4-12 hex pattern (looser than z.uuid()). */
export function isRowIdLoose(value: unknown, backend: Backend = eraBackend()): value is string {
  if (typeof value !== "string") return false;
  if (LOOSE_UUID.test(value)) return true;
  return backend === "convex" && CONVEX_ID.test(value);
}

/** zod schema for a row id (see isRowId). Use in place of z.uuid() for job / render / operation ids. */
export const rowId = () => z.string().refine((v) => isRowId(v), { message: "Invalid id" });
