import { aiVideoRoutes } from "@/lib/premium/server";

export const maxDuration = 60;
export const GET = (req: Request) => aiVideoRoutes().listCharacters(req);
/** A new AI character; a real face needs the owner's consent attestation (lib/premium/characters.ts). */
export const POST = (req: Request) => aiVideoRoutes().createCharacter(req);
