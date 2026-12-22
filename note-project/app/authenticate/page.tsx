import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import AuthForm from "./AuthForm";

interface AuthenticatePageProps {
  searchParams: Promise<{ mode?: string }>;
}

export default async function AuthenticatePage({ searchParams }: AuthenticatePageProps) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const { mode } = await searchParams;
  const isSignUp = mode === "signup";

  return <AuthForm isSignUp={isSignUp} />;
}
