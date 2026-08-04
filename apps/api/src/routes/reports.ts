import { Router } from "express";
import { CallOutcome, CallStatus, LeadStatus, Role } from "@prisma/client";
import { authenticate, prisma, requireRole } from "../auth.js";

const router = Router();
const convertedStatuses: LeadStatus[] = [LeadStatus.INTERESTED, LeadStatus.UNDER_CONTRACT, LeadStatus.CLOSED];

function startOfDay(date: Date) { const result = new Date(date); result.setHours(0, 0, 0, 0); return result; }
function startOfWeek(date: Date) { const result = startOfDay(date); result.setDate(result.getDate() - ((result.getDay() + 6) % 7)); return result; }
function startOfMonth(date: Date) { const result = startOfDay(date); result.setDate(1); return result; }
function percent(part: number, whole: number) { return whole === 0 ? 0 : Math.round((part / whole) * 100); }

async function agentStats(agentIds?: number[]) {
  const agentFilter = agentIds ? { agentId: { in: agentIds } } : {};
  const leadFilter = agentIds ? { assignedAgentId: { in: agentIds } } : {};
  const [calls, leads, upcomingCallbacks] = await Promise.all([
    prisma.call.findMany({ where: agentFilter, select: { agentId: true, startedAt: true, status: true, outcome: true } }),
    prisma.lead.findMany({ where: leadFilter, select: { status: true } }),
    prisma.callback.count({ where: { ...(agentIds ? { agentId: { in: agentIds } } : {}), completed: false, scheduledFor: { gte: new Date() } } }),
  ]);
  const now = new Date();
  const day = startOfDay(now), week = startOfWeek(now), month = startOfMonth(now);
  const countSince = (date: Date) => calls.filter((call) => call.startedAt >= date).length;
  const connected = calls.filter((call) => call.status === CallStatus.COMPLETED).length;
  const outcomes = Object.values(CallOutcome).map((outcome) => ({ outcome, count: calls.filter((call) => call.outcome === outcome).length })).filter((entry) => entry.count > 0);
  const leadsByStatus = Object.values(LeadStatus).map((status) => ({ status, count: leads.filter((lead) => lead.status === status).length })).filter((entry) => entry.count > 0);
  const converted = leads.filter((lead) => convertedStatuses.includes(lead.status)).length;
  return {
    calls: { total: calls.length, today: countSince(day), week: countSince(week), month: countSince(month) },
    connectRate: percent(connected, calls.length),
    conversionRate: percent(converted, leads.length),
    outcomeBreakdown: outcomes,
    leadsByStatus,
    upcomingCallbacks,
  };
}

async function managerOwnsAgent(managerId: number, agentId: number) {
  return prisma.user.findFirst({ where: { id: agentId, managerId, role: Role.AGENT }, select: { id: true } });
}

router.use(authenticate);

router.get("/agent/:id", async (req, res) => {
  const agentId = Number(req.params.id);
  if (!Number.isInteger(agentId)) return res.status(400).json({ error: "Invalid agent id" });
  if (req.user!.role === Role.AGENT && req.user!.id !== agentId) return res.status(403).json({ error: "Agents can only view their own report" });
  if (req.user!.role === Role.MANAGER && !(await managerOwnsAgent(req.user!.id, agentId))) return res.status(403).json({ error: "Agent is not on your team" });
  const agent = await prisma.user.findFirst({ where: { id: agentId, role: Role.AGENT }, select: { id: true, name: true, email: true } });
  if (!agent) return res.status(404).json({ error: "Agent not found" });
  return res.json({ agent, report: await agentStats([agentId]) });
});

router.get("/manager/team", requireRole(Role.MANAGER), async (req, res) => {
  const agents = await prisma.user.findMany({ where: { managerId: req.user!.id, role: Role.AGENT }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } });
  const perAgent = await Promise.all(agents.map(async (agent) => ({ agent, report: await agentStats([agent.id]) })));
  return res.json({ report: await agentStats(agents.map((agent) => agent.id)), perAgent });
});

router.get("/admin/company", requireRole(Role.ADMIN), async (_req, res) => {
  const managers = await prisma.user.findMany({ where: { role: Role.MANAGER }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } });
  const managerComparison = await Promise.all(managers.map(async (manager) => {
    const agents = await prisma.user.findMany({ where: { managerId: manager.id, role: Role.AGENT }, select: { id: true } });
    return { manager, agentCount: agents.length, report: await agentStats(agents.map((agent) => agent.id)) };
  }));
  const [sourceLeads, recentCalls] = await Promise.all([
    prisma.lead.findMany({ select: { source: true, status: true } }),
    prisma.call.findMany({ where: { startedAt: { gte: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) } }, select: { startedAt: true } }),
  ]);
  const sourceNames = [...new Set(sourceLeads.map((lead) => lead.source))].sort();
  const leadSourcePerformance = sourceNames.map((source) => {
    const leads = sourceLeads.filter((lead) => lead.source === source);
    const converted = leads.filter((lead) => convertedStatuses.includes(lead.status)).length;
    return { source, totalLeads: leads.length, converted, conversionRate: percent(converted, leads.length) };
  });
  const callVolumeTrend = Array.from({ length: 7 }, (_, index) => {
    const date = startOfDay(new Date(Date.now() - (6 - index) * 24 * 60 * 60 * 1000));
    const nextDay = new Date(date); nextDay.setDate(nextDay.getDate() + 1);
    return { date: date.toISOString().slice(0, 10), calls: recentCalls.filter((call) => call.startedAt >= date && call.startedAt < nextDay).length };
  });
  return res.json({ report: await agentStats(), managerComparison, leadSourcePerformance, callVolumeTrend });
});

export default router;
