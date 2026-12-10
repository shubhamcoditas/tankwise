import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { AuthSplit, Button, Field, FieldGroup, FieldLabel, Input } from "@coditas-ai/sunset-ui";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { useAuth } from "@/auth/AuthProvider";
import { ApiError } from "@/api/client";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? "That email and password don't match." : err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tw-fullscreen">
      <AuthSplit
        brand={
          <>
            Tank<b>wise</b>
          </>
        }
        headline="Every tank, cargo and voyage in one place."
        subline="Fleet, cargo orders, voyages and manifests for the chemical tanker team."
        title="Sign in"
        description="Use your Tankwise account."
        error={error}
        errorTitle={error ? "Sign-in failed" : undefined}
        footer="Tankwise 1.4 · Internal use only"
      >
        <form onSubmit={onSubmit} className="tw-form" noValidate>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
          </FieldGroup>
          <Button type="submit" size="large" fullWidth loading={busy} disabled={!email || !password}>
            Sign in <ArrowRightIcon />
          </Button>
        </form>
      </AuthSplit>
    </div>
  );
}
