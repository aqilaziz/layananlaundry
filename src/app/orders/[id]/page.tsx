"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { id } from "date-fns/locale/id";

import { supabase } from "@/lib/supabaseClient";
import type { OrderWithCustomer, OrderItem, StoreSettings, Payment } from "@/types/laundry";
import { AppLayout } from "@/components/AppLayout";
import { useAlert } from "@/context/AlertContext";
import { Pencil, Trash2, Printer, ChevronLeft, Wallet, Save } from "lucide-react";

// Define a type that includes items for the detail view
type OrderDetail = OrderWithCustomer & {
    items: (OrderItem & { services: { name: string; unit: string } | null })[];
};

export default function OrderDetailPage() {
    const router = useRouter();
    const { toast, confirm } = useAlert();
    const params = useParams();
    const orderId = params.id as string;

    const [order, setOrder] = useState<OrderDetail | null>(null);
    const [payments, setPayments] = useState<Payment[]>([]); // Array of payments
    const [loading, setLoading] = useState(true);
    const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
    const [operatorName, setOperatorName] = useState<string>("");

    // Payment Form State
    const [payAmount, setPayAmount] = useState("");
    const [payMethod, setPayMethod] = useState("cash");
    const [payNotes, setPayNotes] = useState("");
    const [submittingPay, setSubmittingPay] = useState(false);

    // Ref for printing
    const printRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const loadOrder = async () => {
            const { data: userData } = await supabase.auth.getUser();
            if (!userData.user) {
                router.replace("/login");
                return;
            }

            // Set operator name from metadata or email
            const userName = userData.user.user_metadata?.full_name || userData.user.email?.split("@")[0] || "Admin";
            setOperatorName(userName);

            // Fetch order, items, store settings, and payments in parallel
            const [
                { data: orderData, error: orderError },
                { data: itemsData, error: itemsError },
                { data: settingsData },
                { data: paymentData }
            ] = await Promise.all([
                supabase.from("orders").select("*, customers(*)").eq("id", orderId).single(),
                supabase.from("order_items").select("*, services(name, unit)").eq("order_id", orderId),
                supabase.from("store_settings").select("*").limit(1).single(),
                supabase.from("payments").select("*").eq("order_id", orderId).order("created_at", { ascending: true })
            ]);

            if (orderError || !orderData) {
                setLoading(false);
                return;
            }

            if (settingsData) {
                setStoreSettings(settingsData);
            }

            setOrder({
                ...orderData,
                items: itemsData || [],
            } as OrderDetail);
            setPayments((paymentData as Payment[]) || []);
            setLoading(false);
        };

        if (orderId) {
            void loadOrder();
        }
    }, [orderId, router]);

    const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const remainingAmount = Math.max(0, (order?.net_amount || 0) - totalPaid);

    const handleAddPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        const amount = Number(payAmount);
        if (!amount || amount <= 0) {
            toast({
                title: "Input Tidak Valid",
                message: "Jumlah pembayaran harus lebih dari 0.",
                type: "warning"
            });
            return;
        }

        setSubmittingPay(true);

        // 1. Insert Payment
        const { error: payError } = await supabase.from("payments").insert({
            order_id: orderId,
            amount: amount,
            payment_method: payMethod,
            notes: payNotes || null,
        });

        if (payError) {
            toast({
                title: "Gagal",
                message: "Gagal menyimpan pembayaran.",
                type: "error"
            });
            console.error(payError);
            setSubmittingPay(false);
            return;
        }

        // 2. Calculate New Status
        const newTotalPaid = totalPaid + amount;
        const netAmount = order?.net_amount || 0;

        let newStatus = "unpaid";
        if (newTotalPaid >= netAmount) {
            newStatus = "paid";
        } else if (newTotalPaid > 0) {
            newStatus = "partial"; // 'partial' isn't in my original enum types but useful
            // Important: if 'partial' is not a valid enum in DB, use 'unpaid' effectively or update DB check constraint.
            // Assuming DB only allows 'unpaid' | 'paid', we might need to be careful.
            // User requested "menandai transaksi sudah bayar atau blm".
            // If I can't add 'partial', I will stick to 'unpaid' but showing partial in UI.
            // **Correction**: Best to update DB check constraint if possible.
            // But if I want to just mark "Paid" when fully paid, that's fine too.
        }

        // Check columns: payment_status
        const statusToUpdate = newTotalPaid >= netAmount ? "paid" : "unpaid";

        // Update Order
        const { error: orderUpdateError } = await supabase
            .from("orders")
            .update({ payment_status: statusToUpdate })
            .eq("id", orderId);

        if (orderUpdateError) console.error("Failed to update status", orderUpdateError);

        // 3. Reload Page Data
        setPayAmount("");
        setPayNotes("");
        setSubmittingPay(false);
        // Quick reload
        router.refresh();
        window.location.reload();
    };

    const handlePrint = () => {
        if (!printRef.current) return;

        // Create a hidden iframe to print
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.width = "0px";
        iframe.style.height = "0px";
        iframe.style.left = "-1000px";
        iframe.style.top = "-1000px";
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document;
        if (!doc) return;

        // Get the HTML content from the ref
        // We strictly control the CSS for thermal printer (80mm)
        const content = printRef.current.innerHTML;

        doc.open();
        doc.write(`
      <html>
        <head>
          <title>Cetak Nota</title>
          <style>
            @page {
              margin: 0;
              size: 80mm auto;
            }
            body {
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
              margin: 0;
              padding: 5px 5px 15px 5px; /* Minimal bottom padding */
              width: 80mm;
              font-size: 11px;
              color: #000 !important;
              background: #fff !important;
              font-weight: 600;
            }
            .header-container {
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 10px;
              margin-bottom: 8px;
              border-bottom: 2px dashed #000;
              padding-bottom: 8px;
            }
            .logo-img {
              width: 40px;
              height: 40px;
              object-fit: contain;
            }
            .header-text {
              text-align: left;
            }
            .header h1 {
              font-size: 16px;
              font-weight: 800;
              margin: 0;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .header p {
              margin: 0;
              font-size: 10px;
            }
            .info {
              margin-bottom: 8px;
              border-bottom: 2px dashed #000;
              padding-bottom: 8px;
            }
            .info-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 3px;
            }
            .table-header {
              display: flex;
              border-bottom: 2px solid #000;
              margin-bottom: 4px;
              padding-bottom: 2px;
              font-weight: 800;
              text-transform: uppercase;
            }
             .item-row {
              display: flex;
              margin-bottom: 6px;
            }
            .col-qty { width: 10%; text-align: center; }
            .col-name { width: 55%; padding-right: 5px; }
            .col-price { width: 35%; text-align: right; }
            
            .totals {
              margin-top: 8px;
              border-top: 2px dashed #000;
              padding-top: 5px;
            }
            .total-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 3px;
            }
             .total-final {
              font-weight: 800;
              font-size: 14px;
              margin-top: 5px;
              border-top: 2px solid #000;
              padding-top: 5px;
            }
            .footer {
              margin-top: 15px;
              text-align: center;
              font-size: 10px;
              border-top: 1px dashed #000;
              padding-top: 8px;
              font-style: italic;
            }
            /* Utility to force black */
            * {
              color: #000 !important;
            }
          </style>
        </head>
        <body>
          ${content}
        </body>
      </html>
    `);
        doc.close();

        // Wait for content to load then print
        iframe.contentWindow?.focus();
        setTimeout(() => {
            iframe.contentWindow?.print();
        }, 500);
    };

    if (loading) {
        return (
            <AppLayout>
                <div className="flex min-h-screen items-center justify-center">
                    <p className="text-slate-400">Memuat detail order...</p>
                </div>
            </AppLayout>
        );
    }

    if (!order) {
        return (
            <AppLayout>
                <div className="flex min-h-screen flex-col items-center justify-center gap-4">
                    <p className="text-red-400">Order tidak ditemukan.</p>
                    <Link href="/orders" className="text-emerald-400 hover:underline">
                        Kembali ke Daftar Order
                    </Link>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout>
            <div className="mx-auto w-full max-w-4xl px-4 py-6">
                <header className="mb-6 flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-100">Detail Order</h1>
                        <p className="text-sm text-slate-400">Order: {order.order_number}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link
                            href="/orders"
                            className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
                        >
                            <ChevronLeft className="h-4 w-4" />
                            <span>Kembali</span>
                        </Link>
                        <Link
                            href={`/orders/${order.id}/edit`}
                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 text-sm font-medium text-amber-400 transition-all hover:bg-amber-500/20 active:scale-95"
                        >
                            <Pencil className="h-4 w-4" />
                            <span>Edit</span>
                        </Link>
                        <button
                            onClick={async () => {
                                const ok = await confirm({
                                    title: "Hapus Order?",
                                    message: "Yakin ingin menghapus order ini secara permanen?",
                                    type: "error",
                                    confirmLabel: "Hapus Sekarang"
                                });

                                if (!ok) return;

                                const { error } = await supabase
                                    .from("orders")
                                    .delete()
                                    .eq("id", order.id);
                                if (!error) {
                                    toast({
                                        message: "Order berhasil dihapus.",
                                        type: "success"
                                    });
                                    router.replace("/orders");
                                } else {
                                    toast({
                                        title: "Gagal",
                                        message: "Gagal menghapus order.",
                                        type: "error"
                                    });
                                }
                            }}
                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-4 text-sm font-medium text-red-400 transition-all hover:bg-red-500/20 active:scale-95"
                        >
                            <Trash2 className="h-4 w-4" />
                            <span>Hapus</span>
                        </button>
                        <button
                            onClick={handlePrint}
                            className="inline-flex h-9 items-center gap-2 rounded-lg bg-sky-500 px-4 text-sm font-medium text-white transition-all hover:bg-sky-400 active:scale-95 shadow-lg shadow-sky-500/20"
                        >
                            <Printer className="h-4 w-4" />
                            <span>Cetak Nota</span>
                        </button>
                    </div>
                </header>

                {/* Content visible in app */}
                <div className="grid gap-6 md:grid-cols-2">
                    {/* ... (Customer and Order Info for web view) ... */}
                    <div className="space-y-4 rounded-xl bg-slate-900/50 p-6 ring-1 ring-slate-800">
                        <h3 className="font-semibold text-slate-100 border-b border-slate-800 pb-2">Informasi Pelanggan</h3>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-slate-400">Nama:</span>
                                <span className="text-slate-200">{order.customers?.name}</span>
                            </div>
                            {order.customers?.phone && (
                                <div className="flex justify-between">
                                    <span className="text-slate-400">No. HP:</span>
                                    <span className="text-slate-200">{order.customers.phone}</span>
                                </div>
                            )}
                            {order.customers?.address && (
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Alamat:</span>
                                    <span className="text-slate-200">{order.customers.address}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4 rounded-xl bg-slate-900/50 p-6 ring-1 ring-slate-800">
                        <h3 className="font-semibold text-slate-100 border-b border-slate-800 pb-2">Status & Waktu</h3>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-slate-400">Status:</span>
                                <span className="capitalize text-emerald-400">{order.status}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-400">Diterima:</span>
                                <span className="text-slate-200">{format(new Date(order.received_at), "d MMM yyyy, HH:mm", { locale: id })}</span>
                            </div>
                            {order.due_at && (
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Estimasi Selesai:</span>
                                    <span className="text-slate-200">{format(new Date(order.due_at), "d MMM yyyy, HH:mm", { locale: id })}</span>
                                </div>
                            )}

                            <div className="pt-4 border-t border-slate-800">
                                <label className="block text-xs font-medium text-slate-400 mb-1">Update Status:</label>
                                <select
                                    value={order.status}
                                    onChange={async (e) => {
                                        const newStatus = e.target.value as any;
                                        // Optimistic update
                                        setOrder({ ...order, status: newStatus });

                                        const { error } = await supabase
                                            .from("orders")
                                            .update({ status: newStatus })
                                            .eq("id", order.id);

                                        if (error) {
                                            // Revert if error (you might wan to show a toast here)
                                            console.error("Failed to update status", error);
                                            // Reload to get true state or revert manually
                                        }
                                    }}
                                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none ring-emerald-500/60 focus:ring-2"
                                >
                                    <option value="pending">Pending</option>
                                    <option value="processing">Proses</option>
                                    <option value="ready">Siap Diambil</option>
                                    <option value="completed">Selesai</option>
                                    <option value="cancelled">Batal</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Table */}
                <div className="mt-6 overflow-hidden rounded-xl bg-slate-900/50 ring-1 ring-slate-800">
                    <table className="min-w-full text-left text-sm text-slate-400">
                        <thead className="bg-slate-900/80 text-xs uppercase text-slate-300">
                            <tr>
                                <th className="px-6 py-3">Layanan</th>
                                <th className="px-6 py-3 text-center">Qty</th>
                                <th className="px-6 py-3 text-right">Harga Satuan</th>
                                <th className="px-6 py-3 text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {order.items.map((item) => (
                                <tr key={item.id} className="hover:bg-slate-800/30">
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-slate-200">
                                            {item.services?.name || "Layanan dihapus"}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        {item.quantity} {item.services?.unit}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        Rp {Number(item.unit_price).toLocaleString("id-ID")}
                                    </td>
                                    <td className="px-6 py-4 text-right font-medium text-slate-200">
                                        Rp {Number(item.line_total).toLocaleString("id-ID")}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="bg-slate-900/80 font-semibold text-slate-200">
                            <tr>
                                <td colSpan={3} className="px-6 py-3 text-right">
                                    Subtotal
                                </td>
                                <td className="px-6 py-3 text-right">
                                    Rp {Number(order.total_amount).toLocaleString("id-ID")}
                                </td>
                            </tr>
                            {Number(order.discount) > 0 && (
                                <tr className="text-emerald-400">
                                    <td colSpan={3} className="px-6 py-3 text-right">
                                        Diskon
                                    </td>
                                    <td className="px-6 py-3 text-right">
                                        - Rp {Number(order.discount).toLocaleString("id-ID")}
                                    </td>
                                </tr>
                            )}
                            <tr className="text-base text-white">
                                <td colSpan={3} className="px-6 py-4 text-right">
                                    Total Tagihan
                                </td>
                                <td className="px-6 py-4 text-right">
                                    Rp {Number(order.net_amount).toLocaleString("id-ID")}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                {/* Payment Section */}
                <div className="mt-8 grid gap-6 md:grid-cols-2">
                    {/* Payment History */}
                    <div className="space-y-4 rounded-xl bg-slate-900/50 p-6 ring-1 ring-slate-800">
                        <h3 className="flex items-center justify-between text-lg font-semibold text-slate-100 border-b border-slate-800 pb-2">
                            <span>Riwayat Pembayaran</span>
                            <span className={`text-xs px-2 py-1 rounded-full ${order.payment_status === 'paid' ? 'bg-emerald-500/20 text-emerald-400' :
                                totalPaid > 0 ? 'bg-amber-500/20 text-amber-400' : 'bg-red-500/20 text-red-400'
                                }`}>
                                Info: {order.payment_status === 'paid' ? 'LUNAS' : totalPaid > 0 ? 'BELUM LUNAS (DP)' : 'BELUM BAYAR'}
                            </span>
                        </h3>

                        <div className="space-y-3">
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-400">Total Tagihan:</span>
                                <span className="font-semibold text-white">Rp {Number(order.net_amount).toLocaleString("id-ID")}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-400">Sudah Bayar:</span>
                                <span className="font-semibold text-emerald-400">Rp {totalPaid.toLocaleString("id-ID")}</span>
                            </div>
                            <div className="flex justify-between text-sm border-t border-slate-800 pt-2">
                                <span className="text-slate-400">Sisa Tagihan:</span>
                                <span className={`font-semibold ${remainingAmount <= 0 ? "text-emerald-400" : "text-red-400"}`}>
                                    {remainingAmount <= 0 ? "LUNAS" : `Rp ${remainingAmount.toLocaleString("id-ID")}`}
                                </span>
                            </div>
                        </div>

                        <div className="mt-4">
                            <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">Daftar Transaksi</h4>
                            {payments.length === 0 ? (
                                <p className="text-sm text-slate-500 italic">Belum ada pembayaran.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {payments.map(p => (
                                        <li key={p.id} className="flex justify-between bg-slate-800/30 p-2 rounded text-sm">
                                            <div>
                                                <p className="text-slate-200">
                                                    {format(new Date(p.payment_date), "dd MMM HH:mm", { locale: id })}
                                                </p>
                                                <p className="text-xs text-slate-500 capitalize">{p.payment_method} {p.notes ? `(${p.notes})` : ''}</p>
                                            </div>
                                            <span className="font-mono font-medium text-emerald-400">
                                                Rp {Number(p.amount).toLocaleString("id-ID")}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>

                    {/* Add Payment Form */}
                    <div className="space-y-4 rounded-xl bg-slate-900/50 p-6 ring-1 ring-slate-800 h-fit">
                        <h3 className="text-lg font-semibold text-slate-100 border-b border-slate-800 pb-2">
                            Input Pembayaran / DP
                        </h3>
                        {remainingAmount <= 0 ? (
                            <div className="p-4 bg-emerald-500/10 text-emerald-400 rounded-lg text-center font-bold">
                                TAGIHAN SUDAH LUNAS
                            </div>
                        ) : (
                            <form onSubmit={handleAddPayment} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-slate-400 mb-1">Jumlah Bayar (Rp)</label>
                                    <input
                                        type="text"
                                        required
                                        inputMode="numeric"
                                        value={payAmount ? Number(payAmount).toLocaleString("id-ID") : ""}
                                        onChange={e => {
                                            const val = e.target.value.replace(/\D/g, "");
                                            setPayAmount(val);
                                        }}
                                        className="w-full rounded bg-slate-800 border-slate-700 text-white px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500 text-lg font-mono"
                                        placeholder="0"
                                    />

                                    {/* Live Simulation */}
                                    {payAmount && (
                                        <div className="mt-3 p-3 rounded bg-slate-800/50 border border-slate-700">
                                            <div className="flex justify-between text-xs text-slate-400 mb-1">
                                                <span>Sisa Tagihan Awal:</span>
                                                <span>Rp {remainingAmount.toLocaleString("id-ID")}</span>
                                            </div>
                                            <div className="flex justify-between text-xs text-emerald-400 mb-2 border-b border-slate-700 pb-1">
                                                <span>Akan Dibayar:</span>
                                                <span>- Rp {Number(payAmount).toLocaleString("id-ID")}</span>
                                            </div>

                                            {(() => {
                                                const amount = Number(payAmount);
                                                const diff = remainingAmount - amount;

                                                if (diff > 0) {
                                                    return (
                                                        <div className="flex justify-between font-bold text-red-400">
                                                            <span>SISA (KURANG):</span>
                                                            <span>Rp {diff.toLocaleString("id-ID")}</span>
                                                        </div>
                                                    );
                                                } else if (diff < 0) {
                                                    return (
                                                        <div className="flex justify-between font-bold text-blue-400">
                                                            <span>KEMBALIAN:</span>
                                                            <span>Rp {Math.abs(diff).toLocaleString("id-ID")}</span>
                                                        </div>
                                                    );
                                                } else {
                                                    return (
                                                        <div className="text-center font-bold text-emerald-500 bg-emerald-500/10 py-1 rounded">
                                                            LUNAS
                                                        </div>
                                                    );
                                                }
                                            })()}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-400 mb-1">Metode Pembayaran</label>
                                    <select
                                        value={payMethod}
                                        onChange={e => setPayMethod(e.target.value)}
                                        className="w-full rounded bg-slate-800 border-slate-700 text-white px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
                                    >
                                        <option value="cash">Tunai (Cash)</option>
                                        <option value="transfer">Transfer Bank</option>
                                        <option value="qris">QRIS</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-400 mb-1">Catatan (Opsional)</label>
                                    <input
                                        type="text"
                                        value={payNotes}
                                        onChange={e => setPayNotes(e.target.value)}
                                        className="w-full rounded bg-slate-800 border-slate-700 text-white px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
                                        placeholder="Contoh: DP Awal"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={submittingPay}
                                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white transition-all hover:bg-emerald-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <Wallet className="h-4 w-4" />
                                    <span>{submittingPay ? "Menyimpan..." : "Simpan Pembayaran"}</span>
                                </button>
                            </form>
                        )}
                    </div>
                </div>

                {/* Hidden Print Template */}
                <div style={{ display: 'none' }}>
                    <div ref={printRef}>
                        {/* Header */}
                        <div className="header header-container">
                            {storeSettings?.logo_url && (
                                <img
                                    src={storeSettings.logo_url}
                                    alt="Logo"
                                    className="logo-img"
                                />
                            )}
                            <div className="header-text">
                                <h1>{storeSettings?.store_name || "ZAI LAUNDRY"}</h1>
                                <p>{storeSettings?.store_address || "Alamat Belum Diatur"}</p>
                                <p>Wa: {storeSettings?.store_phone || "-"}</p>
                            </div>
                        </div>

                        {/* Info */}
                        <div className="info">
                            <div className="info-row">
                                <span>No. Order:</span>
                                <span>{order.order_number}</span>
                            </div>
                            <div className="info-row">
                                <span>Tanggal:</span>
                                <span>{format(new Date(order.received_at), "EEE, d MMM yyyy, HH:mm", { locale: id })}</span>
                            </div>
                            <div className="info-row">
                                <span>Plg:</span>
                                <span>{order.customers?.name?.substring(0, 15)}</span>
                            </div>
                            <div className="info-row">
                                <span>Petugas:</span>
                                <span>{operatorName || "Admin"}</span>
                            </div>
                            {order.due_at && (
                                <div className="info-row">
                                    <span>Selesai:</span>
                                    <span>{format(new Date(order.due_at), "EEE, d MMM yyyy, HH:mm", { locale: id })}</span>
                                </div>
                            )}
                        </div>

                        {/* Items */}
                        <div className="items">
                            <div className="table-header">
                                <div className="col-qty">Q</div>
                                <div className="col-name">Layanan</div>
                                <div className="col-price">Total</div>
                            </div>
                            {order.items.map((item, idx) => (
                                <div key={idx} className="item-row">
                                    <div className="col-qty">{item.quantity}</div>
                                    <div className="col-name">
                                        {item.services?.name}
                                        <br />
                                        <span style={{ fontSize: "10px" }}>
                                            @{Number(item.unit_price).toLocaleString("id-ID")}
                                        </span>
                                    </div>
                                    <div className="col-price">
                                        {Number(item.line_total).toLocaleString("id-ID")}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Totals */}
                        <div className="totals">
                            <div className="total-row">
                                <span>Subtotal:</span>
                                <span>{Number(order.total_amount).toLocaleString("id-ID")}</span>
                            </div>
                            {Number(order.discount) > 0 && (
                                <div className="total-row">
                                    <span>Diskon:</span>
                                    <span>-{Number(order.discount).toLocaleString("id-ID")}</span>
                                </div>
                            )}
                            <div className="total-row total-final">
                                <span>TOTAL TAGIHAN:</span>
                                <span>Rp {Number(order.net_amount).toLocaleString("id-ID")}</span>
                            </div>
                            <div className="total-row">
                                <span>BAYAR:</span>
                                <span>Rp {totalPaid.toLocaleString("id-ID")}</span>
                            </div>
                            <div className="total-row" style={{ borderTop: '1px solid #000', paddingTop: '2px', marginTop: '2px' }}>
                                <span>SISA:</span>
                                <span>Rp {remainingAmount.toLocaleString("id-ID")}</span>
                            </div>
                            <div style={{ textAlign: 'center', marginTop: '8px', fontWeight: 'bold', fontSize: '12px' }}>
                                {remainingAmount <= 0 ? "[ LUNAS ]" : "[ BELUM LUNAS ]"}
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="footer">
                            <p>Terima kasih atas kepercayaan Anda.</p>
                            <p>Barang yang tidak diambil &gt; 30 hari bukan tanggung jawab kami.</p>
                        </div>
                    </div>
                </div>

            </div>
        </AppLayout>
    );
}
