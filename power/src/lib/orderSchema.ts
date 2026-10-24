import { z } from "zod";
import { PACKAGES } from "./catalog";

const url = z
  .string()
  .trim()
  .url("Enter a full link starting with https://")
  .refine((v) => /^https?:\/\//i.test(v), "Links must start with http:// or https://")
  .max(500);

export const orderSchema = z
  .object({
    packageId: z.enum(PACKAGES.map((p) => p.id) as [string, ...string[]], { message: "Choose a package" }),
    name: z.string().trim().min(2, "Enter your name").max(120),
    email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
    brand: z.string().trim().max(160).optional().default(""),
    platform: z.string().trim().min(1, "Choose a platform").max(80),
    contentType: z.string().trim().min(2, "Tell us what kind of content you make").max(160),
    hasFootage: z.boolean({ message: "Let us know whether you already have footage" }),
    stylePreferences: z.string().trim().max(2000).optional().default(""),
    referenceLinks: z.array(url).max(10, "Up to 10 links").optional().default([]),
    requirements: z.string().trim().max(4000).optional().default(""),
    scriptTopic: z.string().trim().max(500).optional().default(""),
    scriptAudience: z.string().trim().max(500).optional().default(""),
    scriptGoals: z.string().trim().max(2000).optional().default(""),
  })
  .superRefine((v, ctx) => {
    if (!v.hasFootage) {
      const pkg = PACKAGES.find((p) => p.id === v.packageId);
      if (pkg && !pkg.scripting) {
        ctx.addIssue({
          code: "custom",
          path: ["hasFootage"],
          message: "This package edits footage you supply. Choose a package with scripting, or add footage first.",
        });
        return;
      }
      if (!v.scriptTopic) ctx.addIssue({ code: "custom", path: ["scriptTopic"], message: "Tell us your topic or niche" });
      if (!v.scriptAudience) ctx.addIssue({ code: "custom", path: ["scriptAudience"], message: "Who is the content for?" });
    }
  });

export type OrderInput = z.input<typeof orderSchema>;

export const PLATFORMS = ["YouTube", "TikTok", "Instagram", "LinkedIn", "Podcast", "Multiple platforms", "Other"];
