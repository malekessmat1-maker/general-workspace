import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { genesisConfig } from "@/lib/genesis/config";

export const metadata: Metadata = { title: "Create your account", description: "Create your Era AI account for motion graphics and AI video editing.", alternates: { canonical: "/signup" } };

export default function Page() {
  return (
    <AuthShell>
      <AuthForm mode="signup" byInvitation={genesisConfig()?.mode === "invite"} />
    </AuthShell>
  );
}
