import { expect, test, type Page } from "@playwright/test";
import catalog from "./fixtures/catalog.json" with { type: "json" };

const timestamps = [
  "2026-10-22T04:44:53.391495", // SQLite UTC with no time-zone marker.
  "2026-10-22T04:44:53.391495Z",
  "2026-10-22T12:44:53.391495+08:00",
];
async function workspace(page: Page, role: "user" | "admin", dates = timestamps) {
  await page.addInitScript(() => sessionStorage.setItem("pe-claw-session-v1", "test-token"));
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: {
    expires_at: "2026-12-01T00:00:00Z", user: { user_id: "viewer", username: "viewer", role },
  } }));
  await page.route("**/api/v1/topologies", route => route.fulfill({ json: catalog }));
  await page.route("**/api/v1/design-jobs?*", route => route.fulfill({ json: dates.map((created_at, index) => ({
    job_id: `history-${index}`, topology: catalog.topologies[0].id,
    status: "succeeded", progress: 100, stage: "finalize", created_at,
  })) }));
  await page.route("**/api/v1/admin/users", route => route.fulfill({ json: [{
    user_id: "other-user", username: "student", role: "user", active: true, created_at: timestamps[0],
  }] }));
  await page.route("**/api/v1/admin/audit-events?*", route => route.fulfill({ json: [{
    event_id: "audit-1", occurred_at: timestamps[0], action: "auth.login", outcome: "succeeded",
    resource_type: "session", resource_id: null, actor_user_id: "other-user", details: {},
  }] }));
}

for (const { zone, hour, offset } of [
  { zone: "Asia/Kuala_Lumpur", hour: "12", offset: "GMT+8" },
  { zone: "America/New_York", hour: "00", offset: "GMT-4" },
]) {
  for (const role of ["user", "admin"] as const) {
    test(`${role} sees history and administration in detected ${zone} in both languages`, async ({ browser }) => {
      const context = await browser.newContext({ timezoneId: zone });
      try {
        const page = await context.newPage();
        await workspace(page, role);
        await page.goto("/");
        await page.getByRole("button", { name: "我的任务", exact: true }).click();
        await expect(page.getByText(/显示时区：|Display time zone:/)).toHaveCount(0);
        const rows = page.locator(".history-table tbody tr");
        await expect(rows).toHaveCount(3);
        for (let index = 0; index < 3; index++) {
          await expect(rows.nth(index).locator("td").first()).toHaveText(`2026-10-22 ${hour}:44:53 ${offset}`);
        }
        await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
        await expect(page.getByText(/显示时区：|Display time zone:/)).toHaveCount(0);
        for (let index = 0; index < 3; index++) {
          await expect(rows.nth(index).locator("td").first()).toHaveText(`2026-10-22 ${hour}:44:53 ${offset}`);
        }
        if (role === "admin") {
          await page.getByRole("button", { name: "Administration", exact: true }).click();
          await expect(page.getByText(/显示时区：|Display time zone:/)).toHaveCount(0);
          await expect(page.getByRole("region", { name: "User", exact: true }).getByRole("cell", {
            name: `2026-10-22 ${hour}:44:53 ${offset}`, exact: true,
          })).toBeVisible();
          await expect(page.getByRole("region", { name: "Recent audit events", exact: true }).getByRole("cell", {
            name: `2026-10-22 ${hour}:44:53 ${offset}`, exact: true,
          })).toBeVisible();
          await page.getByLabel("语言 / Language", { exact: true }).selectOption("zh-CN");
          await expect(page.getByRole("cell", { name: `2026-10-22 ${hour}:44:53 ${offset}`, exact: true })).toHaveCount(2);
          await expect(page.getByText(/显示时区：|Display time zone:/)).toHaveCount(0);
        }
      } finally { await context.close(); }
    });
  }
}

test("local dates cross midnight correctly and use the offset applicable to each event's daylight saving time", async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: "America/New_York" });
  try {
    const page = await context.newPage();
    await workspace(page, "user", ["2026-01-01T04:44:53", "2026-07-01T04:44:53Z"]);
    await page.goto("/");
    await page.getByRole("button", { name: "我的任务", exact: true }).click();
    await expect(page.getByRole("cell", { name: "2025-12-31 23:44:53 GMT-5", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "2026-07-01 00:44:53 GMT-4", exact: true })).toBeVisible();
  } finally { await context.close(); }
});

test("returning to the page detects a changed device time zone without refetching or changing job data", async ({ browser }) => {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "Asia/Kuala_Lumpur" });
    await workspace(page, "user");
    let requests = 0;
    page.on("request", request => { if (request.url().includes("/design-jobs?")) requests++; });
    await page.goto("/");
    await page.getByRole("button", { name: "我的任务", exact: true }).click();
    await expect(page.getByRole("cell", { name: "2026-10-22 12:44:53 GMT+8", exact: true })).toHaveCount(3);
    await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "America/New_York" });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByRole("cell", { name: "2026-10-22 00:44:53 GMT-4", exact: true })).toHaveCount(3);
    expect(requests).toBe(1);
  } finally { await context.close(); }
});

test("SQLite space-separated UTC dates are compatible and invalid dates do not break rendering", async ({ page }) => {
  await workspace(page, "user", ["2026-10-22 04:44:53.391495", "invalid"]);
  await page.goto("/");
  await page.getByRole("button", { name: "我的任务", exact: true }).click();
  await expect(page.getByRole("cell", { name: "—", exact: true })).toBeVisible();
  const text = await page.locator(".history-table tbody tr").first().locator("td").first().innerText();
  expect(text).not.toContain("Invalid Date");
  expect(text).toContain("GMT");
});
