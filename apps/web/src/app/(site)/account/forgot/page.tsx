import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/PasswordReset";

export const metadata: Metadata = { title: "Forgot your password" };

export default function ForgotPage() {
  return (
    <section className="page-head" aria-labelledby="forgot-title">
      <h1 id="forgot-title">Forgot your password</h1>
      <ForgotPasswordForm />
    </section>
  );
}
