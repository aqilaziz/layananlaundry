"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

// --- Icons ---
const Icons = {
  Dashboard: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><rect width="7" height="9" x="3" y="3" rx="1" /><rect width="7" height="5" x="14" y="3" rx="1" /><rect width="7" height="9" x="14" y="12" rx="1" /><rect width="7" height="5" x="3" y="16" rx="1" /></svg>
  ),
  Plus: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M5 12h14" /><path d="M12 5v14" /></svg>
  ),
  List: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="10" x2="21" y1="6" y2="6" /><line x1="10" x2="21" y1="12" y2="12" /><line x1="10" x2="21" y1="18" y2="18" /><path d="M4 6h1v4" /><path d="M4 10h2" /><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" /></svg>
  ),
  Shirt: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" /></svg>
  ),
  Users: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
  ),
  Logout: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" x2="9" y1="12" y2="12" /></svg>
  ),
  Lock: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
  ),
  Unlock: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 9.9-1" /></svg>
  ),
  ChevronRight: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="m9 18 6-6-6-6" /></svg>
  ),
  Menu: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="4" x2="20" y1="12" y2="12" /><line x1="4" x2="20" y1="6" y2="6" /><line x1="4" x2="20" y1="18" y2="18" /></svg>
  ),
  Settings: (props: any) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.47a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.39a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></svg>
  ),
};

const menuItems = [
  { label: "Dashboard", href: "/dashboard", Icon: Icons.Dashboard },
  { label: "Order Baru", href: "/orders/new", Icon: Icons.Plus },
  { label: "Daftar Order", href: "/orders", Icon: Icons.List },
  { label: "Layanan", href: "/services", Icon: Icons.Shirt },
  { label: "Pelanggan", href: "/customers", Icon: Icons.Users },
  { label: "Pengaturan", href: "/settings", Icon: Icons.Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  // State for locking sidebar (persistent)
  const [isLocked, setIsLocked] = useState(false);
  // State for hover expansion (temporary)
  const [isHovered, setIsHovered] = useState(false);
  // Mobile drawer state
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  // Initial load check
  const [mounted, setMounted] = useState(false);
  const [storeName, setStoreName] = useState("LaundryApp");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    // Load persisted state
    const savedLocked = localStorage.getItem("sidebarLocked") === "true";
    setIsLocked(savedLocked);
    setMounted(true);

    const loadSettings = async () => {
      const { data } = await supabase.from("store_settings").select("store_name, logo_url").limit(1).single();
      if (data) {
        if (data.store_name) setStoreName(data.store_name);
        if (data.logo_url) setLogoUrl(data.logo_url);
      }
    };
    loadSettings();

    // Sync AppLayout initial state
    window.dispatchEvent(
      new CustomEvent("sidebarCollapsed", { detail: !savedLocked })
    );
  }, []);

  // Close mobile menu on path change
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  const toggleLock = () => {
    const newLocked = !isLocked;
    setIsLocked(newLocked);
    localStorage.setItem("sidebarLocked", String(newLocked));
    window.dispatchEvent(
      new CustomEvent("sidebarCollapsed", { detail: !newLocked })
    );
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  // Determine effective expansion state
  const isExpanded = isLocked || isHovered;

  if (!mounted) return null; // Prevent hydration mismatch

  return (
    <>
      {/* Mobile Header (Visible only on mobile) */}
      <div className="fixed top-0 left-0 right-0 z-40 flex h-16 items-center justify-between border-b border-slate-800 bg-slate-950/80 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMobileOpen(true)}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <Icons.Menu className="h-6 w-6" />
          </button>
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className="h-8 w-8 object-contain bg-white rounded-lg p-0.5" />
          ) : null}
          <span className="text-lg font-bold tracking-tight text-white">
            {storeName}
          </span>
        </div>
      </div>

      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar Aside */}
      <aside
        className={`fixed left-0 top-0 z-50 h-screen border-r border-slate-800 bg-slate-950/95 text-slate-100 backdrop-blur-md transition-all duration-300 ease-in-out
          ${isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          ${isExpanded ? "lg:w-64" : "lg:w-16"} w-64`}
        onMouseEnter={() => !isLocked && setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div className="flex h-full flex-col">
          {/* Sidebar Header */}
          <div className="flex h-16 items-center justify-between px-4">
            <div
              className={`flex items-center gap-3 overflow-hidden transition-all duration-300 ${isExpanded ? "w-full opacity-100" : "w-0 opacity-0"
                }`}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 overflow-hidden">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo" className="h-full w-full object-contain bg-white" />
                ) : (
                  <Icons.Shirt className="h-5 w-5 text-emerald-500" />
                )}
              </div>
              <span className="truncate text-lg font-bold tracking-tight text-white">
                {storeName}
              </span>
            </div>

            {/* Lock/Toggle Button - Hidden on Mobile */}
            <button
              onClick={toggleLock}
              className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-slate-800 lg:flex ${!isExpanded && "mx-auto"
                }`}
              title={isLocked ? "Unlock Sidebar" : "Lock Sidebar"}
            >
              {isLocked ? (
                <Icons.Lock className="h-4 w-4 text-emerald-500" />
              ) : (
                isExpanded ? <Icons.Unlock className="h-4 w-4 text-slate-400" /> : <Icons.ChevronRight className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {/* Close Button - Visible only on Mobile */}
            <button
              onClick={() => setIsMobileOpen(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg lg:hidden hover:bg-slate-800"
            >
              <Icons.ChevronRight className="h-5 w-5 rotate-180 text-slate-400" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 px-3 py-4">
            {menuItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${isActive
                    ? "bg-emerald-500/10 text-emerald-400 shadow-[inset_3px_0_0_0_#10b981]" // Inner shadow as left border substitute
                    : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-100"
                    }`}
                >
                  <item.Icon
                    className={`h-5 w-5 shrink-0 transition-colors ${isActive ? "text-emerald-400" : "text-slate-500 group-hover:text-slate-300"
                      }`}
                  />
                  <span
                    className={`truncate transition-all duration-300 lg:group-hover:translate-x-0
                      ${
                      // On mobile, text is always visible. On desktop, depends on expanded
                      "lg:opacity-0 lg:-translate-x-2"
                      } ${isExpanded ? "lg:opacity-100 lg:translate-x-0" : ""
                      } opacity-100 translate-x-0`}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="border-t border-slate-800 p-3">
            <button
              onClick={handleLogout}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400 group ${!isExpanded && "lg:justify-center"
                }`}
              title={!isExpanded ? "Logout" : undefined}
            >
              <Icons.Logout className="h-5 w-5 shrink-0 transition-colors group-hover:text-red-400" />
              <span
                className={`truncate transition-all duration-300 lg:group-hover:translate-x-0 ${"lg:opacity-0 lg:-translate-x-2"
                  } ${isExpanded ? "lg:opacity-100 lg:translate-x-0" : ""
                  } opacity-100 translate-x-0`}
              >
                Keluar
              </span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
