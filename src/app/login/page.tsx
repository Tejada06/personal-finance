import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth/require-session";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAuthenticated()) {
    redirect("/");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg-canvas px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)]">
      <LoginForm />
    </main>
  );
}
