import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/AuthPage";
import { LoginForm } from "@/components/LoginForm";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login() {
  if (await getSession()) redirect("/app");
  return <AuthPage><LoginForm /></AuthPage>;
}
