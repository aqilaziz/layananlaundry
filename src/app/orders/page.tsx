"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabaseClient";
import type { OrderWithCustomer } from "@/types/laundry";
import { AppLayout } from "@/components/AppLayout";
import { useAlert } from "@/context/AlertContext";
import { Pencil, Trash2, Plus, Eye } from "lucide-react";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  processing: "Proses",
  ready: "Siap diambil",
  completed: "Selesai",
  cancelled: "Batal",
};

export default function OrdersPage() {
  const router = useRouter();
  const { toast, confirm } = useAlert();
  const [orders, setOrders] = useState<OrderWithCustomer[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const loadOrders = async () => {
    setLoading(true);
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      router.replace("/login");
      return;
    }

    let query = supabase
      .from("orders")
      .select("*, customers(*)", { count: "exact" })
      .order("received_at", { ascending: false });

    if (statusFilter !== "all") {
      query = query.eq("status", statusFilter);
    }

    if (paymentFilter !== "all") {
      query = query.eq("payment_status", paymentFilter);
    }

    // Apply Pagination
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data: rows, count } = await query;
    setOrders((rows ?? []) as OrderWithCustomer[]);
    setTotal(count || 0);
    setLoading(false);
    setSelectedIds([]); // Reset selection on page/filter change
  };

  useEffect(() => {
    void loadOrders();
  }, [router, statusFilter, paymentFilter, page, pageSize]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (orders.length > 0 && selectedIds.length === orders.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(orders.map(o => o.id));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;

    const ok = await confirm({
      title: "Hapus Order Terpilih?",
      message: `Yakin ingin menghapus ${selectedIds.length} order yang dipilih? Tindakan ini tidak dapat dibatalkan.`,
      type: "warning",
      confirmLabel: "Hapus Permanen"
    });

    if (!ok) return;

    setLoading(true);
    const { error } = await supabase
      .from("orders")
      .delete()
      .in("id", selectedIds);

    if (error) {
      toast({
        title: "Gagal",
        message: "Gagal menghapus beberapa order.",
        type: "error"
      });
      console.error(error);
      setLoading(false);
    } else {
      toast({
        message: `${selectedIds.length} order berhasil dihapus.`,
        type: "success"
      });
      void loadOrders();
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Daftar Order</h1>
            <p className="mt-1 text-sm text-slate-300">
              Kelola seluruh order laundry.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="text-xs font-medium text-slate-300 hover:underline"
            >
              &larr; Kembali ke dashboard
            </Link>
            <Link
              href="/orders/new"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-sm font-medium text-slate-950 transition-all hover:bg-emerald-400 active:scale-95 shadow-lg shadow-emerald-500/20"
            >
              <Plus className="h-4 w-4" />
              <span>Order baru</span>
            </Link>
          </div>
        </header>

        <section className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Filter status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs outline-none ring-emerald-500/60 focus:ring-2"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Pending</option>
              <option value="processing">Proses</option>
              <option value="ready">Siap diambil</option>
              <option value="completed">Selesai</option>
              <option value="cancelled">Batal</option>
            </select>

            <span className="text-slate-400 ml-4">Pembayaran:</span>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs outline-none ring-emerald-500/60 focus:ring-2"
            >
              <option value="all">Semua</option>
              <option value="unpaid">Belum Lunas (Unpaid)</option>
              <option value="partial">Cicilan/DP (Partial)</option>
              <option value="paid">Lunas (Paid)</option>
            </select>
          </div>

          {selectedIds.length > 0 && (
            <button
              onClick={handleBulkDelete}
              className="flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400 ring-1 ring-red-500/20 transition-all hover:bg-red-500/20 active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Terpilih ({selectedIds.length})
            </button>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <div className="overflow-hidden rounded-xl bg-slate-900/70 ring-1 ring-slate-800">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-900/80 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-2 w-10">
                    <input
                      type="checkbox"
                      checked={orders.length > 0 && selectedIds.length === orders.length}
                      onChange={handleToggleSelectAll}
                      className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                    />
                  </th>
                  <th className="px-4 py-2">No. Order</th>
                  <th className="px-4 py-2">Pelanggan</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Pembayaran</th>
                  <th className="px-4 py-2 text-right">Tagihan</th>
                  <th className="px-4 py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-6 text-center text-sm text-slate-400"
                    >
                      Memuat data...
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-6 text-center text-sm text-slate-400"
                    >
                      Belum ada order.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr
                      key={order.id}
                      className={`border-t border-slate-800/80 transition-colors ${selectedIds.includes(order.id) ? 'bg-emerald-500/5' : 'hover:bg-slate-900/80'}`}
                    >
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(order.id)}
                          onChange={() => handleToggleSelect(order.id)}
                          className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                        />
                      </td>
                      <td className="px-4 py-2 text-xs font-mono">
                        <Link
                          href={`/orders/${order.id}`}
                          className="font-medium text-emerald-400 hover:underline"
                        >
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="px-4 py-2 text-sm">
                        {order.customers?.name ?? "-"}
                      </td>
                      <td className="px-4 py-2 text-xs">
                        <span className="inline-flex rounded-full bg-slate-800 px-2 py-0.5 capitalize">
                          {STATUS_LABEL[order.status] ?? order.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-xs">
                        {order.payment_status === 'paid' ? (
                          <span className="inline-flex rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-400">Lunas</span>
                        ) : order.payment_status === 'partial' ? (
                          <span className="inline-flex rounded-full bg-amber-500/10 px-2 py-0.5 font-medium text-amber-400">DP / Cicil</span>
                        ) : (
                          <span className="inline-flex rounded-full bg-red-500/10 px-2 py-0.5 font-medium text-red-400">Belum Bayar</span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right text-sm">
                        Rp {Number(order.net_amount).toLocaleString("id-ID")}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/orders/${order.id}`}
                            className="group flex h-8 w-8 items-center justify-center rounded-lg text-emerald-400 transition-all hover:bg-emerald-500/10 hover:text-emerald-300 active:scale-95"
                            title="Lihat Detail"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <Link
                            href={`/orders/${order.id}/edit`}
                            className="group flex h-8 w-8 items-center justify-center rounded-lg text-amber-400 transition-all hover:bg-amber-500/10 hover:text-amber-300 active:scale-95"
                            title="Edit Order"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirm({
                                title: "Hapus Order?",
                                message: "Yakin ingin menghapus order ini?",
                                type: "warning",
                                confirmLabel: "Hapus"
                              });

                              if (!ok) return;

                              const { error } = await supabase
                                .from("orders")
                                .delete()
                                .eq("id", order.id);
                              if (!error) {
                                setOrders((prev) =>
                                  prev.filter((o) => o.id !== order.id),
                                );
                                toast({
                                  message: "Order berhasil dihapus.",
                                  type: "success"
                                });
                              } else {
                                toast({
                                  title: "Gagal",
                                  message: "Gagal menghapus order.",
                                  type: "error"
                                });
                              }
                            }}
                            className="group flex h-8 w-8 items-center justify-center rounded-lg text-red-400 transition-all hover:bg-red-500/10 hover:text-red-300 active:scale-95"
                            title="Hapus Order"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span>Tampilkan:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1); // Reset to page 1
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 outline-none ring-emerald-500/60 focus:ring-2"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={100000}>Semua</option>
              </select>
              <span>per halaman</span>
            </div>

            <div className="flex items-center gap-4">
              <span>
                Menampilkan {total > 0 ? (page - 1) * pageSize + 1 : 0} - {Math.min(page * pageSize, total)} dari {total} data
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="rounded px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Prev
                </button>
                <span className="flex items-center px-2 bg-slate-900 rounded border border-slate-800">
                  {page}
                </span>
                <button
                  onClick={() => setPage(p => (p * pageSize < total ? p + 1 : p))}
                  disabled={page * pageSize >= total}
                  className="rounded px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
