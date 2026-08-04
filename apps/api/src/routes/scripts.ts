import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate, prisma, requireRole } from "../auth.js";
import { isRecord, positiveId, text } from "../validation.js";

const router = Router();
router.get("/", authenticate, async (req, res) => res.json({ scripts: await prisma.script.findMany({ where: req.user!.role === Role.ADMIN ? {} : { isActive: true }, orderBy: { updatedAt: "desc" } }) }));
router.post("/", authenticate, requireRole(Role.ADMIN), async (req, res) => {
  try {
    if (!isRecord(req.body)) throw new Error("Send valid script details");
    const title = text(req.body.title, "Script title", { max: 150 }); const body = text(req.body.body, "Script text", { max: 20_000 });
    if (req.body.isActive !== undefined && typeof req.body.isActive !== "boolean") throw new Error("isActive must be true or false");
    return res.status(201).json({ script: await prisma.script.create({ data: { title, body, isActive: req.body.isActive ?? true, createdByUserId: req.user!.id } }) });
  } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid script" }); }
});
router.patch("/:id", authenticate, requireRole(Role.ADMIN), async (req, res) => {
  try {
    const id = positiveId(req.params.id, "script id"); if (!isRecord(req.body)) throw new Error("Send valid script details");
    const data: { title?: string; body?: string; isActive?: boolean } = {};
    if (req.body.title !== undefined) data.title = text(req.body.title, "Script title", { max: 150 });
    if (req.body.body !== undefined) data.body = text(req.body.body, "Script text", { max: 20_000 });
    if (req.body.isActive !== undefined) { if (typeof req.body.isActive !== "boolean") throw new Error("isActive must be true or false"); data.isActive = req.body.isActive; }
    return res.json({ script: await prisma.script.update({ where: { id }, data }) });
  } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid script" }); }
});
router.delete("/:id", authenticate, requireRole(Role.ADMIN), async (req, res) => { try { await prisma.script.delete({ where: { id: positiveId(req.params.id, "script id") } }); return res.sendStatus(204); } catch { return res.status(404).json({ error: "Script not found" }); } });
export default router;
