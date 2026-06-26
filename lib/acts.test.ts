import { describe, it, expect } from "vitest";
import { computeActStatus, daysSince, ATTENTION_DAYS } from "./acts";
import { computeProjectDocStatus } from "./project-status";

const now = new Date("2026-06-26T12:00:00Z");
const daysBefore = (n: number) => new Date(now.getTime() - n * 86_400_000);
const base = { projectId: "p", stageId: "s", isSent: false, isSigned: false };

describe("daysSince", () => {
  it("counts whole days", () => {
    expect(daysSince(daysBefore(5), now)).toBe(5);
    expect(daysSince(daysBefore(0), now)).toBe(0);
  });
});

describe("computeActStatus", () => {
  it("NOT_SENT when fresh and not sent", () => {
    expect(computeActStatus({ ...base, paidAt: daysBefore(3) }, now)).toBe("NOT_SENT");
  });

  it("does NOT flag exactly at the threshold (boundary)", () => {
    expect(
      computeActStatus({ ...base, paidAt: daysBefore(ATTENTION_DAYS) }, now)
    ).toBe("NOT_SENT");
  });

  it("NEEDS_ATTENTION (rule A) when unsent past the threshold", () => {
    expect(
      computeActStatus({ ...base, paidAt: daysBefore(ATTENTION_DAYS + 1) }, now)
    ).toBe("NEEDS_ATTENTION");
  });

  it("NEEDS_ATTENTION (rule B) when project is unlinked, even if signed", () => {
    expect(
      computeActStatus(
        { paidAt: daysBefore(1), projectId: null, stageId: "s", isSent: true, isSigned: true },
        now
      )
    ).toBe("NEEDS_ATTENTION");
  });

  it("NEEDS_ATTENTION (rule B) when stage is unlinked", () => {
    expect(
      computeActStatus({ ...base, paidAt: daysBefore(1), stageId: null }, now)
    ).toBe("NEEDS_ATTENTION");
  });

  it("AWAITING_SIGNATURE when sent but not signed", () => {
    expect(
      computeActStatus({ ...base, paidAt: daysBefore(30), isSent: true }, now)
    ).toBe("AWAITING_SIGNATURE");
  });

  it("CLOSED when signed (overrides age)", () => {
    expect(
      computeActStatus(
        { ...base, paidAt: daysBefore(90), isSent: true, isSigned: true },
        now
      )
    ).toBe("CLOSED");
  });
});

describe("computeProjectDocStatus", () => {
  it("NO_PAYMENTS for empty", () => {
    expect(computeProjectDocStatus([])).toBe("NO_PAYMENTS");
  });
  it("NEEDS_ATTENTION if any payment needs attention", () => {
    expect(computeProjectDocStatus(["CLOSED", "NEEDS_ATTENTION", "NOT_SENT"])).toBe(
      "NEEDS_ATTENTION"
    );
  });
  it("CLOSED only when all closed", () => {
    expect(computeProjectDocStatus(["CLOSED", "CLOSED"])).toBe("CLOSED");
  });
  it("IN_PROGRESS otherwise", () => {
    expect(computeProjectDocStatus(["CLOSED", "AWAITING_SIGNATURE"])).toBe(
      "IN_PROGRESS"
    );
  });
});
