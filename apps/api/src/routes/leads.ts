import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { LeadStatus, Role } from "@prisma/client";
import { authenticate, prisma } from "../auth.js";
import { email, enumValue, isRecord, optionalText, phone, positiveId, text } from "../validation.js";
import { parseLeadImportRows } from "../domain.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

async function leadScope(user: Express.User) {
  if (user.role === Role.ADMIN) return {};
  if (user.role === Role.AGENT) return { assignedAgentId: user.id };
  const team = await prisma.user.findMany({ where: { managerId: user.id, role: Role.AGENT }, select: { id: true } });
  return { assignedAgentId: { in: team.map((agent) => agent.id) } };
}

async function eligibleCallbackAgent(user: Express.User, agentId: number) {
  if (user.role === Role.AGENT) return agentId === user.id ? { id: user.id } : null;
  return prisma.user.findFirst({
    where: {
      id: agentId,
      role: Role.AGENT,
      ...(user.role === Role.MANAGER ? { managerId: user.id } : {}),
    },
    select: { id: true },
  });
}

router.use(authenticate);

router.post("/import", upload.single("file"), async (req, res) => {
  if (req.user!.role !== Role.ADMIN && req.user!.role !== Role.MANAGER) return res.status(403).json({ error: "Manager or admin access required" });
  if (!req.file) return res.status(400).json({ error: "Attach an .xlsx or .csv file as file" });
  if (!/\.(xlsx|csv)$/i.test(req.file.originalname)) return res.status(400).json({ error: "Choose a .xlsx or .csv file" });

  let rows: Record<string, unknown>[];
  try { const book = XLSX.read(req.file.buffer, { type: "buffer" }); if (!book.SheetNames[0]) throw new Error("File has no worksheets"); rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[book.SheetNames[0]], { defval: "" }); } catch { return res.status(400).json({ error: "We could not read that file. Use a valid .xlsx or .csv file." }); }
  if (rows.length === 0) return res.status(400).json({ error: "The file has no lead rows" });
  const { leads: valid, errors } = parseLeadImportRows(rows);

  const batch = await prisma.leadImportBatch.create({ data: { uploadedByUserId: req.user!.id, originalFileName: req.file.originalname, rowCount: rows.length } });
  if (valid.length) await prisma.lead.createMany({ data: valid.map((lead) => ({ ...lead, importBatchId: batch.id })) });
  return res.status(201).json({ imported: valid.length, skipped: errors.length, errors });
});

router.get("/", async (req, res) => {
  const where: any = await leadScope(req.user!);
  const { status, source, search, assignedAgentId, page = "1", pageSize = "25" } = req.query;
  if (assignedAgentId !== undefined) {
    let requestedAgentId: number; try { requestedAgentId = positiveId(assignedAgentId, "agent id"); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid agent id" }); }
    if (req.user!.role === Role.AGENT && requestedAgentId !== req.user!.id) return res.status(403).json({ error: "Agents can only view their own leads" });
    if (req.user!.role === Role.MANAGER) {
      const agent = await prisma.user.findFirst({ where: { id: requestedAgentId, managerId: req.user!.id, role: Role.AGENT } });
      if (!agent) return res.status(403).json({ error: "Agent is not on your team" });
    }
    where.assignedAgentId = requestedAgentId;
  }
  if (status) { try { where.status = enumValue(status, Object.values(LeadStatus), "lead status"); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid lead status" }); } }
  if (source) { try { where.source = text(source, "Source", { max: 100 }); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid source" }); } }
  if (search) where.OR = [{ firstName: { contains: String(search) } }, { lastName: { contains: String(search) } }, { phone: { contains: String(search) } }];
  const requestedPage = Number(page), requestedPageSize = Number(pageSize);
  if (!Number.isInteger(requestedPage) || requestedPage < 1 || !Number.isInteger(requestedPageSize) || requestedPageSize < 1) return res.status(400).json({ error: "page and pageSize must be positive whole numbers" });
  const take = Math.min(requestedPageSize, 100);
  const currentPage = requestedPage;
  const [leads, total] = await Promise.all([
    prisma.lead.findMany({ where, include: { assignedAgent: { select: { id: true, name: true } } }, orderBy: { updatedAt: "desc" }, skip: (currentPage - 1) * take, take }),
    prisma.lead.count({ where }),
  ]);
  return res.json({ leads, pagination: { page: currentPage, pageSize: take, total, pages: Math.ceil(total / take) } });
});

router.get("/:id", async (req, res) => {
  const id = Number(req.params.id); if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid lead id" });
  const [lead, callTotal] = await Promise.all([prisma.lead.findFirst({
    where: { id, ...(await leadScope(req.user!)) },
    include: { calls: { orderBy: { startedAt: "desc" }, take: 25 }, callbacks: { orderBy: { scheduledFor: "desc" } }, assignedAgent: { select: { id: true, name: true, email: true } } },
  }), prisma.call.count({ where: { leadId: id } })]);
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  return res.json({ lead, callPagination: { page: 1, pageSize: 25, total: callTotal, pages: Math.ceil(callTotal / 25) } });
});

router.get("/:id/calls", async (req, res) => {
  let id: number; try { id = positiveId(req.params.id, "lead id"); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid lead id" }); }
  const lead = await prisma.lead.findFirst({ where: { id, ...(await leadScope(req.user!)) }, select: { id: true } });
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  const page = Number(req.query.page ?? 1); if (!Number.isInteger(page) || page < 1) return res.status(400).json({ error: "page must be a positive whole number" });
  const [calls, total] = await Promise.all([prisma.call.findMany({ where: { leadId: id }, orderBy: { startedAt: "desc" }, skip: (page - 1) * 25, take: 25 }), prisma.call.count({ where: { leadId: id } })]);
  return res.json({ calls, pagination: { page, pageSize: 25, total, pages: Math.ceil(total / 25) } });
});

router.post("/:id/callbacks", async (req, res) => {
  if (!isRecord(req.body)) return res.status(400).json({ error: "Send valid callback details" });
  let id: number; try { id = positiveId(req.params.id, "lead id"); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid lead id" }); }
  const lead = await prisma.lead.findFirst({ where: { id, ...(await leadScope(req.user!)) } });
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  if (typeof req.body.scheduledFor !== "string") return res.status(400).json({ error: "Provide a callback date and time" });
  const scheduledFor = new Date(req.body.scheduledFor);
  if (Number.isNaN(scheduledFor.getTime())) return res.status(400).json({ error: "Provide a valid callback date and time" });
  let requestedAgentId: number; let reason: string | null;
  try { requestedAgentId = req.user!.role === Role.AGENT ? req.user!.id : positiveId(req.body.agentId, "agentId"); reason = optionalText(req.body.reason, "Callback reason", 10_000); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid callback details" }); }
  const agent = await eligibleCallbackAgent(req.user!, requestedAgentId);
  if (!agent) return res.status(403).json({ error: "Choose an eligible agent" });
  const [callback] = await prisma.$transaction([
    prisma.callback.create({ data: { leadId: lead.id, agentId: agent.id, scheduledFor, reason } }),
    // A callback is work assigned to an agent, so the lead must be in that agent's workload too.
    prisma.lead.update({ where: { id: lead.id }, data: { status: LeadStatus.CALLBACK_SCHEDULED, assignedAgentId: agent.id } }),
  ]);
  return res.status(201).json({ callback });
});

router.patch("/:id", async (req, res) => {
  if (!isRecord(req.body)) return res.status(400).json({ error: "Send valid lead details" });
  let id: number; try { id = positiveId(req.params.id, "lead id"); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid lead id" }); }
  const found = await prisma.lead.findFirst({ where: { id, ...(await leadScope(req.user!)) } });
  if (!found) return res.status(404).json({ error: "Lead not found" });
  if (req.body.assignedAgentId !== undefined && req.user!.role === Role.AGENT) return res.status(403).json({ error: "Only managers and admins can assign leads" });
  const data: { status?: LeadStatus; notes?: string | null; assignedAgentId?: number | null } = {};
  try {
    if (req.body.status !== undefined) data.status = enumValue(req.body.status, Object.values(LeadStatus), "lead status");
    if (req.body.notes !== undefined) data.notes = optionalText(req.body.notes, "Lead notes", 10_000);
    if (req.body.assignedAgentId !== undefined) data.assignedAgentId = req.body.assignedAgentId === null ? null : positiveId(req.body.assignedAgentId, "assignedAgentId");
  } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid lead details" }); }
  return res.json({ lead: await prisma.lead.update({ where: { id }, data, include: { assignedAgent: { select: { id: true, name: true } } } }) });
});

router.post("/:id/assign", async (req, res) => {
  if (req.user!.role !== Role.ADMIN && req.user!.role !== Role.MANAGER) return res.status(403).json({ error: "Manager or admin access required" });
  if (!isRecord(req.body)) return res.status(400).json({ error: "Send a valid agent id" });
  let id: number; let agentId: number; try { id = positiveId(req.params.id, "lead id"); agentId = positiveId(req.body.agentId, "agentId"); } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid assignment" }); }
  const agent = await prisma.user.findFirst({ where: { id: agentId, role: Role.AGENT, ...(req.user!.role === Role.MANAGER ? { managerId: req.user!.id } : {}) } });
  if (!agent) return res.status(404).json({ error: "Eligible agent not found" });
  return res.json({ lead: await prisma.lead.update({ where: { id }, data: { assignedAgentId: agent.id }, include: { assignedAgent: { select: { id: true, name: true } } } }) });
});

export default router;
