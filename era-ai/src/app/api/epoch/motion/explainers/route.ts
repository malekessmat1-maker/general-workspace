import { withMotion } from "@/lib/epoch/server";

/** `{ prompt, template?, style?, language?, aspect?, seconds? }` → a new explainer timeline (feature `explainer`). */
export const POST = withMotion((r) => r.createExplainer);
