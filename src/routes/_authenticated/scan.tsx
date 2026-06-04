import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { scanPrescription, identifyMedicine, getDrugInfo } from "@/lib/medicines.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  ArrowLeft,
  Camera,
  Loader2,
  Upload,
  Sparkles,
  Check,
  Type,
  FileText,
  PillBottle,
  Activity,
  AlertOctagon,
  Clock,
  Utensils,
  Baby,
  Pill,
  Trash2,
  X,
  History as HistoryIcon,
  Bell,
  FolderHeart,
  LucideIcon,
  ScanSearch,
} from "lucide-react";
import { toast } from "sonner";
import { DisclaimerCard, ReviewDisclaimer } from "@/components/DisclaimerCard";
import { to12h } from "@/lib/time";
import { addScanHistory, toggleSaveScan } from "@/lib/scanHistory";

import { motion } from "motion/react";

export const Route = createFileRoute("/_authenticated/scan")({ component: Scan });

type Mode = "identify" | "rx" | "manual";
type Extracted = {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
  confidence: string;
  times: string[];
  keep: boolean;
};
type Identified = {
  name: string;
  generic_name?: string;
  strength?: string;
  form?: string;
  what_for?: string;
  how_it_works?: string;
  common_side_effects?: string[];
  serious_side_effects?: string[];
  interactions?: string[];
  missed_dose?: string;
  pregnancy_warning?: string;
  confidence: "high" | "medium" | "low";
  note?: string;
};

interface DrugInfoDetails {
  drug_key: string;
  drug_name: string;
  what_for: string | null;
  how_it_works: string | null;
  common_side_effects: string[];
  serious_side_effects: string[];
  missed_dose: string | null;
  interactions: string[];
  pregnancy_warning: string | null;
  source: string;
}

function Scan() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const scanRx = useServerFn(scanPrescription);
  const identify = useServerFn(identifyMedicine);
  const drugInfo = useServerFn(getDrugInfo);

  const [mode, setMode] = useState<Mode>("identify");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Extracted[] | null>(null);
  const [needsReview, setNeedsReview] = useState(false);
  const [identified, setIdentified] = useState<Identified | null>(null);
  const [identifiedTimes, setIdentifiedTimes] = useState<string[]>(["08:00"]);
  const [manualQuery, setManualQuery] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [currentScanId, setCurrentScanId] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);

  const [activeMedDetails, setActiveMedDetails] = useState<DrugInfoDetails | null>(null);
  const [medDetailsLoadingName, setMedDetailsLoadingName] = useState<string | null>(null);

  async function handleShowDetails(medName: string) {
    if (!medName.trim()) {
      toast.error("Please enter a medicine name first.");
      return;
    }
    setMedDetailsLoadingName(medName);
    try {
      const info = await drugInfo({ data: { name: medName } });
      const details: DrugInfoDetails = {
        drug_key: info.drug_key,
        drug_name: info.drug_name,
        what_for: info.what_for,
        how_it_works: info.how_it_works,
        common_side_effects: Array.isArray(info.common_side_effects)
          ? (info.common_side_effects as string[])
          : [],
        serious_side_effects: Array.isArray(info.serious_side_effects)
          ? (info.serious_side_effects as string[])
          : [],
        missed_dose: info.missed_dose,
        interactions: Array.isArray(info.interactions) ? (info.interactions as string[]) : [],
        pregnancy_warning: info.pregnancy_warning,
        source: info.source || "AI_generated",
      };
      setActiveMedDetails(details);
    } catch (e) {
      const err = e as Error;
      toast.error(err.message || "Failed to load medicine details");
    } finally {
      setMedDetailsLoadingName(null);
    }
  }

  function handleSaveScan() {
    if (!currentScanId) return;
    const nowSaved = toggleSaveScan(currentScanId);
    setIsSaved(nowSaved);
    if (nowSaved) {
      toast.success("Scanned details saved securely! 📁");
    } else {
      toast.success("Removed from saved list");
    }
  }

  function downloadDrugReport() {
    let text = "";
    if (mode === "rx" && results) {
      text = `PRESCRIPTION REPORT\n===================\n\nCaptured: ${new Date().toLocaleString()}\n\n`;
      results.forEach((r, idx) => {
        text += `${idx + 1}. ${r.name || "Unnamed"} - ${r.dosage || "No dosage"}\n`;
        text += `   Times: ${r.times.join(", ") || "No times"}\n`;
        if (r.instructions) text += `   Instructions: ${r.instructions}\n`;
        if (r.duration) text += `   Duration: ${r.duration}\n`;
        text += `\n`;
      });
    } else if (identified) {
      text = `MEDICINE PROFILE REPORT\n=======================\n\nName: ${identified.name}\n`;
      if (identified.generic_name) text += `Generic Name: ${identified.generic_name}\n`;
      if (identified.strength) text += `Strength: ${identified.strength}\n`;
      if (identified.form) text += `Form: ${identified.form}\n\n`;

      if (identified.what_for) text += `WHAT IT'S FOR:\n${identified.what_for}\n\n`;
      if (identified.how_it_works) text += `HOW IT WORKS:\n${identified.how_it_works}\n\n`;
      if (identified.common_side_effects?.length) {
        text += `COMMON SIDE EFFECTS:\n${identified.common_side_effects.map((s) => `- ${s}`).join("\n")}\n\n`;
      }
      if (identified.serious_side_effects?.length) {
        text += `SERIOUS SIDE EFFECTS:\n${identified.serious_side_effects.map((s) => `- ${s}`).join("\n")}\n\n`;
      }
      if (identified.pregnancy_warning)
        text += `PREGNANCY WARNING:\n${identified.pregnancy_warning}\n\n`;
    }

    if (!text) return;

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(identified?.name || "prescription").replace(/\s+/g, "_")}_report.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Report downloaded successfully to your device! 📥");
  }

  async function onFile(file: File) {
    if (file.size > 8 * 1024 * 1024) return toast.error("Image too large (max 8MB)");
    setBusy(true);
    setResults(null);
    setIdentified(null);
    try {
      const b64 = await fileToBase64(file);
      setPhotoPreview(b64);
      if (mode === "rx") {
        const result = await scanRx({ data: { imageBase64: b64 } });
        if (!result.medicines?.length) {
          toast.error("Couldn't read any medicines. Try a clearer photo or use Manual.");
          return;
        }
        const enriched = result.medicines.map((m) => ({
          ...m,
          name: m.name && m.name !== "Unknown" ? m.name : "",
          times: parseTimes(m.frequency),
          keep: true,
        }));
        setResults(enriched);
        const hasUnconfirmed = enriched.some((m) => !m.name || m.confidence === "low");
        setNeedsReview(result.needs_review || hasUnconfirmed);
        result.warnings?.forEach((w) => toast.warning(w));
        if (hasUnconfirmed) {
          toast.warning(
            "Some medicines are unrecognized or unconfirmed! They have been highlighted in red for review.",
            { duration: 8000 },
          );
        }
        const histId = addScanHistory({
          mode: "rx",
          name: `Prescription · ${enriched.length} med${enriched.length > 1 ? "s" : ""}`,
          summary:
            enriched
              .map((e) => e.name || "Unnamed")
              .filter(Boolean)
              .join(", ") || "Needs review",
          thumb: await makeThumb(b64),
          data: enriched,
        });
        setCurrentScanId(histId);
        setIsSaved(false);
      } else if (mode === "identify") {
        const r = await identify({ data: { imageBase64: b64 } });
        if (!r?.name) return toast.error("Couldn't identify. Try a closer photo of the label.");
        setIdentified(r);
        if (r.confidence === "low") toast.warning("Low confidence — please verify with the label.");
        const histId = addScanHistory({
          mode: "identify",
          name: r.name,
          summary: [r.strength, r.form, r.generic_name].filter(Boolean).join(" · "),
          thumb: await makeThumb(b64),
          data: r,
        });
        setCurrentScanId(histId);
        setIsSaved(false);
      }
    } catch (e) {
      const err = e as Error;
      toast.error(err.message ?? "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  async function lookupManual() {
    const name = manualQuery.trim();
    if (!name) return toast.error("Type a medicine name");
    setBusy(true);
    setIdentified(null);
    try {
      const info = await drugInfo({ data: { name } });
      const r: Identified = {
        name: info.drug_name ?? name,
        what_for: info.what_for ?? undefined,
        how_it_works: info.how_it_works ?? undefined,
        common_side_effects: info.common_side_effects ?? [],
        serious_side_effects: info.serious_side_effects ?? [],
        interactions: info.interactions ?? [],
        missed_dose: info.missed_dose ?? undefined,
        pregnancy_warning: info.pregnancy_warning ?? undefined,
        confidence: "medium",
      };
      setIdentified(r);
      const histId = addScanHistory({
        mode: "manual",
        name: r.name,
        summary: [info.what_for].filter(Boolean).join(" · ").slice(0, 120),
        data: r,
      });
      setCurrentScanId(histId);
      setIsSaved(false);
    } catch (e) {
      const err = e as Error;
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveAll() {
    if (!user || !results) return;
    const toSave = results.filter((r) => r.keep);
    if (!toSave.length) return toast.error("Select at least one medicine to keep");
    if (toSave.some((r) => !r.name.trim())) return toast.error("All kept medicines need a name");

    // Require times to be set - prevent saving without any timing
    if (toSave.some((r) => !r.times || r.times.length === 0)) {
      return toast.error("Each selected medicine must have at least one reminder time set.");
    }

    setBusy(true);
    try {
      const rows = toSave.map((r) => ({
        user_id: user.id,
        name: r.name.trim(),
        dosage: r.dosage || "—",
        drug_key: r.name.trim().toLowerCase(),
        times: r.times,
        frequency_type: "daily",
        instructions: [r.frequency, r.duration, r.instructions].filter(Boolean).join(" · ") || null,
        is_active: true,
      }));
      const { data, error } = await supabase.from("medicines").insert(rows).select("id");
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["medicines-all"] });
      toast.success(`${rows.length} reminder${rows.length > 1 ? "s" : ""} added 🎉`);
      const first = data?.[0]?.id;
      if (first) navigate({ to: "/medicine/$id", params: { id: first } });
      else navigate({ to: "/today" });
    } catch (e) {
      const err = e as Error;
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveIdentified() {
    if (!user || !identified) return;

    // Require times to be set - prevent saving without any timing
    if (!identifiedTimes || identifiedTimes.length === 0) {
      return toast.error("Please add at least one reminder time for this medicine.");
    }

    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("medicines")
        .insert({
          user_id: user.id,
          name: identified.name,
          dosage: identified.strength || "—",
          drug_key: identified.name.trim().toLowerCase(),
          times: identifiedTimes,
          frequency_type: "daily",
          instructions: identified.form ?? null,
          form: identified.form ?? null,
          is_active: true,
        } as unknown as Record<string, unknown>)
        .select("id")
        .single();
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["medicines-all"] });
      toast.success("Saved to your meds");
      navigate({ to: "/medicine/$id", params: { id: data.id } });
    } catch (e) {
      const err = e as Error;
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setResults(null);
    setIdentified(null);
    setIdentifiedTimes(["08:00"]);
    setNeedsReview(false);
    setManualQuery("");
    setPhotoPreview(null);
    setCurrentScanId(null);
    setIsSaved(false);
  }

  const hasResult = results || identified;

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { staggerChildren: 0.04 } },
      }}
      className="px-5 pt-6 pb-20"
    >
      <motion.button
        variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
        onClick={() => navigate({ to: "/today" })}
        className="flex items-center gap-1.5 text-sm text-muted-foreground mb-4 active:scale-95 transition-transform"
      >
        <ArrowLeft className="size-4" /> Back
      </motion.button>

      <motion.div
        variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
        className="flex items-start justify-between gap-3"
      >
        <div className="min-w-0">
          <h1 className="text-2xl font-bold font-display tracking-tight">Scan & Look up</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {mode === "rx"
              ? "Snap a prescription — we'll set reminders for you."
              : mode === "identify"
                ? "Snap any pill, box or label — get full drug details."
                : "Type a name and learn what it does."}
          </p>
        </div>
        <button
          onClick={() => navigate({ to: "/scan-history" })}
          className="shrink-0 h-10 px-3 rounded-xl border border-border bg-card text-xs font-semibold flex items-center gap-1.5 active:scale-95"
        >
          <HistoryIcon className="size-4" /> History
        </button>
      </motion.div>

      {!hasResult && (
        <>
          {/* Mode tabs — 3 options */}
          <div className="mt-5 grid grid-cols-3 gap-1 p-1 rounded-2xl bg-muted/60 border border-border">
            <ModeTab
              active={mode === "identify"}
              onClick={() => {
                setMode("identify");
                reset();
              }}
              icon={ScanSearch}
              label="Identify"
            />
            <ModeTab
              active={mode === "rx"}
              onClick={() => {
                setMode("rx");
                reset();
              }}
              icon={FileText}
              label="Rx"
            />
            <ModeTab
              active={mode === "manual"}
              onClick={() => {
                setMode("manual");
                reset();
              }}
              icon={Type}
              label="Manual"
            />
          </div>

          {mode === "manual" ? (
            <div className="mt-5 space-y-3">
              <div
                className="rounded-2xl border border-border bg-card p-5"
                style={{ boxShadow: "var(--shadow-soft)" }}
              >
                <label className="text-sm font-semibold">Medicine name</label>
                <input
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && lookupManual()}
                  placeholder="e.g. Metformin, Atorvastatin"
                  className="w-full mt-2 h-12 px-3 rounded-xl bg-background border border-input text-base focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <button
                  onClick={lookupManual}
                  disabled={busy || !manualQuery.trim()}
                  className="w-full mt-3 h-12 rounded-xl text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
                  style={{ background: "var(--gradient-primary)" }}
                >
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                  Look up details
                </button>
              </div>
              <DisclaimerCard compact />
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {/* Capture frame */}
              <div
                className="relative aspect-[4/3] rounded-3xl border-2 border-dashed border-border bg-card flex flex-col items-center justify-center text-muted-foreground overflow-hidden"
                style={!photoPreview ? { background: "var(--gradient-hero)" } : undefined}
              >
                {photoPreview && (
                  <img
                    src={photoPreview}
                    alt="Scan preview"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                {busy ? (
                  <>
                    {photoPreview && (
                      <div className="absolute inset-0 bg-black/45 backdrop-blur-[1.5px]" />
                    )}
                    {/* Floating Holographic Grid */}
                    <div className="absolute inset-0 premium-scan-grid opacity-60 pointer-events-none" />

                    {/* Scanning Sweep beam */}
                    <div
                      className="absolute inset-x-0 h-full overflow-hidden pointer-events-none"
                      style={{ top: 0 }}
                    >
                      <div className="absolute left-0 right-0 h-[3px] bg-gradient-to-r from-transparent via-primary to-transparent animate-scan-sweep shadow-[0_0_24px_8px_var(--primary)]" />
                    </div>

                    {/* Soft central radar pulse */}
                    <div className="absolute inset-8 rounded-[2rem] border border-primary/30 animate-scan-pulse pointer-events-none" />

                    {/* Laser Corner Brackets pulsing in focus */}
                    {[
                      "top-4 left-4 border-t-[3px] border-l-[3px]",
                      "top-4 right-4 border-t-[3px] border-r-[3px]",
                      "bottom-4 left-4 border-b-[3px] border-l-[3px]",
                      "bottom-4 right-4 border-b-[3px] border-r-[3px]",
                    ].map((c) => (
                      <div
                        key={c}
                        className={`absolute ${c} size-8 rounded-lg border-primary animate-corner-pulse pointer-events-none`}
                      />
                    ))}

                    {/* Futuristic Glassmorphic HUD overlay */}
                    <div className="relative z-10 flex flex-col items-center max-w-[245px] p-5 rounded-2xl bg-black/60 backdrop-blur-md border border-white/10 shadow-2xl">
                      <div className="size-14 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center animate-pulse mb-3">
                        <Sparkles
                          className="size-7 text-primary animate-spin"
                          style={{ animationDuration: "6s" }}
                        />
                      </div>
                      <p className="text-sm font-bold text-white tracking-wide uppercase text-center font-mono">
                        AI Scanning...
                      </p>
                      <p className="text-[11px] text-white/80 mt-1.5 text-center leading-normal">
                        Analyzing chemical structures & handwriting
                      </p>
                    </div>
                  </>
                ) : !photoPreview ? (
                  <>
                    <Camera className="size-10 text-primary" />
                    <p className="mt-3 text-sm font-medium text-foreground">
                      {mode === "rx"
                        ? "Take a clear photo of your Rx"
                        : "Center the medicine or label"}
                    </p>
                    <p className="text-xs">Make sure all text is readable</p>
                  </>
                ) : null}
              </div>

              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFile(f);
                  e.target.value = "";
                }}
              />
              <input
                ref={galleryRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFile(f);
                  e.target.value = "";
                }}
              />

              <button
                onClick={() => cameraRef.current?.click()}
                disabled={busy}
                className="w-full h-12 rounded-xl text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
                style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-soft)" }}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
                Take photo
              </button>
              <button
                onClick={() => galleryRef.current?.click()}
                disabled={busy}
                className="w-full h-12 rounded-xl border border-border bg-card font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
              >
                <Upload className="size-4" /> Upload from gallery
              </button>

              <DisclaimerCard compact />
            </div>
          )}
        </>
      )}

      {/* Rx results — editable */}
      {results && (
        <div className="mt-6 space-y-3 pb-4">
          <ReviewDisclaimer />
          {needsReview && (
            <div className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm">
              Some fields look unclear — please double-check before saving.
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            Found {results.length} medicine{results.length > 1 ? "s" : ""}. Toggle the ones you want
            to keep, edit anything, then save.
          </p>
          <ul className="space-y-2.5">
            {results.map((r, i) => {
              const isUnconfirmed =
                !r.name.trim() || r.name.toLowerCase() === "unknown" || r.confidence === "low";
              return (
                <li
                  key={i}
                  className={`rounded-2xl border p-4 transition-all ${
                    r.keep
                      ? isUnconfirmed
                        ? "bg-red-50/40 dark:bg-red-950/10 border-red-400 dark:border-red-900/40 ring-1 ring-red-500/10"
                        : "bg-card border-border"
                      : "bg-muted/40 border-muted opacity-60"
                  }`}
                  style={{ boxShadow: "var(--shadow-soft)" }}
                >
                  {isUnconfirmed && r.keep && (
                    <div className="mb-3 rounded-xl border border-red-500/20 bg-red-500/10 dark:bg-red-950/20 p-2.5 text-xs text-red-600 dark:text-red-400 font-medium flex items-start gap-2 animate-pulse">
                      <AlertOctagon className="size-4 shrink-0 text-red-500 mt-0.5" />
                      <div className="flex-1">
                        <span className="font-bold uppercase tracking-wider text-[9px] bg-red-500/20 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded mr-1.5">
                          Verification Needed
                        </span>
                        {r.confidence === "low"
                          ? "AI confidence is low on this prescription line item. Please verify accuracy against your doctor's copy."
                          : "This medication could not be clearly recognized. Please type the correct name manually."}
                      </div>
                    </div>
                  )}
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setResults((a) => a!.map((x, j) => (j === i ? { ...x, keep: !x.keep } : x)))
                      }
                      className={`size-6 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                        r.keep
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-border bg-background"
                      }`}
                      aria-label={r.keep ? "Don't keep" : "Keep"}
                    >
                      {r.keep && <Check className="size-3.5" strokeWidth={3} />}
                    </button>
                    <input
                      value={r.name}
                      placeholder="Medicine name"
                      onChange={(e) =>
                        setResults((arr) =>
                          arr!.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)),
                        )
                      }
                      className="flex-1 font-semibold text-foreground bg-transparent focus:outline-none border-b border-transparent focus:border-primary shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => handleShowDetails(r.name)}
                      disabled={!r.name.trim() || !!medDetailsLoadingName}
                      className="h-7 px-2 border border-primary/20 bg-primary/10 hover:bg-primary/20 text-primary text-[10px] font-bold rounded-lg flex items-center gap-1 transition-colors shrink-0 disabled:opacity-50"
                    >
                      {medDetailsLoadingName === r.name ? (
                        <>
                          <Loader2 className="size-3 animate-spin text-primary" />
                          <span>Finding...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="size-3 text-primary animate-pulse" />
                          <span>Details</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setResults((a) => a!.filter((_, j) => j !== i))}
                      className="size-7 rounded-lg text-muted-foreground hover:text-coral flex items-center justify-center shrink-0"
                      aria-label="Remove"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <Field
                      label="Dosage"
                      value={r.dosage}
                      onChange={(v) =>
                        setResults((a) => a!.map((x, j) => (j === i ? { ...x, dosage: v } : x)))
                      }
                    />
                    <Field
                      label="Frequency"
                      value={r.frequency}
                      onChange={(v) =>
                        setResults((a) => a!.map((x, j) => (j === i ? { ...x, frequency: v } : x)))
                      }
                    />
                    <Field
                      label="Duration"
                      value={r.duration}
                      onChange={(v) =>
                        setResults((a) => a!.map((x, j) => (j === i ? { ...x, duration: v } : x)))
                      }
                    />
                    <Field
                      label="Instructions"
                      value={r.instructions}
                      onChange={(v) =>
                        setResults((a) =>
                          a!.map((x, j) => (j === i ? { ...x, instructions: v } : x)),
                        )
                      }
                    />
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-xs font-semibold text-muted-foreground">Reminder times</p>
                      {!r.times.length && (
                        <span className="text-[10px] text-destructive font-semibold">
                          * Timing required to save
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {r.times.map((t, ti) => (
                        <div
                          key={ti}
                          className="flex items-center gap-1 rounded-lg bg-muted/60 px-1.5 py-1"
                        >
                          <input
                            type="time"
                            value={t}
                            onChange={(e) =>
                              setResults((a) =>
                                a!.map((x, j) =>
                                  j === i
                                    ? {
                                        ...x,
                                        times: x.times.map((tt, k) =>
                                          k === ti ? e.target.value : tt,
                                        ),
                                      }
                                    : x,
                                ),
                              )
                            }
                            className="bg-transparent text-xs text-foreground w-20 focus:outline-none font-medium text-foreground"
                          />
                          <span className="text-[10px] text-muted-foreground tabular-nums">
                            {to12h(t)}
                          </span>
                          {r.times.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setResults((a) =>
                                  a!.map((x, j) =>
                                    j === i
                                      ? { ...x, times: x.times.filter((_, k) => k !== ti) }
                                      : x,
                                  ),
                                )
                              }
                              className="text-coral"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setResults((a) =>
                            a!.map((x, j) =>
                              j === i ? { ...x, times: [...x.times, "12:00"] } : x,
                            ),
                          )
                        }
                        className="rounded-lg border border-dashed border-border px-2 py-1 text-xs flex items-center gap-1 text-muted-foreground"
                      >
                        <span>+</span> Add time
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-2 pt-2">
            <div className="flex gap-2">
              <button
                onClick={reset}
                className="flex-1 h-11 rounded-xl border border-border bg-card text-sm font-semibold active:scale-95 transition-transform"
              >
                Retry
              </button>

              <button
                onClick={handleSaveScan}
                disabled={!currentScanId}
                className={`flex-1 h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform border border-border ${
                  isSaved
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500 font-bold"
                    : "bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                <FolderHeart
                  className={`size-4 ${isSaved ? "fill-emerald-500 text-emerald-500" : ""}`}
                />
                {isSaved ? "Saved 📁" : "Save"}
              </button>
            </div>

            <button
              onClick={saveAll}
              disabled={busy}
              className="w-full h-11 rounded-xl text-primary-foreground text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
              style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-soft)" }}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Bell className="size-4" />}
              Set reminder{results.filter((r) => r.keep).length > 1 ? "s" : ""}
            </button>

            {isSaved && (
              <button
                type="button"
                onClick={downloadDrugReport}
                className="text-xs text-primary underline active:scale-95 transition-transform text-center py-1 mt-1 shrink-0"
              >
                Download full text report to device
              </button>
            )}
          </div>
        </div>
      )}

      {/* Identify / Manual results */}
      {identified && (
        <div className="mt-6 space-y-3 pb-4">
          <div
            className="rounded-2xl p-5 text-primary-foreground"
            style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-lift)" }}
          >
            <div className="flex items-center gap-2">
              <Pill className="size-5 opacity-90" />
              <span className="text-xs uppercase tracking-wide opacity-80">
                {mode === "manual" ? "Drug info" : "Identified"}
              </span>
              <span
                className={`ml-auto text-[10px] uppercase font-semibold tracking-wider px-2 py-0.5 rounded-full ${
                  identified.confidence === "high"
                    ? "bg-white/25"
                    : identified.confidence === "medium"
                      ? "bg-warning/40"
                      : "bg-destructive/40"
                }`}
              >
                {identified.confidence}
              </span>
            </div>
            <h2 className="text-2xl font-bold mt-2 font-display">{identified.name}</h2>
            {identified.generic_name && (
              <p className="opacity-90 text-sm">{identified.generic_name}</p>
            )}
            <p className="opacity-90 mt-1 text-sm">
              {[identified.strength, identified.form].filter(Boolean).join(" · ")}
            </p>
          </div>

          {identified.note && (
            <div className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-muted-foreground">
              {identified.note}
            </div>
          )}

          <InfoBlock icon={Activity} title="What it's for" body={identified.what_for} />
          <InfoBlock icon={Pill} title="How it works" body={identified.how_it_works} />
          <InfoList
            icon={AlertOctagon}
            title="Common side effects"
            tone="warning"
            items={identified.common_side_effects}
          />
          <InfoList
            icon={AlertOctagon}
            title="Serious side effects"
            tone="destructive"
            items={identified.serious_side_effects}
          />
          <InfoBlock icon={Clock} title="If you miss a dose" body={identified.missed_dose} />
          <InfoList icon={Utensils} title="Interactions" items={identified.interactions} />
          <InfoBlock icon={Baby} title="Pregnancy" body={identified.pregnancy_warning} />

          {/* Reminder Times Selection */}
          <div
            className="rounded-2xl border border-border bg-card p-4 space-y-3"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Set Reminder Times
              </p>
              {!identifiedTimes.length && (
                <span className="text-[10px] text-destructive font-semibold">
                  * Timing required to save
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {identifiedTimes.map((t, ti) => (
                <div
                  key={ti}
                  className="flex items-center gap-1.5 rounded-lg bg-muted/65 px-2 py-1 border border-border/40"
                >
                  <input
                    type="time"
                    value={t}
                    onChange={(e) =>
                      setIdentifiedTimes((arr) =>
                        arr.map((tt, k) => (k === ti ? e.target.value : tt)),
                      )
                    }
                    className="bg-transparent text-xs w-20 focus:outline-none font-medium text-foreground"
                  />
                  <span className="text-[10px] text-muted-foreground font-semibold tabular-nums">
                    {to12h(t)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIdentifiedTimes((arr) => arr.filter((_, k) => k !== ti))}
                    className="text-coral hover:text-red-500 transition-colors ml-1"
                    title="Remove time"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setIdentifiedTimes((arr) => [...arr, "12:00"])}
                className="rounded-lg border border-dashed border-border px-2.5 py-1 text-xs flex items-center gap-1 text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors bg-card/50"
              >
                <span>+</span> Add time
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <div className="flex gap-2">
              <button
                onClick={reset}
                className="flex-1 h-11 rounded-xl border border-border bg-card text-sm font-semibold active:scale-95"
              >
                {mode === "manual" ? "Look up another" : "Scan another"}
              </button>

              <button
                onClick={handleSaveScan}
                disabled={!currentScanId}
                className={`flex-1 h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform border border-border ${
                  isSaved
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500 font-bold"
                    : "bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                <FolderHeart
                  className={`size-4 ${isSaved ? "fill-emerald-500 text-emerald-500" : ""}`}
                />
                {isSaved ? "Saved 📁" : "Save"}
              </button>
            </div>

            <button
              onClick={saveIdentified}
              disabled={busy}
              className="w-full h-11 rounded-xl text-primary-foreground text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
              style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-soft)" }}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Bell className="size-4" />}
              Set reminder
            </button>

            {isSaved && (
              <button
                type="button"
                onClick={downloadDrugReport}
                className="text-xs text-primary underline active:scale-95 transition-transform text-center py-1 mt-1 shrink-0"
              >
                Download medical details report
              </button>
            )}
          </div>

          <DisclaimerCard compact />
        </div>
      )}

      {/* Verified Medicine Details Modal */}
      {activeMedDetails && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="bg-card border border-border rounded-3xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
            style={{ boxShadow: "var(--shadow-lg)" }}
          >
            {/* Header */}
            <div className="p-5 border-b border-border/60 bg-muted/20 flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold tracking-wider text-primary uppercase bg-primary/15 px-2 py-0.5 rounded">
                  Validated Medicine Report
                </span>
                <h3 className="text-xl font-bold font-display mt-1 text-foreground">
                  {activeMedDetails.drug_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveMedDetails(null)}
                className="size-8 rounded-xl flex items-center justify-center hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-all border border-border/40"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Scrollable details contents */}
            <div className="p-5 overflow-y-auto space-y-4 text-left">
              <InfoBlock icon={Activity} title="What it's for" body={activeMedDetails.what_for} />
              <InfoBlock icon={Pill} title="How it works" body={activeMedDetails.how_it_works} />
              <InfoList
                icon={AlertOctagon}
                title="Common Side Effects"
                items={activeMedDetails.common_side_effects}
              />
              <InfoList
                icon={AlertOctagon}
                title="Serious Side Effects"
                items={activeMedDetails.serious_side_effects}
                tone="destructive"
              />
              <InfoBlock
                icon={Clock}
                title="If you miss a dose"
                body={activeMedDetails.missed_dose}
              />
              <InfoList
                icon={Utensils}
                title="Interactions"
                items={activeMedDetails.interactions}
              />
              <InfoBlock icon={Baby} title="Pregnancy" body={activeMedDetails.pregnancy_warning} />

              <div className="flex gap-1.5 items-center justify-center text-[10px] text-muted-foreground pt-3 border-t border-border/40">
                <Sparkles className="size-3 text-primary animate-pulse" />
                <span>Verified & parsed using clinical AI models with live search grounding</span>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-border/40 bg-muted/10 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveMedDetails(null)}
                className="px-4 py-2 bg-foreground text-background font-semibold text-sm rounded-xl hover:opacity-90 active:scale-95 transition-all"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function ModeTab({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: LucideIcon;
  label: string;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.95 }}
      className={`relative h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors z-10 ${
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground/80"
      }`}
    >
      {active && (
        <motion.div
          layoutId="activeTabBadge"
          className="absolute inset-0 bg-card rounded-xl shadow-sm z-[-1]"
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        />
      )}
      <Icon className="size-3.5 relative z-10" />
      <span className="relative z-10">{label}</span>
    </motion.button>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full mt-0.5 text-sm text-foreground bg-transparent border-b border-border focus:outline-none focus:border-primary py-1"
      />
    </label>
  );
}

function InfoBlock({
  icon: Icon,
  title,
  body,
}: {
  icon: LucideIcon;
  title: string;
  body?: string | null;
}) {
  if (!body) return null;
  return (
    <div
      className="rounded-xl bg-card border border-border p-4"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 text-primary" /> {title}
      </div>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{body}</p>
    </div>
  );
}

function InfoList({
  icon: Icon,
  title,
  items,
  tone,
}: {
  icon: LucideIcon;
  title: string;
  items?: string[];
  tone?: "warning" | "destructive";
}) {
  if (!items?.length) return null;
  const color =
    tone === "destructive"
      ? "text-destructive"
      : tone === "warning"
        ? "text-warning"
        : "text-primary";
  return (
    <div
      className="rounded-xl bg-card border border-border p-4"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className={`size-4 ${color}`} /> {title}
      </div>
      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-primary mt-1.5 size-1 rounded-full bg-primary shrink-0" />
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

// Build a small thumbnail to keep localStorage tiny.
async function makeThumb(dataUrl: string, max = 160): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, w, h);
      try {
        resolve(c.toDataURL("image/jpeg", 0.6));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function parseTimes(freq: string): string[] {
  const f = (freq || "").toLowerCase();
  if (/twice|2x|bid/.test(f)) return ["09:00", "21:00"];
  if (/three|3x|tid|every 8/.test(f)) return ["08:00", "14:00", "20:00"];
  if (/four|4x|qid|every 6/.test(f)) return ["06:00", "12:00", "18:00", "00:00"];
  if (/bedtime|qhs|night/.test(f)) return ["22:00"];
  return ["09:00"];
}
