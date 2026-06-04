import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { playRingtone, getRingtone } from "./ringtone";

export function useReminderScheduler() {
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;

    let checking = false;
    const notifiedCache: Record<string, boolean> = {};

    const checkReminders = async () => {
      if (checking || Notification.permission !== "granted") return;
      checking = true;

      try {
        const now = new Date();
        const { data: meds } = await supabase.from("medicines").select("*").eq("is_active", true);

        if (!meds || meds.length === 0) return;

        const currentHourMin = format(now, "HH:mm");

        for (const med of meds) {
          if (med.times && med.times.includes(currentHourMin)) {
            const cacheKey = `${med.id}_${format(now, "yyyy-MM-dd")}_${currentHourMin}`;
            if (!notifiedCache[cacheKey]) {
              notifiedCache[cacheKey] = true;

              try {
                // Play custom ringtone and show local notification
                playRingtone(getRingtone());

                const notif = new Notification(`Time to take ${med.name}`, {
                  body: `${med.dosage} · ${med.instructions || "It's time for your scheduled reminder."}`,
                  icon: "/icon.png",
                  requireInteraction: true,
                });

                notif.onclick = () => {
                  window.focus();
                  notif.close();
                };
              } catch (e) {
                console.error("Failed to notify", e);
              }
            }
          }
        }
      } catch (err) {
        console.error("Scheduler error", err);
      } finally {
        checking = false;
      }
    };

    // Check once immediately, then every 30 seconds
    const interval = setInterval(checkReminders, 30_000);
    checkReminders();

    return () => clearInterval(interval);
  }, []);
}
