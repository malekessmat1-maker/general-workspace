import "server-only";
import { connect, type TLSSocket } from "node:tls";

/*
 * Minimal SMTP client (implicit TLS, AUTH PLAIN) for Gmail / Google Workspace with an app password.
 * Uses node:tls, which works both in Node and on Cloudflare Workers (nodejs_compat sockets).
 */
export async function smtpSend(o: { host: string; port: number; user: string; pass: string; from: string; to: string; message: string }) {
  const socket: TLSSocket = connect({ host: o.host, port: o.port, servername: o.host });
  let buf = "";
  const waiters: (() => void)[] = [];
  let failure: Error | null = null;
  socket.setEncoding("utf8");
  socket.on("data", (d: string) => {
    buf += d;
    waiters.splice(0).forEach((w) => w());
  });
  socket.on("error", (e: Error) => {
    failure = e;
    waiters.splice(0).forEach((w) => w());
  });
  socket.on("close", () => {
    failure ??= new Error("SMTP connection closed");
    waiters.splice(0).forEach((w) => w());
  });

  const deadline = Date.now() + 25_000;
  /** Reads one full (possibly multi-line) reply, returns its code. */
  async function reply(): Promise<{ code: number; text: string }> {
    for (;;) {
      const m = buf.match(/^(?:\d{3}-[^\r\n]*\r\n)*(\d{3}) [^\r\n]*\r\n/);
      if (m) {
        buf = buf.slice(m[0].length);
        return { code: Number(m[1]), text: m[0].trim() };
      }
      if (failure) throw failure;
      if (Date.now() > deadline) throw new Error("SMTP timeout");
      await new Promise<void>((r) => {
        waiters.push(r);
        setTimeout(r, 1000);
      });
    }
  }
  async function cmd(line: string, expect: number) {
    socket.write(`${line}\r\n`);
    const r = await reply();
    if (r.code !== expect) throw new Error(`SMTP ${line.split(" ")[0]} failed: ${r.text.slice(0, 200)}`);
    return r;
  }

  try {
    const hello = await reply();
    if (hello.code !== 220) throw new Error(`SMTP greeting: ${hello.text.slice(0, 200)}`);
    await cmd("EHLO powerstudios.online", 250);
    const auth = Buffer.from(`\u0000${o.user}\u0000${o.pass}`, "utf8").toString("base64");
    socket.write(`AUTH PLAIN ${auth}\r\n`);
    const a = await reply();
    if (a.code !== 235) throw new Error(a.code === 535 ? "Gmail rejected the app password (535)." : `SMTP AUTH failed: ${a.text.slice(0, 200)}`);
    await cmd(`MAIL FROM:<${o.from}>`, 250);
    await cmd(`RCPT TO:<${o.to}>`, 250);
    await cmd("DATA", 354);
    const body = o.message.replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..");
    socket.write(`${body}${body.endsWith("\r\n") ? "" : "\r\n"}.\r\n`);
    const done = await reply();
    if (done.code !== 250) throw new Error(`SMTP DATA failed: ${done.text.slice(0, 200)}`);
    socket.write("QUIT\r\n");
  } finally {
    socket.end();
  }
}
