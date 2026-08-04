export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function text(value: unknown, field: string, options: { min?: number; max?: number } = {}) {
  if (typeof value !== "string") throw new Error(`${field} is required`);
  const result = value.trim();
  if (!result || (options.min && result.length < options.min)) throw new Error(`${field} must be at least ${options.min ?? 1} character(s)`);
  if (options.max && result.length > options.max) throw new Error(`${field} must be at most ${options.max} characters`);
  return result;
}

export function optionalText(value: unknown, field: string, max = 10_000) {
  if (value === undefined || value === null || value === "") return null;
  return text(value, field, { max });
}

export function positiveId(value: unknown, field = "id") {
  const result = Number(value);
  if (!Number.isInteger(result) || result < 1) throw new Error(`${field} must be a positive whole number`);
  return result;
}

export function email(value: unknown) {
  const result = text(value, "Email", { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw new Error("Enter a valid email address");
  return result;
}

export function phone(value: unknown) {
  const result = text(value, "Phone number", { max: 30 });
  if (!/^\+?[0-9][0-9 ()-]{6,28}$/.test(result)) throw new Error("Enter a valid phone number, including country code when possible");
  return result;
}

export function enumValue<T extends string>(value: unknown, values: readonly T[], field: string) {
  if (typeof value !== "string" || !values.includes(value as T)) throw new Error(`Invalid ${field}`);
  return value as T;
}

export function numberInRange(value: unknown, field: string, min: number, max: number) {
  const result = Number(value);
  if (!Number.isFinite(result) || result < min || result > max) throw new Error(`${field} must be between ${min} and ${max}`);
  return result;
}
