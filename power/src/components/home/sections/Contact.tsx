"use client";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";
import { CONTACT_INTERESTS, contactSchema } from "@/lib/contact-schema";
import { SplitReveal } from "@/components/ui/Reveal";

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent"; emailed: boolean } | { kind: "error"; message: string };

const field = "h-14 w-full rounded-2xl bg-white px-5 text-[15px] outline-none transition-shadow hairline focus:shadow-[0_0_0_2px_#e31737] aria-[invalid=true]:shadow-[0_0_0_2px_#e31737]";

export function Contact() {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const raw = Object.fromEntries(new FormData(form).entries());
    const parsed = contactSchema.safeParse(raw);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      form.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`)?.focus();
      return;
    }
    setErrors({});
    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.issues) {
          const errs: Record<string, string> = {};
          for (const i of json.issues as { path: string; message: string }[]) errs[i.path] ??= i.message;
          setErrors(errs);
        }
        setStatus({ kind: "error", message: json.error || "We couldn't send your message. Please try again." });
        return;
      }
      setStatus({ kind: "sent", emailed: !!json.emailed });
      form.reset();
    } catch {
      setStatus({ kind: "error", message: "Network error — check your connection and try again." });
    }
  };

  const err = (k: string) =>
    errors[k] ? (
      <p id={`c-${k}-err`} className="mt-1.5 pl-2 text-[12px] text-crimson">
        {errors[k]}
      </p>
    ) : null;

  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-24 bg-white px-4 py-24 sm:px-6 md:py-36 lg:px-10">
      <div className="mx-auto grid max-w-[1360px] gap-12 rounded-[36px] bg-paper p-6 sm:p-10 md:grid-cols-[0.9fr_1.1fr] md:p-16">
        <div>
          <p className="eyebrow mb-5">Contact · 10</p>
          <SplitReveal as="h2" text="Let's make something worth watching." className="display text-[clamp(2.4rem,5vw,4.6rem)]" bold={["worth", "watching."]} />
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-stone">Tell us about your content and what you want it to do. We reply by email.</p>
          <p className="mt-10 max-w-sm text-[13px] leading-relaxed text-stone">
            Ready to start now? <a href="#pricing" className="font-medium text-ink underline decoration-crimson underline-offset-4">Choose a package</a> and check out directly.
          </p>
        </div>

        {status.kind === "sent" ? (
          <div role="status" className="flex flex-col justify-center rounded-[28px] bg-white p-8 hairline md:p-12">
            <span className="mb-6 grid h-14 w-14 place-items-center rounded-full bg-crimson text-white">
              <Check size={24} />
            </span>
            <h3 className="text-[1.8rem] font-medium tracking-[-0.04em]">Message received.</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-stone">
              Thanks — your message is saved with us and we&apos;ll get back to you by email.
              {!status.emailed && " (Instant email notification isn't configured on this deployment, so replies may take a little longer.)"}
            </p>
            <button onClick={() => setStatus({ kind: "idle" })} className="mt-8 w-fit text-[14px] font-medium underline underline-offset-4">
              Send another message
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2" aria-describedby="contact-status">
            <div>
              <label htmlFor="c-name" className="mb-2 block pl-2 text-[13px] font-medium">
                Name
              </label>
              <input id="c-name" name="name" autoComplete="name" className={field} aria-invalid={!!errors.name} aria-describedby={errors.name ? "c-name-err" : undefined} />
              {err("name")}
            </div>
            <div>
              <label htmlFor="c-email" className="mb-2 block pl-2 text-[13px] font-medium">
                Email
              </label>
              <input id="c-email" name="email" type="email" autoComplete="email" className={field} aria-invalid={!!errors.email} aria-describedby={errors.email ? "c-email-err" : undefined} />
              {err("email")}
            </div>
            <div>
              <label htmlFor="c-company" className="mb-2 block pl-2 text-[13px] font-medium">
                Brand or company <span className="text-stone">(optional)</span>
              </label>
              <input id="c-company" name="company" autoComplete="organization" className={field} />
            </div>
            <div>
              <label htmlFor="c-interest" className="mb-2 block pl-2 text-[13px] font-medium">
                Interested in
              </label>
              <select id="c-interest" name="interest" defaultValue="" className={`${field} appearance-none`} aria-invalid={!!errors.interest} aria-describedby={errors.interest ? "c-interest-err" : undefined}>
                <option value="" disabled>
                  Choose a topic
                </option>
                {CONTACT_INTERESTS.map((i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
              {err("interest")}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="c-message" className="mb-2 block pl-2 text-[13px] font-medium">
                Message
              </label>
              <textarea id="c-message" name="message" rows={5} className={`${field} h-auto resize-none py-4`} aria-invalid={!!errors.message} aria-describedby={errors.message ? "c-message-err" : undefined} />
              {err("message")}
            </div>
            <div className="absolute -left-[9999px]" aria-hidden="true">
              <label htmlFor="c-website">Website</label>
              <input id="c-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <p id="contact-status" aria-live="polite" className={`text-[13px] ${status.kind === "error" ? "text-crimson" : "text-stone"}`}>
                {status.kind === "error" ? status.message : status.kind === "sending" ? "Sending…" : ""}
              </p>
              <button
                type="submit"
                disabled={status.kind === "sending"}
                className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-ink px-8 text-[15px] font-medium text-white transition-colors hover:bg-char disabled:opacity-60"
              >
                {status.kind === "sending" ? <Loader2 size={16} className="animate-spin" /> : null}
                Send message <ArrowUpRight size={16} />
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
