"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/utils/supabase/client";
import { signout } from "@/app/auth/actions";

export interface DevUser {
  id: string;
  email: string;
}

export type AuthUser = User | DevUser;

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  isConfigured: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isConfigured: false,
  signOut: async () => {},
});

function isDevUser(value: unknown): value is DevUser {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string" && typeof record.email === "string";
}

function readDevSessionFromCookie(): DevUser | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split("; ");
  let devCookie = cookies.find((row) => row.startsWith("3dme_dev_session="));

  if (!devCookie) {
    const legacyCookie = cookies.find((row) =>
      row.startsWith("meshforge_dev_session="),
    );
    if (legacyCookie) {
      const val = legacyCookie.split("=")[1];
      document.cookie = `3dme_dev_session=${val}; path=/; max-age=604800; SameSite=Lax`;
      document.cookie =
        "meshforge_dev_session=; path=/; max-age=0; SameSite=Lax";
      devCookie = `3dme_dev_session=${val}`;
    }
  }

  if (!devCookie) return null;

  try {
    const rawValue = devCookie.slice("3dme_dev_session=".length);
    const parsed: unknown = JSON.parse(decodeURIComponent(rawValue));
    return isDevUser(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);

  useEffect(() => {
    const isConf = isSupabaseConfigured();
    setConfigured(isConf);

    if (isConf) {
      const supabase = createClient();

      void supabase.auth.getUser().then(({ data }) => {
        setUser(data.user ?? null);
        setLoading(false);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
        setLoading(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    }

    setUser(readDevSessionFromCookie());
    setLoading(false);
  }, []);

  const handleSignOut = useCallback(async () => {
    await signout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured: configured,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  return useContext(AuthContext);
}
