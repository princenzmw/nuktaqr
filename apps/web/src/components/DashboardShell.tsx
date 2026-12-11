"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark } from "./BrandMark";

const NAV_ITEMS = [
  { href: "/dashboard", label: "QR Codes", exact: true },
  { href: "/dashboard/analytics", label: "Analytics & Pixels", exact: false },
  { href: "/dashboard/bulk", label: "Bulk & Print Sheets", exact: false },
  { href: "/dashboard/assets", label: "Asset Manager", exact: false },
  { href: "/dashboard/crm", label: "Contacts & Forms", exact: false },
  { href: "/dashboard/enterprise", label: "Domains, Team & API", exact: false },
  { href: "/settings/security", label: "Security & MFA", exact: false },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [workspaceName, setWorkspaceName] = useState<string>("Workspace");

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then(async (res) => {
        if (res.ok) {
          const data = (await res.json()) as {
            user?: { email: string };
            workspace?: { workspaceName?: string };
          };
          if (data.user?.email) setUserEmail(data.user.email);
          if (data.workspace?.workspaceName) setWorkspaceName(data.workspace.workspaceName);
        }
      })
      .catch(() => undefined);
  }, []);

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  }

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center gap-2.5 px-2 py-1">
          <BrandMark size={28} />
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight text-[#0E1726]">NuktaQR</p>
            <p className="truncate text-xs text-[#526075]">{workspaceName}</p>
          </div>
        </div>

        <div className="mt-5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex w-full items-center justify-center rounded-lg bg-[#0D6E6E] px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5757]"
          >
            + Create QR code
          </Link>
        </div>

        <nav className="mt-5 space-y-1" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#0D6E6E]/10 text-[#0D6E6E]"
                    : "text-[#526075] hover:bg-slate-100 hover:text-[#0E1726]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E2E7EE] pt-4">
        {userEmail && (
          <p className="mb-2 truncate px-2 text-xs text-[#526075]" title={userEmail}>
            {userEmail}
          </p>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full rounded-lg border border-[#E2E7EE] bg-white px-3 py-2 text-left text-xs font-medium text-[#526075] hover:bg-slate-50 hover:text-[#0E1726]"
        >
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E2E7EE] bg-white p-4 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Header */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E2E7EE] bg-white px-4 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <BrandMark size={24} />
          <span className="font-bold text-[#0E1726]">NuktaQR</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="rounded-lg border border-[#E2E7EE] px-3 py-1.5 text-xs font-medium text-[#0E1726]"
        >
          {mobileOpen ? "Close" : "Menu"}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-[#0E1726]/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 bg-white p-4 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
