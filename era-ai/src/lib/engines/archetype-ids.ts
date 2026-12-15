/**
 * The ten editing archetypes' ids, without the archetypes themselves (those live in rushes/edit/archetypes.js and
 * pull in every style): small enough for the editor bundle and the manual-spec gate. A test keeps it in step.
 */
export const ARCHETYPE_IDS = ["hormozi", "documentary", "essay", "tech", "collage", "mrbeast", "talking", "cinematic", "kinetic", "lofi"] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];
export const isArchetypeId = (v: unknown): v is ArchetypeId => typeof v === "string" && (ARCHETYPE_IDS as readonly string[]).includes(v);
