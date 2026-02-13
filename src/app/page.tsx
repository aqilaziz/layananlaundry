"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { supabase } from "@/lib/supabaseClient";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        router.replace("/dashboard");
      }
    });
  }, [router]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <div className="w-full max-w-md rounded-2xl bg-white/90 p-8 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900/60 dark:ring-slate-700/80">
        <h1 className="text-center text-2xl font-semibold tracking-tight">
          Laundry Management
        </h1>
        <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-300">
          Aplikasi kasir & manajemen order laundry berbasis Supabase.
        </p>

        <div className="mt-8 space-y-4">
          <Link
            href="/login"
            className="flex h-11 w-full items-center justify-center rounded-lg bg-emerald-500 text-sm font-medium text-slate-950 transition hover:bg-emerald-400"
          >
            Masuk ke sistem
          </Link>
          <p className="text-center text-xs text-slate-400">
            Gunakan akun yang sudah dibuat di dashboard Supabase (Auth &gt;
            Users).
          </p>
        </div>
      </div>
    </main>
  );
}
