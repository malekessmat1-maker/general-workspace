"use client";

/**
 * Footage made in one tool and handed to the edit composer on the next page (client navigation keeps this module):
 * e.g. an animated scene from AI Video goes into an edit, whose export takes the usual export credit.
 */
let pending: File[] = [];

export function handOffFootage(files: File[]) {
  pending = [...pending, ...files];
}

/** The files handed over since the last call (and forgets them). */
export function takeHandedFootage(): File[] {
  const out = pending;
  pending = [];
  return out;
}
