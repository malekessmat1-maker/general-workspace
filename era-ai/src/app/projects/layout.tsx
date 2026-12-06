import { AuthBoundary } from "@/components/auth/AuthBoundary";

/** Signed-in app screen: keeps the Convex Auth client (and its token refresh) running for long sessions. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <AuthBoundary>{children}</AuthBoundary>;
}
