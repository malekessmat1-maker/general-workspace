import { LanguageLanding, landingMetadata } from "@/components/i18n/LanguageLanding";

export const metadata = landingMetadata("fr");

export default function Page() {
  return <LanguageLanding lang="fr" />;
}
