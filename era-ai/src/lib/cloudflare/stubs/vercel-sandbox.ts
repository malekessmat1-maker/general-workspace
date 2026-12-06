// Stand-in for @vercel/sandbox on Cloudflare: jobs run on Era Box (ERA_BOX_URL), not Vercel Sandbox.
import { unavailable } from "./unavailable";

export class Sandbox {
  static create(): never {
    return unavailable("Vercel Sandbox");
  }
  static get(): never {
    return unavailable("Vercel Sandbox");
  }
}
