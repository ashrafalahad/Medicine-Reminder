// localStorage-backed scan history (lightweight, no DB needed)
export type ScanHistoryItem = {
  id: string;
  mode: "identify" | "rx" | "manual";
  at: string;
  name: string;
  summary: string;
  thumb?: string; // small data URL for preview
  data: any; // full result payload
  saved?: boolean; // explicit bookmarked or saved status from user
};

const KEY = "medimind-scan-history";
const MAX = 50; // bump max slightly for better retention

export function getScanHistory(): ScanHistoryItem[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function addScanHistory(item: Omit<ScanHistoryItem, "id" | "at">): string {
  const all = getScanHistory();
  const id = crypto.randomUUID();
  all.unshift({ ...item, id, at: new Date().toISOString() });
  localStorage.setItem(KEY, JSON.stringify(all.slice(0, MAX)));
  return id;
}

export function toggleSaveScan(id: string) {
  const all = getScanHistory();
  const index = all.findIndex((i) => i.id === id);
  if (index !== -1) {
    all[index].saved = !all[index].saved;
    localStorage.setItem(KEY, JSON.stringify(all));
    return all[index].saved;
  }
  return false;
}

export function markScanAsSaved(id: string) {
  const all = getScanHistory();
  const index = all.findIndex((i) => i.id === id);
  if (index !== -1) {
    all[index].saved = true;
    localStorage.setItem(KEY, JSON.stringify(all));
  }
}

export function removeScanHistory(id: string) {
  localStorage.setItem(KEY, JSON.stringify(getScanHistory().filter((i) => i.id !== id)));
}

export function clearScanHistory() {
  localStorage.removeItem(KEY);
}

export function getScanItem(id: string): ScanHistoryItem | undefined {
  return getScanHistory().find((i) => i.id === id);
}
