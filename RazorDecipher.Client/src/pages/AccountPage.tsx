import Card from "../components/Card";
import Button from "../components/Button";
import { useAuth } from "../auth/AuthContext";

export default function AccountPage() {
  const { auth, refresh, logout } = useAuth();

  if (auth.status === "loading") {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Account</h2>
          <p className="text-sm text-slate-600">Loading…</p>
        </div>
      </div>
    );
  }

  // This page should be behind RequireAuth, but keep a defensive fallback.
  if (auth.status === "anon") {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Account</h2>
          <p className="text-sm text-slate-600">You’re not logged in.</p>
        </div>

        <Card title="Not signed in">
          <p className="text-sm text-slate-600">
            Please log in to view your account.
          </p>
        </Card>
      </div>
    );
  }

  const me = auth.me;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Account</h2>
          <p className="text-sm text-slate-600">Your sign-in details.</p>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" onClick={refresh}>
            Refresh
          </Button>
          <Button variant="danger" onClick={logout}>
            Log out
          </Button>
        </div>
      </div>

      <Card title="Profile">
        <div className="space-y-2 text-sm">
          <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <div className="text-slate-600">Email</div>
            <div className="font-medium text-slate-900">{me.email ?? "—"}</div>
          </div>

          <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <div className="text-slate-600">User ID</div>
            <div className="font-mono text-xs text-slate-900 break-all">
              {me.userId ?? "—"}
            </div>
          </div>

          <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <div className="text-slate-600">Session</div>
            <div className="font-medium text-slate-900">Authenticated</div>
          </div>
        </div>
      </Card>

      <Card title="Security (next)">
        <div className="space-y-3 text-sm text-slate-600">
          <div>
            We can add React versions of:
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li>Change password</li>
              <li>Forgot password</li>
              <li>Email confirmation + resend</li>
              <li>Two-factor (TOTP) setup / disable</li>
            </ul>
          </div>

          <div className="text-xs text-slate-500">
            Note: these will call your own Identity-backed endpoints (same cookie auth).
          </div>
        </div>
      </Card>
    </div>
  );
}
