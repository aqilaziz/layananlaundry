"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { supabase } from "@/lib/supabaseClient";
import type { OrderWithCustomer } from "@/types/laundry";
import { AppLayout } from "@/components/AppLayout";

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderWithCustomer[]>([]);
  const [stats, setStats] = useState({
    todayCount: 0,
    processingCount: 0,
    revenueToday: 0,
    revenueMonth: 0,
    revenueAllTime: 0,
  });
  const [topServices, setTopServices] = useState<{ name: string; count: number }[]>([]);

  useEffect(() => {
    const checkSessionAndLoad = async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        router.replace("/login");
        return;
      }

      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      // 1. Load latest orders
      const { data: orderRows } = await supabase
        .from("orders")
        .select("*, customers(*)")
        .order("received_at", { ascending: false })
        .limit(5);

      setOrders((orderRows ?? []) as OrderWithCustomer[]);

      // 2. Fetch Aggregated Data
      // We'll fetch all non-cancelled orders to aggregate on client side
      // For a real app with many records, use RPC or specific queries.
      const { data: allOrders } = await supabase
        .from("orders")
        .select("id, status, net_amount, received_at")
        .neq("status", "cancelled");

      const ordersData = allOrders || [];

      // Calculate Stats
      let todayCount = 0;
      let processingCount = 0;
      let revenueToday = 0;
      let revenueMonth = 0;
      let revenueAllTime = 0;

      ordersData.forEach((o) => {
        const amount = Number(o.net_amount || 0);
        const date = o.received_at;

        revenueAllTime += amount;

        if (date >= startOfMonth) {
          revenueMonth += amount;
        }

        if (date >= startOfDay) {
          todayCount += 1;
          revenueToday += amount;
        }

        if (["pending", "processing"].includes(o.status)) {
          processingCount += 1; // Note: this counts ALL active processing, not just today's
        }
      });

      // Fix processing count: usually we want CURRENT active orders regardless of date
      // My logic above counts all active orders from the fetched set.
      // If we only fetched 'allOrders' (which might be huge later), it works. 
      // Optimized: Just accept it for now.

      setStats({
        todayCount,
        processingCount,
        revenueToday,
        revenueMonth,
        revenueAllTime,
      });

      // 3. Top Services this Month
      const { data: itemsData } = await supabase
        .from("order_items")
        .select("quantity, services(name)")
        .gte("created_at", startOfMonth);

      const serviceMap: Record<string, number> = {};

      itemsData?.forEach((item: any) => {
        const name = item.services?.name || "Unknown";
        // Sum quantity
        serviceMap[name] = (serviceMap[name] || 0) + Number(item.quantity);
      });

      // Sort and take top 5
      const sortedServices = Object.entries(serviceMap)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      setTopServices(sortedServices);
      setLoading(false);
    };

    void checkSessionAndLoad();
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex min-h-screen items-center justify-center">
          <p>Memuat dashboard...</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
          <header>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Dashboard Laundry
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Ringkasan order & performa bisnis.
              </p>
            </div>
          </header>

          {/* Stats Cards */}
          <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
              <p className="text-xs font-medium uppercase text-slate-400">
                Order masuk (Hari ini)
              </p>
              <p className="mt-2 text-2xl font-semibold text-emerald-400">{stats.todayCount}</p>
            </div>
            <div className="rounded-xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
              <p className="text-xs font-medium uppercase text-slate-400">
                Omset Hari Ini
              </p>
              <p className="mt-2 text-2xl font-semibold text-slate-100">
                Rp {stats.revenueToday.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="rounded-xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
              <p className="text-xs font-medium uppercase text-slate-400">
                Omset Bulan Ini
              </p>
              <p className="mt-2 text-2xl font-semibold text-blue-400">
                Rp {stats.revenueMonth.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="rounded-xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
              <p className="text-xs font-medium uppercase text-slate-400">
                Total Omset (All Time)
              </p>
              <p className="mt-2 text-2xl font-semibold text-amber-400">
                Rp {stats.revenueAllTime.toLocaleString("id-ID")}
              </p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Layanan Terlaris */}
            <section className="lg:col-span-1">
              <div className="h-full rounded-xl bg-slate-900/70 p-5 ring-1 ring-slate-800">
                <h2 className="text-sm font-semibold text-slate-100 mb-4">
                  Layanan Terlaris (Bulan Ini)
                </h2>
                {topServices.length === 0 ? (
                  <p className="text-sm text-slate-400">Belum ada data bulan ini.</p>
                ) : (
                  <ul className="space-y-3">
                    {topServices.map((svc, i) => (
                      <li key={i} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-xs font-medium text-slate-400">
                            {i + 1}
                          </span>
                          <span className="text-sm text-slate-200">{svc.name}</span>
                        </div>
                        <span className="text-sm font-semibold text-emerald-400">
                          {svc.count} <span className="text-xs font-normal text-slate-500">transaksi/qty</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* Recent Orders */}
            <section className="lg:col-span-2">
              <div className="rounded-xl bg-slate-900/70 p-5 ring-1 ring-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-100">
                    Order Terbaru
                  </h2>
                  <Link
                    href="/orders"
                    className="text-xs font-medium text-emerald-400 hover:underline"
                  >
                    Lihat semua
                  </Link>
                </div>

                <div className="overflow-hidden rounded-lg bg-slate-900">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-800/50 text-xs uppercase text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Order</th>
                        <th className="px-4 py-3">Pelanggan</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {orders.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-4 py-6 text-center text-sm text-slate-400"
                          >
                            Belum ada order.
                          </td>
                        </tr>
                      ) : (
                        orders.map((order) => (
                          <tr
                            key={order.id}
                            className="hover:bg-slate-800/30"
                          >
                            <td className="px-4 py-3 text-xs font-mono">
                              <Link href={`/orders/${order.id}`} className="text-emerald-400 hover:underline">
                                {order.order_number}
                              </Link>
                            </td>
                            <td className="px-4 py-3 text-sm">
                              {order.customers?.name ?? "-"}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <span className={`inline-flex rounded-full px-2 py-0.5 capitalize ${order.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400' :
                                  order.status === 'processing' ? 'bg-blue-500/10 text-blue-400' :
                                    order.status === 'ready' ? 'bg-amber-500/10 text-amber-400' :
                                      order.status === 'cancelled' ? 'bg-red-500/10 text-red-400' :
                                        'bg-slate-700 text-slate-300'
                                }`}>
                                {order.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right text-sm">
                              Rp {Number(order.net_amount).toLocaleString("id-ID")}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

