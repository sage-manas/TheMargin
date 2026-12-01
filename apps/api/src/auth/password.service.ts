// Password reset (API_CONTRACT.md, TDD §6): a one-time link, valid for an
// hour, emailed to the account. Asking never says whether an account exists.
// Using it sets the new password, signs out every session and signs in here.
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { CONFIG, type Config } from "../config.js";
import { ApiError } from "../common/errors.js";
import { PrismaService } from "../common/prisma.service.js";
import { MAILER, type Mailer } from "../mail/mailer.js";
import { AuthService } from "./auth.service.js";
import { LoginFailures } from "./login-failures.js";
import { hashToken, newToken, SessionsService, type SessionUser } from "./sessions.service.js";

export const RESET_TTL_MS = 60 * 60 * 1000;
/** Links sent per account per hour; more requests are quietly ignored. */
export const RESETS_PER_HOUR = 3;

const invalid = () => new ApiError("RESET_LINK_INVALID", "This reset link has expired or was already used. Ask for a new one.");

@Injectable()
export class PasswordService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("PasswordService");
  private sweeper?: NodeJS.Timeout;

  constructor(
    private readonly db: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly failures: LoginFailures,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  onModuleInit(): void {
    this.sweeper = setInterval(() => void this.sweep(), 24 * 3600 * 1000);
    this.sweeper.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.sweeper);
  }

  /** Links older than a day are no use, even for the hourly count. */
  sweep(): Promise<unknown> {
    return this.db.passwordReset.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
  }

  /** Resolves before any email is sent, so the timing doesn't tell either. */
  async forgot(email: string): Promise<void> {
    const user = await this.db.user.findUnique({ where: { email } });
    if (!user) return;
    const recent = await this.db.passwordReset.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
    if (recent >= RESETS_PER_HOUR) return;
    const token = newToken();
    await this.db.$transaction([
      // Only the newest link works. Older ones are expired, not deleted, so
      // they still count towards the hourly limit above.
      this.db.passwordReset.updateMany({ where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { expiresAt: new Date() } }),
      this.db.passwordReset.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) } }),
    ]);
    // In the fragment, so it never reaches a server log or a Referer header.
    const link = `${this.config.mail.siteUrl}/account/reset#token=${token}`;
    void this.mailer.send(resetMail(user.email, link)).catch((err: unknown) => this.log.error(`Reset email failed: ${err instanceof Error ? err.message : String(err)}`));
  }

  async reset(token: string, password: string, userAgent?: string): Promise<{ user: SessionUser; token: string }> {
    const passwordHash = await this.auth.hashPassword(password);
    const row = await this.db.passwordReset.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) throw invalid();
    const user = await this.db.$transaction(async (tx) => {
      // Claims the link; a second use at the same moment finds it taken.
      const { count } = await tx.passwordReset.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
      if (count === 0) throw invalid();
      await tx.session.deleteMany({ where: { userId: row.userId } });
      return tx.user.update({ where: { id: row.userId }, data: { passwordHash }, include: { profile: true } });
    });
    this.failures.succeeded(user.email);
    const session = await this.sessions.create(user.id, userAgent);
    return { user: { id: user.id, email: user.email, displayName: user.profile?.displayName ?? "", avatar: user.profile?.avatar ?? null }, token: session };
  }
}

function resetMail(to: string, link: string) {
  const text = [
    "Someone (hopefully you) asked to reset the password for your account on The Margin.",
    "",
    `Choose a new password here (the link works once, for an hour):`,
    link,
    "",
    "If you didn't ask, ignore this email: your password hasn't changed.",
  ].join("\n");
  const html = `<p>Someone (hopefully you) asked to reset the password for your account on <strong>The Margin</strong>.</p>
<p><a href="${link}">Choose a new password</a> (the link works once, for an hour).</p>
<p>If you didn't ask, ignore this email: your password hasn't changed.</p>`;
  return { to, subject: "Reset your password for The Margin", text, html };
}
