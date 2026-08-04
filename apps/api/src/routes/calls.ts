import { Router } from "express";
import { CallOutcome, CallStatus, LeadStatus, Role } from "@prisma/client";
import { authenticate, prisma } from "../auth.js";
import { enumValue, isRecord, numberInRange, optionalText, positiveId } from "../validation.js";
import { leadStatusForOutcome } from "../domain.js";

const router = Router();

async function scopedLead(user: Express.User, leadId: number) {
  if (user.role === Role.ADMIN) return prisma.lead.findUnique({ where: { id: leadId } });
  if (user.role === Role.AGENT) return prisma.lead.findFirst({ where: { id: leadId, assignedAgentId: user.id } });
  const team = await prisma.user.findMany({ where: { managerId: user.id, role: Role.AGENT }, select: { id: true } });
  return prisma.lead.findFirst({ where: { id: leadId, assignedAgentId: { in: team.map((a) => a.id) } } });
}

router.use(authenticate);

router.post("/log-attempt", async (req, res) => {
  let leadId: number;
  try { leadId = positiveId(isRecord(req.body) ? req.body.leadId : undefined, "leadId"); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid lead id" }); }
  const lead = await scopedLead(req.user!, leadId);
  if (!lead) return res.status(404).json({ error: "Lead not found or not accessible" });
  const call = await prisma.call.create({ data: { leadId, agentId: req.user!.id, direction: "OUTBOUND", status: CallStatus.INITIATED, startedAt: new Date(), twilioCallSid: null, recordingUrl: null } });
  return res.status(201).json({ call });
});

router.get("/pending-log", async (req, res) => {
  const calls = await prisma.call.findMany({ where: { agentId: req.user!.id, status: CallStatus.INITIATED }, include: { lead: { select: { id: true, firstName: true, lastName: true, phone: true } } }, orderBy: { startedAt: "desc" } });
  return res.json({ calls });
});

router.patch("/:id/outcome", async (req, res) => {
  let id: number; let outcome: CallOutcome; let roughMinutes: number; let notes: string | null;
  try {
    id = positiveId(req.params.id, "call id");
    if (!isRecord(req.body)) throw new Error("Send a valid call outcome");
    outcome = enumValue(req.body.outcome, Object.values(CallOutcome), "call outcome");
    roughMinutes = req.body.durationMinutes === undefined || req.body.durationMinutes === "" ? 0 : numberInRange(req.body.durationMinutes, "Duration", 0, 24 * 60);
    notes = optionalText(req.body.notes, "Call notes", 10_000);
  } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid call outcome" }); }
  const call = await prisma.call.findFirst({ where: { id, agentId: req.user!.id } });
  if (!call && req.user!.role !== Role.ADMIN) return res.status(404).json({ error: "Call not found" });
  const accessible = call ?? await prisma.call.findUnique({ where: { id } });
  if (!accessible) return res.status(404).json({ error: "Call not found" });
  const status = outcome === CallOutcome.NO_ANSWER ? CallStatus.NO_ANSWER : outcome === CallOutcome.WRONG_NUMBER ? CallStatus.FAILED : CallStatus.COMPLETED;
  const updated = await prisma.call.update({ where: { id }, data: { outcome, notes, durationSeconds: roughMinutes > 0 ? Math.round(roughMinutes * 60) : null, status, endedAt: new Date() } });
  const leadStatus = leadStatusForOutcome(outcome);
  if (leadStatus) await prisma.lead.update({ where: { id: accessible.leadId }, data: { status: leadStatus } });
  return res.json({ call: updated });
});

export default router;
