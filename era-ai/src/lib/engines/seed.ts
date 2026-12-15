/**
 * The seed of a take (Rushes 5.0.1, edit/seed.js): every choice Era makes by itself when it dresses a cut is drawn
 * from one short code, so the same take always comes out the same when it is opened again, and a new take differs.
 * Never shown to customers. Pure: no server-only import.
 */
import * as S from "./rushes/edit/seed.js";

type Palette = Record<string, string>;
const R = S as unknown as {
  newSeed: () => string;
  cleanSeed: (s: unknown) => string;
  seedFloat: (seed: string, key: string) => number;
  seedInt: (seed: string, key: string, n: number) => number;
  seedPick: <T>(list: readonly T[], seed: string, key: string) => T | undefined;
  palettePick: (palettes: readonly Palette[], seed: string, props?: Record<string, unknown>) => Palette | null;
};

/** A fresh twelve-character seed from the cryptographic random source. */
export const newSeed = (): string => R.newSeed();
/** A stored seed tidied: letters and digits, upper case, at most 16; empty when unusable. */
export const cleanSeed = (s: unknown): string => R.cleanSeed(s);
/** 0 up to (not including) 1, the same for the same seed and question. */
export const seedFloat = (seed: string, key: string): number => R.seedFloat(seed, key);
/** A whole number from 0 to n - 1. */
export const seedInt = (seed: string, key: string, n: number): number => R.seedInt(seed, key, n);
/** One of a list, or undefined for an empty list. */
export const seedPick = <T>(list: readonly T[], seed: string, key: string): T | undefined => R.seedPick(list, seed, key);
/** One of a template's colour sets, never the one it already wears when there is another; null when it has none. */
export const palettePick = (palettes: readonly Palette[], seed: string, props?: Record<string, unknown>): Palette | null =>
  R.palettePick(palettes, seed, props);
