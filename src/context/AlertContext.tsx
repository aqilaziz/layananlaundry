"use client";

import React, { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, XCircle, X } from "lucide-react";

type AlertType = "success" | "error" | "warning" | "info";

interface AlertOptions {
    title?: string;
    message: string;
    type?: AlertType;
    duration?: number;
}

interface ConfirmOptions {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    type?: AlertType;
}

interface AlertContextType {
    toast: (options: AlertOptions) => void;
    confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const useAlert = () => {
    const context = useContext(AlertContext);
    if (!context) throw new Error("useAlert must be used within AlertProvider");
    return context;
};

export const AlertProvider = ({ children }: { children: ReactNode }) => {
    const [toasts, setToasts] = useState<(AlertOptions & { id: string })[]>([]);
    const [confirmData, setConfirmData] = useState<(ConfirmOptions & { resolve: (val: boolean) => void }) | null>(null);

    const toast = useCallback(({ message, title, type = "info", duration = 3000 }: AlertOptions) => {
        const id = Math.random().toString(36).substring(2, 9);
        setToasts((prev) => [...prev, { id, message, title, type, duration }]);
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, duration);
    }, []);

    const confirm = useCallback((options: ConfirmOptions) => {
        return new Promise<boolean>((resolve) => {
            setConfirmData({ ...options, resolve });
        });
    }, []);

    const handleConfirm = (value: boolean) => {
        if (confirmData) {
            confirmData.resolve(value);
            setConfirmData(null);
        }
    };

    return (
        <AlertContext.Provider value={{ toast, confirm }}>
            {children}

            {/* Toasts Container */}
            <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
                <AnimatePresence>
                    {toasts.map((t) => (
                        <motion.div
                            key={t.id}
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: -20 }}
                            className={`pointer-events-auto flex min-w-[300px] max-w-md items-start gap-3 rounded-xl border p-4 shadow-2xl backdrop-blur-md ${t.type === "success" ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" :
                                    t.type === "error" ? "bg-red-500/10 border-red-500/20 text-red-400" :
                                        t.type === "warning" ? "bg-amber-500/10 border-amber-500/20 text-amber-400" :
                                            "bg-blue-500/10 border-blue-500/20 text-blue-400"
                                }`}
                        >
                            {t.type === "success" && <CheckCircle2 className="h-5 w-5 shrink-0" />}
                            {t.type === "error" && <XCircle className="h-5 w-5 shrink-0" />}
                            {t.type === "warning" && <AlertCircle className="h-5 w-5 shrink-0" />}
                            {t.type === "info" && <Info className="h-5 w-5 shrink-0" />}

                            <div className="flex-1">
                                {t.title && <h4 className="text-sm font-bold mb-1">{t.title}</h4>}
                                <p className="text-xs leading-relaxed opacity-90">{t.message}</p>
                            </div>
                            <button onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))} className="opacity-50 hover:opacity-100 transition-opacity">
                                <X className="h-4 w-4" />
                            </button>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            {/* Confirm Modal */}
            <AnimatePresence>
                {confirmData && (
                    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => handleConfirm(false)}
                            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="relative w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl ring-1 ring-slate-800"
                        >
                            <div className="flex flex-col items-center text-center">
                                <div className={`mb-4 rounded-full p-3 ${confirmData.type === "error" ? "bg-red-500/10 text-red-500" :
                                        confirmData.type === "warning" ? "bg-amber-500/10 text-amber-500" :
                                            confirmData.type === "success" ? "bg-emerald-500/10 text-emerald-500" :
                                                "bg-blue-500/10 text-blue-500"
                                    }`}>
                                    {confirmData.type === "error" && <XCircle className="h-8 w-8" />}
                                    {confirmData.type === "warning" && <AlertCircle className="h-8 w-8" />}
                                    {confirmData.type === "success" && <CheckCircle2 className="h-8 w-8" />}
                                    {(confirmData.type === "info" || !confirmData.type) && <Info className="h-8 w-8" />}
                                </div>

                                <h3 className="text-lg font-bold text-slate-100">{confirmData.title}</h3>
                                <p className="mt-2 text-sm text-slate-400">{confirmData.message}</p>

                                <div className="mt-8 flex w-full gap-3">
                                    <button
                                        onClick={() => handleConfirm(false)}
                                        className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-700"
                                    >
                                        {confirmData.cancelLabel || "Batal"}
                                    </button>
                                    <button
                                        onClick={() => handleConfirm(true)}
                                        className={`flex-1 rounded-xl px-4 py-2 text-sm font-bold text-slate-950 transition-all hover:scale-[1.02] active:scale-[0.98] ${confirmData.type === "error" ? "bg-red-500 active:bg-red-600" :
                                                confirmData.type === "warning" ? "bg-amber-500 active:bg-amber-600" :
                                                    "bg-emerald-500 active:bg-emerald-600"
                                            }`}
                                    >
                                        {confirmData.confirmLabel || "Ya, Lanjutkan"}
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </AlertContext.Provider>
    );
};
