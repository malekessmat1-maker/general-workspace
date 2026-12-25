import { LanguageLanding, landingMetadata } from "@/components/i18n/LanguageLanding";

export const metadata = landingMetadata("es");

export default function Page() {
  return <LanguageLanding lang="es" />;
}
