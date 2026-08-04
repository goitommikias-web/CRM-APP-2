import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import type { Role } from "@prisma/client";
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
const accessSecret = process.env.JWT_SECRET ?? "development-access-secret";
const refreshSecret = process.env.JWT_REFRESH_SECRET ?? "development-refresh-secret";
export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
export const signAccessToken = (user: { id: number; role: Role }) => jwt.sign({ sub: user.id, role: user.role, type: "access" }, accessSecret, { expiresIn: "15m" });
export const signRefreshToken = (user: { id: number }) => jwt.sign({ sub: user.id, type: "refresh" }, refreshSecret, { expiresIn: "30d" });

export async function authenticate(request: Request, response: Response, next: NextFunction) {
  const header = request.header("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) return response.status(401).json({ error: "Authentication required" });
  try {
    const payload = jwt.verify(token, accessSecret) as jwt.JwtPayload & { sub: string; role: Role; type: string };
    if (payload.type !== "access" || !payload.sub) throw new Error("Invalid token");
    const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) }, select: { id: true, role: true, isActive: true } });
    if (!user || !user.isActive) return response.status(403).json({ error: "This account is no longer active" });
    request.user = { id: user.id, role: user.role }; return next();
  } catch { return response.status(401).json({ error: "Invalid or expired access token" }); }
}
export const requireRole = (...roles: Role[]) => (request: Request, response: Response, next: NextFunction) => {
  if (!request.user || !roles.includes(request.user.role)) return response.status(403).json({ error: "Insufficient permissions" }); return next();
};
export const requireManagerOfAgent = async (request: Request, response: Response, next: NextFunction) => {
  if (!request.user || request.user.role !== "MANAGER") return response.status(403).json({ error: "Manager access required" });
  const agentId = Number(request.params.agentId ?? request.body?.agentId ?? request.query.agentId);
  const agent = await prisma.user.findFirst({ where: { id: agentId, managerId: request.user.id, role: "AGENT" } });
  if (!agent) return response.status(403).json({ error: "Agent is not on your team" });
  return next();
};
export const currentUser = (request: Request) => request.user ? prisma.user.findUnique({ where: { id: request.user.id }, select: { id: true, name: true, email: true, role: true, managerId: true, isApproved: true, isActive: true, createdAt: true } }) : null;
export { accessSecret, refreshSecret };
