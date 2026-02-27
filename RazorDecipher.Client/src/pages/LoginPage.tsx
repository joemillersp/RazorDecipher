import { errorMessage } from "../api/errors";
import { useState } from "react";
import Card from "../components/Card";
import Button from "../components/Button";
import Field from "../components/Field";
import Input from "../components/Input";
import { login } from "../api/account";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const cleanEmail = email.trim();
    if (!cleanEmail) return setError("Email is required.");
    if (!password) return setError("Password is required.");

    setBusy(true);
    try {
      const res = await login({ email: cleanEmail, password, rememberMe });

      if (res.status === "ok") {
        // Cookie is set; just go home
        window.location.href = "/";
        return;
      }

      if (res.status === "requires2fa") {
        setError("Two-factor is required for this account (not wired in React yet).");
        return;
      }

      if (res.status === "lockedout") {
        setError("This account is locked.");
        return;
      }

      setError(res.message || "Invalid login attempt.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Log in</h2>
        <p className="text-sm text-slate-600">Use your account to access RazorDecipher.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <Card title="Account login">
        <form className="space-y-4" onSubmit={onSubmit}>
          <Field label="Email">
            <Input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={busy}
              placeholder="name@example.com"
            />
          </Field>

          <Field label="Password">
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={busy}
              placeholder="password"
            />
          </Field>

          <Field label=" ">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={rememberMe}
                disabled={busy}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Remember me
            </label>
          </Field>

          <div className="flex items-center gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Logging in..." : "Log in"}
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setEmail("");
                setPassword("");
                setRememberMe(true);
                setError("");
              }}
            >
              Clear
            </Button>
          </div>

          <div className="text-sm text-slate-600">
            Need account actions (register / forgot password / resend confirmation)? We can wire those
            next.
          </div>
        </form>
      </Card>
    </div>
  );
}
