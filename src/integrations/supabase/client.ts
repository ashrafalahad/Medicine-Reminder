/* eslint-disable prefer-const */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// Let's seed initial data if not present in storage.
const SEED_MEDICINES: any[] = [];

const SEED_DOCTORS: any[] = [];

// Generate seven days of historical logs
function generateSeedLogs() {
  return [];
}

// Clear any old, pre-populated localStorage seed keys to give existing users
// a clean-slate starting point and ensure they can create they own reminders.
if (typeof window !== "undefined" && !localStorage.getItem("medimind_cleaned_seed_v3")) {
  localStorage.removeItem("medimind_table_medicines");
  localStorage.removeItem("medimind_table_adherence_logs");
  localStorage.removeItem("medimind_table_doctors");
  localStorage.removeItem("medimind_table_drug_info_cache");
  localStorage.setItem("medimind_cleaned_seed_v3", "true");
}

// In-Memory storage fallback for Server-Side Rendering
const mockMemoryDb: Record<string, any[]> = {
  medicines: [...SEED_MEDICINES],
  doctors: [...SEED_DOCTORS],
  adherence_logs: generateSeedLogs(),
  profiles: [{ id: "demo-user-123", email: "demo@medimind.ai", name: "Guest User" }],
  drug_info_cache: [],
};

// Access LocalStorage if in browser, otherwise fallback to in-memory DB
function getTableData(table: string): any[] {
  if (typeof window === "undefined") {
    let list = mockMemoryDb[table] || [];
    if (table === "adherence_logs") {
      const medicines = mockMemoryDb["medicines"] || [];
      list = list.map((row) => {
        const med = medicines.find((m) => m.id === row.medicine_id);
        return {
          ...row,
          medicines: med ? { id: med.id, name: med.name, dosage: med.dosage } : null,
        };
      });
    }
    return list;
  }
  const key = `medimind_table_${table}`;
  const val = localStorage.getItem(key);
  if (!val) {
    let initial: any[] = [];
    if (table === "medicines") initial = SEED_MEDICINES;
    else if (table === "doctors") initial = SEED_DOCTORS;
    else if (table === "adherence_logs") initial = generateSeedLogs();
    else if (table === "profiles")
      initial = [{ id: "demo-user-123", email: "demo@medimind.ai", name: "Guest User" }];
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }
  let list = JSON.parse(val);
  if (table === "adherence_logs") {
    const medKey = "medimind_table_medicines";
    const medVal = localStorage.getItem(medKey);
    const medicines = medVal ? JSON.parse(medVal) : [];
    list = list.map((row: any) => {
      const med = medicines.find((m: any) => m.id === row.medicine_id);
      return {
        ...row,
        medicines: med ? { id: med.id, name: med.name, dosage: med.dosage } : null,
      };
    });
  }
  return list;
}

function setTableData(table: string, data: any[]) {
  if (typeof window === "undefined") {
    mockMemoryDb[table] = data;
    return;
  }
  const key = `medimind_table_${table}`;
  localStorage.setItem(key, JSON.stringify(data));
}

// Simulated Supabase clients
function createMockClient() {
  console.log(
    "%c[Supabase Mock] Active! Operating in client-side storage mode.",
    "color: #108ee9; font-weight: bold;",
  );

  const authStateListeners: Array<(event: string, session: any) => void> = [];

  const getSessionFromStorage = () => {
    if (typeof window === "undefined") {
      return {
        user: { id: "demo-user-123", email: "demo@medimind.ai" },
        expires_at: 9999999999,
      };
    }
    const sessionStr = localStorage.getItem("medimind_demo_session");
    if (!sessionStr) {
      // Create a default demo session automatically so user is logged in
      const defaultSession = {
        user: { id: "demo-user-123", email: "demo@medimind.ai" },
        expires_at: 9999999999,
      };
      localStorage.setItem("medimind_demo_session", JSON.stringify(defaultSession));
      return defaultSession;
    }
    return JSON.parse(sessionStr);
  };

  const setSessionInStorage = (session: any) => {
    if (typeof window === "undefined") return;
    if (session) {
      localStorage.setItem("medimind_demo_session", JSON.stringify(session));
    } else {
      localStorage.removeItem("medimind_demo_session");
    }
  };

  const auth = {
    onAuthStateChange: (cb: any) => {
      authStateListeners.push(cb);
      // Immediately notify about the current session
      const session = getSessionFromStorage();
      cb("SIGNED_IN", session);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              const idx = authStateListeners.indexOf(cb);
              if (idx !== -1) authStateListeners.splice(idx, 1);
            },
          },
        },
      };
    },
    getSession: async () => {
      const session = getSessionFromStorage();
      return { data: { session }, error: null };
    },
    signInWithPassword: async (credentials: any) => {
      const session = {
        user: { id: "demo-user-123", email: credentials.email || "demo@medimind.ai" },
        expires_at: 9999999999,
      };
      setSessionInStorage(session);
      authStateListeners.forEach((listener) => listener("SIGNED_IN", session));
      return { data: { session }, error: null };
    },
    signUp: async (credentials: any) => {
      const session = {
        user: { id: "demo-user-123", email: credentials.email || "demo@medimind.ai" },
        expires_at: 9999999999,
      };
      setSessionInStorage(session);
      authStateListeners.forEach((listener) => listener("SIGNED_IN", session));
      return { data: { session }, error: null };
    },
    signOut: async () => {
      setSessionInStorage(null);
      authStateListeners.forEach((listener) => listener("SIGNED_OUT", null));
      if (typeof window !== "undefined") {
        window.location.reload();
      }
      return { error: null };
    },
    signOutAdmin: async () => {
      return { error: null };
    },
    setSession: async (tokens: any) => {
      const session = {
        user: { id: "demo-user-123", email: "demo@medimind.ai" },
        ...tokens,
      };
      setSessionInStorage(session);
      return { data: { session }, error: null };
    },
    getClaims: async (token: string) => {
      return { data: { claims: { sub: "demo-user-123" } }, error: null };
    },
  };

  const makeQueryBuilder = (table: string) => {
    let filters: Array<(row: any) => boolean> = [];
    let sorters: Array<(a: any, b: any) => number> = [];
    let isSingle = false;
    let limitValue: number | null = null;

    const builder: any = {
      select: (columns?: string) => {
        // Return chain
        return builder;
      },
      eq: (column: string, value: any) => {
        filters.push((row: any) => {
          // If the column nested or doesn't match
          return String(row[column]).toLowerCase() === String(value).toLowerCase();
        });
        return builder;
      },
      gte: (column: string, value: any) => {
        filters.push((row: any) => row[column] >= value);
        return builder;
      },
      lte: (column: string, value: any) => {
        filters.push((row: any) => row[column] <= value);
        return builder;
      },
      order: (column: string, options?: { ascending?: boolean }) => {
        const asc = options?.ascending !== false;
        sorters.push((a: any, b: any) => {
          const valA = a[column];
          const valB = b[column];
          if (valA === valB) return 0;
          if (valA == null) return asc ? 1 : -1;
          if (valB == null) return asc ? -1 : 1;
          return asc
            ? String(valA).localeCompare(String(valB))
            : String(valB).localeCompare(String(valA));
        });
        return builder;
      },
      limit: (val: number) => {
        limitValue = val;
        return builder;
      },
      single: () => {
        isSingle = true;
        return builder;
      },
      maybeSingle: () => {
        isSingle = true;
        return builder;
      },
      // Execution methods
      insert: (data: any | any[]) => {
        const exec = async () => {
          const list = getTableData(table);
          const rowsToInsert = Array.isArray(data) ? data : [data];
          const newRows = rowsToInsert.map((row) => ({
            id: row.id || `row-${Math.random().toString(36).substr(2, 9)}`,
            created_at: new Date().toISOString(),
            ...row,
          }));
          setTableData(table, [...list, ...newRows]);
          return { data: newRows, error: null };
        };
        let isSingle = false;
        const chain: any = {
          select: () => chain,
          single: () => {
            isSingle = true;
            return chain;
          },
          maybeSingle: () => {
            isSingle = true;
            return chain;
          },
          then: (res: any, rej: any) =>
            exec()
              .then((r: any) => {
                if (isSingle && r.data && Array.isArray(r.data)) {
                  return res({ data: r.data[0] || null, error: r.error });
                }
                return res(r);
              })
              .catch(rej),
        };
        return chain;
      },
      update: (fields: any) => {
        const exec = async () => {
          const list = getTableData(table);
          let updatedCount = 0;
          const newList = list.map((row) => {
            let matches = true;
            for (const filter of filters) {
              if (!filter(row)) {
                matches = false;
                break;
              }
            }
            if (matches) {
              updatedCount++;
              return { ...row, ...fields };
            }
            return row;
          });
          setTableData(table, newList);
          return { data: newList.filter((_, i) => i < updatedCount), error: null };
        };
        let isSingle = false;
        const chain: any = {
          eq: (col: string, val: any) => {
            builder.eq(col, val);
            return chain;
          },
          select: () => chain,
          single: () => {
            isSingle = true;
            return chain;
          },
          maybeSingle: () => {
            isSingle = true;
            return chain;
          },
          then: (res: any, rej: any) =>
            exec()
              .then((r: any) => {
                if (isSingle && r.data && Array.isArray(r.data)) {
                  return res({ data: r.data[0] || null, error: r.error });
                }
                return res(r);
              })
              .catch(rej),
        };
        return chain;
      },
      delete: () => {
        const exec = async () => {
          const list = getTableData(table);
          const newList = list.filter((row) => {
            let matches = true;
            for (const filter of filters) {
              if (!filter(row)) {
                matches = false;
                break;
              }
            }
            return !matches;
          });
          setTableData(table, newList);
          return { data: [], error: null };
        };
        let isSingle = false;
        const deleteBuilder: any = {
          eq: (col: string, val: any) => {
            builder.eq(col, val);
            return deleteBuilder;
          },
          select: () => deleteBuilder,
          single: () => {
            isSingle = true;
            return deleteBuilder;
          },
          maybeSingle: () => {
            isSingle = true;
            return deleteBuilder;
          },
          then: (res: any, rej: any) =>
            exec()
              .then((r: any) => {
                if (isSingle && r.data && Array.isArray(r.data)) {
                  return res({ data: r.data[0] || null, error: r.error });
                }
                return res(r);
              })
              .catch(rej),
        };
        return deleteBuilder;
      },
      upsert: (data: any | any[], options?: { onConflict?: string }) => {
        const exec = async () => {
          const list = getTableData(table);
          const rowsToUpsert = Array.isArray(data) ? data : [data];
          let newList = [...list];

          rowsToUpsert.forEach((row) => {
            // Detect simple duplicates
            let idx = -1;
            if (options?.onConflict) {
              const keys = options.onConflict.split(",");
              idx = newList.findIndex((item) =>
                keys.every((k) => String(item[k]) === String(row[k])),
              );
            } else if (row.id) {
              idx = newList.findIndex((item) => item.id === row.id);
            } else if (row.medicine_id && row.scheduled_for) {
              idx = newList.findIndex(
                (item) =>
                  item.medicine_id === row.medicine_id && item.scheduled_for === row.scheduled_for,
              );
            }

            if (idx !== -1) {
              newList[idx] = { ...newList[idx], ...row };
            } else {
              newList.push({
                id: row.id || `row-${Math.random().toString(36).substr(2, 9)}`,
                created_at: new Date().toISOString(),
                ...row,
              });
            }
          });

          setTableData(table, newList);
          return { data: rowsToUpsert, error: null };
        };
        let isSingle = false;
        const chain: any = {
          select: () => chain,
          single: () => {
            isSingle = true;
            return chain;
          },
          maybeSingle: () => {
            isSingle = true;
            return chain;
          },
          then: (res: any, rej: any) =>
            exec()
              .then((r: any) => {
                if (isSingle && r.data && Array.isArray(r.data)) {
                  return res({ data: r.data[0] || null, error: r.error });
                }
                return res(r);
              })
              .catch(rej),
        };
        return chain;
      },
      // Thenable to allow Direct Await
      then: async (resolve: any) => {
        try {
          let list = getTableData(table);
          // Apply filters
          if (filters.length > 0) {
            list = list.filter((row) => {
              for (const filter of filters) {
                if (!filter(row)) return false;
              }
              return true;
            });
          }
          // Apply sorters
          for (const sorter of sorters) {
            list.sort(sorter);
          }
          // Limit results
          if (limitValue !== null) {
            list = list.slice(0, limitValue);
          }

          let result: any = list;
          if (isSingle) {
            result = list.length > 0 ? list[0] : null;
          }
          return resolve({ data: result, error: null });
        } catch (err: any) {
          return resolve({ data: null, error: err });
        }
      },
    };
    return builder;
  };

  const channel = () => {
    const ch: any = {
      on: () => ch,
      subscribe: () => ch,
      unsubscribe: () => {},
    };
    return ch;
  };

  const removeChannel = () => {};

  return {
    auth,
    from: makeQueryBuilder,
    channel,
    removeChannel,
    getClaims: auth.getClaims,
  } as any;
}

function createSupabaseClient() {
  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const SUPABASE_PUBLISHABLE_KEY =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    // Return gracefully initialized MockClient instead of crashing
    return createMockClient();
  }

  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage: typeof window !== "undefined" ? localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

let _supabase: ReturnType<typeof createSupabaseClient> | undefined;

export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createSupabaseClient();
    return Reflect.get(_supabase, prop, receiver);
  },
});
