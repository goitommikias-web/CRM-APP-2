/** Roles are ordered by authority; server-side checks remain authoritative. */
export enum Role {
  ADMIN = "ADMIN",
  MANAGER = "MANAGER",
  AGENT = "AGENT",
}

export enum LeadStatus {
  NEW = "NEW",
  CONTACTED = "CONTACTED",
  INTERESTED = "INTERESTED",
  NOT_INTERESTED = "NOT_INTERESTED",
  CALLBACK_SCHEDULED = "CALLBACK_SCHEDULED",
  UNDER_CONTRACT = "UNDER_CONTRACT",
  CLOSED = "CLOSED",
  DEAD = "DEAD",
}

export enum CallDirection {
  OUTBOUND = "OUTBOUND",
  INBOUND = "INBOUND",
}

export enum CallStatus {
  INITIATED = "INITIATED",
  RINGING = "RINGING",
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
  NO_ANSWER = "NO_ANSWER",
  BUSY = "BUSY",
}

export enum CallOutcome {
  INTERESTED = "INTERESTED",
  NOT_INTERESTED = "NOT_INTERESTED",
  CALLBACK = "CALLBACK",
  VOICEMAIL = "VOICEMAIL",
  WRONG_NUMBER = "WRONG_NUMBER",
  NO_ANSWER = "NO_ANSWER",
}
