import { LanguageLanding, landingMetadata } from "@/components/i18n/LanguageLanding";

export const metadata = landingMetadata("ar");

export default function Page() {
  return <LanguageLanding lang="ar" />;
}
