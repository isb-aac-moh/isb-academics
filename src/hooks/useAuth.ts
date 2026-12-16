import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import posthog from "posthog-js";
import { isDemoMode, exitDemoMode } from "../lib/demoMode";
import { DEMO_USER } from "../lib/demoData";
import { prefetchForSignedIn } from "../lib/prefetch";
import { clearCache } from "../lib/queryCache";
import type { User } from "../types";

// Brief pause after clicking "Login to see demo" before landing on the dashboard — long enough to
// register as a real action, short enough not to feel like a stall.
const DEMO_SIGN_IN_DELAY_MS = 700;

/**
 * Sign-in entry points. Module-level functions rather than part of the hook, because the login
 * screen needs only these — calling useAuth() there would stand up a second auth subscription and
 * a second profile query alongside the one App already owns.
 */
export async function signInWithAzure(): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "azure",
    options: {
      redirectTo: window.location.origin,
      scopes: "openid email profile",
    },
  });
  return error?.message ?? null;
}

// Any @isb.edu address, plus these exact ones. The database enforces the same rule when an account
// is created (email_allowed(), table allowed_outside_emails); this copy only gives a quick message.
const ALLOWED_OUTSIDE_EMAILS = ["isb.aac.moh@gmail.com", "eshan_jain2027@pgp.isb.edu"];
export const isAllowedEmail = (email: string) => {
  const e = email.trim().toLowerCase();
  return e.endsWith("@isb.edu") || ALLOWED_OUTSIDE_EMAILS.includes(e);
};

export async function sendMagicLink(email: string): Promise<string | null> {
  const trimmed = email.trim().toLowerCase();
  if (!isAllowedEmail(trimmed)) {
    return "Only @isb.edu email addresses are allowed.";
  }
  const { error } = await supabase.auth.signInWithOtp({
    email: trimmed,
    options: { emailRedirectTo: window.location.origin },
  });
  return error?.message ?? null;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  // True when a valid session exists but `users` has no matching row (handle_new_user creates it at
  // sign-up, so this means something went wrong) — distinct from "not signed in", so the UI can
  // explain it instead of silently bouncing back to the login form.
  const [notProvisioned, setNotProvisioned] = useState(false);
  // Which uid the loaded profile belongs to. onAuthStateChange also fires for TOKEN_REFRESHED
  // (roughly hourly, and on every tab refocus), which carries the same user and does not need the
  // `users` row fetched again.
  const loadedUid = useRef<string | null>(null);

  useEffect(() => {
    // Demo mode never touches real Supabase Auth — there's no session to check, so sign straight
    // into the demo user. The flag is only ever set by enterDemoMode()'s reload (see
    // lib/demoMode.ts), which already represents the user's one click on "Login to see demo" —
    // landing back on the (unauthenticated) Login screen here and waiting for a second click
    // would just be the redundant page this flow used to have.
    if (isDemoMode()) {
      enterDemo();
      return;
    }

    // No separate getSession() call: subscribing emits INITIAL_SESSION with the stored session
    // immediately, so having both meant every single page load ran the gate and the `users` query
    // twice over — two identical round trips on the one request the first paint waits for.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        if (loadedUid.current === session.user.id) return;
        gateAndLoadProfile(session.user.email, session.user.id);
      } else {
        loadedUid.current = null;
        clearCache();
        setUser(null);
        setNotProvisioned(false);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
    // Mount-only by design: one subscription owns auth for the app's lifetime, and
    // gateAndLoadProfile closes over nothing that changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mirrors the database's sign-up rule (handle_new_user)
  async function gateAndLoadProfile(email: string | undefined, uid: string) {
    if (!email || !isAllowedEmail(email)) {
      console.warn("[auth] non-ISB email signed in, signing out:", email);
      await supabase.auth.signOut();
      setUser(null);
      setLoading(false);
      return;
    }
    loadedUid.current = uid;
    prefetchForSignedIn(uid);
    loadProfile(uid);
  }

  async function loadProfile(uid: string) {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("id", uid)
      .maybeSingle();
    setUser(data ?? null);
    setNotProvisioned(!data);
    setLoading(false);
    if (data) {
      // Identify the user so all future events are linked to their profile.
      posthog.identify(data.id, { role: data.role });
      posthog.capture("user_signed_in", { method: "sso_or_magic_link" });
    }
  }

  async function signOut() {
    if (isDemoMode()) {
      exitDemoMode(); // clears the flag and hard-reloads to "/", back on the real client
      return;
    }
    posthog.reset();
    await supabase.auth.signOut();
    loadedUid.current = null;
    clearCache();
    setUser(null);
    setNotProvisioned(false);
  }

  // Auto-fired once the demoMode flag is detected on load (see the effect above). The delay keeps
  // `loading` true for a beat so it reads as a real sign-in rather than an instant screen swap.
  async function enterDemo() {
    await new Promise((resolve) => setTimeout(resolve, DEMO_SIGN_IN_DELAY_MS));
    loadedUid.current = DEMO_USER.id;
    setUser(DEMO_USER);
    setLoading(false);
  }

  return { user, loading, notProvisioned, sendMagicLink, signInWithAzure, signOut };
}
