import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  PackageSearch,
  Moon,
  Sun,
  UserRound,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  Zap,
  MapPin,
  ShieldCheck,
  Copy,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { apiError } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const HERO =
  "https://images.unsplash.com/photo-1721937127582-ed331de95a04?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1Nzh8MHwxfHNlYXJjaHw0fHxsb2dpc3RpY3MlMjB3YXJlaG91c2UlMjBtb2Rlcm58ZW58MHx8fHwxNzg3MjMyOTIxfDA&ixlib=rb-4.1.0&q=85";

const DEMO = [
  ["Admin", "admin@lastmile.dev", "Admin@123"],
  ["Customer", "customer@lastmile.dev", "Demo@123"],
  ["Agent", "agent.central@lastmile.dev", "Demo@123"],
];

/* =========================================================
   AUTH LAYOUT
========================================================= */

export const AuthLayout = ({
  children,
  dark,
  setDarkMode,
}) => {
  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        dark
          ? "bg-[#050505] text-white"
          : "bg-[#f4f4ef] text-[#111]"
      }`}
    >
      {/* ================= HEADER ================= */}

      <header className="absolute left-0 right-0 top-0 z-50 flex h-[82px] items-center justify-between px-6 sm:px-10 lg:px-12">

        {/* LOGO */}

        <div className="flex items-center gap-3">

          {/* Logo icon */}
          <div
            className={`flex h-10 w-10 items-center justify-center ${
              dark
                ? "bg-transparent"
                : "bg-[#f4f4ef]"
            }`}
          >
            <PackageSearch
              className="h-5 w-5 text-[#c7ff00]"
              strokeWidth={2}
            />
          </div>

          {/* Logo text */}

          <div className="font-heading text-xl font-black uppercase tracking-[0.16em]">

            <span
              className={
                dark
                  ? "text-white"
                  : "text-black"
              }
            >
              LAST
            </span>

            <span className="text-[#c7ff00]">
              MILE
            </span>

          </div>

        </div>

        {/* HEADER RIGHT */}

        <div className="flex items-center gap-4">

          {/* THEME TOGGLE */}

          <button
            type="button"
            onClick={() =>
              setDarkMode((prev) => !prev)
            }
            aria-label={
              dark
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 ${
              dark
                ? "border-[#c7ff00]/60 bg-transparent text-white hover:bg-[#c7ff00] hover:text-black"
                : "border-black/15 bg-transparent text-black hover:border-[#c7ff00] hover:bg-[#c7ff00]"
            }`}
          >
            {dark ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>

          <div
            className={`hidden h-7 w-px sm:block ${
              dark
                ? "bg-white/15"
                : "bg-black/10"
            }`}
          />

          <span
            className={`hidden text-sm sm:block ${
              dark
                ? "text-white"
                : "text-black"
            }`}
          >
            About LastMile
          </span>

        </div>

      </header>

      {/* =====================================================
          WHOLE PAGE
      ===================================================== */}

      <div className="grid min-h-screen lg:grid-cols-[52%_48%]">

        {/* ================= LEFT ================= */}

        <section
          className={`relative min-h-screen overflow-hidden px-6 pb-10 pt-28 transition-colors duration-300 sm:px-10 lg:px-12 ${
            dark
              ? "bg-[#050505]"
              : "bg-[#f4f4ef]"
          }`}
        >

          {/* Background image */}

          <img
            src={HERO}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
              dark
                ? "opacity-[0.16]"
                : "opacity-[0.055]"
            }`}
          />

          {/* Overlay */}

          <div
            className={`absolute inset-0 ${
              dark
                ? "bg-gradient-to-b from-[#050505]/95 via-[#050505]/80 to-[#050505]"
                : "bg-gradient-to-b from-[#f4f4ef]/96 via-[#f4f4ef]/90 to-[#f4f4ef]"
            }`}
          />

          {/* Green glow */}

          <div className="pointer-events-none absolute -bottom-40 left-1/4 h-[500px] w-[500px] rounded-full bg-[#c7ff00]/[0.05] blur-[120px]" />

          <div className="relative z-10">

            {/* Section label */}

            <div className="mb-7 flex items-center gap-3">

              <span className="h-2 w-2 rounded-full bg-[#c7ff00] shadow-[0_0_12px_#c7ff00]" />

              <span
                className={`font-mono text-[11px] uppercase tracking-[0.22em] ${
                  dark
                    ? "text-white/45"
                    : "text-black/45"
                }`}
              >
                DELIVERY OPERATIONS
              </span>

            </div>

            {/* HERO */}

            <h1 className="max-w-[760px] font-heading text-[58px] font-black leading-[0.9] tracking-[-0.055em] sm:text-[76px] lg:text-[82px] xl:text-[94px]">

              <span
                className={`block ${
                  dark
                    ? "text-white"
                    : "text-[#111]"
                }`}
              >
                Move every
              </span>

              <span className="block text-[#c7ff00]">
                shipment
              </span>

              <span
                className={`mt-2 block ${
                  dark
                    ? "text-white"
                    : "text-[#111]"
                }`}
              >
                with{" "}
                <span
                  className={
                    dark
                      ? "text-[#666]"
                      : "text-[#888]"
                  }
                >
                  purpose
                </span>
              </span>

            </h1>

            {/* DESCRIPTION */}

            <p
              className={`mt-8 max-w-[570px] text-sm leading-7 sm:text-base ${
                dark
                  ? "text-white/55"
                  : "text-black/55"
              }`}
            >
              Your logistics command center for fast,
              traceable and fully auditable delivery
              operations across Ahmedabad.
            </p>

            {/* FEATURES */}

            <div className="mt-9 space-y-4 border-l-2 border-[#c7ff00] pl-5">

              {/* Feature 1 */}

              <div className="flex items-center gap-4">

                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c7ff00]/50 text-[#c7ff00]">
                  <MapPin className="h-4 w-4" />
                </div>

                <span
                  className={`text-sm ${
                    dark
                      ? "text-white/75"
                      : "text-black/70"
                  }`}
                >
                  Your logistics command center.
                </span>

              </div>

              {/* Feature 2 */}

              <div className="flex items-center gap-4">

                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c7ff00]/50 text-[#c7ff00]">
                  <Zap className="h-4 w-4" />
                </div>

                <span
                  className={`text-sm ${
                    dark
                      ? "text-white/75"
                      : "text-black/70"
                  }`}
                >
                  Fast. Traceable. Auditable.
                </span>

              </div>

              {/* Feature 3 */}

              <div className="flex items-center gap-4">

                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c7ff00]/50 text-[#c7ff00]">
                  <ShieldCheck className="h-4 w-4" />
                </div>

                <span
                  className={`text-sm ${
                    dark
                      ? "text-white/75"
                      : "text-black/70"
                  }`}
                >
                  Built for scale.
                </span>

              </div>

            </div>

          </div>

          {/* Bottom visual */}

          <div className="absolute bottom-20 left-0 right-0 z-10">

            <div className="absolute bottom-0 left-[-10%] h-px w-[90%] rotate-[-7deg] bg-gradient-to-r from-transparent via-[#c7ff00] to-transparent shadow-[0_0_15px_#c7ff00]" />

            <div className="absolute bottom-10 left-[-5%] h-px w-[65%] rotate-[-7deg] bg-gradient-to-r from-transparent via-[#c7ff00]/60 to-transparent" />

          </div>

          {/* Footer */}

          <div
            className={`absolute bottom-7 left-6 z-20 font-mono text-[10px] tracking-wider sm:left-10 lg:left-12 ${
              dark
                ? "text-white/25"
                : "text-black/30"
            }`}
          >
            © 2026 LASTMILE LOGISTICS. ALL RIGHTS RESERVED.
          </div>

        </section>

        {/* ================= RIGHT ================= */}

        <section
          className={`relative flex min-h-screen items-center justify-center px-5 py-24 transition-colors duration-300 sm:px-10 lg:px-12 ${
            dark
              ? "bg-[#050505]"
              : "bg-[#f4f4ef]"
          }`}
        >

          <div className="relative z-10 w-full max-w-[620px]">
            {children}
          </div>

        </section>

      </div>

    </div>
  );
};

/* =========================================================
   LOGIN
========================================================= */

export default function Login() {

  const { login } = useAuth();
  const navigate = useNavigate();

  /* THEME STATE IS HERE
     so both AuthLayout and Login card
     use exactly the same state.
  */

  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem(
      "lastmile-theme"
    );

    if (saved === "light") return false;
    if (saved === "dark") return true;

    return true;
  });

  useEffect(() => {
    localStorage.setItem(
      "lastmile-theme",
      darkMode ? "dark" : "light"
    );
  }, [darkMode]);

  const dark = darkMode;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] =
    useState(false);

  const submit = async (e) => {

    e.preventDefault();

    setError("");
    setBusy(true);

    try {

      const u = await login(
        email.trim(),
        password
      );

      navigate(
        u.role === "admin"
          ? "/admin"
          : u.role === "agent"
          ? "/agent"
          : "/customer"
      );

    } catch (err) {

      setError(apiError(err));

    } finally {

      setBusy(false);

    }
  };

  const quick = (e, p) => {
    setEmail(e);
    setPassword(p);
    setError("");
  };

  const copyEmail = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard may be unavailable.
    }
  };

  return (
    <AuthLayout
      dark={dark}
      setDarkMode={setDarkMode}
    >

      {/* ================= LOGIN CARD ================= */}

      <div
        className={`rounded-[24px] border p-6 transition-colors duration-300 sm:p-8 lg:p-10 ${
          dark
            ? "border-[#c7ff00]/30 bg-[#0a0a0a] shadow-[0_30px_100px_rgba(0,0,0,0.35)]"
            : "border-black/10 bg-white shadow-[0_25px_80px_rgba(0,0,0,0.08)]"
        }`}
      >

        {/* HEADER */}

        <div className="mb-8 flex items-center gap-4">

          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#c7ff00] text-[#c7ff00]">

            <UserRound className="h-6 w-6" />

          </div>

          <div>

            <h1
              className={`font-heading text-3xl font-black tracking-tight sm:text-4xl ${
                dark
                  ? "text-white"
                  : "text-black"
              }`}
            >
              Welcome{" "}
              <span className="text-[#c7ff00]">
                back!
              </span>
            </h1>

            <p
              className={`mt-1.5 text-sm ${
                dark
                  ? "text-white/45"
                  : "text-black/45"
              }`}
            >
              Sign in to access your delivery
              operations console.
            </p>

          </div>

        </div>

        {/* FORM */}

        <form
          onSubmit={submit}
          className="space-y-5"
          data-testid="login-form"
        >

          {/* EMAIL */}

          <div>

            <Label
              htmlFor="email"
              className={`text-sm font-semibold ${
                dark
                  ? "text-white"
                  : "text-black"
              }`}
            >
              Email
            </Label>

            <div className="relative mt-2">

              {/* NEON EMAIL ICON */}

              <Mail
                className="pointer-events-none absolute left-4 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#c7ff00]"
                strokeWidth={1.8}
              />

              <Input
                id="email"
                data-testid="login-email-input"
                type="email"
                required
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                className={`h-14 rounded-xl border pl-12 pr-4 shadow-none outline-none focus-visible:ring-0 ${
                  dark
                    ? "border-white/10 bg-[#080808] text-white placeholder:text-white/25 focus-visible:border-[#c7ff00]/50"
                    : "border-black/10 bg-white text-black placeholder:text-black/30 focus-visible:border-[#c7ff00]/70"
                }`}
                placeholder="Enter your email"
              />

            </div>

          </div>

          {/* PASSWORD */}

          <div>

            <Label
              htmlFor="password"
              className={`text-sm font-semibold ${
                dark
                  ? "text-white"
                  : "text-black"
              }`}
            >
              Password
            </Label>

            <div className="relative mt-2">

              {/* NEON PASSWORD ICON */}

              <LockKeyhole
                className="pointer-events-none absolute left-4 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#c7ff00]"
                strokeWidth={1.8}
              />

              <Input
                id="password"
                data-testid="login-password-input"
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                required
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                className={`h-14 rounded-xl border pl-12 pr-12 shadow-none outline-none focus-visible:ring-0 ${
                  dark
                    ? "border-white/10 bg-[#080808] text-white placeholder:text-white/25 focus-visible:border-[#c7ff00]/50"
                    : "border-black/10 bg-white text-black placeholder:text-black/30 focus-visible:border-[#c7ff00]/70"
                }`}
                placeholder="Enter your password"
              />

              {/* EYE */}

              <button
                type="button"
                onClick={() =>
                  setShowPassword(
                    (prev) => !prev
                  )
                }
                className={`absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg transition ${
                  dark
                    ? "text-white/30 hover:text-[#c7ff00]"
                    : "text-black/30 hover:text-[#7d9d00]"
                }`}
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
              >

                {showPassword ? (
                  <EyeOff
                    className="h-5 w-5"
                    strokeWidth={1.7}
                  />
                ) : (
                  <Eye
                    className="h-5 w-5"
                    strokeWidth={1.7}
                  />
                )}

              </button>

            </div>

          </div>

          {/* FORGOT */}

          <div className="flex justify-end">

            <button
              type="button"
              className="text-xs font-medium text-[#c7ff00] hover:underline"
            >
              Forgot password?
            </button>

          </div>

          {/* ERROR */}

          {error && (
            <p
              data-testid="login-error"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400"
            >
              {error}
            </p>
          )}

          {/* SIGN IN */}

          <button
            data-testid="login-submit-button"
            type="submit"
            disabled={busy}
            className="group flex h-14 w-full items-center justify-center gap-4 rounded-xl bg-[#c7ff00] text-base font-black text-black transition hover:shadow-[0_15px_45px_rgba(199,255,0,0.16)] disabled:cursor-not-allowed disabled:opacity-50"
          >

            {busy
              ? "SIGNING IN..."
              : "SIGN IN"}

            <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />

          </button>

        </form>

        {/* DIVIDER */}

        <div className="my-7 flex items-center gap-4">

          <div
            className={`h-px flex-1 ${
              dark
                ? "bg-white/10"
                : "bg-black/10"
            }`}
          />

          <span
            className={`font-mono text-[11px] ${
              dark
                ? "text-white/30"
                : "text-black/30"
            }`}
          >
            OR
          </span>

          <div
            className={`h-px flex-1 ${
              dark
                ? "bg-white/10"
                : "bg-black/10"
            }`}
          />

        </div>

        {/* DEMO ACCOUNTS */}

        <div>

          <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#c7ff00]">
            Demo accounts
          </p>

          <div
            className={`overflow-hidden rounded-xl border ${
              dark
                ? "border-white/10"
                : "border-black/10"
            }`}
          >

            {DEMO.map(
              ([role, e, p], index) => (

                <button
                  key={e}
                  type="button"
                  data-testid={`demo-login-${role.toLowerCase()}`}
                  onClick={() =>
                    quick(e, p)
                  }
                  className={`group flex w-full items-center gap-3 px-4 py-3.5 text-left transition ${
                    dark
                      ? "bg-[#080808] hover:bg-[#111]"
                      : "bg-white hover:bg-[#f5f5f1]"
                  } ${
                    index !== DEMO.length - 1
                      ? dark
                        ? "border-b border-white/10"
                        : "border-b border-black/10"
                      : ""
                  }`}
                >

                  <div className="flex h-8 w-8 shrink-0 items-center justify-center text-[#c7ff00]">

                    <UserRound className="h-4 w-4" />

                  </div>

                  <div className="min-w-0 flex-1">

                    <p
                      className={`text-sm font-bold ${
                        dark
                          ? "text-white"
                          : "text-black"
                      }`}
                    >
                      {role}
                    </p>

                    <p
                      className={`truncate font-mono text-[10px] ${
                        dark
                          ? "text-white/35"
                          : "text-black/40"
                      }`}
                    >
                      {e}
                    </p>

                  </div>

                  <span
                    onClick={(event) => {
                      event.stopPropagation();
                      copyEmail(e);
                    }}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center transition ${
                      dark
                        ? "text-white/30 hover:text-[#c7ff00]"
                        : "text-black/30 hover:text-[#7d9d00]"
                    }`}
                  >
                    <Copy className="h-4 w-4" />
                  </span>

                </button>

              )
            )}

          </div>

        </div>

        {/* REGISTER */}

        <p
          className={`mt-7 text-center text-sm ${
            dark
              ? "text-white/45"
              : "text-black/45"
          }`}
        >

          New customer?{" "}

          <Link
            data-testid="go-to-register"
            to="/register"
            className="font-bold text-[#c7ff00] hover:underline"
          >
            Create an account
            <ArrowRight className="ml-1 inline h-4 w-4" />
          </Link>

        </p>

      </div>

    </AuthLayout>
  );
}