"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Pencil,
  Trash2,
  Plus,
  Search,
  LayoutDashboard,
  Save,
  X
} from "lucide-react";

import { supabase } from "@/lib/supabaseClient";
import type { Customer } from "@/types/laundry";
import { AppLayout } from "@/components/AppLayout";
import { useAlert } from "@/context/AlertContext";

export default function CustomersPage() {
  const router = useRouter();
  const { toast, confirm } = useAlert();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    phone: "",
    address: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isAutoCode, setIsAutoCode] = useState(true);

  const getNextCode = () => {
    if (customers.length === 0) return "PL-001";

    // Find highest numeric code with pattern PL-XXX
    const codes = customers
      .map(c => c.code || "")
      .filter(code => /^PL-\d+$/.test(code))
      .map(code => parseInt(code.replace("PL-", "")));

    if (codes.length === 0) return "PL-001";

    const max = Math.max(...codes);
    return `PL-${String(max + 1).padStart(3, '0')}`;
  };

  const loadCustomers = async () => {
    setLoading(true);
    const { data: rows } = await supabase
      .from("customers")
      .select("*")
      .order("created_at", { ascending: false });

    setCustomers((rows ?? []) as Customer[]);
    setLoading(false);
    setSelectedIds([]);
  };

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        router.replace("/login");
        return;
      }
      void loadCustomers();
    };
    void init();
  }, [router]);

  const handlePhoneChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setFormData({ ...formData, phone: "" });
      return;
    }

    let normalized = digits;
    if (normalized.startsWith("0")) {
      normalized = "62" + normalized.slice(1);
    } else if (!normalized.startsWith("62")) {
      normalized = "62" + normalized;
    }

    setFormData({ ...formData, phone: normalized });
  };

  const handleEdit = (customer: Customer) => {
    setEditingId(customer.id);
    setFormData({
      name: customer.name,
      code: customer.code || "",
      phone: customer.phone || "",
      address: customer.address || "",
    });
    setIsAutoCode(false); // Manual mode when editing
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      name: "",
      code: "",
      phone: "",
      address: "",
    });
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim()) {
      setError("Nama pelanggan wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      let finalCode = formData.code.trim().toUpperCase() || null;

      if (!editingId && isAutoCode) {
        finalCode = getNextCode();
      }

      // Check duplicate code (only if manually entered or we want to be safe)
      if (finalCode) {
        const isDuplicate = customers.some(c =>
          c.id !== editingId && c.code?.toUpperCase() === finalCode?.toUpperCase()
        );
        if (isDuplicate) {
          setError(`Kode pelanggan "${finalCode}" sudah digunakan.`);
          setSaving(false);
          return;
        }
      }

      const payload = {
        name: formData.name.trim(),
        code: finalCode,
        phone: formData.phone.trim() || null,
        address: formData.address.trim() || null,
      };

      if (editingId) {
        const { error: updateError } = await supabase
          .from("customers")
          .update(payload)
          .eq("id", editingId);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("customers")
          .insert(payload);
        if (insertError) throw insertError;
      }

      await loadCustomers();
      handleCancel();
      toast({
        title: "Berhasil",
        message: `Data pelanggan berhasil ${editingId ? "diperbarui" : "disimpan"}.`,
        type: "success",
      });
    } catch (err: any) {
      setError(err.message ?? "Terjadi kesalahan saat menyimpan pelanggan.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Pelanggan?",
      message: "Yakin ingin menghapus pelanggan ini? Order yang terkait tidak akan terhapus.",
      type: "warning",
      confirmLabel: "Hapus",
      cancelLabel: "Batal"
    });

    if (!ok) return;

    const { error } = await supabase.from("customers").delete().eq("id", id);
    if (!error) {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      setSelectedIds((prev) => prev.filter((i) => i !== id));
      toast({
        message: "Pelanggan berhasil dihapus.",
        type: "success"
      });
    } else {
      toast({
        title: "Gagal",
        message: "Gagal menghapus pelanggan.",
        type: "error"
      });
    }
  };

  const filteredCustomers = customers.filter((c) => {
    const query = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(query) ||
      c.code?.toLowerCase().includes(query) ||
      c.phone?.toLowerCase().includes(query) ||
      c.address?.toLowerCase().includes(query)
    );
  });

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (filteredCustomers.length > 0 && selectedIds.length === filteredCustomers.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredCustomers.map(c => c.id));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;

    const ok = await confirm({
      title: "Hapus Terpilih?",
      message: `Yakin ingin menghapus ${selectedIds.length} pelanggan yang dipilih? Order yang terkait tidak akan terhapus.`,
      type: "warning",
      confirmLabel: "Hapus Semua",
    });

    if (!ok) return;

    setSaving(true);
    const { error } = await supabase
      .from("customers")
      .delete()
      .in("id", selectedIds);

    if (error) {
      toast({
        title: "Gagal",
        message: "Gagal menghapus beberapa pelanggan.",
        type: "error"
      });
      console.error(error);
    } else {
      toast({
        message: `${selectedIds.length} pelanggan berhasil dihapus.`,
        type: "success"
      });
      await loadCustomers();
    }
    setSaving(false);
  };

  if (loading && customers.length === 0) {
    return (
      <AppLayout>
        <div className="flex min-h-screen items-center justify-center">
          <p>Memuat data...</p>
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
                Manajemen Pelanggan
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Kelola data pelanggan laundry.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="text-xs font-medium text-slate-300 hover:underline"
              >
                &larr; Dashboard
              </Link>
              <button
                type="button"
                onClick={() => {
                  handleCancel();
                  setShowForm(true);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-sm font-medium text-slate-950 transition-all hover:bg-emerald-400 active:scale-95 shadow-lg shadow-emerald-500/20"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah pelanggan</span>
              </button>
            </div>
          </header>

          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl bg-slate-900/70 p-6 ring-1 ring-slate-800"
            >
              <h2 className="text-sm font-semibold text-slate-100">
                {editingId ? "Edit Pelanggan" : "Tambah Pelanggan Baru"}
              </h2>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Nama pelanggan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                    placeholder="Nama lengkap"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-slate-300">
                      Kode Pelanggan
                    </label>
                    {!editingId && (
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isAutoCode}
                          onChange={(e) => setIsAutoCode(e.target.checked)}
                          className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500 w-3 h-3"
                        />
                        <span className="text-[10px] text-slate-400">Otomatis</span>
                      </label>
                    )}
                  </div>
                  <input
                    type="text"
                    value={isAutoCode && !editingId ? getNextCode() : formData.code}
                    readOnly={isAutoCode && !editingId}
                    onChange={(e) =>
                      setFormData({ ...formData, code: e.target.value })
                    }
                    className={`mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2 ${isAutoCode && !editingId ? 'opacity-60 cursor-not-allowed text-emerald-400 font-bold' : ''}`}
                    placeholder={isAutoCode && !editingId ? "" : "Contoh: PL001 (Unik)"}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    No. HP
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                    placeholder="Contoh: 6281234567890"
                    inputMode="numeric"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Alamat
                  </label>
                  <textarea
                    value={formData.address}
                    onChange={(e) =>
                      setFormData({ ...formData, address: e.target.value })
                    }
                    rows={3}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                    placeholder="Alamat lengkap..."
                  />
                </div>
              </div>

              {error && (
                <p className="text-sm text-red-400" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-sm font-medium text-slate-950 transition-all hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-700/80 active:scale-95"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? "Menyimpan..." : editingId ? "Update" : "Simpan"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-700 px-4 text-sm font-medium text-slate-200 transition-all hover:bg-slate-800 active:scale-95"
                >
                  <X className="h-4 w-4" />
                  <span>Batal</span>
                </button>
              </div>
            </form>
          )}

          <section>
            <div className="mb-4 flex items-center gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari pelanggan (nama, kode, HP, alamat)..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pl-10 pr-3 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                />
              </div>
              {selectedIds.length > 0 && (
                <button
                  onClick={handleBulkDelete}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 ring-1 ring-red-500/20 hover:bg-red-500/20 disabled:opacity-50"
                >
                  Hapus ({selectedIds.length})
                </button>
              )}
            </div>

            <div className="overflow-hidden rounded-xl bg-slate-900/70 ring-1 ring-slate-800">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-900/80 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-2 w-10">
                      <input
                        type="checkbox"
                        checked={filteredCustomers.length > 0 && selectedIds.length === filteredCustomers.length}
                        onChange={handleToggleSelectAll}
                        className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                      />
                    </th>
                    <th className="px-4 py-2">Kode</th>
                    <th className="px-4 py-2">Nama</th>
                    <th className="px-4 py-2">No. HP</th>
                    <th className="px-4 py-2">Alamat</th>
                    <th className="px-4 py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-6 text-center text-sm text-slate-400"
                      >
                        {searchQuery
                          ? "Tidak ada pelanggan yang cocok."
                          : "Belum ada pelanggan. Klik &quot;Tambah pelanggan&quot; untuk menambahkan."}
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((customer) => (
                      <tr
                        key={customer.id}
                        className={`border-t border-slate-800/80 transition-colors ${selectedIds.includes(customer.id) ? 'bg-emerald-500/5' : 'hover:bg-slate-900/80'}`}
                      >
                        <td className="px-4 py-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(customer.id)}
                            onChange={() => handleToggleSelect(customer.id)}
                            className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <span className="text-xs font-mono font-bold text-emerald-400">
                            {customer.code || "-"}
                          </span>
                        </td>
                        <td className="px-4 py-2">
                          <div className="font-medium text-slate-100">
                            {customer.name}
                          </div>
                        </td>
                        <td className="px-4 py-2 text-sm text-slate-300">
                          {customer.phone || "-"}
                        </td>
                        <td className="px-4 py-2 text-sm text-slate-300">
                          {customer.address || "-"}
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(customer)}
                              className="group flex h-8 w-8 items-center justify-center rounded-lg text-emerald-400 transition-all hover:bg-emerald-500/10 hover:text-emerald-300 active:scale-95"
                              title="Edit Pelanggan"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(customer.id)}
                              className="group flex h-8 w-8 items-center justify-center rounded-lg text-red-400 transition-all hover:bg-red-500/10 hover:text-red-300 active:scale-95"
                              title="Hapus Pelanggan"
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
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
