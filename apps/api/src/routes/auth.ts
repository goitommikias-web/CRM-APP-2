import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { authenticate, currentUser, hashToken, prisma, refreshSecret, signAccessToken, signRefreshToken } from "../auth.js";
import { email, enumValue, isRecord, text } from "../validation.js";
const router = Router();

router.post("/signup", async (request, response) => {
  try {
  if (!isRecord(request.body)) throw new Error("Send a valid signup form");
  const name = text(request.body.name, "Name", { min: 2, max: 100 });
  const normalizedEmail = email(request.body.email);
  const password = text(request.body.password, "Password", { min: 8, max: 200 });
  if (await prisma.user.findUnique({ where: { email: normalizedEmail } })) return response.status(409).json({ error: "Email is already registered" });
  const first = (await prisma.user.count()) === 0;
  // The bootstrap account is the only public path to ADMIN. Later Admins must be created by company administration.
  const finalRole = first ? Role.ADMIN : enumValue(request.body.role ?? Role.AGENT, [Role.AGENT, Role.MANAGER], "account type");
  const user = await prisma.user.create({ data: { name, email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12), role: finalRole, isApproved: first || finalRole === Role.ADMIN } });
  return response.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, isApproved: user.isApproved }, pendingApproval: !user.isApproved });
  } catch (error) { return response.status(400).json({ error: error instanceof Error ? error.message : "Invalid signup details" }); }
});
router.post("/login", async (request, response) => {
  if (!isRecord(request.body)) return response.status(400).json({ error: "Send a valid login form" });
  let normalizedEmail: string; let password: string;
  try { normalizedEmail = email(request.body.email); password = text(request.body.password, "Password", { min: 1, max: 200 }); } catch (error) { return response.status(400).json({ error: error instanceof Error ? error.message : "Invalid login details" }); }
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return response.status(401).json({ error: "Invalid email or password" });
  if (!user.isActive) return response.status(403).json({ error: "This account is no longer active" });
  if (!user.isApproved) return response.status(403).json({ error: "Your account is pending admin approval", pendingApproval: true });
  const accessToken = signAccessToken(user), refreshToken = signRefreshToken(user);
  await prisma.refreshToken.create({ data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + 30 * 86400000) } });
  return response.json({ accessToken, refreshToken, user: { id: user.id, name: user.name, email: user.email, role: user.role, isApproved: user.isApproved } });
});
router.post("/refresh", async (request, response) => {
  const refreshToken = isRecord(request.body) && typeof request.body.refreshToken === "string" ? request.body.refreshToken : undefined; if (!refreshToken) return response.status(401).json({ error: "Refresh token required" });
  try { const payload = jwt.verify(refreshToken, refreshSecret) as jwt.JwtPayload & { sub: string; type: string }; const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
    if (payload.type !== "refresh" || !stored || stored.expiresAt < new Date()) return response.status(401).json({ error: "Invalid or expired refresh token" });
    const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } }); if (!user || !user.isApproved || !user.isActive) return response.status(403).json({ error: "Account is not active" }); return response.json({ accessToken: signAccessToken(user) });
  } catch { return response.status(401).json({ error: "Invalid or expired refresh token" }); }
});
router.post("/logout", async (request, response) => { const { refreshToken } = request.body as { refreshToken?: string }; if (refreshToken) await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } }); return response.status(204).send(); });
router.get("/me", authenticate, async (request, response) => response.json({ user: await currentUser(request) }));
export default router;
