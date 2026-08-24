import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { apiError } from "@/lib/api";
import { AuthLayout } from "@/pages/Login";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 6) return setError("Password must be at least 6 characters");
    setBusy(true);
    try {
      await register({ ...form, email: form.email.trim().toLowerCase() });
      navigate("/customer");
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="font-heading text-3xl font-black tracking-tight">Create account</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">Ship and track parcels across Ahmedabad.</p>
      <form onSubmit={submit} className="mt-8 space-y-4" data-testid="register-form">
        <div>
          <Label htmlFor="name">Full name</Label>
          <Input id="name" data-testid="register-name-input" required value={form.name} onChange={set("name")} className="mt-1.5 rounded-none" />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" data-testid="register-email-input" type="email" required value={form.email} onChange={set("email")} className="mt-1.5 rounded-none" />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" data-testid="register-phone-input" value={form.phone} onChange={set("phone")} className="mt-1.5 rounded-none" />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input id="password" data-testid="register-password-input" type="password" required value={form.password} onChange={set("password")} className="mt-1.5 rounded-none" />
        </div>
        {error ? (
          <p data-testid="register-error" className="border-l-2 border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button data-testid="register-submit-button" type="submit" disabled={busy} className="w-full rounded-none">
          {busy ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Already registered?{" "}
        <Link data-testid="go-to-login" to="/login" className="font-semibold text-foreground underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
