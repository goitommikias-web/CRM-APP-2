import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate, prisma } from "../auth.js";
import { positiveId } from "../validation.js";

const router = Router();
router.get("/mine", authenticate, async (req, res) => {
  const where = req.user!.role === Role.ADMIN ? {} : { agentId: req.user!.id, completed: false };
  // Repair callbacks created before callback assignment also transferred the lead.
  // The callback's assigned agent is the owner of that outstanding task.
  if (req.user!.role === Role.AGENT) {
    const outstanding = await prisma.callback.findMany({ where, select: { leadId: true } });
    const leadIds = [...new Set(outstanding.map((callback) => callback.leadId))];
    if (leadIds.length) await prisma.lead.updateMany({ where: { id: { in: leadIds } }, data: { assignedAgentId: req.user!.id } });
  }
  return res.json({ callbacks: await prisma.callback.findMany({ where, include: { lead: true }, orderBy: { scheduledFor: "asc" } }) });
});
router.patch("/:id/complete", authenticate, async (req, res) => {
  let id: number; try { id = positiveId(req.params.id, "callback id"); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid callback id" }); }
  const callback = await prisma.callback.findFirst({ where: { id, ...(req.user!.role === Role.ADMIN ? {} : { agentId: req.user!.id }) } });
  if (!callback) return res.status(404).json({ error: "Callback not found" });
  if (callback.completed) return res.status(400).json({ error: "This callback is already complete" });
  return res.json({ callback: await prisma.callback.update({ where: { id: callback.id }, data: { completed: true } }) });
});
export default router;
