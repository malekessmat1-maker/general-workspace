export const dynamic = "force-dynamic";

/** Liveness for the Docker healthcheck and Caddy (deploy/oracle): the Node server answers. No secrets, no I/O. */
export function GET() {
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
