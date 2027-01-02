import { z } from "zod";

export const CONTACT_INTERESTS = [
  "Long-form editing",
  "Short-form editing",
  "Motion design & Blender 3D",
  "Content strategy",
  "Ideas & scripting",
  "Distribution & posting",
  "Something else",
] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.string().trim().email("Please enter a valid email").max(200),
  company: z.string().trim().max(160).optional().or(z.literal("")),
  interest: z.enum(CONTACT_INTERESTS, { message: "Please choose a topic" }),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(5000),
  // honeypot — must stay empty
  website: z.string().max(0).optional().or(z.literal("")),
});

export type ContactInput = z.infer<typeof contactSchema>;
