"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, KanbanSquare, FolderKanban, Receipt, Users, Film, LifeBuoy, ShieldCheck, KeyRound, Bell, BarChart3, Rocket, Briefcase, Mail, Gift, Activity } from "lucide-react";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutGrid, roles: ["admin", "pm", "editor"] },
  { href: "/admin/pipeline", label: "BOOST pipeline", icon: KanbanSquare, roles: ["admin", "pm", "editor"] },
  { href: "/admin/booster", label: "BOOSTER portals", icon: Rocket, roles: ["admin", "pm", "editor"] },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban, roles: ["admin", "pm", "editor"] },
  { href: "/admin/footage", label: "Incoming footage", icon: Film, roles: ["admin", "pm", "editor"] },
  { href: "/admin/insights", label: "Insights (live)", icon: Activity, roles: ["admin"] },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, roles: ["admin"] },
  { href: "/admin/orders", label: "Revenue & orders", icon: Receipt, roles: ["admin", "pm"] },
  { href: "/admin/business", label: "Business requests", icon: Briefcase, roles: ["admin", "pm"] },
  { href: "/admin/free-videos", label: "Free videos", icon: Gift, roles: ["admin", "pm"] },
  { href: "/admin/clients", label: "Clients", icon: Users, roles: ["admin", "pm"] },
  { href: "/admin/codes", label: "Client codes", icon: KeyRound, roles: ["admin", "pm"] },
  { href: "/admin/notifications", label: "Notifications", icon: Bell, roles: ["admin", "pm"] },
  { href: "/admin/emails", label: "Emails", icon: Mail, roles: ["admin"] },
  { href: "/admin/support", label: "Support", icon: LifeBuoy, roles: ["admin", "pm"] },
  { href: "/admin/team", label: "Team & roles", icon: ShieldCheck, roles: ["admin"] },
];

export function AdminNav({ role }: { role: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Studio" className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {ITEMS.filter((i) => i.roles.includes(role)).map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex h-10 shrink-0 items-center gap-2.5 rounded-xl px-3 text-[13px] font-medium transition ${active ? "bg-white text-ink" : "text-white/60 hover:bg-white/8 hover:text-white"}`}
          >
            <Icon className="h-4 w-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
