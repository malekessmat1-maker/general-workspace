import { AuthBoundary } from "@/components/auth/AuthBoundary";
import { Waking } from "@/components/genesis/studio/Waking";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AuthBoundary>{children}<Waking /></AuthBoundary>;
}
