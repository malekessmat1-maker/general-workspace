import { LanguageLanding, landingMetadata } from "@/components/i18n/LanguageLanding";

export const metadata = landingMetadata("pt");

export default function Page() {
  return <LanguageLanding lang="pt" />;
}
