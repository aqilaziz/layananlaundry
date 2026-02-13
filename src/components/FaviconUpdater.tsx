"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

export function FaviconUpdater() {
    useEffect(() => {
        const updateFavicon = async () => {
            // 1. Check local storage or state first to avoid blink (optional)

            // 2. Fetch from DB
            const { data } = await supabase
                .from("store_settings")
                .select("logo_url")
                .limit(1)
                .single();

            if (data?.logo_url) {
                const link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
                if (link) {
                    link.href = data.logo_url;
                } else {
                    const newLink = document.createElement("link");
                    newLink.rel = "icon";
                    newLink.href = data.logo_url;
                    document.head.appendChild(newLink);
                }
            }
        };

        updateFavicon();
    }, []);

    return null;
}
