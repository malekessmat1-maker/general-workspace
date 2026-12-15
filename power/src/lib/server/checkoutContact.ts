import { z } from "zod";

/** Every checkout needs a real email (the client code is sent there) and an explicit "I agree to the Terms". */
export const CheckoutContact = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email — your client portal code is sent there.").max(200),
  acceptTerms: z.literal(true, { message: "Please agree to the Terms & Conditions to continue." }),
});
