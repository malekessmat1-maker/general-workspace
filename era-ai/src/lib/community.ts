import { z } from "zod";
import { dnaSchema } from "@/lib/dna";

export const CATEGORIES = ["Cinematic", "Motion graphics", "Retention", "Documentary", "Minimal", "Commercial", "Gaming", "Other"] as const;
const url = z.string().trim().url().refine((value) => value.startsWith("https://"), "Use a secure HTTPS URL.").max(1000);
export const communityListingSchema = z.object({
  title: z.string().trim().min(3).max(90),
  description: z.string().trim().min(20).max(1200),
  creatorName: z.string().trim().min(2).max(70),
  category: z.enum(CATEGORIES),
  tags: z.array(z.string().trim().min(2).max(28)).max(8),
  priceCents: z.number().int().min(0).max(100000).refine((value) => value === 0 || value >= 300, "Paid templates must cost at least $3."),
  thumbnailUrl: url.nullable(),
  previewVideoUrl: url.nullable(),
  dna: dnaSchema,
});
export type CommunityListingInput = z.infer<typeof communityListingSchema>;

export type CommunityListing = {
  id: string;
  creator_id: string;
  creator_name: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  price_cents: number;
  thumbnail_url: string | null;
  preview_video_url: string | null;
  published: boolean;
  created_at: string;
};
export type CommunitySale = {
  id: string;
  template_id: string;
  buyer_id: string;
  creator_id: string;
  gross_cents: number;
  platform_fee_cents: number;
  creator_earnings_cents: number;
  status: string;
  created_at: string;
};
export const money = (cents: number) => cents === 0 ? "Free" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
export const eraFeeCents = (grossCents: number) => Math.floor((grossCents + 5) / 10);
