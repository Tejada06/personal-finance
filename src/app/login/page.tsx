import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth/require-session";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAuthenticated()) {
    redirect("/");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-zinc-950 px-4 py-8">
      <LoginForm />
    </main>
  );
}
