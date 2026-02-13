"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import type { StoreSettings } from "@/types/laundry";
import { AppLayout } from "@/components/AppLayout";
import { useAlert } from "@/context/AlertContext";

export default function SettingsPage() {
    const router = useRouter();
    const { toast } = useAlert();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [settings, setSettings] = useState<StoreSettings | null>(null);
    const [formData, setFormData] = useState({
        store_name: "",
        store_address: "",
        store_phone: "",
        user_name: "", // Add user_name
        logo_url: "", // Add logo_url
    });
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const load = async () => {
            const { data: user } = await supabase.auth.getUser();

            if (!user.user) {
                router.replace("/login");
                return;
            }

            // Fetch Store Settings
            const { data, error } = await supabase
                .from("store_settings")
                .select("*")
                .limit(1)
                .single();

            if (error && error.code !== "PGRST116") {
                console.error(error);
            }

            let storeData = data;
            if (!storeData) {
                // Create default if not exists
                const { data: newData } = await supabase
                    .from("store_settings")
                    .insert({
                        store_name: "Nama Toko Laundry",
                        store_address: "Alamat Toko",
                        store_phone: "08xx-xxxx-xxxx"
                    })
                    .select()
                    .single();
                storeData = newData;
            }

            setSettings(storeData);
            setFormData({
                store_name: storeData?.store_name || "",
                store_address: storeData?.store_address || "",
                store_phone: storeData?.store_phone || "",
                user_name: user.user.user_metadata?.full_name || "", // Load user name
                logo_url: storeData?.logo_url || "",
            });

            setLoading(false);
        };

        void load();
    }, [router]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        // 1. Update Store Settings
        const { error: updateError } = await supabase
            .from("store_settings")
            .update({
                store_name: formData.store_name,
                store_address: formData.store_address,
                store_phone: formData.store_phone,
                logo_url: formData.logo_url || null,
            })
            .eq("id", settings?.id);

        // 2. Update User Profile
        const { error: userError } = await supabase.auth.updateUser({
            data: { full_name: formData.user_name }
        });

        if (updateError || userError) {
            toast({
                title: "Gagal",
                message: "Gagal menyimpan pengaturan.",
                type: "error"
            });
            if (userError) console.error(userError);
        } else {
            toast({
                title: "Berhasil",
                message: "Pengaturan & Profil berhasil disimpan.",
                type: "success"
            });
        }
        setSaving(false);
    };

    if (loading) {
        return (
            <AppLayout>
                <div className="flex min-h-screen items-center justify-center text-slate-400">
                    Memuat pengaturan...
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout>
            <div className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
                <div className="mx-auto w-full max-w-2xl space-y-6">
                    <header>
                        <h1 className="text-2xl font-semibold tracking-tight">Pengaturan Toko</h1>
                        <p className="mt-1 text-sm text-slate-300">
                            Update informasi toko yang akan tampil di nota.
                        </p>
                    </header>

                    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-slate-900/70 p-6 ring-1 ring-slate-800">
                        {/* Logo Upload */}
                        <div>
                            <label className="block text-xs font-medium text-slate-300 mb-1">
                                Logo Toko
                            </label>
                            <div className="flex items-center gap-4">
                                {formData.logo_url && (
                                    <div className="relative h-16 w-16 overflow-hidden rounded-lg border border-slate-700 bg-white p-1">
                                        <img src={formData.logo_url} alt="Logo Preview" className="h-full w-full object-contain" />
                                    </div>
                                )}
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        setSaving(true);

                                        // Upload
                                        const fileExt = file.name.split('.').pop();
                                        const fileName = `${Date.now()}.${fileExt}`;
                                        const { error: uploadError } = await supabase.storage
                                            .from('logos')
                                            .upload(fileName, file);

                                        if (uploadError) {
                                            toast({
                                                title: "Gagal Upload",
                                                message: uploadError.message,
                                                type: "error"
                                            });
                                            setSaving(false);
                                            return;
                                        }

                                        const { data: { publicUrl } } = supabase.storage
                                            .from('logos')
                                            .getPublicUrl(fileName);

                                        setFormData(prev => ({ ...prev, logo_url: publicUrl }));
                                        setSaving(false);
                                    }}
                                    className="text-sm text-slate-400 file:mr-4 file:rounded-full file:border-0 file:bg-slate-800 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-emerald-400 hover:file:bg-slate-700"
                                />
                            </div>
                            <p className="mt-1 text-xs text-slate-500">Upload logo (PNG/JPG). Pastikan bucket 'logos' sudah dibuat public.</p>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-300 mb-1">
                                Nama Toko
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.store_name}
                                onChange={(e) => setFormData({ ...formData, store_name: e.target.value })}
                                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/60 focus:ring-2"
                                placeholder="ZAI LAUNDRY"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-300 mb-1">
                                Alamat Lengkap
                            </label>
                            <textarea
                                required
                                rows={3}
                                value={formData.store_address}
                                onChange={(e) => setFormData({ ...formData, store_address: e.target.value })}
                                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/60 focus:ring-2"
                                placeholder="Jl. Merdeka No. 45, Jakarta Pusat"
                            />
                        </div>

                        <div>
                            <div>
                                <label className="block text-xs font-medium text-slate-300 mb-1">
                                    Nomor Telepon / WhatsApp
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.store_phone}
                                    onChange={(e) => setFormData({ ...formData, store_phone: e.target.value })}
                                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/60 focus:ring-2"
                                    placeholder="0812-3456-7890"
                                />
                            </div>

                            <div className="pt-4 border-t border-slate-700">
                                <h2 className="text-lg font-semibold text-slate-100 mb-3">Profil Petugas</h2>
                                <div>
                                    <label className="block text-xs font-medium text-slate-300 mb-1">
                                        Nama Lengkap (Tampil di Nota)
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.user_name}
                                        onChange={(e) => setFormData({ ...formData, user_name: e.target.value })}
                                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none ring-emerald-500/60 focus:ring-2"
                                        placeholder="Nama Anda"
                                    />
                                    <p className="mt-1 text-xs text-slate-400">
                                        Nama ini akan muncul sebagai "Petugas" di struk/nota.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {error && <p className="text-sm text-red-400">{error}</p>}

                        <div className="flex items-center gap-3 pt-4">
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                            >
                                {saving ? "Menyimpan..." : "Simpan Pengaturan"}
                            </button>
                            <Link href="/dashboard" className="text-sm text-slate-400 hover:text-slate-200">
                                Batal
                            </Link>
                        </div>
                    </form>
                </div>
            </div>
        </AppLayout>
    );
}
