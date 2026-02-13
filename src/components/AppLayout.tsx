"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { supabase } from "@/lib/supabaseClient";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [storeInfo, setStoreInfo] = useState<{ name: string; address: string | null }>({ name: "", address: null });

  useEffect(() => {
    const savedCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
    setSidebarCollapsed(savedCollapsed);

    // Fetch Store Info
    const fetchStore = async () => {
      const { data } = await supabase.from("store_settings").select("store_name, store_address").limit(1).single();
      if (data) {
        setStoreInfo({ name: data.store_name, address: data.store_address });
      }
    };
    fetchStore();

    // Listen for custom event from Sidebar
    const handleSidebarCollapsed = (e: CustomEvent) => {
      setSidebarCollapsed(e.detail);
    };

    // Listen for storage changes (for sync across tabs)
    const handleStorageChange = () => {
      const newCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
      setSidebarCollapsed(newCollapsed);
    };

    window.addEventListener(
      "sidebarCollapsed",
      handleSidebarCollapsed as EventListener,
    );
    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener(
        "sidebarCollapsed",
        handleSidebarCollapsed as EventListener,
      );
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <Sidebar />
      <main
        className={`flex min-h-screen w-full flex-1 flex-col pt-16 transition-all duration-300 ease-in-out lg:pt-0 ${sidebarCollapsed ? "lg:ml-20" : "lg:ml-64"
          }`}
      >
        <div className="flex-1">{children}</div>

        {/* Footer */}
        <footer className="border-t border-slate-800 bg-slate-950 p-4 text-center text-xs text-slate-500">
          <p className="font-semibold text-slate-400">{storeInfo.name || "Laundry App"}</p>
          {storeInfo.address && <p>{storeInfo.address}</p>}
          <p className="mt-1">&copy; {new Date().getFullYear()} All rights reserved.</p>
        </footer>
      </main>
    </div>
  );
}
