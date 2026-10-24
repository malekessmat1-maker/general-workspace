import { HomeExperience } from "@/components/home/HomeExperience";
import { HomeSections } from "@/components/home/sections";

export default function Page() {
  return (
    <>
      <noscript>
        <style>{`.boot-veil{display:none}`}</style>
      </noscript>
      <HomeExperience>
        <HomeSections />
      </HomeExperience>
    </>
  );
}
