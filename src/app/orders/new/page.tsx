"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DatePicker, { registerLocale } from "react-datepicker";
import { intervalToDuration, formatDuration } from "date-fns";
import { id } from "date-fns/locale/id";
import "react-datepicker/dist/react-datepicker.css";

import { supabase } from "@/lib/supabaseClient";
import type { Customer, Service } from "@/types/laundry";
import { AppLayout } from "@/components/AppLayout";
import { useAlert } from "@/context/AlertContext";
import { Trash2, Plus, Save, ChevronLeft } from "lucide-react";

registerLocale("id", id);

interface OrderItemDraft {
  service_id: string;
  quantity: number | string; // Allow string for "1." intermediate state
  unit_price: number | string;
}

export default function NewOrderPage() {
  const router = useRouter();
  const { toast } = useAlert();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [customerId, setCustomerId] = useState<string>("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerCode, setNewCustomerCode] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerAddress, setNewCustomerAddress] = useState("");
  const [isAutoCode, setIsAutoCode] = useState(true);

  const getNextCode = () => {
    if (customers.length === 0) return "PL-001";
    const codes = customers
      .map(c => c.code || "")
      .filter(code => /^PL-\d+$/.test(code))
      .map(code => parseInt(code.replace("PL-", "")));
    if (codes.length === 0) return "PL-001";
    const max = Math.max(...codes);
    return `PL-${String(max + 1).padStart(3, '0')}`;
  };
  const [items, setItems] = useState<OrderItemDraft[]>([]);
  const [notes, setNotes] = useState("");
  const [dueAt, setDueAt] = useState<Date | null>(null);
  const [discount, setDiscount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        router.replace("/login");
        return;
      }

      const [{ data: customerRows }, { data: serviceRows }] = await Promise.all(
        [
          supabase.from("customers").select("*").order("created_at", {
            ascending: false,
          }),
          supabase.from("services").select("*").eq("is_active", true).order("name"),
        ],
      );

      setCustomers((customerRows ?? []) as Customer[]);
      setServices((serviceRows ?? []) as Service[]);
      setItems([]);
      setLoading(false);
    };

    void load();
  }, [router]);

  const filteredCustomersSelect = useMemo(() => {
    if (!customerSearch) return customers;
    const q = customerSearch.toLowerCase();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.code && c.code.toLowerCase().includes(q)),
    );
  }, [customers, customerSearch]);

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
        0,
      ),
    [items],
  );

  const netAmount = useMemo(() => {
    const discountAmount = (totalAmount * discount) / 100;
    return Math.max(totalAmount - discountAmount, 0);
  }, [totalAmount, discount]);

  const handleAddItem = () => {
    const firstService = services[0];
    if (!firstService) return;
    setItems((prev) => [
      ...prev,
      {
        service_id: firstService.id,
        quantity: 1,
        unit_price: Number(firstService.price_per_unit),
      },
    ]);
  };

  const handlePhoneChange = (raw: string) => {
    // Hanya angka
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setNewCustomerPhone("");
      return;
    }

    let normalized = digits;

    // Jika mulai dengan 0 -> ganti ke 62
    if (normalized.startsWith("0")) {
      normalized = "62" + normalized.slice(1);
    } else if (!normalized.startsWith("62")) {
      // Jika tidak mulai 62, paksa tambahkan 62 di depan
      normalized = "62" + normalized;
    }

    setNewCustomerPhone(normalized);
  };

  const handleChangeItem = (
    index: number,
    field: keyof OrderItemDraft,
    value: string,
  ) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;

        // Jika mengubah service_id, update juga unit_price dari service yang dipilih
        if (field === "service_id") {
          const selectedService = services.find((s) => s.id === value);
          return {
            ...item,
            service_id: value,
            unit_price: selectedService
              ? Number(selectedService.price_per_unit)
              : item.unit_price,
          };
        }

        // Allow raw value for quantity/price to support decimals "1."
        if (field === "quantity" || field === "unit_price") {
          return { ...item, [field]: value };
        }

        return {
          ...item,
          [field]: value,
        };
      }),
    );
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!customerId && !newCustomerName.trim()) {
      setError("Pilih pelanggan atau isi nama pelanggan baru.");
      return;
    }
    if (items.length === 0) {
      setError("Tambahkan minimal satu layanan.");
      return;
    }
    // Validasi setiap item layanan
    for (const item of items) {
      if (!item.service_id) {
        setError("Pilih layanan untuk semua item.");
        return;
      }
      if (Number(item.quantity) <= 0) {
        setError("Kuantitas harus lebih dari 0.");
        return;
      }
      if (Number(item.unit_price) <= 0) {
        setError("Harga harus lebih dari 0.");
        return;
      }
    }

    if (dueAt && dueAt <= new Date()) {
      setError("Waktu estimasi selesai harus di masa depan.");
      return;
    }

    setSaving(true);

    try {
      let finalCustomerId = customerId;

      if (!finalCustomerId && newCustomerName) {
        let finalCode = newCustomerCode.trim().toUpperCase() || null;
        if (isAutoCode) {
          finalCode = getNextCode();
        }

        // Check duplicate
        if (finalCode) {
          const isDuplicate = customers.some(c => c.code?.toUpperCase() === finalCode?.toUpperCase());
          if (isDuplicate) {
            throw new Error(`Kode pelanggan "${finalCode}" sudah digunakan.`);
          }
        }

        const { data: newCustomer, error: customerError } = await supabase
          .from("customers")
          .insert({
            name: newCustomerName,
            code: finalCode,
            phone: newCustomerPhone || null,
            address: newCustomerAddress || null,
          })
          .select()
          .single();

        if (customerError || !newCustomer) {
          throw customerError ?? new Error("Gagal membuat pelanggan");
        }

        finalCustomerId = newCustomer.id;
      }

      const orderNumber = `ORD-${Date.now().toString().slice(-8)}`;

      const { data: insertedOrder, error: orderError } = await supabase
        .from("orders")
        .insert({
          order_number: orderNumber,
          customer_id: finalCustomerId,
          status: "pending",
          payment_status: "unpaid",
          total_amount: totalAmount,
          discount: (totalAmount * discount) / 100, // Simpan nominal diskon ke DB
          net_amount: netAmount,
          notes: notes || null,
          due_at: dueAt ? dueAt.toISOString() : null,
        })
        .select()
        .single();

      if (orderError || !insertedOrder) {
        throw orderError ?? new Error("Gagal membuat order");
      }

      const itemsToInsert = items.map((item) => {
        const qty = Number(item.quantity);
        const price = Number(item.unit_price);
        return {
          order_id: insertedOrder.id,
          service_id: item.service_id,
          quantity: qty,
          unit_price: price,
          line_total: qty * price,
        };
      });

      const { error: itemError } = await supabase
        .from("order_items")
        .insert(itemsToInsert);

      if (itemError) {
        throw itemError;
      }

      toast({
        title: "Order Berhasil",
        message: `Order #${orderNumber} telah dibuat.`,
        type: "success"
      });
      router.push(`/orders/${insertedOrder.id}`);
    } catch (err: any) {
      setError(err.message ?? "Terjadi kesalahan saat menyimpan order.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex min-h-screen items-center justify-center">
          <p>Memuat formulir...</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <header className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Order baru
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Input detail pelanggan dan layanan laundry.
              </p>
            </div>
            <Link
              href="/orders"
              className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Kembali ke daftar</span>
            </Link>
          </header>

          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl bg-slate-900/70 p-6 ring-1 ring-slate-800"
          >
            <section className="grid gap-4 md:grid-cols-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Pelanggan
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Pilih pelanggan yang sudah ada atau buat pelanggan baru.
                </p>

                <div className="mt-3 space-y-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Pilih pelanggan
                  </label>
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Cari nama atau kode..."
                    className="mb-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs outline-none ring-emerald-500/60 focus:ring-2"
                  />
                  <select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                  >
                    <option value="">-- Pelanggan baru --</option>
                    {filteredCustomersSelect.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code ? `[${c.code}] ` : ""}{c.name} {c.phone ? `(${c.phone})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {!customerId && (
                  <div className="mt-4 space-y-2">
                    <label className="block text-xs font-medium text-slate-300">
                      Nama pelanggan baru
                    </label>
                    <input
                      value={newCustomerName}
                      onChange={(e) => setNewCustomerName(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                      placeholder="Nama pelanggan"
                    />

                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-300">
                        Kode pelanggan
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isAutoCode}
                          onChange={(e) => setIsAutoCode(e.target.checked)}
                          className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500 w-3 h-3"
                        />
                        <span className="text-[10px] text-slate-400">Otomatis</span>
                      </label>
                    </div>

                    <input
                      value={isAutoCode ? getNextCode() : newCustomerCode}
                      readOnly={isAutoCode}
                      onChange={(e) => setNewCustomerCode(e.target.value)}
                      className={`w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2 ${isAutoCode ? 'opacity-60 cursor-not-allowed text-emerald-400 font-bold' : ''}`}
                      placeholder={isAutoCode ? "" : "Kode pelanggan (Unik)"}
                    />

                    <div className="grid gap-2 md:grid-cols-2">
                      <input
                        value={newCustomerPhone}
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                        placeholder="Contoh: 6281234567890"
                        inputMode="numeric"
                      />
                      <input
                        value={newCustomerAddress}
                        onChange={(e) => setNewCustomerAddress(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                        placeholder="Alamat (opsional)"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Informasi order
                </h2>
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Estimasi selesai
                    </label>
                    <div className="custom-datepicker-wrapper mt-1">
                      <DatePicker
                        selected={dueAt}
                        onChange={(date: Date | null) => setDueAt(date)}
                        showTimeSelect
                        locale="id"
                        minDate={new Date()}
                        dateFormat="d MMMM yyyy, HH:mm"
                        timeCaption="Jam"
                        placeholderText="Pilih tanggal & jam"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                        wrapperClassName="w-full"
                      />
                    </div>
                    {dueAt && dueAt <= new Date() && (
                      <p className="mt-1 text-xs text-red-400">
                        Waktu harus di masa depan.
                      </p>
                    )}
                    {dueAt && dueAt > new Date() && (
                      <p className="mt-1 text-xs text-emerald-400">
                        {formatDuration(
                          intervalToDuration({
                            start: new Date(),
                            end: dueAt,
                          }),
                          {
                            locale: id,
                            format: ["days", "hours", "minutes"],
                            delimiter: ", ",
                          },
                        )}{" "}
                        lagi
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Catatan
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={3}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                      placeholder="Contoh: cuci kering, pisahkan pakaian putih."
                    />
                  </div>
                </div>
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100">
                  Layanan
                </h2>
                <div className="flex items-center gap-2">
                  <Link
                    href="/services"
                    className="text-xs font-medium text-slate-400 hover:text-slate-300 hover:underline"
                  >
                    Kelola layanan
                  </Link>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    disabled={services.length === 0}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition-all hover:bg-slate-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah layanan</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-3">
                {services.length === 0 ? (
                  <div className="rounded-lg border border-yellow-600/50 bg-yellow-900/20 p-3 text-xs text-yellow-300">
                    <p className="font-medium">Belum ada layanan tersedia.</p>
                    <p className="mt-1 text-yellow-400/80">
                      Silakan tambahkan layanan terlebih dahulu di halaman{" "}
                      <Link
                        href="/services"
                        className="font-medium underline hover:text-yellow-200"
                      >
                        Manajemen Layanan
                      </Link>
                      .
                    </p>
                  </div>
                ) : items.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Belum ada layanan. Klik &quot;Tambah layanan&quot; untuk
                    menambahkan.
                  </p>
                ) : (
                  items.map((item, index) => (
                    <div
                      key={index}
                      className="grid gap-2 rounded-xl bg-slate-900/80 p-3 ring-1 ring-slate-800 md:grid-cols-[2fr,1fr,1fr,auto]"
                    >
                      <select
                        value={item.service_id}
                        onChange={(e) =>
                          handleChangeItem(index, "service_id", e.target.value)
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                      >
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} (Rp{" "}
                            {Number(s.price_per_unit).toLocaleString("id-ID")} /{" "}
                            {s.unit})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.quantity === 0 ? "" : item.quantity}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9.]/g, "");
                          handleChangeItem(index, "quantity", val);
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                        placeholder="Qty"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={
                          item.unit_price === 0
                            ? ""
                            : item.unit_price.toLocaleString("id-ID")
                        }
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "");
                          handleChangeItem(index, "unit_price", val);
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                        placeholder="Harga"
                      />
                      <div className="flex items-center justify-between gap-2 text-xs md:flex-col md:items-end">
                        <span className="font-medium text-slate-100">
                          Rp{" "}
                          {(Number(item.quantity) * Number(item.unit_price)).toLocaleString(
                            "id-ID",
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(index)}
                          className="group flex h-8 w-8 items-center justify-center rounded-lg text-red-500 transition-all hover:bg-red-500/10 hover:text-red-400 active:scale-95"
                          title="Hapus Item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="flex flex-col gap-4 border-t border-slate-800 pt-4 md:flex-row md:items-start md:justify-between">
              <div className="space-y-2 text-sm text-slate-200">
                <div className="flex items-center justify-between gap-4">
                  <span>Subtotal</span>
                  <span>
                    Rp {totalAmount.toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex flex-col items-end">
                    <span>Diskon</span>
                    {discount > 0 && totalAmount > 0 && (
                      <span className="text-xs text-slate-400">
                        (- Rp{" "}
                        {((totalAmount * discount) / 100).toLocaleString(
                          "id-ID",
                        )}
                        )
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={discount === 0 ? "" : discount}
                      onChange={(e) => {
                        let val = e.target.value.replace(/\D/g, "");
                        if (Number(val) > 100) val = "100";
                        setDiscount(Number(val));
                      }}
                      className="w-20 rounded-lg border border-slate-700 bg-slate-900 pr-7 pl-2 py-1 text-right text-sm outline-none ring-emerald-500/60 focus:ring-2"
                      placeholder="0"
                    />
                    <span className="absolute right-2 top-1.5 text-xs text-slate-400">
                      %
                    </span>
                  </div>
                </div>
                <div className="mt-1 flex items-center justify-between gap-4 border-t border-slate-800 pt-2 text-base font-semibold">
                  <span>Total tagihan</span>
                  <span>
                    Rp {netAmount.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col items-end gap-3">
                {error && (
                  <p className="w-full text-sm text-red-400" role="alert">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-500 px-6 text-sm font-medium text-slate-950 transition-all hover:bg-emerald-400 active:scale-95 disabled:cursor-not-allowed disabled:bg-emerald-700/80 shadow-lg shadow-emerald-500/20"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? "Menyimpan..." : "Simpan order"}</span>
                </button>
              </div>
            </section>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}

