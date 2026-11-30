"use client";
// Asking for a reset link, and choosing a new password from one (API_CONTRACT.md).
import { useEffect, useState, type FormEvent } from "react";
import { ApiClient } from "@/lib/api.ts";
import { message } from "./AccountPanel.tsx";

const api = new ApiClient();

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setBusy(true);
    setError("");
    try {
      await api.forgotPassword(email);
      setSentTo(email);
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="panel settings" data-reset="sent">
        <p>
          If <strong>{sentTo}</strong> has an account, a link to choose a new password is on its way. It works once, for an hour.
        </p>
        <p className="note">Nothing there after a few minutes? Check spam, or ask again.</p>
      </div>
    );
  }
  return (
    <div className="panel settings">
      <form onSubmit={submit} aria-label="Reset your password">
        <div className="text-field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <button className="button" type="submit" disabled={busy}>
          Email me a link
        </button>
      </form>
      <p className="status-line" role="alert">
        {error}
      </p>
      <p className="note">
        <a href="/account">Back to sign in</a>
      </p>
    </div>
  );
}

export function ResetPasswordForm() {
  // undefined while reading the link, "" when there is none.
  const [token, setToken] = useState<string | undefined>(undefined);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = /(?:^#|&)token=([\w-]{43})/.exec(location.hash)?.[1] ?? "";
    setToken(t);
    // Out of the address bar and history once read.
    if (location.hash) history.replaceState(null, "", location.pathname);
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password !== String(f.get("confirm") ?? "")) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.resetPassword(token ?? "", password);
      setDone(true);
      window.dispatchEvent(new Event("themargin:account"));
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  if (token === undefined) return <p className="status-line">Checking…</p>;
  if (!token) {
    return (
      <div className="panel settings">
        <p>This page needs the link from your reset email.</p>
        <p>
          <a href="/account/forgot">Ask for a new link</a>
        </p>
      </div>
    );
  }
  if (done) {
    return (
      <div className="panel settings" data-reset="done">
        <p>Your password is changed, and you&rsquo;re signed in. Any other browsers signed in to your account have been signed out.</p>
        <div className="actions">
          <a className="button" href="/play">
            Play
          </a>
          <a className="button secondary" href="/account">
            Account
          </a>
        </div>
      </div>
    );
  }
  return (
    <div className="panel settings">
      <form onSubmit={submit} aria-label="Choose a new password">
        <div className="text-field">
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" aria-describedby="password-hint" />
          <small id="password-hint">At least 10 characters.</small>
        </div>
        <div className="text-field">
          <label htmlFor="confirm">The same again</label>
          <input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" />
        </div>
        <button className="button" type="submit" disabled={busy}>
          Set password
        </button>
      </form>
      <p className="status-line" role="alert">
        {error}
      </p>
      {error && (
        <p className="note">
          <a href="/account/forgot">Ask for a new link</a>
        </p>
      )}
    </div>
  );
}
