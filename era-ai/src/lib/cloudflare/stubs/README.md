Build-time stand-ins for packages the Cloudflare Worker must not bundle (next.config.ts `turbopack.resolveAlias`,
only when ERA_TARGET=cloudflare). Each export throws if it is ever called, so a path that still reaches one fails
loudly instead of silently. Why each is safe to drop on Cloudflare: docs/cloudflare.md, "What changes on Cloudflare".
