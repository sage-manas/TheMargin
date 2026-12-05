import { Body, Controller, Get, Header, HttpCode, Inject, Patch, Post, Res } from "@nestjs/common";
import type { Response } from "express";
import { DeleteAccountRequestSchema, ProfilePatchSchema, type AccountExport, type User } from "@the-margin/contracts";
import { CONFIG, type Config } from "../config.js";
import { PrismaService } from "../common/prisma.service.js";
import { parse } from "../common/zod.js";
import { AuthService } from "../auth/auth.service.js";
import { RateLimit } from "../auth/auth.controller.js";
import { clearSessionCookie } from "../auth/cookies.js";
import { Auth, CurrentSession } from "../auth/guards.js";
import type { ActiveSession } from "../auth/sessions.service.js";

const iso = (d: Date | null): string | null => d?.toISOString() ?? null;

@Controller("me")
@Auth("required")
export class MeController {
  constructor(
    private readonly db: PrismaService,
    private readonly auth: AuthService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Get()
  me(@CurrentSession() s: ActiveSession): User {
    return s.user;
  }

  @Patch("profile")
  async patch(@CurrentSession() s: ActiveSession, @Body() body: unknown): Promise<User> {
    const p = parse(ProfilePatchSchema, body);
    const profile = await this.db.playerProfile.update({ where: { userId: s.user.id }, data: p });
    return { ...s.user, displayName: profile.displayName, avatar: profile.avatar };
  }

  /** Everything stored about the account, as a JSON download. Never the password hash or token hashes. */
  @Get("export")
  @Header("cache-control", "no-store")
  @Header("content-disposition", 'attachment; filename="the-margin-data.json"')
  async export(@CurrentSession() s: ActiveSession): Promise<AccountExport> {
    const u = await this.db.user.findUniqueOrThrow({
      where: { id: s.user.id },
      include: {
        profile: true,
        sessions: { orderBy: { createdAt: "asc" } },
        saves: { orderBy: { slot: "asc" } },
        settings: true,
        chapterProgress: { orderBy: { chapterId: "asc" } },
        achievements: { include: { achievement: true }, orderBy: { unlockedAt: "asc" } },
        passwordResets: { orderBy: { createdAt: "asc" } },
      },
    });
    return {
      exportedAt: new Date().toISOString(),
      account: { email: u.email, displayName: u.profile?.displayName ?? "", avatar: u.profile?.avatar ?? null, createdAt: u.createdAt.toISOString() },
      sessions: u.sessions.map((x) => ({ createdAt: x.createdAt.toISOString(), expiresAt: x.expiresAt.toISOString(), userAgent: x.userAgent })),
      saves: u.saves.map((x) => ({ slot: x.slot, saveVersion: x.saveVersion, revision: x.revision, updatedAt: x.updatedAt.toISOString(), payload: x.payload })),
      settings: u.settings?.payload ?? null,
      chapters: u.chapterProgress.map((x) => ({ chapterId: x.chapterId, status: x.status, completedAt: iso(x.completedAt) })),
      achievements: u.achievements.map((x) => ({ code: x.achievement.code, title: x.achievement.title, unlockedAt: x.unlockedAt.toISOString() })),
      passwordResets: u.passwordResets.map((x) => ({ createdAt: x.createdAt.toISOString(), expiresAt: x.expiresAt.toISOString(), usedAt: iso(x.usedAt) })),
    };
  }

  /** Deletes the account and everything stored with it, after the password is given again. */
  @Post("delete")
  @HttpCode(204)
  @RateLimit("login")
  async delete(@CurrentSession() s: ActiveSession, @Body() body: unknown, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.deleteAccount(s.user.id, parse(DeleteAccountRequestSchema, body).password);
    clearSessionCookie(res, this.config);
  }
}
