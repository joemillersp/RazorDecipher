import { useEffect, useState } from "react";
import { getMe, type MeResponse } from "../api/me";

type State =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "authenticated"; me: MeResponse }
  | { status: "error"; message: string };

const BACKEND_BASE = "https://localhost:7287"; // dev only

export default function HomePage() {
  const [state, setState] = useState<State>({ status: "loading" });

  const loadSession = () => {
    setState({ status: "loading" });
    getMe()
      .then((me) => setState({ status: "authenticated", me }))
      .catch((e) => {
        const msg = String(e?.message ?? e);
        if (msg.toLowerCase().includes("unauthorized")) {
          setState({ status: "unauthenticated" });
        } else {
          setState({ status: "error", message: msg });
        }
      });
  };

  useEffect(() => {
    loadSession();
  }, []);

  if (state.status === "loading") {
    return (
      <div className="space-y-3">
        <h2 className="text-2xl font-semibold tracking-tight">Home</h2>
        <p className="text-sm text-slate-600">Checking session…</p>
      </div>
    );
  }

  if (state.status === "unauthenticated") {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Home</h2>
          <p className="text-sm text-slate-600">
            You’re not logged in. Sign in to access your recipes and ingredients.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="text-sm font-medium text-slate-900">Session</div>
              <div className="text-sm text-slate-600">No active login detected.</div>
            </div>

            <div className="flex gap-2">
              <a
                className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                href={`${BACKEND_BASE}/Identity/Account/Login?returnUrl=/`}
              >
                Log in
              </a>
              <button
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
                onClick={loadSession}
              >
                Re-check
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Home</h2>
          <p className="text-sm text-slate-600">Something went wrong loading your session.</p>
        </div>

        <section className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
          <div className="text-sm font-medium text-red-700">Error</div>
          <pre className="mt-2 overflow-auto rounded-lg bg-red-50 p-3 text-xs text-red-700">
            {state.message}
          </pre>
          <div className="mt-3">
            <button
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
              onClick={loadSession}
            >
              Try again
            </button>
          </div>
        </section>
      </div>
    );
  }

  // authenticated
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Home</h2>
        <p className="text-sm text-slate-600">You’re signed in.</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold">Session</h3>
            <p className="text-sm text-slate-600">Current user context (dev view).</p>
          </div>

          <button
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
            onClick={loadSession}
          >
            Refresh
          </button>
        </div>

        <pre className="overflow-auto rounded-xl bg-slate-50 p-4 text-xs text-slate-800">
          {JSON.stringify(state.me, null, 2)}
        </pre>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <a
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
            href={`${BACKEND_BASE}/Identity/Account/Manage`}
          >
            Account settings
          </a>

          <a
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
            href={`${BACKEND_BASE}/Identity/Account/Logout?returnUrl=/`}
          >
            Log out
          </a>
        </div>
      </section>
    </div>
  );
}
