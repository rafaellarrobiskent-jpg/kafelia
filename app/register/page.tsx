import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Coffee, Sparkles, Store } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  RegisterForm,
  type SignupRoleOption,
} from "@/components/auth/register-form";
import { sanitizeRedirectPath } from "@/lib/validators/common";

async function RegisterHub({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; role?: string; deleted?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeRedirectPath(params.next, "/");
  const accountDeleted = params.deleted === "1";

  if (params.role === "customer" || params.role === "owner") {
    const initialRole: SignupRoleOption = params.role;
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardContent className="space-y-6 p-6 sm:p-8">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              {initialRole === "owner" ? "Business Owner Sign Up" : "Customer Sign Up"}
            </h1>
            <p className="text-sm text-muted">
              {initialRole === "owner"
                ? "Create an account to open and manage your coffee shop."
                : "Create an account to order pickup coffee and collect borders."}
            </p>
          </div>

          <RegisterForm nextPath={nextPath} lockedRole={initialRole} />

          <p className="text-center text-xs text-muted">
            Already have an account?{" "}
            <Link
              href={
                nextPath !== "/"
                  ? `/login?next=${encodeURIComponent(nextPath)}`
                  : "/login"
              }
              className="font-semibold text-accent hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    );
  }

  const nextQuery =
    nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : "";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8">
      {accountDeleted ? (
        <div className="rounded-2xl border border-matcha/30 bg-matcha-soft px-4 py-3.5 text-center text-sm font-medium text-matcha">
          Your previous account has been permanently deleted. You can create a new
          Kafélia account below anytime.
        </div>
      ) : null}

      <div className="space-y-2 text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">
          Join Kafélia
        </h1>
        <p className="text-sm text-muted">
          Choose how you want to sign up — both support Google Sign-In or Email &amp;
          Password.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Link href={`/register/customer${nextQuery}`} className="group block">
          <Card className="h-full transition-all duration-150 group-hover:border-accent/45 group-hover:shadow-md">
            <CardContent className="flex h-full flex-col justify-between space-y-5 p-6">
              <div className="space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <Coffee className="h-6 w-6" />
                </div>
                <h2 className="font-display text-xl font-bold text-foreground">
                  Sign up as Customer
                </h2>
                <p className="text-sm leading-relaxed text-muted">
                  Browse local coffee shops, customize drinks for pickup, pay Cash on
                  Pickup, and earn collectible profile borders.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
                Continue as Customer
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href={`/register/owner${nextQuery}`} className="group block">
          <Card className="h-full transition-all duration-150 group-hover:border-matcha/45 group-hover:shadow-md">
            <CardContent className="flex h-full flex-col justify-between space-y-5 p-6">
              <div className="space-y-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-matcha-soft text-matcha">
                  <Store className="h-6 w-6" />
                </div>
                <h2 className="font-display text-xl font-bold text-foreground">
                  Sign up as Business Owner
                </h2>
                <p className="text-sm leading-relaxed text-muted">
                  Register your coffee shop, upload your menu, manage ingredients and
                  staff, process pickup orders, and host shop events.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-matcha">
                Continue as Business Owner
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      <p className="text-center text-xs text-muted">
        Already have an account?{" "}
        <Link
          href={
            nextPath !== "/"
              ? `/login?next=${encodeURIComponent(nextPath)}`
              : "/login"
          }
          className="font-semibold text-accent hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage(props: {
  searchParams: Promise<{ next?: string; role?: string }>;
}) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-7xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="h-[420px] w-full max-w-3xl animate-pulse rounded-2xl bg-surface-muted" />
        }
      >
        <RegisterHub searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
