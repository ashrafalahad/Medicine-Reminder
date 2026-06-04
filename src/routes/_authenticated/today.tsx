import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  Plus,
  ScanLine,
  Check,
  X,
  ChevronRight,
  Flame,
  Clock,
  Sparkles,
  TrendingUp,
  Watch,
} from "lucide-react";
import { format, subDays, startOfDay } from "date-fns";
import { toast } from "sonner";
import { DisclaimerCard } from "@/components/DisclaimerCard";
import { useMemo, useState, useEffect } from "react";

import { to12hParts, to12h } from "@/lib/time";
import { iconForForm, DEFAULT_PILL_COLOR } from "@/lib/medForm";
import { motion, AnimatePresence } from "motion/react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/_authenticated/today")({ component: Today });

type Medicine = {
  id: string;
  name: string;
  dosage: string;
  times: string[];
  instructions: string | null;
  drug_key: string | null;
  form: string | null;
  pill_color: string | null;
  created_at: string;
};
type Log = { medicine_id: string; scheduled_for: string; status: string };
type Dose = {
  medicine: Medicine;
  time: string;
  scheduled_for: string;
  status?: "taken" | "skipped" | "missed";
};
type DoseGroup = { time: string; doses: Dose[] };

function Today() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");
  const now = new Date();

  const { data: meds } = useQuery({
    queryKey: ["medicines"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("medicines")
        .select("*")
        .eq("is_active", true)
        .order("created_at");
      if (error) throw error;
      return data as unknown as Medicine[];
    },
  });

  const { data: logs } = useQuery({
    queryKey: ["logs", today],
    queryFn: async () => {
      const start = new Date(today + "T00:00:00").toISOString();
      const end = new Date(today + "T23:59:59").toISOString();
      const { data, error } = await supabase
        .from("adherence_logs")
        .select("medicine_id,scheduled_for,status")
        .gte("scheduled_for", start)
        .lte("scheduled_for", end);
      if (error) throw error;
      return data as Log[];
    },
  });

  const { data: weekLogs } = useQuery({
    queryKey: ["week-logs"],
    queryFn: async () => {
      const from = subDays(startOfDay(new Date()), 6).toISOString();
      const { data, error } = await supabase
        .from("adherence_logs")
        .select("scheduled_for,status")
        .gte("scheduled_for", from);
      if (error) throw error;
      return data as { scheduled_for: string; status: string }[];
    },
  });

  useEffect(() => {
    if (!user) return;

    // Replace polling cache with realtime WebSocket connection
    const channel = supabase
      .channel("schema-db-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "adherence_logs", filter: `user_id=eq.${user.id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["logs", today] });
          qc.invalidateQueries({ queryKey: ["week-logs"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "medicines", filter: `user_id=eq.${user.id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["medicines"] });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, qc, today]);

  const logDose = useMutation({
    mutationFn: async (v: {
      medicine_id: string;
      scheduled_for: string;
      status: "taken" | "skipped" | "unlogged";
      name: string;
      taken_at_override?: string | null;
    }) => {
      if (!user) throw new Error("Not signed in");

      if (v.status === "unlogged") {
        const { error: opError } = await supabase
          .from("adherence_logs")
          .delete()
          .eq("user_id", user.id)
          .eq("medicine_id", v.medicine_id)
          .eq("scheduled_for", v.scheduled_for);
        if (opError) throw opError;
        return v;
      }

      const { data: existing } = await supabase
        .from("adherence_logs")
        .select("id")
        .eq("user_id", user.id)
        .eq("medicine_id", v.medicine_id)
        .eq("scheduled_for", v.scheduled_for)
        .maybeSingle();

      const payload = {
        medicine_id: v.medicine_id,
        scheduled_for: v.scheduled_for,
        status: v.status,
        user_id: user.id,
        // if taken_at_override is provided, use it. Else if "taken", use current time (now).
        taken_at: v.status === "taken" ? v.taken_at_override || new Date().toISOString() : null,
      };

      let opError;
      if (existing) {
        const { error } = await supabase
          .from("adherence_logs")
          .update(payload)
          .eq("id", existing.id);
        opError = error;
      } else {
        const { error } = await supabase.from("adherence_logs").insert([payload]);
        opError = error;
      }

      if (opError) throw opError;
      return v;
    },
    onSuccess: (v) => {
      if (v.status !== "unlogged") {
        toast.success(v.status === "taken" ? "Logged ✓" : "Skipped", {
          description: v.name,
          action: {
            label: "Undo",
            onClick: () => {
              logDose.mutate({
                medicine_id: v.medicine_id,
                scheduled_for: v.scheduled_for,
                status: "unlogged",
                name: v.name,
              });
            },
          },
        });
      }
      qc.invalidateQueries({ queryKey: ["logs", today] });
      qc.invalidateQueries({ queryKey: ["week-logs"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Build flat doses then group by time
  const doses: Dose[] = (meds ?? [])
    .flatMap((m) =>
      m.times.map((t) => {
        const scheduled_for = new Date(`${today}T${t}:00`).toISOString();
        const scheduledTime = new Date(scheduled_for).getTime();
        const createdTime = new Date(m.created_at).getTime();

        // Let the dose show up even if it was scheduled earlier today before creation
        // It will either show up as missed or they can retroactively log it.
        const log = logs?.find((l) => l.medicine_id === m.id && l.scheduled_for === scheduled_for);

        let status = log?.status as "taken" | "skipped" | "missed" | undefined;
        // Auto-Skip Feature: If not taken/skipped > 2h past scheduled, mark missed
        if (!status && now.getTime() > scheduledTime + 2 * 60 * 60 * 1000) {
          status = "missed";
        }

        return {
          medicine: m,
          time: t,
          scheduled_for,
          status,
        };
      }),
    )
    .filter(Boolean) as Dose[];
  doses.sort((a, b) => a.time.localeCompare(b.time));

  const groups: DoseGroup[] = useMemo(() => {
    const map = new Map<string, Dose[]>();
    for (const d of doses) {
      if (!map.has(d.time)) map.set(d.time, []);
      map.get(d.time)!.push(d);
    }
    return Array.from(map.entries()).map(([time, doses]) => ({ time, doses }));
  }, [doses]);

  const total = doses.length;
  const takenCount = doses.filter((d) => d.status === "taken").length;
  const progress = total ? Math.round((takenCount / total) * 100) : 0;

  const displayGroups = groups;

  // Next group = first group with any unlogged dose
  const nextGroup = groups.find((g) => g.doses.some((d) => !d.status));

  const [skipConfirm, setSkipConfirm] = useState<{
    type: "single" | "group";
    payload: Dose | DoseGroup;
  } | null>(null);

  function logGroup(
    g: DoseGroup,
    status: "taken" | "skipped" | "missed",
    timeMode?: "on_time" | "now",
  ) {
    const pending = g.doses.filter((d) => !d.status);
    if (!pending.length) return;
    pending.forEach((d) => {
      let override = undefined;
      if (status === "taken" && timeMode === "on_time") override = d.scheduled_for;
      if (status === "taken" && timeMode === "now") override = new Date().toISOString();

      logDose.mutate({
        medicine_id: d.medicine.id,
        scheduled_for: d.scheduled_for,
        status,
        name: d.medicine.name,
        taken_at_override: override,
      });
    });
  }

  const weekStats = useMemo(() => {
    const map = new Map<string, { taken: number; total: number }>();
    const baseDate = new Date(today);
    for (let i = 6; i >= 0; i--) {
      const k = format(subDays(baseDate, i), "yyyy-MM-dd");
      map.set(k, { taken: 0, total: 0 });
    }
    weekLogs?.forEach((l) => {
      const k = format(new Date(l.scheduled_for), "yyyy-MM-dd");
      const cur = map.get(k);
      if (!cur) return;
      cur.total++;
      if (l.status === "taken") cur.taken++;
    });
    const days = Array.from(map.entries());
    let streak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      const d = days[i][1];
      if (d.total > 0 && d.taken === d.total) streak++;
      else if (d.total > 0) break;
    }
    const totalTaken = days.reduce((s, [, v]) => s + v.taken, 0);
    const totalAll = days.reduce((s, [, v]) => s + v.total, 0);
    const rate = totalAll ? Math.round((totalTaken / totalAll) * 100) : 0;
    return { days, streak, rate, totalTaken };
  }, [weekLogs, today]);

  const greet =
    now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="px-5 pt-7 pb-2">
      <header className="mb-5 flex justify-between items-start">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
            {format(now, "EEEE, MMMM d")}
          </p>
          <h1 className="text-3xl font-bold mt-1 font-display">{greet} 👋</h1>
        </div>
      </header>

      {/* Bento dashboard */}
      <motion.div
        className="grid grid-cols-4 gap-2.5 mb-5"
        initial="hidden"
        animate="show"
        variants={{
          hidden: { opacity: 0 },
          show: { opacity: 1, transition: { staggerChildren: 0.04 } },
        }}
      >
        <motion.div
          variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
          className="col-span-4 rounded-3xl p-5 text-white relative overflow-hidden"
          style={{ background: "var(--gradient-sunrise)", boxShadow: "var(--shadow-lift)" }}
        >
          <div className="absolute -right-8 -top-8 size-40 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -right-12 -bottom-12 size-32 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider opacity-90 font-semibold">
              <Sparkles className="size-3.5" />
              {nextGroup
                ? `Next dose · ${nextGroup.doses.length} med${nextGroup.doses.length > 1 ? "s" : ""}`
                : total === 0
                  ? "Welcome"
                  : "All done!"}
            </div>
            {nextGroup ? (
              <>
                <NextTime time={nextGroup.time} />
                <div className="mt-3 space-y-1.5 max-h-[7.5rem] overflow-y-auto pr-1 -mr-1">
                  {nextGroup.doses.length > 2 && (
                    <p className="text-[10px] uppercase tracking-wider opacity-80 font-semibold pb-0.5">
                      {nextGroup.doses.length} meds · scroll for more
                    </p>
                  )}
                  {nextGroup.doses.map((d, idx) => {
                    const Ic = iconForForm(d.medicine.form);
                    const color = d.medicine.pill_color ?? DEFAULT_PILL_COLOR;
                    return (
                      <Link
                        key={`${d.medicine.id}-${idx}`}
                        to="/medicine/$id"
                        params={{ id: d.medicine.id }}
                        className="flex items-center gap-2.5 rounded-xl bg-white/15 backdrop-blur px-3 py-2 active:scale-[0.99]"
                      >
                        <div
                          className="size-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: color }}
                        >
                          <Ic className="size-4 text-white" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-sm truncate">{d.medicine.name}</p>
                          <p className="text-[11px] opacity-90 truncate">{d.medicine.dosage}</p>
                        </div>
                        {d.status === "taken" && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/30">
                            ✓
                          </span>
                        )}
                        {d.status === "skipped" && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20">
                            SKIP
                          </span>
                        )}
                        {d.status === "missed" && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-destructive/20 text-white">
                            MISSED
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
                <div className="flex gap-2 mt-4">
                  {(() => {
                    const firstPending = nextGroup.doses.find((d) => !d.status);
                    if (!firstPending) return null;

                    const activeTimeMs =
                      new Date(firstPending.scheduled_for).getTime() - 60 * 60 * 1000;
                    const canTake = now.getTime() >= activeTimeMs;

                    if (!canTake) {
                      const diffMins = (activeTimeMs - now.getTime()) / 60000;
                      let inStr = "";
                      if (diffMins < 60) inStr = `${Math.round(diffMins)} min`;
                      else {
                        const hrs = Math.floor(diffMins / 60);
                        const mins = Math.round(diffMins % 60);
                        inStr = mins ? `${hrs}h ${mins}m` : `${hrs}h`;
                      }
                      return (
                        <div className="flex-1 h-11 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center text-sm font-medium text-white/80">
                          <Clock className="size-3.5 mr-2 opacity-70" />
                          Active in {inStr}
                        </div>
                      );
                    }

                    return (
                      <>
                        <button
                          onClick={() => logGroup(nextGroup, "taken", "now")}
                          className="flex-1 h-11 rounded-xl bg-white text-neutral-900 text-sm font-bold flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer hover:bg-white/90"
                        >
                          <Check className="size-4" /> Took{" "}
                          {nextGroup.doses.filter((d) => !d.status).length > 1 ? "all" : "it"}
                        </button>
                        <button
                          onClick={() => setSkipConfirm({ type: "group", payload: nextGroup })}
                          className="px-4 h-11 rounded-xl bg-white/20 text-white text-sm font-semibold backdrop-blur transition-transform active:scale-95 cursor-pointer hover:bg-white/30"
                        >
                          Skip
                        </button>
                      </>
                    );
                  })()}
                </div>
              </>
            ) : total === 0 ? (
              <>
                <p className="mt-3 text-lg font-semibold">Let's get you set up</p>
                <p className="text-sm opacity-90">Scan a prescription or add a medicine.</p>
              </>
            ) : (
              <>
                <p className="mt-3 text-2xl font-bold font-display">100% complete 🎉</p>
                <p className="text-sm opacity-90">Great job staying on top of your meds today.</p>
              </>
            )}
          </div>
        </motion.div>

        <Tile className="col-span-2 row-span-2 flex flex-col items-center justify-center">
          <ProgressRing value={progress} />
          <p className="mt-3 text-xs text-muted-foreground uppercase tracking-wider font-semibold">
            Today
          </p>
          <p className="text-sm font-semibold">
            {takenCount} of {total} doses
          </p>
        </Tile>

        <Tile className="col-span-2 bg-gradient-to-br from-coral/20 to-coral/5">
          <div className="size-9 rounded-xl bg-coral/20 flex items-center justify-center">
            <Flame className="size-5 text-coral" />
          </div>
          <p className="text-2xl font-bold mt-2 font-display tabular-nums">
            {weekStats.streak}
            <span className="text-sm font-normal text-muted-foreground"> day</span>
          </p>
          <p className="text-xs text-muted-foreground">Perfect streak</p>
        </Tile>

        <Tile className="col-span-2">
          <div className="size-9 rounded-xl bg-primary/15 flex items-center justify-center">
            <TrendingUp className="size-5 text-primary" />
          </div>
          <p className="text-2xl font-bold mt-2 font-display tabular-nums">{weekStats.rate}%</p>
          <p className="text-xs text-muted-foreground">7-day adherence</p>
        </Tile>

        <Tile className="col-span-4">
          <div className="flex items-center justify-between mb-2.5">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                This week
              </p>
              <p className="text-sm font-semibold">{weekStats.totalTaken} doses taken</p>
            </div>
            <Link
              to="/history"
              className="text-xs text-primary font-semibold flex items-center gap-0.5"
            >
              Details <ChevronRight className="size-3" />
            </Link>
          </div>
          <div className="flex items-end justify-between gap-1.5 h-32 mt-2">
            {weekStats.days.map(([k, v]) => {
              const pct = v.total ? (v.taken / v.total) * 100 : 0;
              const isToday = k === today;
              const day = format(new Date(k), "EEEEE");
              const isFull = pct === 100;

              let barBg;
              if (v.total === 0) barBg = "var(--primary)";
              else if (isFull) barBg = "var(--gradient-primary)";
              else if (pct >= 66) barBg = "var(--warning)";
              else if (pct >= 33) barBg = "var(--coral)";
              else barBg = "var(--destructive)";

              return (
                <div key={k} className="flex-1 flex flex-col items-center gap-1.5">
                  <div className="w-full h-28 rounded-md bg-muted/50 relative overflow-hidden flex flex-col justify-end">
                    <div
                      className="w-full rounded-md transition-all flex items-start justify-center pt-1.5"
                      style={{
                        height: `${Math.max(pct, v.total ? 18 : 0)}%`,
                        background: barBg,
                        opacity: v.total ? 1 : 0.15,
                      }}
                    >
                      {v.total > 0 && (
                        <span className="text-[9px] sm:text-[10px] font-bold text-white/95 leading-none">
                          {Math.round(pct)}%
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-semibold ${isToday ? "text-primary" : "text-muted-foreground"}`}
                  >
                    {day}
                  </span>
                </div>
              );
            })}
          </div>
        </Tile>
      </motion.div>

      {/* Quick actions */}
      <div className="grid grid-cols-3 gap-2 mb-5">
        <QuickAction
          icon={ScanLine}
          label="Scan"
          onClick={() => navigate({ to: "/scan" })}
          primary
        />
        <QuickAction icon={Plus} label="Add med" onClick={() => navigate({ to: "/add" })} />
        <QuickAction icon={Watch} label="Devices" onClick={() => navigate({ to: "/devices" })} />
      </div>

      {/* Schedule — grouped by time */}
      <div className="flex items-baseline justify-between mb-2.5">
        <h2 className="text-lg font-bold font-display">Schedule</h2>
        <span className="text-xs text-muted-foreground">
          {groups.length} time slot{groups.length === 1 ? "" : "s"} · {total} doses
        </span>
      </div>

      {displayGroups.length === 0 ? (
        <div className="text-center py-12 px-6 rounded-3xl border border-dashed border-border">
          <div className="size-14 rounded-2xl bg-accent mx-auto flex items-center justify-center mb-4 animate-float">
            <Sparkles className="size-6 text-primary" />
          </div>
          <h3 className="font-semibold">No reminders yet</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Scan a prescription or add a medicine manually.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {displayGroups.map((g) => {
            const isPast = g.time < format(now, "HH:mm");
            const parts = to12hParts(g.time);
            const allDone = g.doses.every((d) => d.status);
            return (
              <li
                key={`group-${g.time}`}
                className="rounded-2xl bg-card border border-border overflow-hidden"
                style={{ boxShadow: "var(--shadow-soft)" }}
              >
                {/* Time header */}
                <div
                  className={`px-4 py-2.5 flex items-center justify-between ${
                    allDone ? "bg-success/10" : isPast ? "bg-coral/10" : "bg-primary/8"
                  }`}
                >
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-bold font-display tabular-nums">
                      {parts.h}:{parts.m}
                    </span>
                    <span className="text-xs font-bold opacity-70">{parts.p}</span>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {g.doses.length} med{g.doses.length > 1 ? "s" : ""}
                  </span>
                </div>
                {/* Doses */}
                <ul className="divide-y divide-border">
                  {g.doses.map((d, idx) => {
                    const Ic = iconForForm(d.medicine.form);
                    const color = d.medicine.pill_color ?? DEFAULT_PILL_COLOR;
                    return (
                      <li
                        key={`${d.medicine.id}-${d.time}-${idx}`}
                        className="flex items-center group relative border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                      >
                        <Link
                          to="/medicine/$id"
                          params={{ id: d.medicine.id }}
                          className="flex flex-1 items-center gap-3 min-w-0 p-3 pr-2"
                        >
                          <div
                            className="size-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
                            style={{ background: color }}
                          >
                            <Ic className="size-5 text-white" />
                          </div>
                          <div className="flex-1 min-w-0 py-0.5">
                            <div className="flex items-center gap-1.5">
                              <p className="font-semibold truncate">{d.medicine.name}</p>
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                {d.medicine.dosage}
                              </span>
                            </div>
                            {d.medicine.instructions && (
                              <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                                <Clock className="size-3" /> {d.medicine.instructions}
                              </p>
                            )}
                          </div>
                        </Link>
                        <div className="pr-3 pl-1 flex items-center shrink-0">
                          {d.status === "taken" ||
                          d.status === "skipped" ||
                          d.status === "missed" ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  className={`relative text-[11px] px-3 py-1.5 rounded-full font-semibold transition-colors active:scale-95 flex items-center gap-1 border outline-none ${
                                    d.status === "taken"
                                      ? "bg-success/10 text-success hover:bg-success/20 border-success/20"
                                      : d.status === "skipped"
                                        ? "bg-muted/60 text-muted-foreground hover:bg-muted border-border"
                                        : "bg-destructive/10 text-destructive hover:bg-destructive/20 border-destructive/20"
                                  }`}
                                >
                                  {d.status === "taken" ? (
                                    <>
                                      <Check className="size-3" /> Taken
                                    </>
                                  ) : d.status === "skipped" ? (
                                    "Skipped"
                                  ) : (
                                    "Missed"
                                  )}
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-[120px] rounded-[1rem] border-border shadow-soft p-1 font-sans"
                              >
                                <DropdownMenuItem
                                  onClick={() =>
                                    logDose.mutate({
                                      medicine_id: d.medicine.id,
                                      scheduled_for: d.scheduled_for,
                                      status: "taken",
                                      name: d.medicine.name,
                                      taken_at_override: new Date().toISOString(),
                                    })
                                  }
                                  className="font-semibold cursor-pointer py-2 rounded-lg text-sm text-foreground"
                                >
                                  Taken
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    logDose.mutate({
                                      medicine_id: d.medicine.id,
                                      scheduled_for: d.scheduled_for,
                                      status: "skipped",
                                      name: d.medicine.name,
                                    })
                                  }
                                  className="font-semibold cursor-pointer py-2 rounded-lg text-sm text-foreground"
                                >
                                  Skipped
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    logDose.mutate({
                                      medicine_id: d.medicine.id,
                                      scheduled_for: d.scheduled_for,
                                      status: "missed",
                                      name: d.medicine.name,
                                    })
                                  }
                                  className="font-semibold cursor-pointer py-2 rounded-lg text-sm text-foreground"
                                >
                                  Missed
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() =>
                                    logDose.mutate({
                                      medicine_id: d.medicine.id,
                                      scheduled_for: d.scheduled_for,
                                      status: "unlogged",
                                      name: d.medicine.name,
                                    })
                                  }
                                  className="font-semibold cursor-pointer py-2 rounded-lg text-sm text-destructive focus:bg-destructive/10 focus:text-destructive"
                                >
                                  Clear Log
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : (
                            (() => {
                              const activeTimeMs =
                                new Date(d.scheduled_for).getTime() - 60 * 60 * 1000;
                              const canTake = now.getTime() >= activeTimeMs;
                              if (!canTake) {
                                const diffMins = (activeTimeMs - now.getTime()) / 60000;
                                let inStr = "";
                                if (diffMins < 60) inStr = `${Math.round(diffMins)}m`;
                                else {
                                  const hrs = Math.floor(diffMins / 60);
                                  const mins = Math.round(diffMins % 60);
                                  inStr = mins ? `${hrs}h ${mins}m` : `${hrs}h`;
                                }
                                return (
                                  <span className="text-[11px] font-semibold text-muted-foreground mr-1 tracking-wide">
                                    Opens in {inStr}
                                  </span>
                                );
                              }
                              return (
                                <div
                                  className="flex gap-1.5 min-w-[84px] justify-end"
                                  key="actions"
                                >
                                  <button
                                    onClick={() =>
                                      logDose.mutate({
                                        medicine_id: d.medicine.id,
                                        scheduled_for: d.scheduled_for,
                                        status: "taken",
                                        name: d.medicine.name,
                                        taken_at_override: new Date().toISOString(),
                                      })
                                    }
                                    className="size-10 rounded-xl bg-success text-success-foreground flex items-center justify-center transition-transform active:scale-90 cursor-pointer hover:bg-success/90"
                                    aria-label="Took"
                                  >
                                    <Check className="size-4" strokeWidth={3} />
                                  </button>
                                  <button
                                    onClick={() => setSkipConfirm({ type: "single", payload: d })}
                                    className="size-10 rounded-xl bg-muted text-muted-foreground flex items-center justify-center transition-transform active:scale-90 cursor-pointer hover:bg-muted/80"
                                    aria-label="Skip"
                                  >
                                    <X className="size-4" strokeWidth={3} />
                                  </button>
                                </div>
                              );
                            })()
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {/* Group actions when multiple */}
                {g.doses.length > 1 &&
                  g.doses.some((d) => !d.status) &&
                  (() => {
                    const firstPending = g.doses.find((d) => !d.status);
                    if (!firstPending) return null;

                    const activeTimeMs =
                      new Date(firstPending.scheduled_for).getTime() - 60 * 60 * 1000;
                    const canTake = now.getTime() >= activeTimeMs;

                    if (!canTake) {
                      return (
                        <div className="px-3 pb-3 pt-1 flex gap-2">
                          <div className="flex-1 h-9 rounded-lg bg-muted flex items-center justify-center text-[11px] font-semibold text-muted-foreground/80">
                            Wait until active to log all
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="px-3 pb-3 pt-1 flex gap-2">
                        <button
                          onClick={() => logGroup(g, "taken", "now")}
                          className="flex-1 h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-transform bg-success/15 text-success active:scale-95 cursor-pointer hover:bg-success/25"
                        >
                          <Check className="size-3.5" /> Took all
                        </button>
                        <button
                          onClick={() => setSkipConfirm({ type: "group", payload: g })}
                          className="flex-1 h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-transform bg-muted text-muted-foreground active:scale-95 cursor-pointer hover:bg-muted/80"
                        >
                          <X className="size-3.5" /> Skip all
                        </button>
                      </div>
                    );
                  })()}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6">
        <DisclaimerCard compact />
      </div>

      <Dialog open={!!skipConfirm} onOpenChange={(open) => !open && setSkipConfirm(null)}>
        <DialogContent className="max-w-sm rounded-[2rem] p-6 text-center border-border">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-xl font-bold font-display tracking-tight text-foreground text-center">
              Skip Dose?
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground text-center">
              Are you sure you want to skip this dose? You can undo this later.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                if (!skipConfirm) return;
                const { type, payload } = skipConfirm;
                if (type === "single") {
                  const d = payload as Dose;
                  logDose.mutate({
                    medicine_id: d.medicine.id,
                    scheduled_for: d.scheduled_for,
                    status: "skipped",
                    name: d.medicine.name,
                  });
                } else {
                  logGroup(payload as DoseGroup, "skipped");
                }
                setSkipConfirm(null);
              }}
              className="w-full h-12 rounded-xl text-white font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform bg-neutral-900 border border-neutral-800"
            >
              Yes, Skip
            </button>
            <button
              onClick={() => setSkipConfirm(null)}
              className="w-full h-12 rounded-xl border border-border bg-muted/40 font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform text-foreground"
            >
              Cancel
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NextTime({ time }: { time: string }) {
  const p = to12hParts(time);
  return (
    <div className="mt-2 flex items-baseline gap-2">
      <span className="text-5xl font-bold tabular-nums font-display">
        {p.h}:{p.m}
      </span>
      <span className="text-lg font-semibold opacity-90">{p.p}</span>
      <span className="text-sm opacity-90">· in {timeUntil(time)}</span>
    </div>
  );
}

function Tile({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <motion.div
      variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
      className={`rounded-2xl bg-card border border-border p-3.5 ${className}`}
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      {children}
    </motion.div>
  );
}

function QuickAction({
  icon: Icon,
  label,
  onClick,
  primary,
}: {
  icon: any;
  label: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`h-14 rounded-2xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors ${
        primary ? "text-white" : "bg-card border border-border text-foreground hover:bg-accent/50"
      }`}
      style={
        primary
          ? { background: "var(--gradient-primary)", boxShadow: "var(--shadow-soft)" }
          : { boxShadow: "var(--shadow-soft)" }
      }
    >
      <Icon className="size-4" /> {label}
    </motion.button>
  );
}

function ProgressRing({ value }: { value: number }) {
  const size = 110;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (value / 100) * c;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke="var(--muted)"
        strokeWidth={stroke}
        fill="none"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke="url(#prog-grad)"
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)" }}
      />
      <defs>
        <linearGradient id="prog-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="oklch(0.72 0.16 170)" />
          <stop offset="100%" stopColor="oklch(0.62 0.18 195)" />
        </linearGradient>
      </defs>
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dy="0.35em"
        className="rotate-90 origin-center fill-foreground font-bold text-2xl font-display"
      >
        {value}%
      </text>
    </svg>
  );
}

function timeUntil(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const now = new Date();
  const target = new Date();
  target.setHours(h, m, 0, 0);
  let diff = (target.getTime() - now.getTime()) / 60000;
  if (diff < 0) diff += 24 * 60;
  if (diff < 1) return "now";
  if (diff < 60) return `${Math.round(diff)} min`;
  const hrs = Math.floor(diff / 60);
  const mins = Math.round(diff % 60);
  return mins ? `${hrs}h ${mins}m` : `${hrs}h`;
}
// keep to12h import alive
void to12h;
