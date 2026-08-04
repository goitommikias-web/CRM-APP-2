import bcrypt from "bcryptjs";
import { PrismaClient, CallDirection, CallOutcome, CallStatus, LeadStatus, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@crm.local" },
    update: { name: "Amina Admin", passwordHash, role: Role.ADMIN, isApproved: true, managerId: null },
    create: { name: "Amina Admin", email: "admin@crm.local", passwordHash, role: Role.ADMIN, isApproved: true },
  });

  const managers = await Promise.all([
    prisma.user.upsert({
      where: { email: "manager1@crm.local" },
      update: { name: "Maya Manager", passwordHash, role: Role.MANAGER, isApproved: true, managerId: null },
      create: { name: "Maya Manager", email: "manager1@crm.local", passwordHash, role: Role.MANAGER, isApproved: true },
    }),
    prisma.user.upsert({
      where: { email: "manager2@crm.local" },
      update: { name: "Noah Manager", passwordHash, role: Role.MANAGER, isApproved: true, managerId: null },
      create: { name: "Noah Manager", email: "manager2@crm.local", passwordHash, role: Role.MANAGER, isApproved: true },
    }),
  ]);

  const agents = await Promise.all([
    ["agent1@crm.local", "Alex Agent", managers[0].id],
    ["agent2@crm.local", "Ava Agent", managers[0].id],
    ["agent3@crm.local", "Sam Agent", managers[1].id],
    ["agent4@crm.local", "Sofia Agent", managers[1].id],
  ].map(([email, name, managerId]) => prisma.user.upsert({
    where: { email: email as string },
    update: { name: name as string, passwordHash, role: Role.AGENT, isApproved: true, managerId: managerId as number },
    create: { name: name as string, email: email as string, passwordHash, role: Role.AGENT, isApproved: true, managerId: managerId as number },
  })));

  const batch = await prisma.leadImportBatch.create({
    data: { uploadedByUserId: admin.id, originalFileName: "phase-1-sample-leads.csv", rowCount: 15 },
  });

  const leadNames = [
    ["Liam", "Anderson"], ["Emma", "Bennett"], ["Oliver", "Carter"], ["Mia", "Davis"], ["Ethan", "Evans"],
    ["Sophia", "Foster"], ["Lucas", "Garcia"], ["Isabella", "Hughes"], ["Mason", "Irwin"], ["Amelia", "Jones"],
    ["James", "King"], ["Charlotte", "Lewis"], ["Henry", "Morgan"], ["Harper", "Nelson"], ["Benjamin", "Owens"],
  ];
  const statuses = [LeadStatus.NEW, LeadStatus.CONTACTED, LeadStatus.INTERESTED, LeadStatus.CALLBACK_SCHEDULED, LeadStatus.UNDER_CONTRACT];
  const leads = await Promise.all(leadNames.map(([firstName, lastName], index) => prisma.lead.create({
    data: {
      firstName, lastName, phone: `+1555000${String(index + 1).padStart(4, "0")}`,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`, source: "sample-import",
      status: statuses[index % statuses.length], assignedAgentId: agents[index % agents.length].id,
      importBatchId: batch.id, notes: `Sample lead ${index + 1} for Phase 1 testing.`,
    },
  })));

  await prisma.call.upsert({
    where: { twilioCallSid: "CA_PHASE1_SAMPLE_001" },
    update: { leadId: leads[0].id, agentId: agents[0].id, status: CallStatus.COMPLETED, durationSeconds: 185, outcome: CallOutcome.INTERESTED, notes: "Requested a follow-up call." },
    create: { leadId: leads[0].id, agentId: agents[0].id, twilioCallSid: "CA_PHASE1_SAMPLE_001", direction: CallDirection.OUTBOUND, status: CallStatus.COMPLETED, durationSeconds: 185, outcome: CallOutcome.INTERESTED, notes: "Requested a follow-up call." },
  });

  await prisma.script.createMany({
    data: [
      { title: "Initial Introduction", body: "Hello, this is {{agentName}} calling from our team. Do you have a moment to talk about your needs?", createdByUserId: admin.id, isActive: true },
      { title: "Callback Confirmation", body: "Thanks for your time. I have scheduled our follow-up and will call you again at the agreed time.", createdByUserId: managers[0].id, isActive: true },
    ],
  });

  await prisma.callback.create({ data: { leadId: leads[3].id, agentId: agents[3].id, scheduledFor: new Date(Date.now() + 86400000), reason: "Customer asked for a follow-up tomorrow." } });
  console.log(`Seeded ${1 + managers.length + agents.length} users and ${leads.length} leads.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
