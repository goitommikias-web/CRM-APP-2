import test from "node:test";
import assert from "node:assert/strict";
import { CallOutcome, LeadStatus, Role } from "@prisma/client";
import { canApproveUsers, leadStatusForOutcome, parseLeadImportRows } from "../src/domain.js";
import { email, phone } from "../src/validation.js";

test("auth input validation accepts a valid email and rejects an invalid one", () => {
  assert.equal(email("Agent@Example.com"), "agent@example.com");
  assert.throws(() => email("not-an-email"));
});
test("role guard policy only lets admins approve users", () => {
  assert.equal(canApproveUsers(Role.ADMIN), true);
  assert.equal(canApproveUsers(Role.MANAGER), false);
  assert.equal(canApproveUsers(Role.AGENT), false);
});
test("lead import parsing keeps valid rows and reports malformed phone rows", () => {
  const result = parseLeadImportRows([{ "First Name": "Ava", "Last Name": "Agent", Phone: "+15551234567", Source: "web" }, { "First Name": "Bad", "Last Name": "Phone", Phone: "abc", Source: "web" }]);
  assert.equal(result.leads.length, 1); assert.equal(result.errors.length, 1); assert.equal(result.leads[0].phone, "+15551234567");
  assert.throws(() => phone("bad"));
});
test("call outcome maps to the matching lead status", () => {
  assert.equal(leadStatusForOutcome(CallOutcome.INTERESTED), LeadStatus.INTERESTED);
  assert.equal(leadStatusForOutcome(CallOutcome.CALLBACK), LeadStatus.CALLBACK_SCHEDULED);
  assert.equal(leadStatusForOutcome(CallOutcome.VOICEMAIL), undefined);
});
