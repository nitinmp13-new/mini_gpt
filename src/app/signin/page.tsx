import { Sparkles } from "lucide-react";
import { signIn, auth } from "@/auth";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await auth();
  const { callbackUrl } = await searchParams;
  if (session?.user) redirect(callbackUrl ?? "/app");

  return (
    <main className="relative grid min-h-screen place-items-center bg-background px-6">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-1/4 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
      </div>
      <Card className="w-full max-w-sm border-border/60 bg-card/80 backdrop-blur">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-lg shadow-primary/30">
            <Sparkles className="h-5 w-5" />
          </div>
          <CardTitle>Welcome to Mini GPT</CardTitle>
          <CardDescription>
            Sign in to create your AI workspace
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: callbackUrl ?? "/app" });
            }}
          >
            <Button type="submit" className="w-full" size="lg">
              <GoogleIcon />
              Continue with Google
            </Button>
          </form>
          <p className="mt-6 text-center text-xs text-muted-foreground">
            By continuing you agree to our terms.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44c-.28 1.46-1.12 2.69-2.39 3.52v2.92h3.86c2.26-2.08 3.58-5.16 3.58-8.68z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.86-2.92c-1.07.72-2.44 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.27 21.3 7.3 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.37A7.18 7.18 0 014.89 12c0-.83.15-1.64.38-2.37V6.54H1.29A11.97 11.97 0 000 12c0 1.94.46 3.78 1.29 5.46l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.36.61 4.61 1.81l3.42-3.42C17.94 1.19 15.24 0 12 0 7.3 0 3.27 2.7 1.29 6.54l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}
