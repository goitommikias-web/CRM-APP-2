import { Router } from "express";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { authenticate, prisma, requireRole } from "../auth.js";
import { email, isRecord, positiveId, text } from "../validation.js";
const router = Router(); router.use(authenticate, requireRole(Role.ADMIN));
router.get("/users", async (_request, response) => response.json({ users: await prisma.user.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true, managerId: true, isApproved: true, isActive: true, createdAt: true } }) }));
router.post("/users/admin", async (request, response) => {
  if (!isRecord(request.body)) return response.status(400).json({ error: "Send valid administrator details" });
  try {
    const name = text(request.body.name, "Name", { min: 2, max: 100 });
    const normalizedEmail = email(request.body.email);
    const password = text(request.body.password, "Password", { min: 8, max: 200 });
    if (await prisma.user.findUnique({ where: { email: normalizedEmail } })) return response.status(409).json({ error: "Email is already registered" });
    const user = await prisma.user.create({ data: { name, email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12), role: Role.ADMIN, isApproved: true }, select: { id: true, name: true, email: true, role: true, isApproved: true } });
    return response.status(201).json({ user });
  } catch (error) { return response.status(400).json({ error: error instanceof Error ? error.message : "Invalid administrator details" }); }
});
router.patch("/users/:id/remove", async (request, response) => {
  let id: number; try { id = positiveId(request.params.id, "user id"); } catch (error) { return response.status(400).json({ error: error instanceof Error ? error.message : "Invalid user id" }); }
  if (id === request.user!.id) return response.status(400).json({ error: "You cannot remove your own account" });
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || !target.isActive) return response.status(404).json({ error: "Active account not found" });
  if (target.role === Role.ADMIN) {
    const adminCount = await prisma.user.count({ where: { role: Role.ADMIN, isActive: true } });
    if (adminCount <= 1) return response.status(400).json({ error: "Keep at least one active Administrator account" });
  }
  if (target.role === Role.AGENT) {
    const [leadCount, callbackCount] = await Promise.all([prisma.lead.count({ where: { assignedAgentId: target.id } }), prisma.callback.count({ where: { agentId: target.id, completed: false } })]);
    if (leadCount || callbackCount) {
      const replacementId = Number(isRecord(request.body) ? request.body.replacementUserId : 0);
      const replacement = await prisma.user.findFirst({ where: { id: replacementId, role: Role.AGENT, isActive: true, NOT: { id: target.id } }, select: { id: true } });
      if (!replacement) return response.status(409).json({ error: `Choose an active Agent to receive ${leadCount} lead(s) and ${callbackCount} unfinished callback(s)` });
      await prisma.$transaction([prisma.lead.updateMany({ where: { assignedAgentId: target.id }, data: { assignedAgentId: replacement.id } }), prisma.callback.updateMany({ where: { agentId: target.id, completed: false }, data: { agentId: replacement.id } })]);
    }
  }
  if (target.role === Role.MANAGER) {
    const agentCount = await prisma.user.count({ where: { managerId: target.id, role: Role.AGENT, isActive: true } });
    if (agentCount) {
      const replacementId = Number(isRecord(request.body) ? request.body.replacementUserId : 0);
      const replacement = await prisma.user.findFirst({ where: { id: replacementId, role: Role.MANAGER, isActive: true, NOT: { id: target.id } }, select: { id: true } });
      if (!replacement) return response.status(409).json({ error: `Choose an active Manager to receive ${agentCount} Agent(s)` });
      await prisma.user.updateMany({ where: { managerId: target.id, role: Role.AGENT, isActive: true }, data: { managerId: replacement.id } });
    }
  }
  await prisma.$transaction([prisma.user.update({ where: { id: target.id }, data: { isActive: false, isApproved: false } }), prisma.refreshToken.deleteMany({ where: { userId: target.id } })]);
  return response.json({ user: { id: target.id, isActive: false } });
});
router.patch("/users/:id/approve", async (request, response) => { let id: number; try { id = positiveId(request.params.id, "user id"); } catch (error) { return response.status(400).json({ error: error instanceof Error ? error.message : "Invalid user id" }); } const existing = await prisma.user.findUnique({ where: { id } }); if (!existing) return response.status(404).json({ error: "User not found" }); const user = await prisma.user.update({ where: { id }, data: { isApproved: true }, select: { id: true, name: true, email: true, role: true, isApproved: true } }); return response.json({ user }); });
export default router;
