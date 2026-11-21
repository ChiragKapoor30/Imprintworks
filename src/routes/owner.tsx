import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OwnerDashboard } from "@/components/store/OwnerDashboard";
import { supabase } from "@/integrations/supabase/client";

type AccessState = "checking" | "signed-out" | "owner" | "not-owner";

export const Route = createFileRoute("/owner")({
  head: () => ({
    meta: [
      { title: "Owner sign in — Imprint Works" },
      { name: "description", content: "Sign in to manage the Imprint Works catalog, customer enquiries, and store settings." },
      { property: "og:title", content: "Owner sign in — Imprint Works" },
      { property: "og:description", content: "Manage store products, orders, and settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OwnerPage,
});

function OwnerPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [access, setAccess] = useState<AccessState>("checking");
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let mounted = true;
    const checkAccess = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!mounted) return;
      if (error || !data.user) {
        setUser(null);
        setAccess("signed-out");
        return;
      }
      setUser(data.user);
      const { data: role, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id)
        .eq("role", "owner")
        .maybeSingle();
      if (!mounted) return;
      setAccess(!roleError && role?.role === "owner" ? "owner" : "not-owner");
    };

    void checkAccess();
    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      setAccess("checking");
      window.setTimeout(() => { void checkAccess(); }, 0);
    });
    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setNotice("");
    const result = mode === "sign-in"
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}/owner` } });
    setSubmitting(false);
    if (result.error) {
      toast.error(result.error.message);
      return;
    }
    setPassword("");
    if (mode === "sign-up" && !result.data.session) {
      setNotice("Check your email to confirm your account, then return here to sign in.");
      setMode("sign-in");
      return;
    }
    setAccess("checking");
  };

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error(error.message);
      return;
    }
    setUser(null);
    setAccess("signed-out");
    await navigate({ to: "/", replace: true });
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <div className="mb-8 flex items-center justify-between border-b border-border pb-5">
        <div><Link to="/" className="text-sm text-muted-foreground hover:text-primary">← Shop</Link><p className="mt-2 font-display text-3xl">Owner access</p></div>
        {access === "owner" && <Button variant="outline" onClick={signOut}>Sign out</Button>}
        {access === "not-owner" && <Button variant="outline" onClick={signOut}>Sign out</Button>}
      </div>

      {access === "checking" && <p role="status" className="text-muted-foreground">Checking your sign-in…</p>}
      {access === "signed-out" && (
        <section className="max-w-md">
          <h1 className="font-display text-3xl">{mode === "sign-in" ? "Sign in" : "Create owner account"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Use the owner email approved for this store. New accounts need email confirmation before sign-in.</p>
          {notice && <p role="status" className="mt-4 border-l-2 border-primary pl-3 text-sm">{notice}</p>}
          <form onSubmit={submitAuth} className="mt-6 space-y-4">
            <div className="space-y-2"><Label htmlFor="owner-email">Email</Label><Input id="owner-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="owner-password">Password</Label><Input id="owner-password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
            <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}</Button>
          </form>
          <Button type="button" variant="link" className="mt-3 px-0" onClick={() => { setNotice(""); setMode(mode === "sign-in" ? "sign-up" : "sign-in"); }}>
            {mode === "sign-in" ? "First time? Create an account" : "Already have an account? Sign in"}
          </Button>
        </section>
      )}
      {access === "not-owner" && (
        <section className="max-w-lg" role="alert">
          <h1 className="font-display text-3xl">Owner access required</h1>
          <p className="mt-3 text-muted-foreground">This signed-in account is not assigned to manage the store. Sign out and use the approved owner email.</p>
        </section>
      )}
      {access === "owner" && user && <OwnerDashboard user={user} />}
    </main>
  );
}