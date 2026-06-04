import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Plus,
  ChevronRight,
  Clock,
  ScanLine,
  Search,
  Pill,
  LayoutGrid,
  ListOrdered,
} from "lucide-react";
import { useState, useMemo } from "react";
import { to12h, to12hParts } from "@/lib/time";
import { iconForForm, DEFAULT_PILL_COLOR } from "@/lib/medForm";
import { motion } from "motion/react";

export const Route = createFileRoute("/_authenticated/meds")({ component: Meds });

type Med = {
  id: string;
  name: string;
  dosage: string;
  times: string[];
  instructions: string | null;
  is_active: boolean;
  form: string | null;
  reason: string | null;
  pill_color: string | null;
};

type View = "list" | "byTime";

function Meds() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("list");

  const { data: meds, isLoading } = useQuery({
    queryKey: ["medicines-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("medicines")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data as unknown as Med[];
    },
  });

  const filtered = useMemo(() => {
    if (!meds) return [];
    const s = q.trim().toLowerCase();
    if (!s) return meds;
    return meds.filter(
      (m) => m.name.toLowerCase().includes(s) || (m.reason ?? "").toLowerCase().includes(s),
    );
  }, [meds, q]);

  // Group active by time (e.g. 09:00 -> [med1, med2])
  const groupedByTime = useMemo(() => {
    const map = new Map<string, Med[]>();
    for (const m of filtered) {
      for (const t of m.times) {
        if (!map.has(t)) map.set(t, []);
        const arr = map.get(t)!;
        if (!arr.find((x) => x.id === m.id)) arr.push(m);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { staggerChildren: 0.05 } },
      }}
      className="px-5 pt-7 pb-4"
    >
      <motion.header
        variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
        className="flex items-baseline justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-display">My Meds</h1>
          <p className="text-sm text-muted-foreground mt-1">All your medicines & reminders.</p>
        </div>
      </motion.header>

      {/* Search */}
      <motion.div
        variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
        className="mt-5 relative"
      >
        <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search medicines"
          className="w-full h-11 pl-10 pr-3 rounded-2xl bg-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          style={{ boxShadow: "var(--shadow-soft)" }}
        />
      </motion.div>

      <motion.div
        variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
        className="grid grid-cols-2 gap-2 mt-3"
      >
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => navigate({ to: "/add" })}
          className="h-14 rounded-2xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-soft)" }}
        >
          <Plus className="size-4" /> Add Med
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => navigate({ to: "/scan" })}
          className="h-14 rounded-2xl bg-card border border-border text-xs font-semibold text-foreground flex items-center justify-center gap-1.5 hover:bg-accent/50 transition-colors"
          style={{ boxShadow: "var(--shadow-soft)" }}
        >
          <ScanLine className="size-4 text-primary" /> Scan
        </motion.button>
      </motion.div>

      {/* View toggle */}
      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-lg font-bold font-display">
          {view === "list" ? "Active reminders" : "Grouped by time"}
        </h2>
        <div className="flex p-0.5 rounded-xl bg-muted/60 border border-border text-xs relative">
          <motion.button
            onClick={() => setView("list")}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            className={`relative px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 z-10 transition-colors ${
              view === "list" ? "text-foreground" : "text-muted-foreground hover:text-foreground/80"
            }`}
          >
            {view === "list" && (
              <motion.div
                layoutId="viewTab"
                className="absolute inset-0 bg-card rounded-lg shadow-[0_1px_3px_auto_rgba(0,0,0,0.05)] border border-border/50 z-[-1]"
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              />
            )}
            <LayoutGrid className="size-3 relative z-10" />{" "}
            <span className="relative z-10">All</span>
          </motion.button>
          <motion.button
            onClick={() => setView("byTime")}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            className={`relative px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 z-10 transition-colors ${
              view === "byTime"
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground/80"
            }`}
          >
            {view === "byTime" && (
              <motion.div
                layoutId="viewTab"
                className="absolute inset-0 bg-card rounded-lg shadow-[0_1px_3px_auto_rgba(0,0,0,0.05)] border border-border/50 z-[-1]"
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              />
            )}
            <ListOrdered className="size-3 relative z-10" />{" "}
            <span className="relative z-10">By time</span>
          </motion.button>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-3 space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-muted/40 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-3 text-center py-10 px-6 rounded-3xl border border-dashed border-border">
          <div className="size-14 rounded-2xl bg-accent mx-auto flex items-center justify-center mb-3 animate-float">
            <Pill className="size-6 text-primary" />
          </div>
          <p className="font-semibold">No reminders yet</p>
          <p className="text-sm text-muted-foreground mt-1">Tap Add Med or Scan to get started.</p>
        </div>
      ) : view === "list" ? (
        <ul className="mt-3 space-y-2">
          {filtered.map((m) => (
            <MedCard key={m.id} m={m} />
          ))}
        </ul>
      ) : (
        <ul className="mt-3 space-y-3">
          {groupedByTime.map(([time, items]) => {
            const p = to12hParts(time);
            return (
              <motion.li
                key={time}
                variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
                className="rounded-2xl bg-card border border-border overflow-hidden"
                style={{ boxShadow: "var(--shadow-soft)" }}
              >
                <div className="px-4 py-2.5 flex items-center justify-between bg-primary/8">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-bold font-display tabular-nums">
                      {p.h}:{p.m}
                    </span>
                    <span className="text-xs font-bold opacity-70">{p.p}</span>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {items.length} med{items.length > 1 ? "s" : ""}
                  </span>
                </div>
                <ul className="divide-y divide-border">
                  {items.map((m) => {
                    const Ic = iconForForm(m.form);
                    const color = m.pill_color ?? DEFAULT_PILL_COLOR;
                    return (
                      <li key={m.id}>
                        <Link
                          to="/medicine/$id"
                          params={{ id: m.id }}
                          className="flex items-center gap-3 p-3 active:bg-muted/30"
                        >
                          <div
                            className="size-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{ background: color }}
                          >
                            <Ic className="size-5 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm truncate">{m.name}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {m.dosage}
                              {m.reason ? ` · ${m.reason}` : ""}
                            </p>
                          </div>
                          <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </motion.li>
            );
          })}
        </ul>
      )}
    </motion.div>
  );
}

function MedCard({ m }: { m: Med }) {
  const Ic = iconForForm(m.form);
  const color = m.pill_color ?? DEFAULT_PILL_COLOR;
  return (
    <motion.li variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}>
      <Link
        to="/medicine/$id"
        params={{ id: m.id }}
        className="block rounded-2xl bg-card border border-border p-3.5 active:scale-[0.99] transition-transform"
        style={{ boxShadow: "var(--shadow-soft)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="size-12 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: color }}
          >
            <Ic className="size-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="font-semibold truncate">{m.name}</p>
              <span className="text-xs text-muted-foreground">{m.dosage}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 flex-wrap">
              <Clock className="size-3 shrink-0" />
              <span>{m.times.map(to12h).join(" · ") || "No times set"}</span>
            </div>
            {m.reason && (
              <p className="text-[11px] text-muted-foreground mt-0.5 italic truncate">
                For {m.reason}
              </p>
            )}
          </div>
          <ChevronRight className="size-4 text-muted-foreground shrink-0" />
        </div>
      </Link>
    </motion.li>
  );
}
