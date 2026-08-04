import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate, prisma, requireRole } from "../auth.js";
const router = Router(); router.use(authenticate, requireRole(Role.MANAGER, Role.ADMIN));
router.get("/team", async (request, response) => { const managerId = request.user!.role === Role.MANAGER ? request.user!.id : Number(request.query.managerId ?? request.user!.id); const agents = await prisma.user.findMany({ where: { managerId, role: Role.AGENT }, select: { id: true, name: true, email: true, isApproved: true, createdAt: true }, orderBy: { name: "asc" } }); return response.json({ agents }); });
export default router;
