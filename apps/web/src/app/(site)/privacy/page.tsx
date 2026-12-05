import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy" };

// Keep in step with what the code stores (docs/architecture/DATABASE.md,
// TDD §6 and §6b). The contact line appears once NEXT_PUBLIC_CONTACT_EMAIL is
// set on the deployment (docs/RELEASE.md).
const UPDATED = "3 December 2026";
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function PrivacyPage() {
  return (
    <article className="page-head prose" aria-labelledby="privacy-title">
      <h1 id="privacy-title">Privacy</h1>
      <p className="note">Last updated {UPDATED}.</p>
      <p>The Margin keeps as little about you as it can. There are no ads, no analytics and no tracking scripts, and nothing is sold or shared for marketing.</p>

      <h2>Playing without an account</h2>
      <ul>
        <li>Your progress and settings are saved in this browser, and never leave it.</li>
        <li>
          If something breaks, the site sends an error report: the error message, where in the code it happened, the page&rsquo;s address (without
          anything after a &ldquo;?&rdquo;) and which version of the site you were on. Nothing about who you are is stored with it, not even your IP
          address. A report is deleted 30 days after that error last happened.
        </li>
      </ul>

      <h2>With an account</h2>
      <p>An account keeps your progress online so it&rsquo;s safe and you can continue on another browser. It stores:</p>
      <ul>
        <li>your email address, used to sign in and to send a password reset link when you ask for one. Nothing else is ever emailed to you;</li>
        <li>the name you chose;</li>
        <li>your password, only as a one-way hash (Argon2id), so no one can read it, including us;</li>
        <li>your game save (plus up to 5 earlier copies kept when two browsers disagreed), your settings, the chapters you finished and your achievements;</li>
        <li>
          each browser you&rsquo;re signed in on: when you signed in and the browser&rsquo;s description of itself (its &ldquo;user agent&rdquo;). It&rsquo;s
          deleted 30 days after you last use it, or when you sign out;
        </li>
        <li>password reset requests: when you asked. Deleted after a day.</li>
      </ul>

      <h2>Cookies</h2>
      <p>
        Two cookies, both only to keep you signed in safely: <code>tm_session</code> (which account you are) and <code>tm_csrf</code> (stops other sites
        acting as you). Neither is used for anything else, and there are no third-party cookies.
      </p>

      <h2>Who handles it</h2>
      <ul>
        <li>Vercel serves the website.</li>
        <li>Fly.io runs the server, in Singapore. Its logs record which part of the server each request used, its result and its timing, without your IP address or account.</li>
        <li>Neon hosts the database, in Singapore.</li>
        <li>Resend sends password reset emails, so it receives your email address and the message.</li>
      </ul>
      <p>Like any web host, these companies may record IP addresses in their own logs, under their own privacy policies.</p>

      <h2>Your choices</h2>
      <ul>
        <li>
          <strong>See it:</strong> download everything stored with your account, as a file, from the <Link href="/account">account page</Link>.
        </li>
        <li>
          <strong>Delete it:</strong> delete your account on the same page. Everything stored with it goes at once. The database&rsquo;s backups keep it
          for a few more days, until they expire on their own; it isn&rsquo;t restored from them.
        </li>
        <li>
          <strong>Clear this browser:</strong> clearing this site&rsquo;s data in your browser&rsquo;s settings removes the progress saved here.
        </li>
      </ul>
      {CONTACT && (
        <p>
          Questions, or anything you&rsquo;d like changed or removed: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>
      )}
    </article>
  );
}
