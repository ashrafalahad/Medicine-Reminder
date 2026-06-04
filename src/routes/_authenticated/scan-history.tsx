import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  getScanHistory,
  removeScanHistory,
  clearScanHistory,
  toggleSaveScan,
  type ScanHistoryItem,
} from "@/lib/scanHistory";
import {
  ArrowLeft,
  Trash2,
  ScanLine,
  FileText,
  PillBottle,
  Type,
  Image as ImageIcon,
  Heart,
  X,
  Activity,
  AlertOctagon,
  Clock,
  Utensils,
  Baby,
  Pill,
  Sparkles,
  Calendar,
  Search,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/scan-history")({ component: ScanHistory });

function modeIcon(m: ScanHistoryItem["mode"]) {
  if (m === "rx") return FileText;
  if (m === "identify") return PillBottle;
  return Type;
}

function ScanHistory() {
  const navigate = useNavigate();
  const [items, setItems] = useState<ScanHistoryItem[]>([]);
  const [filter, setFilter] = useState<"all" | "saved">("all");
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<ScanHistoryItem | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    setItems(getScanHistory());
  }, []);

  const filteredItems = items.filter((it) => {
    const matchesFilter = filter === "all" || it.saved;
    const matchesSearch =
      !search ||
      it.name.toLowerCase().includes(search.toLowerCase()) ||
      (it.summary && it.summary.toLowerCase().includes(search.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  function handleToggleSave(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    const isSavedNow = toggleSaveScan(id);
    setItems(getScanHistory());
    if (isSavedNow) {
      toast.success("Added to saved scans list 📁");
    } else {
      toast.success("Removed from saved scans");
    }
  }

  function handleDownloadReport(it: ScanHistoryItem) {
    let text = "";
    if (it.mode === "rx" && Array.isArray(it.data)) {
      text = `PRESCRIPTION REPORT\n===================\n\nCaptured: ${new Date(it.at).toLocaleString()}\n\n`;
      it.data.forEach((r: any, idx: number) => {
        text += `${idx + 1}. ${r.name || "Unnamed"} - ${r.dosage || "No dosage"}\n`;
        text += `   Times: ${(r.times || []).join(", ") || "No times"}\n`;
        if (r.instructions) text += `   Instructions: ${r.instructions}\n`;
        if (r.duration) text += `   Duration: ${r.duration}\n`;
        text += `\n`;
      });
    } else if (it.data) {
      const d = it.data;
      text = `MEDICINE PROFILE REPORT\n=======================\n\nName: ${d.name}\n`;
      if (d.generic_name) text += `Generic Name: ${d.generic_name}\n`;
      if (d.strength) text += `Strength: ${d.strength}\n`;
      if (d.form) text += `Form: ${d.form}\n\n`;

      if (d.what_for) text += `WHAT IT'S FOR:\n${d.what_for}\n\n`;
      if (d.how_it_works) text += `HOW IT WORKS:\n${d.how_it_works}\n\n`;
      if (d.common_side_effects?.length) {
        text += `COMMON SIDE EFFECTS:\n${d.common_side_effects.map((s: string) => `- ${s}`).join("\n")}\n\n`;
      }
      if (d.serious_side_effects?.length) {
        text += `SERIOUS SIDE EFFECTS:\n${d.serious_side_effects.map((s: string) => `- ${s}`).join("\n")}\n\n`;
      }
      if (d.pregnancy_warning) text += `PREGNANCY WARNING:\n${d.pregnancy_warning}\n\n`;
    }

    if (!text) return toast.error("No data to download");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${it.name.replace(/\s+/g, "_")}_saved_report.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Saved text report downloaded to device 📥");
  }

  return (
    <div className="px-5 pt-6 pb-20 relative min-h-screen">
      <button
        onClick={() => navigate({ to: "/scan" })}
        className="flex items-center gap-1.5 text-sm text-muted-foreground mb-4 select-none active:scale-95 transition-transform"
      >
        <ArrowLeft className="size-4" /> Back
      </button>

      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-display text-foreground">
            Scan history
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Every query and prescription scan you saved, kept offline.
          </p>
        </div>
        {items.length > 0 && (
          <button
            onClick={() => setShowClearConfirm(true)}
            className="h-9 px-3 rounded-xl border border-border text-xs font-semibold text-coral active:scale-95 select-none"
          >
            Clear all
          </button>
        )}
      </div>

      {showClearConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setShowClearConfirm(false)}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <div
            className="relative w-full bg-card rounded-3xl p-6 shadow-xl max-w-sm mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold font-display mb-2">Clear all scan history?</h3>
            <p className="text-muted-foreground text-sm mb-6">
              This will permanently delete all your offline scan records. Bookmarked items will also
              be removed.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 h-11 rounded-xl bg-muted text-muted-foreground font-semibold active:scale-95 transition-transform"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  clearScanHistory();
                  setItems([]);
                  setShowClearConfirm(false);
                }}
                className="flex-1 h-11 rounded-xl bg-destructive text-destructive-foreground font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform"
              >
                <Trash2 className="size-4" /> Clear all
              </button>
            </div>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-5 space-y-3">
          {/* Tabs & Search */}
          <div className="flex gap-2">
            <button
              onClick={() => setFilter("all")}
              className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition-all ${
                filter === "all"
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card border-border text-muted-foreground"
              }`}
            >
              All scans ({items.length})
            </button>
            <button
              onClick={() => setFilter("saved")}
              className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition-all flex items-center justify-center gap-1 ${
                filter === "saved"
                  ? "bg-emerald-555 border-emerald-500/20 text-emerald-500 font-bold"
                  : "bg-card border-border text-muted-foreground"
              }`}
              style={
                filter === "saved" ? { backgroundColor: "rgba(16, 185, 129, 0.1)" } : undefined
              }
            >
              <Heart className="size-3.5 fill-current" />
              Saved ({items.filter((i) => i.saved).length})
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search history..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs h-9 pl-9 pr-3 rounded-xl bg-card border border-border focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      )}

      {filteredItems.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-border p-8 text-center bg-card">
          <div className="size-12 rounded-2xl bg-accent mx-auto flex items-center justify-center mb-3 animate-float">
            <ScanLine className="size-6 text-primary" />
          </div>
          <p className="font-semibold text-foreground">No matching scans</p>
          <p className="text-sm text-muted-foreground mt-1">
            {filter === "saved"
              ? "You haven't bookmarked or saved any scans yet. Tap the heart to bookmark."
              : "No scan records match your keywords."}
          </p>
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {filteredItems.map((it) => {
            const Icon = modeIcon(it.mode);
            return (
              <li
                key={it.id}
                onClick={() => setSelectedItem(it)}
                className="rounded-2xl bg-card border border-border p-3 flex items-center gap-3 cursor-pointer hover:border-primary/50 transition-colors"
                style={{ boxShadow: "var(--shadow-soft)" }}
              >
                {it.thumb ? (
                  <img
                    src={it.thumb}
                    alt=""
                    className="size-14 rounded-xl object-cover shrink-0 border border-border/20"
                  />
                ) : (
                  <div className="size-14 rounded-xl bg-accent flex items-center justify-center shrink-0">
                    <ImageIcon className="size-5 text-primary" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Icon className="size-3.5 text-muted-foreground shrink-0" />
                    <p className="font-bold text-sm truncate text-foreground">{it.name}</p>
                  </div>
                  {it.summary && (
                    <p className="text-xs text-muted-foreground truncate">{it.summary}</p>
                  )}
                  <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Calendar className="size-3" />
                    {formatDistanceToNow(new Date(it.at), { addSuffix: true })}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => handleToggleSave(e, it.id)}
                    className="size-9 rounded-xl flex items-center justify-center transition-colors active:scale-90 hover:bg-muted"
                    title={it.saved ? "Remove from Saved" : "Bookmark / Save Scan"}
                  >
                    <Heart
                      className={`size-4.5 transition-transform ${it.saved ? "text-emerald-500 fill-emerald-500 scale-110 animate-pulse" : "text-muted-foreground"}`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeScanHistory(it.id);
                      setItems(getScanHistory());
                    }}
                    className="size-9 rounded-xl text-muted-foreground hover:text-coral hover:bg-muted flex items-center justify-center transition-colors active:scale-95"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* DETAILED MODAL OVERLAY */}
      {selectedItem && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-end justify-center">
          <div className="bg-card w-full max-w-lg rounded-t-[2.5rem] border-t border-border p-6 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-slide-up">
            <div className="flex items-center justify-between border-b border-border pb-4 shrink-0">
              <div className="flex items-center gap-2">
                {selectedItem.thumb ? (
                  <img
                    src={selectedItem.thumb}
                    alt=""
                    className="size-10 rounded-lg object-cover shrink-0 border border-border"
                  />
                ) : (
                  <div className="size-10 rounded-lg bg-accent flex items-center justify-center shrink-0">
                    <ImageIcon className="size-4 text-primary" />
                  </div>
                )}
                <div>
                  <h3 className="font-bold text-base text-foreground line-clamp-1">
                    {selectedItem.name}
                  </h3>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <code className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-muted">
                      {selectedItem.mode} info
                    </code>
                    <span>·</span>
                    {formatDistanceToNow(new Date(selectedItem.at), { addSuffix: true })}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedItem(null)}
                className="size-8 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors"
              >
                <X className="size-4 text-foreground" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
              {/* Detailed Prescription Scan */}
              {selectedItem.mode === "rx" && Array.isArray(selectedItem.data) ? (
                <div className="space-y-4">
                  <div className="p-4 bg-muted/40 rounded-2xl border border-border">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                      Prescribed Medicines Found
                    </p>
                    <ul className="space-y-3">
                      {selectedItem.data.map((med: any, i: number) => (
                        <li
                          key={i}
                          className="bg-card p-3 rounded-xl border border-border/80 flex justify-between items-start"
                        >
                          <div>
                            <p className="font-bold text-sm text-foreground flex items-center gap-1.5">
                              <Pill className="size-3.5 text-primary" />
                              {med.name || "Unnamed"}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Dosage: {med.dosage || "—"}
                            </p>
                            {(med.instructions || med.frequency) && (
                              <p className="text-xs text-muted-foreground mt-1 bg-muted px-2 py-1 rounded">
                                {[med.frequency, med.instructions, med.duration]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            )}
                          </div>
                          {med.times && med.times.length > 0 && (
                            <div className="text-right">
                              <span className="text-[10px] bg-primary/10 text-primary font-bold px-1.5 py-0.5 rounded">
                                {med.times.length} day dose{med.times.length > 1 ? "s" : ""}
                              </span>
                              <p className="text-[10px] text-muted-foreground mt-1 block">
                                {med.times.join(", ")}
                              </p>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : selectedItem.data ? (
                /* Detailed Drug Lookup */
                <div className="space-y-3">
                  <div className="rounded-2xl bg-gradient-to-r from-primary/10 to-primary/5 p-4 border border-primary/10">
                    <p className="text-[10px] uppercase font-bold text-primary tracking-wide">
                      Structured Information
                    </p>
                    <h4 className="text-lg font-bold text-foreground mt-1">
                      {selectedItem.data.name}
                    </h4>
                    {selectedItem.data.generic_name && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Generic format: {selectedItem.data.generic_name}
                      </p>
                    )}
                    {selectedItem.data.strength && (
                      <p className="text-xs text-muted-foreground mt-1 font-semibold">
                        {selectedItem.data.strength} · {selectedItem.data.form || "Medicine"}
                      </p>
                    )}
                  </div>

                  {selectedItem.data.what_for && (
                    <div className="p-3.5 bg-card border border-border rounded-xl">
                      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Activity className="size-4 text-primary shrink-0" /> What it's for
                      </p>
                      <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                        {selectedItem.data.what_for}
                      </p>
                    </div>
                  )}

                  {selectedItem.data.how_it_works && (
                    <div className="p-3.5 bg-card border border-border rounded-xl">
                      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Pill className="size-4 text-primary shrink-0" /> How it works
                      </p>
                      <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                        {selectedItem.data.how_it_works}
                      </p>
                    </div>
                  )}

                  {selectedItem.data.common_side_effects?.length > 0 && (
                    <div className="p-3.5 bg-card border border-border rounded-xl">
                      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <AlertOctagon className="size-4 text-amber-500 shrink-0" /> Common side
                        effects
                      </p>
                      <ul className="list-disc pl-4 text-xs text-muted-foreground mt-1.5 whitespace-pre-line space-y-0.5">
                        {selectedItem.data.common_side_effects.map((ef: string, idx: number) => (
                          <li key={idx}>{ef}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedItem.data.serious_side_effects?.length > 0 && (
                    <div className="p-3.5 bg-card border border-border rounded-xl border-destructive/20 bg-destructive/5 text-destructive-foreground">
                      <p className="text-xs font-semibold text-destructive flex items-center gap-1.5">
                        <AlertOctagon className="size-4 text-destructive shrink-0" /> Serious
                        symptoms to watch out
                      </p>
                      <ul className="list-disc pl-4 text-xs text-muted-foreground mt-1.5 space-y-0.5">
                        {selectedItem.data.serious_side_effects.map((ef: string, idx: number) => (
                          <li key={idx} className="text-muted-foreground">
                            {ef}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedItem.data.missed_dose && (
                    <div className="p-3.5 bg-card border border-border rounded-xl">
                      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Clock className="size-4 text-primary shrink-0" /> If you miss a dose
                      </p>
                      <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                        {selectedItem.data.missed_dose}
                      </p>
                    </div>
                  )}

                  {selectedItem.data.pregnancy_warning && (
                    <div className="p-3.5 bg-card border border-border rounded-xl">
                      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Baby className="size-4 text-primary shrink-0" /> Pregnancy Warning
                      </p>
                      <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                        {selectedItem.data.pregnancy_warning}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No extra details stored for this item.
                </p>
              )}
            </div>

            <div className="border-t border-border pt-4 pb-2 flex gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleDownloadReport(selectedItem)}
                className="flex-1 h-11 rounded-xl bg-primary text-primary-foreground text-sm font-semibold select-none active:scale-95 transition-all text-center flex items-center justify-center gap-1.5"
              >
                Download medical text report
              </button>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="flex-1 h-11 rounded-xl border border-border text-sm font-semibold select-none active:scale-95 transition-all text-center"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
