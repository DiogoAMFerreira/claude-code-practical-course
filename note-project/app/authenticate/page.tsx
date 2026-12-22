import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import AuthForm from "./AuthForm";

interface AuthenticatePageProps {
  searchParams: Promise<{ mode?: string }>;
}

export default async function AuthenticatePage({ searchParams }: AuthenticatePageProps) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect("/dashboard");

  const { mode } = await searchParams;
  const isSignUp = mode === "signup";

  return <AuthForm isSignUp={isSignUp} />;
}
