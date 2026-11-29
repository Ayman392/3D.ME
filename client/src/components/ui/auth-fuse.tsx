"use client";

import * as React from "react";
import { useState, useId } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { createClient } from "@/lib/supabase/client";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function GoogleIcon() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

const inputBase =
  "h-11 w-full rounded-xl border border-white/70 bg-white/75 px-3.5 text-sm text-[#0B132B] placeholder:text-[#0B132B]/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_2px_6px_rgba(0,40,90,0.05)] transition-all focus:border-[#00A2FF]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00A2FF]/20 disabled:opacity-50 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)] dark:focus:border-[#00A2FF]/60 dark:focus:bg-white/[0.09]";

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="text-xs font-medium text-[#0B132B]/70 dark:text-[#F1F7FF]/70"
    >
      {children}
    </label>
  );
}

function PasswordField({
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  autoComplete: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="grid gap-1.5">
      <FieldLabel htmlFor={id}>Password</FieldLabel>
      <div className="relative">
        <input
          id={id}
          name="password"
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
          className={cn(inputBase, "pr-10")}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#0B132B]/45 transition-colors hover:text-[#0B132B] dark:text-white/45 dark:hover:text-white"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  );
}

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message || "Invalid email or password.");
        return;
      }

      const safeRedirect = redirectTo.startsWith("/")
        ? redirectTo
        : "/dashboard";
      router.push(safeRedirect);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Check your Supabase configuration.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="on" className="grid gap-4">
      <div className="grid gap-1.5">
        <FieldLabel htmlFor="signin-email">Email</FieldLabel>
        <input
          id="signin-email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
          className={inputBase}
        />
      </div>

      <PasswordField
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Enter your password"
        autoComplete="current-password"
      />

      {error && (
        <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0B132B] px-5 text-sm font-medium text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] transition-all hover:bg-[#162244] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A2FF] disabled:opacity-60 dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:shadow-[0_10px_24px_-8px_rgba(0,162,255,0.22)] dark:hover:bg-white"
      >
        {loading ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            <span>Signing in...</span>
          </>
        ) : (
          <>
            <span>Continue to Studio</span>
            <ArrowRight className="size-4" />
          </>
        )}
      </button>
    </form>
  );
}

function SignUpForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError(
        "Password needs 8+ characters with uppercase, lowercase, and a number.",
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { name: name.trim() },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.user && data.session) {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          name: name.trim(),
          email: email.trim(),
        });
        router.push("/dashboard");
        router.refresh();
      } else {
        setInfo("Check your email to confirm your account before signing in.");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong creating your account.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="on" className="grid gap-4">
      <div className="grid gap-1.5">
        <FieldLabel htmlFor="signup-name">Full name</FieldLabel>
        <input
          id="signup-name"
          name="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          autoComplete="name"
          required
          className={inputBase}
        />
      </div>

      <div className="grid gap-1.5">
        <FieldLabel htmlFor="signup-email">Email</FieldLabel>
        <input
          id="signup-email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
          className={inputBase}
        />
      </div>

      <PasswordField
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="8+ chars, upper, lower & number"
        autoComplete="new-password"
      />

      {error && (
        <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      {info && (
        <p className="rounded-xl border border-[#00A2FF]/30 bg-[#00A2FF]/10 px-3.5 py-2.5 text-xs font-medium text-[#0B132B] dark:text-[#F1F7FF]">
          {info}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0B132B] px-5 text-sm font-medium text-[#F1F7FF] shadow-[0_10px_24px_-8px_rgba(0,40,90,0.45)] transition-all hover:bg-[#162244] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A2FF] disabled:opacity-60 dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:shadow-[0_10px_24px_-8px_rgba(0,162,255,0.22)] dark:hover:bg-white"
      >
        {loading ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <span>Create account</span>
            <ArrowRight className="size-4" />
          </>
        )}
      </button>
    </form>
  );
}

export interface AuthUIProps {
  defaultMode?: "signin" | "signup";
}

export function AuthUI({ defaultMode = "signin" }: AuthUIProps) {
  const isSignIn = defaultMode === "signin";
  const [oauthError, setOauthError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setOauthError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (error) setOauthError(error.message);
    } catch {
      setOauthError("Google sign-in is not configured yet.");
    }
  };

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-background px-4 pt-10 pb-28 sm:px-6 md:pt-28 md:pb-12">
      {/* Outer glass shell matching HeroSection + Nimbus Navbar */}
      <div className="w-full max-w-4xl overflow-hidden rounded-[32px] border border-white/85 bg-white/55 p-2 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_28px_70px_-20px_rgba(0,40,90,0.34)] backdrop-blur-xl sm:p-3 dark:border-white/15 dark:bg-[#0A1228]/55 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_28px_70px_-20px_rgba(0,0,0,0.75)]">
        <div className="grid overflow-hidden rounded-[24px] ring-1 ring-inset ring-white/40 md:grid-cols-12 dark:ring-white/10">
          {/* Left visual pane (desktop) */}
          <div className="relative hidden md:col-span-5 md:block">
            <video
              src="/videos/hero-3d-motion.mp4"
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B132B]/75 via-[#0B132B]/15 to-transparent" />
            <div className="absolute inset-x-6 bottom-6 flex flex-col gap-1 text-[#F1F7FF]">
              <span className="text-sm font-semibold tracking-tight">
                3d.me
              </span>
              <p className="text-xs leading-relaxed text-white/75">
                2D to 3D mesh workspace and .GLB vault.
              </p>
            </div>
          </div>

          {/* Right form pane */}
          <div className="flex flex-col justify-center bg-white/65 p-6 sm:p-9 md:col-span-7 dark:bg-[#0B132B]/70">
            {/* Pill switch synced with /login and /register routes */}
            <div className="mb-6 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#0B132B] dark:text-[#F1F7FF]">
                  {isSignIn ? "Sign in" : "Create account"}
                </h1>
                <p className="text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
                  {isSignIn
                    ? "Open your 3D studio & .GLB vault"
                    : "Save and inspect generated meshes"}
                </p>
              </div>

              <div className="inline-flex shrink-0 rounded-full border border-white/70 bg-[#DCEBF5]/70 p-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none">
                <Link
                  href="/login"
                  className={cn(
                    "rounded-full px-3.5 py-1 text-xs font-medium transition-all",
                    isSignIn
                      ? "bg-white text-[#0B132B] shadow-[0_2px_8px_rgba(0,40,90,0.12)] dark:bg-[#F1F7FF] dark:text-[#0B132B]"
                      : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white",
                  )}
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className={cn(
                    "rounded-full px-3.5 py-1 text-xs font-medium transition-all",
                    !isSignIn
                      ? "bg-white text-[#0B132B] shadow-[0_2px_8px_rgba(0,40,90,0.12)] dark:bg-[#F1F7FF] dark:text-[#0B132B]"
                      : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white",
                  )}
                >
                  Register
                </Link>
              </div>
            </div>

            {isSignIn ? <SignInForm /> : <SignUpForm />}

            <div className="relative my-5 flex items-center">
              <div className="flex-grow border-t border-[#0B132B]/10 dark:border-white/10" />
              <span className="mx-3 text-xs text-[#0B132B]/45 dark:text-white/45">
                or
              </span>
              <div className="flex-grow border-t border-[#0B132B]/10 dark:border-white/10" />
            </div>

            {oauthError && (
              <p className="mb-3 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-300">
                {oauthError}
              </p>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-white/75 bg-white/80 px-5 text-sm font-medium text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_4px_12px_-4px_rgba(0,40,90,0.12)] transition-all hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A2FF] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:shadow-none dark:hover:bg-white/[0.1]"
            >
              <GoogleIcon />
              <span>Continue with Google</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
