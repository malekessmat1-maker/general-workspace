import type { Metadata } from "next";
import { CreatorsHome } from "@/components/creators/CreatorsHome";

export const metadata: Metadata = {
  title: "Era for Creators — the AI editing system for serious creators",
  description:
    "Era for Creators is the AI editing system for serious creators and editing agencies. Era DNA learns your editing style from the edits you love; precision editing changes one moment and locks the rest.",
  alternates: { canonical: "/creators" },
};

export default function CreatorsPage() {
  return <CreatorsHome />;
}
