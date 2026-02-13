"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabaseClient";
import type { Service } from "@/types/laundry";
import { AppLayout } from "@/components/AppLayout";
import { useAlert } from "@/context/AlertContext";
import { Pencil, Trash2, Plus, Save, X } from "lucide-react";

export default function ServicesPage() {
  const router = useRouter();
  const { toast, confirm } = useAlert();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    unit: "kg",
    price_per_unit: "",
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        router.replace("/login");
        return;
      }

      const { data: rows } = await supabase
        .from("services")
        .select("*")
        .order("name");

      setServices((rows ?? []) as Service[]);
      setLoading(false);
    };

    void load();
  }, [router]);

  const handleEdit = (service: Service) => {
    setEditingId(service.id);
    setFormData({
      name: service.name,
      description: service.description || "",
      unit: service.unit,
      price_per_unit: service.price_per_unit.toString(),
      is_active: service.is_active,
    });
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      name: "",
      description: "",
      unit: "kg",
      price_per_unit: "",
      is_active: true,
    });
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim()) {
      setError("Nama layanan wajib diisi.");
      return;
    }
    if (!formData.price_per_unit || Number(formData.price_per_unit) <= 0) {
      setError("Harga per unit harus lebih dari 0.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        unit: formData.unit,
        price_per_unit: Number(formData.price_per_unit),
        is_active: formData.is_active,
      };

      if (editingId) {
        const { error: updateError } = await supabase
          .from("services")
          .update(payload)
          .eq("id", editingId);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("services")
          .insert(payload);

        if (insertError) throw insertError;
      }

      // Reload data
      const { data: rows } = await supabase
        .from("services")
        .select("*")
        .order("name");

      setServices((rows ?? []) as Service[]);
      handleCancel();
      toast({
        title: "Berhasil",
        message: `Layanan laundry berhasil ${editingId ? "diperbarui" : "ditambahkan"}.`,
        type: "success"
      });
    } catch (err: any) {
      setError(err.message ?? "Terjadi kesalahan saat menyimpan layanan.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("services")
      .update({ is_active: !currentStatus })
      .eq("id", id);

    if (!error) {
      setServices((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, is_active: !currentStatus } : s,
        ),
      );
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Layanan?",
      message: "Yakin ingin menghapus layanan ini permanen?",
      type: "warning",
      confirmLabel: "Hapus"
    });

    if (!ok) return;

    const { error } = await supabase.from("services").delete().eq("id", id);

    if (!error) {
      setServices((prev) => prev.filter((s) => s.id !== id));
      toast({
        message: "Layanan berhasil dihapus.",
        type: "success"
      });
    } else {
      toast({
        title: "Gagal",
        message: "Gagal menghapus layanan.",
        type: "error"
      });
    }
  };

  if (loading) {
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
                Manajemen Layanan
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Kelola layanan laundry yang tersedia.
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
                <span>Tambah layanan</span>
              </button>
            </div>
          </header>

          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl bg-slate-900/70 p-6 ring-1 ring-slate-800"
            >
              <h2 className="text-sm font-semibold text-slate-100">
                {editingId ? "Edit Layanan" : "Tambah Layanan Baru"}
              </h2>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Nama layanan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                    placeholder="Contoh: Cuci Kering"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Unit *
                  </label>
                  <select
                    value={formData.unit}
                    onChange={(e) =>
                      setFormData({ ...formData, unit: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                  >
                    <option value="kg">kg</option>
                    <option value="piece">piece</option>
                    <option value="set">set</option>
                    <option value="meter">meter</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Harga per unit *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={
                      formData.price_per_unit
                        ? Number(formData.price_per_unit).toLocaleString("id-ID")
                        : ""
                    }
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      setFormData({ ...formData, price_per_unit: val });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                    placeholder="0"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={formData.is_active}
                    onChange={(e) =>
                      setFormData({ ...formData, is_active: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-emerald-500"
                  />
                  <label
                    htmlFor="is_active"
                    className="text-xs font-medium text-slate-300"
                  >
                    Aktif (tampilkan di form order)
                  </label>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Deskripsi (opsional)
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    rows={2}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none ring-emerald-500/60 focus:ring-2"
                    placeholder="Deskripsi layanan..."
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
            <div className="overflow-hidden rounded-xl bg-slate-900/70 ring-1 ring-slate-800">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-900/80 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-2">Nama</th>
                    <th className="px-4 py-2">Unit</th>
                    <th className="px-4 py-2 text-right">Harga</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {services.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-sm text-slate-400"
                      >
                        Belum ada layanan. Klik &quot;Tambah layanan&quot; untuk
                        menambahkan.
                      </td>
                    </tr>
                  ) : (
                    services.map((service) => (
                      <tr
                        key={service.id}
                        className="border-t border-slate-800/80 hover:bg-slate-900/80"
                      >
                        <td className="px-4 py-2">
                          <div className="font-medium text-slate-100">
                            {service.name}
                          </div>
                          {service.description && (
                            <div className="text-xs text-slate-400">
                              {service.description}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2 text-sm text-slate-300">
                          {service.unit}
                        </td>
                        <td className="px-4 py-2 text-right text-sm text-slate-100">
                          Rp {Number(service.price_per_unit).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleActive(service.id, service.is_active)
                            }
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${service.is_active
                              ? "bg-emerald-900/50 text-emerald-300"
                              : "bg-slate-800 text-slate-400"
                              }`}
                          >
                            {service.is_active ? "Aktif" : "Nonaktif"}
                          </button>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(service)}
                              className="group flex h-8 w-8 items-center justify-center rounded-lg text-emerald-400 transition-all hover:bg-emerald-500/10 hover:text-emerald-300 active:scale-95"
                              title="Edit Layanan"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(service.id)}
                              className="group flex h-8 w-8 items-center justify-center rounded-lg text-red-400 transition-all hover:bg-red-500/10 hover:text-red-300 active:scale-95"
                              title="Hapus Layanan"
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
