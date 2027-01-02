import { AuthBoundary } from "@/components/auth/AuthBoundary";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AuthBoundary>{children}</AuthBoundary>;
}
