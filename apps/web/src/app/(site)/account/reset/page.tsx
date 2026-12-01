import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/PasswordReset";

// The link's token is in the fragment: never sent to a server or in a Referer.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer", robots: { index: false } };

export default function ResetPage() {
  return (
    <section className="page-head" aria-labelledby="reset-title">
      <h1 id="reset-title">Choose a new password</h1>
      <ResetPasswordForm />
    </section>
  );
}
