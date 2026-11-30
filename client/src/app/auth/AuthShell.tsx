"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const authLabelClass =
  "text-xs font-medium text-[#0B132B]/70 dark:text-[#F1F7FF]/70";

export const authInputClass =
  "h-11 rounded-xl border-white/75 bg-white/70 px-3.5 text-sm text-[#0B132B] placeholder:text-[#0B132B]/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_2px_6px_rgba(0,40,90,0.04)] transition-all focus-visible:border-[#00A2FF]/60 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#00A2FF]/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:placeholder:text-white/35 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)] dark:focus-visible:border-[#00A2FF]/60 dark:focus-visible:bg-white/[0.1]";

export const authPrimaryBtnClass =
  "mt-1 h-11 w-full rounded-full bg-[#0B132B] px-5 text-sm font-medium text-[#F1F7FF] shadow-[0_12px_28px_-10px_rgba(0,40,90,0.5)] transition-all hover:bg-[#162244] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-[#00A2FF] focus-visible:ring-offset-2 dark:bg-[#F1F7FF] dark:text-[#0B132B] dark:shadow-[0_12px_28px_-10px_rgba(0,162,255,0.22)] dark:hover:bg-white";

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

interface AuthShellProps {
  mode: "login" | "register";
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ mode, title, subtitle, children }: AuthShellProps) {
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [oauthLoading, setOauthLoading] = useState(false);

  const handleGoogleAuth = async () => {
    setOauthError(null);
    setOauthLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        },
      });
      if (error) {
        setOauthError(error.message);
        setOauthLoading(false);
      }
    } catch {
      setOauthError("Google sign-in is not configured yet.");
      setOauthLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-background px-4 pt-10 pb-28 sm:px-6 md:pt-28 md:pb-12">
      {/* Outer frosted glass rim matching HeroSection */}
      <div className="w-full max-w-[440px] rounded-[32px] border border-white/85 bg-white/55 p-2 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_28px_70px_-20px_rgba(0,40,90,0.34)] backdrop-blur-xl sm:p-2.5 dark:border-white/15 dark:bg-[#0A1228]/55 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_28px_70px_-20px_rgba(0,0,0,0.75)]">
        {/* Inner glass surface */}
        <div className="rounded-[24px] bg-white/65 p-6 ring-1 ring-inset ring-white/50 sm:p-8 dark:bg-[#0B132B]/70 dark:ring-white/10">
          {/* Route-synced segmented switch */}
          <div className="mb-6 flex justify-center">
            <div className="inline-flex rounded-full border border-white/75 bg-[#DCEBF5]/75 p-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-none">
              <Link
                href="/login"
                className={cn(
                  "rounded-full px-5 py-1.5 text-xs font-medium transition-all",
                  mode === "login"
                    ? "bg-white text-[#0B132B] shadow-[0_2px_10px_rgba(0,40,90,0.12)] dark:bg-[#F1F7FF] dark:text-[#0B132B]"
                    : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white",
                )}
              >
                Login
              </Link>
              <Link
                href="/register"
                className={cn(
                  "rounded-full px-5 py-1.5 text-xs font-medium transition-all",
                  mode === "register"
                    ? "bg-white text-[#0B132B] shadow-[0_2px_10px_rgba(0,40,90,0.12)] dark:bg-[#F1F7FF] dark:text-[#0B132B]"
                    : "text-[#0B132B]/60 hover:text-[#0B132B] dark:text-white/60 dark:hover:text-white",
                )}
              >
                Register
              </Link>
            </div>
          </div>

          <div className="mb-6 space-y-1 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0B132B] dark:text-[#F1F7FF]">
              {title}
            </h1>
            <p className="text-xs text-[#0B132B]/60 dark:text-[#F1F7FF]/60">
              {subtitle}
            </p>
          </div>

          {children}

          <div className="my-5 flex items-center gap-3">
            <Separator className="flex-1 bg-[#0B132B]/10 dark:bg-white/10" />
            <span className="text-xs text-[#0B132B]/45 dark:text-white/45">
              or
            </span>
            <Separator className="flex-1 bg-[#0B132B]/10 dark:bg-white/10" />
          </div>

          {oauthError && (
            <p className="mb-3 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {oauthError}
            </p>
          )}

          <Button
            type="button"
            variant="outline"
            disabled={oauthLoading}
            onClick={handleGoogleAuth}
            className="h-11 w-full gap-2.5 rounded-full border-white/80 bg-white/80 px-5 text-sm font-medium text-[#0B132B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_4px_12px_-4px_rgba(0,40,90,0.12)] hover:bg-white hover:text-[#0B132B] focus-visible:ring-2 focus-visible:ring-[#00A2FF] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F1F7FF] dark:shadow-none dark:hover:bg-white/[0.1] dark:hover:text-[#F1F7FF]"
          >
            {oauthLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Redirecting to Google...</span>
              </>
            ) : (
              <>
                <GoogleIcon />
                <span>Continue with Google</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </main>
  );
}
