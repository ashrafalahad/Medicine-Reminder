import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getDrugInfo, getCachedDrugInfo } from "@/lib/medicines.functions";
import {
  ArrowLeft,
  Trash2,
  Loader2,
  Phone,
  AlertOctagon,
  Activity,
  Clock,
  Utensils,
  Baby,
  Pencil,
  Plus,
  Check,
  X,
  Sparkles,
  Pill,
  Tablets,
  Syringe,
  Droplet,
  Wind,
  FlaskConical,
  Package,
  Leaf,
  Atom,
  MoreHorizontal,
  Circle,
  Pipette,
  Sun,
  Moon,
  Sunrise,
  Sunset,
} from "lucide-react";
import { toast } from "sonner";
import { DisclaimerCard } from "@/components/DisclaimerCard";
import { useState, useEffect, useRef } from "react";
import { to12h } from "@/lib/time";
import { useDoctors } from "@/lib/doctors";
import { iconForForm, DEFAULT_PILL_COLOR, PILL_COLORS } from "@/lib/medForm";
import { motion } from "motion/react";

const FORM_OPTIONS = [
  { id: "Pill", icon: Circle },
  { id: "Tablet", icon: Tablets },
  { id: "Capsule", icon: Pill },
  { id: "Injection", icon: Syringe },
  { id: "Peptide", icon: Atom },
  { id: "Supplement", icon: Leaf },
  { id: "Solution", icon: FlaskConical },
  { id: "Drops", icon: Droplet },
  { id: "Inhaler", icon: Wind },
  { id: "Powder", icon: Package },
  { id: "Other", icon: MoreHorizontal },
];

type Preset = { id: string; label: string; times: string[] };
const PRESETS: Preset[] = [
  { id: "qd", label: "Once daily", times: ["09:00"] },
  { id: "bid", label: "Twice daily", times: ["09:00", "21:00"] },
  { id: "tid", label: "3x daily", times: ["08:00", "14:00", "20:00"] },
  { id: "qid", label: "4x daily", times: ["08:00", "12:00", "16:00", "20:00"] },
  { id: "prn", label: "As needed", times: [] },
];

export const Route = createFileRoute("/_authenticated/medicine/$id")({ component: MedDetail });

function MedDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchInfo = useServerFn(getDrugInfo);
  const fetchCached = useServerFn(getCachedDrugInfo);
  const { data: doctors } = useDoctors();

  const { data: med, isLoading } = useQuery({
    queryKey: ["medicine", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("medicines").select("*").eq("id", id).single();
      if (error) throw error;
      return data as any;
    },
  });

  // Only load cached info automatically (no AI call). User taps button to research.
  const { data: info } = useQuery({
    queryKey: ["drug-info-cached", med?.name],
    queryFn: () => fetchCached({ data: { name: med!.name } }),
    enabled: !!med?.name,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const researchAI = useMutation({
    mutationFn: () => fetchInfo({ data: { name: med!.name } }),
    onSuccess: (data) => {
      qc.setQueryData(["drug-info-cached", med?.name], data);
      toast.success("Saved · won't need to research again unless you edit the name");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [times, setTimes] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [instructions, setInstructions] = useState("");
  const [pillColor, setPillColor] = useState<string>(DEFAULT_PILL_COLOR);
  const [form, setForm] = useState("Pill");
  const [reason, setReason] = useState("");
  const [preset, setPreset] = useState<string>("qd");
  const colorInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (med) {
      setTimes(med.times ?? []);
      setName(med.name);
      setDosage(med.dosage);
      setInstructions(med.instructions ?? "");
      setPillColor(med.pill_color ?? DEFAULT_PILL_COLOR);
      setForm(med.form ?? "Pill");
      setReason(med.reason ?? "");

      const foundPreset = PRESETS.find(
        (p) =>
          p.times.length === (med.times?.length ?? 0) &&
          p.times.every((t, i) => t === med.times[i]),
      );
      if (foundPreset) setPreset(foundPreset.id);
      else setPreset("");
    }
  }, [med]);

  function applyPreset(p: Preset) {
    setPreset(p.id);
    setTimes(p.times);
  }

  const saveEdit = useMutation({
    mutationFn: async () => {
      const newName = name.trim();
      const { error } = await supabase
        .from("medicines")
        .update({
          name: newName,
          dosage: dosage.trim(),
          instructions: instructions.trim() || null,
          times: times.filter(Boolean).sort(),
          drug_key: newName.toLowerCase(),
          pill_color: pillColor,
          form,
          reason,
        } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["medicine", id] });
      qc.invalidateQueries({ queryKey: ["medicines"] });
      qc.invalidateQueries({ queryKey: ["medicines-all"] });
      if (med && name.trim() !== med.name) qc.invalidateQueries({ queryKey: ["drug-info-cached"] });
      setEditing(false);
      toast.success("Updated ✓");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("medicines").update({ is_active: false }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["medicines"] });
      qc.invalidateQueries({ queryKey: ["medicines-all"] });
      toast.success("Deleted");
      navigate({ to: "/meds" });
    },
  });

  if (isLoading) return <Loading />;
  if (!med) return <div className="p-5">Not found</div>;

  const FormIcon = editing ? iconForForm(form) : iconForForm(med.form);

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { staggerChildren: 0.05 } },
      }}
      className="px-5 pt-6 pb-8"
    >
      <motion.button
        variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
        onClick={() => navigate({ to: "/meds" })}
        className="flex items-center gap-1.5 text-sm text-muted-foreground mb-4 active:scale-95 transition-transform"
      >
        <ArrowLeft className="size-4" /> Back
      </motion.button>

      {/* Hero — use pill color */}
      <motion.div
        variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
        className="rounded-3xl p-5 text-white relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${pillColor}, ${pillColor}cc)`,
          boxShadow: "var(--shadow-lift)",
        }}
      >
        <div className="absolute -right-8 -top-8 size-40 rounded-full bg-white/10 blur-2xl" />
        <div className="relative">
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-white/25 backdrop-blur flex items-center justify-center">
              <FormIcon className="size-5" />
            </div>
            <span className="text-xs uppercase tracking-wide opacity-90 font-semibold">
              {editing ? form : (med.form ?? "Medicine")}
            </span>
            <button
              onClick={() => setEditing((e) => !e)}
              className="ml-auto size-9 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center active:scale-90"
              aria-label="Edit"
            >
              {editing ? <X className="size-4" /> : <Pencil className="size-4" />}
            </button>
          </div>
          {editing ? (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-3 w-full text-2xl font-bold bg-white/15 rounded-lg px-2 py-1 focus:outline-none focus:bg-white/25"
            />
          ) : (
            <h1 className="text-2xl font-bold mt-3 font-display">{med.name}</h1>
          )}
          {editing ? (
            <input
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              className="mt-1 w-full text-sm bg-white/15 rounded-lg px-2 py-1 focus:outline-none focus:bg-white/25"
            />
          ) : (
            <p className="opacity-90 mt-1">{med.dosage}</p>
          )}
          {med.reason && !editing && (
            <p className="text-sm opacity-80 mt-1 italic">For: {med.reason}</p>
          )}
        </div>
      </motion.div>

      {/* Reminder times + edit */}
      <motion.div
        variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
        className="mt-5 rounded-2xl bg-card border border-border p-4"
        style={{ boxShadow: "var(--shadow-soft)" }}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Clock className="size-4 text-primary" /> Reminders
          </div>
          {editing && (
            <button
              onClick={() => setTimes((t) => [...t, "12:00"])}
              className="text-xs text-primary font-semibold flex items-center gap-1 active:scale-95"
            >
              <Plus className="size-3" /> Add time
            </button>
          )}
        </div>
        {editing ? (
          <motion.div
            initial="hidden"
            animate="show"
            variants={{
              hidden: { opacity: 0 },
              show: { opacity: 1, transition: { staggerChildren: 0.03, delayChildren: 0.02 } },
            }}
            className="space-y-2 mt-2"
          >
            <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
              <p className="text-xs font-semibold mb-2">How often?</p>
              <div className="grid grid-cols-2 gap-2 mb-4">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`h-11 rounded-xl text-xs font-semibold border transition-colors ${
                      preset === p.id
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-card text-foreground hover:bg-accent/50"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </motion.div>

            {times.map((t, i) => {
              const h = parseInt(t.split(":")[0]);
              const Ic = h < 6 ? Moon : h < 12 ? Sunrise : h < 17 ? Sun : h < 21 ? Sunset : Moon;
              return (
                <motion.div
                  variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                  key={i}
                  className="flex items-center gap-2"
                >
                  <div className="size-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <Ic className="size-5 text-primary" />
                  </div>
                  <input
                    type="time"
                    value={t}
                    onChange={(e) =>
                      setTimes((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))
                    }
                    className="flex-1 h-11 px-3 rounded-xl bg-background border border-input text-sm"
                  />
                  {times.length > 1 && (
                    <button
                      onClick={() => setTimes((arr) => arr.filter((_, j) => j !== i))}
                      className="size-11 rounded-xl border border-border text-coral flex items-center justify-center active:scale-95"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </motion.div>
              );
            })}
            <motion.textarea
              variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={2}
              placeholder="Instructions (e.g. with food)"
              className="w-full mt-2 px-3 py-2 rounded-xl bg-background border border-input text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />

            <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
              <p className="text-xs font-semibold mb-2 mt-4">Form</p>
              <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 scroll-smooth snap-x snap-mandatory">
                {FORM_OPTIONS.map((f) => {
                  const Ic = f.icon;
                  const active = form === f.id;
                  return (
                    <motion.button
                      key={f.id}
                      type="button"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setForm(f.id)}
                      className={`snap-start shrink-0 w-16 h-16 rounded-xl flex flex-col items-center justify-center gap-1.5 border transition-colors ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-card text-muted-foreground hover:bg-accent/50"
                      }`}
                    >
                      <Ic className="size-4" />
                      <span className="text-[10px] font-semibold tracking-tight">{f.id}</span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
              <p className="text-xs font-semibold mb-2 mt-2">
                What's it for? <span className="text-muted-foreground font-normal">(optional)</span>
              </p>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Blood pressure"
                className="w-full mt-1 h-10 px-3 rounded-xl bg-background border border-input text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </motion.div>

            <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
              <p className="text-xs font-semibold mb-2 mt-4">Pill color</p>
              <div className="flex gap-2 flex-wrap items-center">
                {PILL_COLORS.map((c) => (
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    key={c}
                    type="button"
                    onClick={() => setPillColor(c)}
                    className={`size-8 rounded-full transition-all ${pillColor === c ? "ring-2 ring-offset-2 ring-foreground scale-110" : "scale-100"}`}
                    style={{ background: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}

                <div className="relative size-8">
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    type="button"
                    onClick={() => colorInputRef.current?.click()}
                    className={`size-8 rounded-full transition-all flex items-center justify-center relative overflow-hidden group border border-border/40 ${
                      !PILL_COLORS.includes(pillColor)
                        ? "ring-2 ring-offset-2 ring-foreground scale-110"
                        : "scale-100"
                    }`}
                    style={{
                      background: !PILL_COLORS.includes(pillColor)
                        ? pillColor
                        : "conic-gradient(from 0deg, #ff0000, #ff8000, #ffff00, #00ff00, #00ffff, #0000ff, #7f00ff, #ff00ff, #ff0000)",
                    }}
                    title="Choose custom color"
                  >
                    <Pipette
                      className={`size-3.5 ${!PILL_COLORS.includes(pillColor) ? "text-white drop-shadow-sm" : "text-white drop-shadow"}`}
                    />
                  </motion.button>
                  <input
                    ref={colorInputRef}
                    type="color"
                    value={!PILL_COLORS.includes(pillColor) ? pillColor : "#ffffff"}
                    onChange={(e) => setPillColor(e.target.value)}
                    className="absolute inset-0 opacity-0 cursor-pointer w-0 h-0 pointer-events-none"
                  />
                </div>
              </div>
            </motion.div>

            <motion.button
              variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => saveEdit.mutate()}
              disabled={saveEdit.isPending}
              className="w-full h-11 rounded-xl text-white font-semibold flex items-center justify-center gap-2 mt-4"
              style={{ background: "var(--gradient-primary)" }}
            >
              {saveEdit.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              Save changes
            </motion.button>
          </motion.div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {med.times.map((t: string) => (
                <span
                  key={t}
                  className="text-sm font-semibold px-3 py-1.5 rounded-xl bg-primary/10 text-primary tabular-nums"
                >
                  {to12h(t)}
                </span>
              ))}
            </div>
            {med.instructions && (
              <p className="text-sm text-muted-foreground mt-3">{med.instructions}</p>
            )}
          </>
        )}
      </motion.div>

      {/* AI drug info — manual research, then cached forever */}
      {!editing && (
        <motion.div
          variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
          className="mt-5"
        >
          {!info ? (
            <div
              className="rounded-2xl bg-card border border-border p-5 text-center"
              style={{ boxShadow: "var(--shadow-soft)" }}
            >
              <div
                className="size-12 rounded-2xl mx-auto flex items-center justify-center"
                style={{ background: "var(--gradient-primary)" }}
              >
                <Sparkles className="size-6 text-white" />
              </div>
              <p className="mt-3 font-bold text-sm font-display">Want the full drug profile?</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
                We'll research <strong className="text-foreground">{med.name}</strong> once with AI
                and keep the details here forever — no re-scanning until you edit the name.
              </p>
              <button
                onClick={() => researchAI.mutate()}
                disabled={researchAI.isPending}
                className="mt-4 w-full h-11 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60"
                style={{ background: "var(--gradient-primary)" }}
              >
                {researchAI.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {researchAI.isPending ? "Researching…" : "Research with AI"}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <Section icon={Activity} title="What it's for" body={info.what_for} />
              <Section icon={Pill} title="How it works" body={info.how_it_works} />
              <SectionList
                icon={AlertOctagon}
                title="Common side effects"
                tone="warning"
                items={info.common_side_effects ?? undefined}
              />
              <SectionList
                icon={AlertOctagon}
                title="Serious side effects"
                tone="destructive"
                items={info.serious_side_effects ?? undefined}
              />
              <Section icon={Clock} title="If you miss a dose" body={info.missed_dose} />
              <SectionList
                icon={Utensils}
                title="Interactions"
                items={info.interactions ?? undefined}
              />
              <Section icon={Baby} title="Pregnancy" body={info.pregnancy_warning} />
            </div>
          )}
        </motion.div>
      )}

      {!showDeleteConfirm ? (
        <motion.button
          variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
          onClick={() => setShowDeleteConfirm(true)}
          disabled={del.isPending}
          className="mt-5 w-full h-11 rounded-xl text-destructive text-sm font-semibold flex items-center justify-center gap-2 active:scale-95"
        >
          <Trash2 className="size-4" /> Delete reminder
        </motion.button>
      ) : (
        <motion.div
          variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
          className="mt-5 p-4 rounded-xl border border-destructive/20 bg-destructive/5 text-center transition-all animate-in fade-in slide-in-from-bottom-2"
        >
          <p className="text-sm font-semibold text-destructive mb-3">
            Are you sure you want to delete this reminder?
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setShowDeleteConfirm(false)}
              disabled={del.isPending}
              className="flex-1 h-10 rounded-lg bg-muted text-muted-foreground font-semibold text-sm active:scale-95"
            >
              Cancel
            </button>
            <button
              onClick={() => del.mutate()}
              disabled={del.isPending}
              className="flex-1 h-10 rounded-lg bg-destructive text-destructive-foreground font-semibold text-sm flex items-center justify-center gap-2 active:scale-95"
            >
              {del.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              Delete
            </button>
          </div>
        </motion.div>
      )}

      <motion.div
        variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
        className="mt-6"
      >
        <DisclaimerCard compact />
      </motion.div>
    </motion.div>
  );
}

function Loading() {
  return (
    <div className="px-5 pt-20 flex justify-center">
      <Loader2 className="size-5 animate-spin text-primary" />
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  body,
  loading,
}: {
  icon: any;
  title: string;
  body?: string | null;
  loading?: boolean;
}) {
  if (!loading && !body) return null;
  return (
    <div
      className="rounded-2xl bg-card border border-border p-4"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 text-primary" /> {title}
      </div>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
        {loading ? <span className="opacity-50">Loading…</span> : body}
      </p>
    </div>
  );
}

function SectionList({
  icon: Icon,
  title,
  items,
  loading,
  tone,
}: {
  icon: any;
  title: string;
  items?: string[];
  loading?: boolean;
  tone?: "warning" | "destructive";
}) {
  if (!loading && (!items || items.length === 0)) return null;
  const color =
    tone === "destructive"
      ? "text-destructive"
      : tone === "warning"
        ? "text-warning"
        : "text-primary";
  return (
    <div
      className="rounded-2xl bg-card border border-border p-4"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className={`size-4 ${color}`} /> {title}
      </div>
      {loading ? (
        <p className="mt-2 text-sm text-muted-foreground opacity-50">Loading…</p>
      ) : (
        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
          {items!.map((it, i) => (
            <li key={i} className="flex gap-2">
              <span className={color}>•</span>
              {it}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
