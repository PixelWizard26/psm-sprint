import { describe, expect, it } from "vitest";
import { canonicalCode, generateSyncCode, isValidCode } from "@/lib/sync";

describe("sync code handling", () => {
  it("canonicalizes any casing/spacing/dashes to one form", () => {
    const target = "ABCDEF-GHJKMN-PQRSTU-VWXYZ2";
    expect(canonicalCode("abcdef-ghjkmn-pqrstu-vwxyz2")).toBe(target);
    expect(canonicalCode("ABCDEFGHJKMNPQRSTUVWXYZ2")).toBe(target);
    expect(canonicalCode("  abcdef ghjkmn pqrstu vwxyz2 ")).toBe(target);
    expect(canonicalCode("abc def-GHJ kmn pqrstuvwxyz2")).toBe(target);
  });

  it("treats a code the same however the user types it", () => {
    const a = canonicalCode("q7m2k9-w4rt6y-h8n3p5-z2x6c8");
    const b = canonicalCode("Q7M2K9W4RT6YH8N3P5Z2X6C8");
    expect(a).toBe(b);
  });

  it("generates codes that are valid, grouped, and unique", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const c = generateSyncCode();
      expect(c).toMatch(/^[A-Z0-9]{6}-[A-Z0-9]{6}-[A-Z0-9]{6}-[A-Z0-9]{6}$/);
      expect(isValidCode(c)).toBe(true);
      // canonicalizing a generated code is a no-op (already canonical)
      expect(canonicalCode(c)).toBe(c);
      codes.add(c);
    }
    expect(codes.size).toBe(200); // no collisions across 200 draws
  });

  it("uses an unambiguous alphabet (no O/0/I/1/L)", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateSyncCode()).not.toMatch(/[OIL01]/);
    }
  });

  it("rejects codes that are too short to be secure", () => {
    expect(isValidCode("ABC-123")).toBe(false);
    expect(isValidCode("")).toBe(false);
    expect(isValidCode("ABCDEFGHJKMNPQRS")).toBe(true); // exactly 16 chars
  });
});
