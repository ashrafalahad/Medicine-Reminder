import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  Link,
} from "@tanstack/react-router";
import { Toaster } from "sonner";
import appCss from "../styles.css?url";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";

function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="text-center">
        <h1 className="text-6xl font-semibold">404</h1>
        <p className="mt-2 text-muted-foreground">Page not found</p>
        <Link to="/" className="mt-4 inline-block text-primary underline-offset-4 hover:underline">
          Go home
        </Link>
      </div>
    </div>
  );
}

function ErrorComp({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);

  if (typeof window !== "undefined") {
    const errorMsg = error.message || "";
    const isChunkError =
      errorMsg.includes("chunk") ||
      errorMsg.includes("Loading chunk") ||
      errorMsg.includes("dynamically imported module") ||
      errorMsg.includes("Failed to fetch dynamically imported module");

    if (isChunkError) {
      const lastReload = sessionStorage.getItem("last_chunk_error_reload");
      const t = Date.now();
      if (!lastReload || t - parseInt(lastReload, 10) > 10000) {
        sessionStorage.setItem("last_chunk_error_reload", t.toString());
        const href = window.location.href;
        const url = new URL(href);
        url.searchParams.set("_t", t.toString());
        window.location.href = url.toString();
        return (
          <div className="flex min-h-screen items-center justify-center p-6 text-center">
            <p className="text-sm text-muted-foreground animate-pulse">
              Updating application files...
            </p>
          </div>
        );
      }
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="text-center max-w-sm">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <button
          onClick={() => {
            reset();
            window.location.reload();
          }}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover",
      },
      { name: "theme-color", content: "#0d80b8" },
      { title: "MediMind — Pill Reminders & Prescription Scanner" },
      {
        name: "description",
        content:
          "Scan prescriptions, get smart medicine reminders, and learn about your meds — all in one mobile app.",
      },
      { property: "og:title", content: "MediMind — Pill Reminders & Prescription Scanner" },
      {
        property: "og:description",
        content:
          "Scan prescriptions, get smart medicine reminders, and learn about your meds — all in one mobile app.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "MediMind — Pill Reminders & Prescription Scanner" },
      {
        name: "twitter:description",
        content:
          "Scan prescriptions, get smart medicine reminders, and learn about your meds — all in one mobile app.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/0a2c7b71-0e09-48f0-bdd8-982214878610/id-preview-53100d09--36c0258e-bd28-4b7d-82b5-1be2a290eefa.lovable.app-1779439573878.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/0a2c7b71-0e09-48f0-bdd8-982214878610/id-preview-53100d09--36c0258e-bd28-4b7d-82b5-1be2a290eefa.lovable.app-1779439573878.png",
      },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: Shell,
  component: RootComp,
  notFoundComponent: NotFound,
  errorComponent: ErrorComp,
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('error', function(e) {
                if (e.target && e.target.tagName === 'SCRIPT') {
                  var url = e.target.src;
                  if (url && (url.indexOf('/assets/') !== -1 || url.indexOf('chunk') !== -1)) {
                    var lastReload = sessionStorage.getItem('last_chunk_error_reload');
                    var t = Date.now();
                    if (!lastReload || t - parseInt(lastReload, 10) > 10000) {
                      sessionStorage.setItem('last_chunk_error_reload', t.toString());
                      var loc = new URL(window.location.href);
                      loc.searchParams.set('_t', t.toString());
                      window.location.href = loc.toString();
                    }
                  }
                }
              }, true);
              window.addEventListener('unhandledrejection', function(e) {
                var errorMsg = (e.reason && e.reason.message) || "";
                if (errorMsg.indexOf('chunk') !== -1 || errorMsg.indexOf('dynamically imported module') !== -1 || errorMsg.indexOf('Failed to fetch') !== -1) {
                  var lastReload = sessionStorage.getItem('last_chunk_error_reload');
                  var t = Date.now();
                  if (!lastReload || t - parseInt(lastReload, 10) > 10000) {
                    sessionStorage.setItem('last_chunk_error_reload', t.toString());
                    var loc = new URL(window.location.href);
                    loc.searchParams.set('_t', t.toString());
                    window.location.href = loc.toString();
                  }
                }
              });
            `,
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

import { useReminderScheduler } from "@/lib/scheduler";

function RootComp() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      import("virtual:pwa-register").then(({ registerSW }) => {
        registerSW({ immediate: true });
      });
    }
  }, []);

  useReminderScheduler();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <Outlet />
          <Toaster position="top-center" richColors closeButton />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
