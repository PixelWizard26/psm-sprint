import { expect, test } from "@playwright/test";

/**
 * The brief's smoke path: start a session → answer one correctly → answer one
 * incorrectly → reach the recap → reload → progress persisted.
 *
 * Fresh sessions serve new questions in bank order at box 1 (recognition:
 * 4 options, answer always among them), so we can steer correctness by
 * reading data/questions.json at test time.
 */
import { readFileSync } from "node:fs";

interface Q {
  id: string;
  text: string;
  options: { letter: string; text: string }[];
  correct: string[];
}
const bank: Q[] = JSON.parse(readFileSync("data/questions.json", "utf8"));
const byText = (visible: string) =>
  bank.find((q) => visible.trim().startsWith(q.text.replace(/\s*\((choose|select)[^)]*\)\s*[.:]?/gi, " ").replace(/\s{2,}/g, " ").trim().slice(0, 60)));

test("learn session: correct answer, wrong answer, recap, persistence", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "The board" })).toBeVisible();
  await expect(page.getByText("252", { exact: true }).first()).toBeVisible(); // all questions not started

  await page.getByRole("link", { name: /Start your first session/ }).click();
  await page.waitForURL("**/learn");
  await expect(page.getByRole("button", { name: "Check" })).toBeVisible();

  // --- question 1: answer correctly ---
  const q1Text = await page.locator("h2").first().textContent();
  const q1 = byText(q1Text ?? "");
  expect(q1, `question not matched: ${q1Text}`).toBeTruthy();
  for (const letter of q1!.correct) {
    const optText = q1!.options.find((o) => o.letter === letter)!.text;
    await page.getByRole(q1!.correct.length > 1 ? "checkbox" : "radio", { name: new RegExp(escapeRe(optText.slice(0, 40))) }).click();
  }
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText("✓ Correct")).toBeVisible();
  await expect(page.getByText(/\+\d+ XP/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  // --- question 2: answer incorrectly ---
  const q2Text = await page.locator("h2").first().textContent();
  const q2 = byText(q2Text ?? "");
  expect(q2, `question not matched: ${q2Text}`).toBeTruthy();
  const wrongOpt = await page
    .locator("ol li button")
    .filter({ hasNotText: new RegExp(escapeRe(q2!.options.find((o) => o.letter === q2!.correct[0])!.text.slice(0, 40))) })
    .first();
  await wrongOpt.click();
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText("✗ Not quite")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  // --- fast-forward: answer remaining questions any way, reach the recap ---
  for (let i = 0; i < 12; i++) {
    if (await page.getByRole("heading", { name: "Session recap" }).isVisible().catch(() => false)) break;
    const anyOption = page.locator("ol li button").first();
    if (await anyOption.isVisible().catch(() => false)) {
      await anyOption.click();
      await page.getByRole("button", { name: "Check" }).click();
      await page.getByRole("button", { name: "Continue" }).click();
    }
  }
  await expect(page.getByRole("heading", { name: "Session recap" })).toBeVisible();
  await expect(page.getByText(/XP earned/)).toBeVisible();

  // --- reload: progress persisted in localStorage ---
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "The board" })).toBeVisible();
  const stored = await page.evaluate(() => window.localStorage.getItem("psm-sprint-v1"));
  expect(stored).toBeTruthy();
  const state = JSON.parse(stored!);
  expect(state.state.xp).toBeGreaterThan(0);
  expect(Object.keys(state.state.progress).length).toBeGreaterThanOrEqual(2);
  // the board no longer shows a clean slate
  await expect(page.getByRole("link", { name: /Start a session/ })).toBeVisible();
});

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
