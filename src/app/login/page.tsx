import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { LoginForm } from "@/components/login-form";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import { shouldAllowPasswordLogin } from "@/lib/auth/biometric-lock";
import { isAuthenticated } from "@/lib/auth/require-session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAuthenticated()) {
    redirect("/");
  }

  const db = getDb();
  const [{ total }] = await db.select({ total: count() }).from(passkeys);
  const passkeyOnly = !shouldAllowPasswordLogin(total);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg-canvas px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)]">
      <LoginForm passkeyOnly={passkeyOnly} />
    </main>
  );
}
