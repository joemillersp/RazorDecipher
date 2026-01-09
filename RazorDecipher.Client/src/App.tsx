import { useEffect, useState } from "react";
import "./App.css";

type MeResponse = {
  userId: string | null;
  email: string | null;
};

type State =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "authenticated"; me: MeResponse }
  | { status: "error"; message: string };

const BACKEND_BASE = "https://localhost:7287"; // dev only

export default function App() {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = () => {
    setState({ status: "loading" });
    fetch("/api/me", { credentials: "include" })
      .then(async (r) => {
        if (r.status === 401) {
          setState({ status: "unauthenticated" });
          return;
        }
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
        const me = (await r.json()) as MeResponse;
        setState({ status: "authenticated", me });
      })
      .catch((e) => setState({ status: "error", message: String(e) }));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div style={{ padding: 32, fontFamily: "system-ui" }}>
      <h1>RazorDecipher</h1>

      {state.status === "loading" && <p>Checking session…</p>}

      {state.status === "unauthenticated" && (
        <>
          <p>You are not logged in.</p>
          <a href={`${BACKEND_BASE}/Identity/Account/Login?returnUrl=/`}>Log in</a>
          <div style={{ marginTop: 12 }}>
            <button onClick={load}>Re-check</button>
          </div>
        </>
      )}

      {state.status === "authenticated" && (
        <>
          <p>✅ Logged in</p>
          <pre>{JSON.stringify(state.me, null, 2)}</pre>
          <div style={{ marginTop: 12 }}>
            <a href={`${BACKEND_BASE}/Identity/Account/Manage`}>Account settings</a>
            {" · "}
            <a href={`${BACKEND_BASE}/Identity/Account/Logout?returnUrl=/`}>Log out</a>
            {" · "}
            <button onClick={load}>Refresh</button>
          </div>
        </>
      )}

      {state.status === "error" && (
        <pre style={{ color: "red" }}>{state.message}</pre>
      )}
    </div>
  );
}
