import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import catalog from "./fixtures/catalog.json" with { type: "json" };
import result from "./fixtures/result.json" with { type: "json" };
const id = result.job_id;
const path = `/api/v1/design-jobs/${id}`;
const job = (status = "queued") => ({
  job_id: id,
  topology: result.topology,
  status,
  progress: status === "succeeded" ? 100 : 15,
  stage: "topology",
  created_at: "2026-09-14T10:00:00Z",
});
const file = {
  id: "result-json",
  name: "result.json",
  media_type: "application/json",
  size: 100,
  download_url: `${path}/artifacts/result-json`,
  stage: "report",
  schema_version: "1.0",
  sha256: "a".repeat(64),
};
async function authenticate(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem("pe-claw-session-v1", "test-session-token"));
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill({ json: { schema_version: "1.0", expires_at: "2026-12-01T00:00:00Z", user: { user_id: "test-user", username: "student", role: "user" } } }),
  );
}
async function setup(page: Page) {
  await authenticate(page);
  await page.route("**/api/v1/topologies", (route) =>
    route.fulfill({ json: catalog }),
  );
  await page.route(`**${path}/result`, (route) =>
    route.fulfill({ json: result }),
  );
  await page.route(`**${path}/artifacts`, (route) =>
    route.fulfill({ json: [file] }),
  );
}
async function openBuck(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button")
    .filter({ has: page.getByRole("heading", { name: "DC-DC", exact: true }) })
    .click();
  await page
    .getByRole("button")
    .filter({
      has: page.getByRole("heading", {
        name: "Buck 单向二极管整流",
        exact: true,
      }),
    })
    .click();
}
async function review(page: Page) {
  await page
    .getByRole("button", { name: "检查并确认设计", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "确认完整设计", exact: true }),
  ).toBeVisible();
}
async function reviewAndConfirm(page: Page) {
  await review(page);
  await page
    .getByRole("button", { name: "确认并运行完整设计", exact: true })
    .click();
}

test("design home navigates by keyboard and fits the dark mobile layout", async ({ page }, info) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveAccessibleName("电力电子设计工作台");
  const categories = page.getByRole("region", { name: "转换器分类" });
  await expect(categories.getByRole("button")).toHaveCount(catalog.categories.length);
  await page.screenshot({ path: info.outputPath("design-home-desktop.png"), fullPage: true });

  await page.getByRole("button", { name: "切换到夜间模式", exact: true }).click();
  await expect(title.locator("span").last()).toHaveCSS("color", "rgb(155, 235, 255)");
  await page.screenshot({ path: info.outputPath("design-home-dark-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: info.outputPath("design-home-dark-mobile.png"), fullPage: true });

  const browse = page.getByRole("link", { name: "选择转换器分类", exact: true });
  await browse.focus();
  await page.keyboard.press("Enter");
  await expect(categories.getByRole("heading", { name: "转换器分类" })).toBeFocused();
  await page.keyboard.press("Tab");
  const dc = categories.getByRole("button").filter({ has: page.getByRole("heading", { name: "DC-DC", exact: true }) });
  await expect(dc).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(title).toHaveText("DC-DC");
  await expect(page.getByRole("main")).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("converter artwork shows its key components and stops animating when reduced motion is requested", async ({ page }, info) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const art = page.locator(".design-hero .circuit-art");
  const flow = art.locator(".converter-pulse");
  await expect(art).toHaveAttribute("aria-hidden", "true");
  await expect(art.locator("svg")).toBeVisible();
  await expect(art.locator(".converter-switch")).toHaveCount(2);
  await expect(art.locator(".converter-terminal")).toHaveCount(2);
  await expect(art.locator(".converter-capacitor")).toHaveCount(4);
  await expect(art.locator(".converter-inductor")).toBeVisible();
  await expect(art).toContainText("SYNC BUCK");
  await expect(art).toContainText("VIN");
  await expect(art).toContainText("VOUT");
  await expect(flow).toHaveCount(3);
  await expect(flow.first()).toHaveCSS("animation-name", "converter-flow");
  expect(await flow.last().evaluate(path => {
    const style = getComputedStyle(path);
    return (parseFloat(style.animationDuration) + parseFloat(style.animationDelay)) * Number(style.animationIterationCount);
  })).toBeLessThan(5);
  // Freeze the decorative sweep mid-flight so the preview is repeatable.
  await art.evaluate(element => {
    for (const animation of element.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 2350;
    }
  });
  await page.locator(".design-hero").screenshot({ path: info.outputPath("converter-motion.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(flow.first()).toHaveCSS("animation-name", "none");
  await expect(flow.first()).toHaveCSS("opacity", "0");
  await expect(art.locator("svg")).toBeVisible();
});

test("site palette distinguishes primary actions, cyan details and state colors in both themes", async ({ page }, info) => {
  await setup(page);
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  for (const theme of ["light", "dark"] as const) {
    if (theme === "dark") {
      await page.getByRole("button", { name: "切换到夜间模式", exact: true }).click();
    }
    const secondary = theme === "light" ? "rgb(0, 107, 134)" : "rgb(118, 223, 248)";
    const primary = theme === "light" ? "rgb(23, 81, 214)" : "rgb(37, 94, 228)";
    const fill = theme === "light" ? "rgb(8, 110, 141)" : "rgb(118, 225, 249)";

    const category = page.getByRole("button").filter({ has: page.getByRole("heading", { name: "DC-DC", exact: true }) });
    await expect(category.locator(".card-link")).toHaveCSS("color", secondary);
    await expect(category.locator(".category-signal")).toHaveCSS("color", secondary);
    await expect(category).toHaveCSS("background-image", /^linear-gradient\(/);
    await category.click();
    const buck = page.getByRole("button").filter({ has: page.getByRole("heading", { name: "Buck 单向二极管整流", exact: true }) });
    await expect(buck.locator(".topology-arrow")).toHaveCSS("color", secondary);
    await expect(buck.locator(".tag.ready")).toHaveCSS("color", theme === "light" ? "rgb(8, 112, 94)" : "rgb(128, 233, 203)");
    await buck.click();

    const voltage = page.getByRole("spinbutton", { name: "最小输入电压 Vin V", exact: true });
    await voltage.focus();
    await expect(voltage).toBeFocused();
    const voltageControl = page.locator(".parameter-grid .input-unit").filter({ has: voltage });
    await expect(voltageControl).toHaveCSS("border-top-color", secondary);
    await expect(voltageControl).toHaveCSS("outline-color", secondary);
    await expect(voltageControl).toHaveCSS("outline-style", "solid");
    await expect(voltageControl).toHaveCSS("outline-width", "2px");
    await expect(page.getByRole("button", { name: "重置", exact: true })).toHaveCSS("color", secondary);
    const submit = page.getByRole("button", { name: "检查并确认设计", exact: true });
    await expect(submit).toHaveCSS("background-color", primary);
    await expect(submit).toHaveCSS("background-image", /^linear-gradient\(/);
    await review(page);
    await expect(page.getByText("准备提交", { exact: true })).toHaveCSS("color", secondary);

    await page.goto("/?job=" + id);
    const activeTab = page.getByRole("tab", { selected: true });
    await expect(activeTab).toHaveCSS("background-color", fill);
    await expect(page.locator(".warnings")).toHaveCSS("color", theme === "light" ? "rgb(122, 105, 60)" : "rgb(220, 203, 150)");
    await page.screenshot({ path: info.outputPath(`report-${theme}.png`) });
    if (theme === "light") await page.getByRole("navigation").getByRole("button", { name: "分类", exact: true }).click();
  }
});

test("submit, poll, render real Buck fixture, navigate tabs and download", async ({
  page,
}, info) => {
  await setup(page);
  let queries = 0;
  let submitted: unknown;
  await page.route("**/api/v1/design-jobs", async (route) => {
    submitted = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: job() });
  });
  await page.route(`**${path}`, (route) =>
    route.fulfill({ json: job(++queries > 1 ? "succeeded" : "running") }),
  );
  await openBuck(page);
  await expect(
    page.getByRole("spinbutton", { name: "最小输入电压 Vin V", exact: true }),
  ).toHaveValue("36");
  await expect(page.getByRole("combobox", { name: "主开关类别" }))
    .toHaveValue("Any active switch");
  await page.getByRole("combobox", { name: "主开关类别" })
    .selectOption("Discrete SiC MOSFET");
  await page.getByRole("combobox", { name: "整流二极管类别" })
    .selectOption("Discrete SiC SBD");
  await page.getByRole("combobox", { name: "半导体制造商" })
    .selectOption("Wolfspeed");
  await page.getByRole("spinbutton", { name: "环境温度 °C" }).fill("40");
  await page.getByRole("spinbutton", { name: "目标结温 °C" }).fill("125");
  await review(page);
  await expect(page.getByText("36 V", { exact: true })).toBeVisible();
  await expect(page.getByText("48 V", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "完整设计阶段" }).getByRole("listitem"),
  ).toHaveCount(11);
  expect(submitted).toBeUndefined();
  await page
    .getByRole("button", { name: "确认并运行完整设计", exact: true })
    .click();
  await expect(page.getByRole("status")).toHaveText("已完成");
  expect(submitted).toMatchObject({
    request: {
      topology: "buck_diode_rectified_unidirectional",
      raw_input: {
        vin_min: 36,
        vin_max: 60,
        vout: 12,
        fs_khz: 100,
        main_switch_category: "Discrete SiC MOSFET",
        rectifier_diode_category: "Discrete SiC SBD",
        semiconductor_manufacturer: "Wolfspeed",
        ambient_temp_c: 40,
        target_junction_temp_c: 125,
      },
    },
  });
  await expect(
    page.getByRole("cell", { name: "candidate.inductance", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("cell", { name: "candidate.output_current", exact: true })
      .locator(".."),
  ).toContainText(String(result.summary.candidate.output_current.value));
  await page.screenshot({
    path: info.outputPath("buck-results.png"),
    fullPage: true,
  });
  await page.getByRole("tab", { name: "波形", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "此阶段尚未提供数据" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "报告下载", exact: true }).click();
  await expect(page.getByText(`SHA-256: ${file.sha256}`)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载", exact: true }).click();
  const downloaded = await download;
  expect(downloaded.suggestedFilename()).toBe("result.json");
  expect(
    JSON.parse(await readFile((await downloaded.path())!, "utf8")),
  ).toEqual(result);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("已完成");
});

test("renders and submits a non-Buck topology with numeric, text and choice fields", async ({ page }) => {
  await authenticate(page);
  const inverterId = "single_phase_full_bridge_inverter";
  const multiCatalog = {
    ...catalog,
    topologies: catalog.topologies.map((entry) => entry.id === inverterId ? {
      ...entry,
      web_enabled: true,
      fields: [
        { key: "conduction_mode", label: "Conduction mode", gui_label: "Conduction mode", unit: "", default: "CCM", input_type: "select", required: true, choices: ["CCM", "TCM"], exclusive_minimum: null },
        { key: "vdc_nom", label: "DC bus nominal", gui_label: "DC bus nominal [V]", unit: "V", default: "400", input_type: "number", required: true, choices: [], exclusive_minimum: null },
        { key: "note", label: "Design note", gui_label: "Design note", unit: "", default: "auto", input_type: "text", required: true, choices: [], exclusive_minimum: null },
      ],
      operating_point: {
        defaults: { vin_v: 400, load_ratio: 1, power_factor: 1 },
        fields: [
          { key: "load_ratio", label: "Load ratio", unit: "p.u.", minimum: 0 },
          { key: "power_factor", label: "Power factor", unit: "", minimum: -1, maximum: 1 },
        ],
      },
    } : entry),
  };
  await page.route("**/api/v1/topologies", route => route.fulfill({ json: multiCatalog }));
  let submitted: unknown;
  await page.route("**/api/v1/design-jobs", async route => {
    submitted = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: { ...job("queued"), topology: inverterId } });
  });
  await page.route(`**${path}`, route => route.fulfill({ json: { ...job("succeeded"), topology: inverterId } }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: { ...result, topology: inverterId } }));
  await page.route(`**${path}/artifacts`, route => route.fulfill({ json: [] }));

  await page.goto("/");
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "DC-AC", exact: true }) }).click();
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "单相全桥逆变器", exact: true }) }).click();
  await page.getByLabel("Conduction mode").selectOption("TCM");
  await page.getByRole("spinbutton", { name: "DC bus nominal V", exact: true }).fill("420");
  await page.getByLabel("Design note").fill("browser-value");
  await reviewAndConfirm(page);
  await expect.poll(() => submitted).toEqual({
    request: { topology: inverterId, raw_input: { conduction_mode: "TCM", vdc_nom: 420, note: "browser-value" } },
    execution_profile: "complete",
  });
  await expect(page.getByRole("spinbutton", { name: "功率因数", exact: true })).toHaveValue("1");
  await expect(page.getByRole("spinbutton", { name: "运行点 Vin", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "分类", exact: true }).click();
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "DC-DC", exact: true }) }).click();
  await page.getByRole("button", { name: "当前任务", exact: true }).click();
  await expect(page.getByRole("heading", { name: "单相全桥逆变器", exact: true })).toBeVisible();
  await expect(page.locator(".workspace-category")).toHaveText("DC → AC");
  await expect(page.getByText("已加载", { exact: true })).toBeVisible();
});

test("unified task shows blocked reason without plotting stale efficiency", async ({ page }) => {
  await setup(page);
  await page.addInitScript(({ id }) => localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })), { id });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result, summary: { ...result.summary, efficiency_sweep: {
      available: true, status: "blocked", blocked_reason: "缺少已选磁件",
      points: [{ load_ratio: 0.1, efficiency: 0.8 }, { load_ratio: 1, efficiency: 0.9 }],
    } },
  } }));
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("已完成");
  await page.getByRole("tab", { name: "效率", exact: true }).click();
  await expect(page.getByRole("heading", { name: "此阶段被阻塞" })).toBeVisible();
  await expect(page.getByText("缺少已选磁件")).toBeVisible();
  await expect(page.getByRole("img", { name: "效率与负载曲线" })).toHaveCount(0);
});

test("workspace panels keep rounded corners and separate borders at every layout width", async ({ page }, info) => {
  await setup(page);
  await page.addInitScript(({ id }) => {
    localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id }));
    localStorage.setItem("pe-claw-language-v1", "en");
  }, { id });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: { ...result, warnings: ["Design warning"] } }));
  await page.goto("/");
  await expect(page.locator(".operating-point")).toBeVisible();
  await expect(page.locator(".output-column > .panel")).toHaveCount(5);
  for (const width of [1440, 1024, 768, 721, 390, 320]) {
    await page.setViewportSize({ width, height: 960 });
    if (width === 768) {
      await page.evaluate(() => localStorage.setItem("pe-claw-theme-v1", "dark"));
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(page.locator(".operating-point")).toBeVisible();
    }
    await page.locator(".stage-actions").scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`borders-${width}.png`), animations: "disabled" });
    const defects = await page.locator(".workspace .panel").evaluateAll(panels => panels.flatMap(panel => {
      const bounds = panel.getBoundingClientRect();
      const style = getComputedStyle(panel);
      const issues = [];
      const next = panel.nextElementSibling;
      if (next?.matches(".panel") && next.getBoundingClientRect().top - bounds.bottom < 12)
        issues.push(`${panel.className} touches ${next.className}`);
      if (bounds.right > window.innerWidth || bounds.left < 0 || panel.scrollWidth > panel.clientWidth + 1)
        issues.push(`${panel.className} overflows`);
      for (const button of panel.querySelectorAll(".operating-point button, .stage-action-buttons button")) {
        if (button.scrollWidth > button.clientWidth + 1) issues.push(`${button.textContent} clipped`);
      }
      const head = panel.querySelector(":scope > .panel-head");
      if (head && parseFloat(style.borderTopLeftRadius) > 0) {
        const header = getComputedStyle(head);
        const transparent = header.backgroundColor === "rgba(0, 0, 0, 0)" && header.backgroundImage === "none";
        if (!transparent && style.overflow === "visible" && header.borderTopLeftRadius === "0px")
          issues.push(`${panel.className} header covers corners`);
      }
      return issues;
    }));
    expect.soft(defects, `panel borders at ${width}px`).toEqual([]);
  }
});

test("page and results table scrollbars share the theme without blocking scrolling", async ({ page }, info) => {
  await setup(page);
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result, summary: { ...result.summary, candidate: {
      ...result.summary.candidate,
      ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`measurement_${i}`, i])),
    } },
  } }));
  await page.goto("/?job=" + id);
  const table = page.locator(".report-fields .table-scroll");
  await table.scrollIntoViewIfNeeded();
  const thumbColors = () => table.evaluate(node => [document.documentElement, node].map(element =>
    getComputedStyle(element, "::-webkit-scrollbar-thumb").backgroundColor));
  await expect.poll(thumbColors).toEqual(["rgb(125, 139, 160)", "rgb(125, 139, 160)"]);
  expect(await table.evaluate(node => getComputedStyle(node, "::-webkit-scrollbar-button").display)).toBe("none");
  expect(await table.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
  await table.hover();
  await page.mouse.wheel(0, 170);
  await expect.poll(() => table.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await page.mouse.move(5, 400);
  const previous = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, -160);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(previous);
  await page.screenshot({ path: info.outputPath("scrollbars-light.png") });

  await page.evaluate(() => localStorage.setItem("pe-claw-theme-v1", "dark"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await table.scrollIntoViewIfNeeded();
  await expect.poll(thumbColors).toEqual(["rgb(105, 126, 154)", "rgb(105, 126, 154)"]);
  await page.screenshot({ path: info.outputPath("scrollbars-dark.png") });

  await page.emulateMedia({ forcedColors: "active" });
  await expect.poll(() => table.evaluate(node => getComputedStyle(node).scrollbarWidth)).toBe("auto");
  await expect.poll(() => table.evaluate(node => getComputedStyle(node).scrollbarColor)).toBe("auto");
  expect(await table.evaluate(node => getComputedStyle(node, "::-webkit-scrollbar-button").display)).not.toBe("none");
});

test("refreshes an operating point through the fixed-hardware waveform action", async ({ page }) => {
  await setup(page);
  await page.addInitScript(({ id }) => localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })), { id });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  const actionId = "fixed-hardware-action";
  const actionPath = `${path}/actions/${actionId}`;
  let submitted: unknown;
  await page.route(`**${path}/actions/waveforms`, async route => {
    submitted = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: {
      action_id: actionId, job_id: id, action: "waveforms", status: "queued",
      progress: 0, stage: "queued", created_at: "2026-09-14T10:05:00Z",
    } });
  });
  await page.route(`**${actionPath}/result`, route => route.fulfill({ json: {
    schema_version: "1.0", action_id: actionId, job_id: id, action: "waveforms",
    summary: {
      ...result.summary,
      waveform: {
        available: true,
        input_voltage: { value: 42, unit: "V", source: "operating_point.input" },
        load_ratio: { value: 0.5, unit: "p.u.", source: "operating_point.input" },
      },
    },
    warnings: [], artifacts: [],
  } }));
  await page.route(`**${actionPath}`, route => route.fulfill({ json: {
    action_id: actionId, job_id: id, action: "waveforms", status: "succeeded",
    progress: 100, stage: "finalize", created_at: "2026-09-14T10:05:00Z",
    result_url: `${actionPath}/result`,
  } }));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "固定硬件工作点刷新" })).toBeVisible();
  await page.getByRole("spinbutton", { name: "运行点 Vin" }).fill("42");
  await page.getByRole("spinbutton", { name: "负载比例" }).fill("0.5");
  await page.getByRole("button", { name: "刷新固定硬件工作点" }).click();

  await expect(page.getByText("当前显示：42 V / 0.5 p.u.（固定硬件）", { exact: true })).toBeVisible();
  expect(submitted).toEqual({
    job_id: id,
    action: "waveforms",
    operating_point: { vin_v: 42, load_ratio: 0.5 },
  });
  await page.getByRole("tab", { name: "波形", exact: true }).click();
  await expect(page.getByRole("cell", { name: "input_voltage", exact: true }).locator("..")).toContainText("42");
});

test("runs an independent fixed-hardware efficiency action", async ({ page }) => {
  await setup(page);
  await page.addInitScript(({ id }) => localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })), { id });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  const actionId = "efficiency-action";
  const actionPath = `${path}/actions/${actionId}`;
  let submitted: unknown;
  await page.route(`**${path}/actions/efficiency-sweep`, async route => {
    submitted = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: {
      action_id: actionId, job_id: id, action: "efficiency_sweep", status: "queued",
      progress: 0, stage: "queued", created_at: "2026-09-14T10:05:00Z",
    } });
  });
  await page.route(`**${actionPath}/result`, route => route.fulfill({ json: {
    schema_version: "1.0", action_id: actionId, job_id: id, action: "efficiency_sweep",
    summary: {
      ...result.summary,
      efficiency_sweep: {
        available: true, status: "available",
        points: [{ load_ratio: 0.5, efficiency: 0.91 }, { load_ratio: 1, efficiency: 0.94 }],
      },
    },
    warnings: [], artifacts: [],
  } }));
  await page.route(`**${actionPath}`, route => route.fulfill({ json: {
    action_id: actionId, job_id: id, action: "efficiency_sweep", status: "succeeded",
    progress: 100, stage: "finalize", created_at: "2026-09-14T10:05:00Z",
    result_url: `${actionPath}/result`,
  } }));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "独立阶段操作" })).toBeVisible();
  await expect(page.getByRole("button", { name: "重新运行电容设计" })).toBeVisible();
  await expect(page.getByRole("button", { name: "重新运行磁件设计" })).toBeVisible();
  await page.getByRole("button", { name: "刷新固定硬件效率扫描" }).click();

  await expect(page.getByText("效率 已完成，结果视图已更新。", { exact: true })).toBeVisible();
  expect(submitted).toEqual({ job_id: id, action: "efficiency_sweep" });
  await page.getByRole("tab", { name: "效率", exact: true }).click();
  await expect(page.getByRole("img", { name: "效率与负载曲线" })).toBeVisible();
});

test("shows topology-specific roles, thermal checks and statistics without synthesized samples", async ({ page }) => {
  await setup(page);
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result, topology: "three_phase_three_level_npc_inverter", summary: {
      ...result.summary,
      topology: { display_name: "NPC" },
      waveform: { available: true, series: { inductor_current: {
        rms: { value: 4.3, unit: "A", source: "topology.waveform_post_processing" },
      } } },
      thermal: { available: true, status: "fail", npc_semiconductor: { scenarios: [
        { label: "NPC test", passed: false, minimum_junction_margin: { value: -3, unit: "degC", source: "thermal.npc.scenario" } },
      ] } },
    },
  } }));
  await page.goto("/?job=" + id);
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("table", { name: "半导体应力" })).toContainText("NPC 箝位二极管");
  await page.getByRole("tab", { name: "波形", exact: true }).click();
  await expect(panel.getByRole("table", { name: "波形统计" })).toContainText("4.3 A");
  await expect(panel.getByRole("img")).toHaveCount(0);
  await page.getByRole("tab", { name: "磁件 Pareto", exact: true }).click();
  await expect(panel).toContainText("报告未提供候选点。");
  await page.getByRole("tab", { name: "热分析", exact: true }).click();
  await expect(panel.getByRole("table", { name: "NPC 热工况" })).toContainText("-3 degC");
  await expect(panel.getByRole("table", { name: "NPC 热工况" })).toContainText("false");
});

test("separates design and waveform readbacks, preserves gaps and plots every aligned channel", async ({ page }, info) => {
  await setup(page);
  const quantity = (value: number | null, unit: string) => ({ value, unit, source: "topology.waveform" });
  const samples = {
    time_s: [0, 0.000005, 0.00001], inductor_current_a: [9, 11, 9],
    switch_node_voltage_v: [0, 48, 0], capacitor_current_a: [-1, 1, -1],
    output_voltage_v: [12, 12.1, 12], switch_current_a: [0, 11, 0], diode_current_a: [9, 0, 9],
    input_source_current_a: [0, 11, 0], inductor_voltage_v: [-12, 36, -12], gate_s4: [1, 0, 1],
    gate_s2: [1, 0],
  };
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result, summary: {
      ...result.summary,
      operating_point: { available: true, input_voltage: quantity(42, "V"), load_ratio: quantity(0, "p.u.") },
      waveform: { available: true, operating: { duty: quantity(0.29, "ratio") }, samples },
      efficiency_sweep: { available: true, points: [0.91, null, 0.93, 0.94].map((v, i) => ({
        load_ratio: quantity((i+1)/4, "p.u."), efficiency: quantity(v, "ratio"),
      })) },
    },
  } }));
  await page.goto("/?job=" + id);
  const report = page.getByRole("tabpanel");
  await expect(report.locator(".report-identity")).toContainText(result.topology);
  await expect(report.locator(".readout-grid")).toContainText("0 p.u.");
  await expect(report.locator(".readout-grid")).toContainText("0.25 ratio");
  await expect(report.locator(".readout-grid")).toContainText("0.29 ratio");
  await expect(report.getByRole("table", { name: "半导体应力" })).toContainText("11.48 A");
  await expect(report.getByRole("cell", { name: "candidate.inductance" }).locator("..")).toContainText("candidate.synthesis");
  await page.locator(".results").screenshot({ path: info.outputPath("readouts.png") });
  await page.getByRole("tab", { name: "波形", exact: true }).click();
  const wave = report.getByRole("img", { name: "多通道工作点波形" });
  await expect(wave.locator("path")).toHaveCount(9);
  await expect(wave.locator("path").nth(0)).toHaveCSS("stroke", "rgb(23, 86, 213)");
  await expect(wave.locator("path").nth(1)).toHaveCSS("stroke", "rgb(0, 107, 134)");
  await expect(wave).toContainText("Gate S4");
  await expect(wave).not.toContainText("Gate S2");
  await expect(report.getByRole("slider")).toHaveCount(0);
  const cursor = report.getByRole("button", { name: "采样游标" });
  await cursor.press("ArrowRight");
  await expect(wave.locator(".wave-value").nth(1)).toHaveText("11");
  await expect(report.locator("#wave-time")).toHaveText("0.000005 s");
  await cursor.press("Enter");
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(report.getByRole("button", { name: "Sample cursor" })).toHaveAttribute("aria-pressed", "true");
  await expect(report.locator("#wave-time")).toHaveText("0.000005 s");
  await page.locator(".results").screenshot({ path: info.outputPath("waveforms.png") });
  await page.getByRole("tab", { name: "Efficiency", exact: true }).click();
  const efficiencyChart = report.getByRole("img", { name: "Efficiency versus load" });
  await expect(efficiencyChart).toHaveCSS("border-top-left-radius", "0px");
  await expect(efficiencyChart).toHaveCSS("border-bottom-right-radius", "0px");
  await expect(report.locator(".report-plot")).toHaveCSS("border-top-left-radius", "10px");
  await expect(report.locator(".report-plot")).toHaveCSS("overflow", "hidden");
  await expect(report.locator(".report-plot line:not(.plot-grid)")).toHaveCount(1);
  await expect(report.getByRole("table", { name: "Load sweep" })).toContainText("0.94 ratio");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(report.getByRole("columnheader", { name: "Efficiency", exact: true })).toBeVisible();
  await expect(efficiencyChart).toHaveCSS("border-top-left-radius", "0px");
  await page.locator(".results").screenshot({ path: info.outputPath("efficiency-mobile.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test.describe("waveform cursor", () => {
  test.use({ hasTouch: true });

  test("tracks nonuniform samples, pins on click and works after horizontal scrolling", async ({ page }, info) => {
    await setup(page);
    const samples = {
      time_s: [2, 2.1, 2.2, 3], switch_node_voltage_v: [0, 12, 24, 48], inductor_current_a: [8, 9, 10, 11],
    };
    await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
    await page.route(`**${path}/result`, route => route.fulfill({ json: {
      ...result, summary: { ...result.summary, waveform: { available: true, samples } },
    } }));
    await page.goto("/?job=" + id);
    await page.getByRole("tab", { name: "波形", exact: true }).click();
    const chart = page.locator(".waveform-channels");
    const surface = chart.locator(".wave-surface");
    const toggle = chart.getByRole("button", { name: "采样游标" });
    const check = async (i: number, pinned: boolean) => {
      await expect(toggle).toHaveAttribute("aria-pressed", String(pinned));
      await expect(chart.locator("#wave-time")).toHaveText(samples.time_s[i] + " s");
      await expect(chart.locator(".wave-value")).toHaveText([
        String(samples.switch_node_voltage_v[i]), String(samples.inductor_current_a[i]),
      ]);
      const x = Number(await chart.locator(".wave-marker").getAttribute("x1"));
      expect(x).toBeCloseTo(175 + 525 * (samples.time_s[i] - 2));
      await expect(chart.locator(`circle[cx="${x}"]`)).toHaveCount(2);
    };
    await expect(surface).toBeVisible();
    const bounds = (await surface.boundingBox())!;
    const point = (x: number, y: number) => ({ position: { x: bounds.width * x, y: bounds.height * y } });
    await surface.hover(point(.19, .2));
    await check(2, false);
    await surface.click(point(.1, .8));
    await surface.hover(point(.99, .2));
    await check(1, true);
    await chart.screenshot({ path: info.outputPath("pinned.png") });
    await surface.click(point(.99, .2));
    await check(3, false);
    await surface.hover(point(.01, .8));
    await check(0, false);
    await surface.click(point(.2, .2));
    await page.keyboard.press("ArrowRight");
    await check(3, true);
    await page.keyboard.press("Escape");
    await check(3, false);

    await page.setViewportSize({ width: 390, height: 844 });
    await chart.scrollIntoViewIfNeeded();
    const scroll = chart.locator(".plot-scroll");
    await scroll.evaluate(node => { node.scrollLeft = node.scrollWidth; });
    expect(await scroll.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
    const mobile = (await surface.boundingBox())!;
    await page.touchscreen.tap(mobile.x + mobile.width * .55, mobile.y + mobile.height / 2);
    await check(2, true);
    await page.touchscreen.tap(mobile.x + mobile.width * .96, mobile.y + mobile.height / 2);
    await check(3, false);
  });
});

test("compares stacked magnetic envelopes at a shared scale over a full rotation", async ({ page }, info) => {
  await setup(page);
  await page.addInitScript(({ id }) => localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })), { id });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  const targets = ["min_volume", "min_loss", "recommended"].map((role, index) => ({
    role, design_id: `T21-${index}`, layout: { core_name: "T 21/13.2/11.9", turns: 16,
      overall_width_mm: 21, overall_height_mm: 13.2, overall_depth_mm: [11.9, 35.7, 23.8][index] },
  }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result, summary: { ...result.summary, geometry: { available: true, targets } },
  } }));
  await page.goto("/");
  await page.getByRole("tab", { name: "几何", exact: true }).click();
  const view = page.locator(".geometry-comparison");
  await expect(view.locator(".side-view")).toHaveCount(3);
  const depths = await view.locator(".side-view").evaluateAll(nodes => nodes.map(n => Number(n.getAttribute("width"))));
  expect(depths[1]).toBeCloseTo(3 * depths[0]);
  expect(depths[2]).toBeCloseTo(2 * depths[0]);
  await view.screenshot({ path: info.outputPath("stacked-2d.png") });
  await view.getByRole("tab", { name: "3D" }).click();
  const model = view.getByRole("img", { name: "旋转查看模型" }).nth(1);
  await expect(model).toContainText("D 35.7 mm");
  await expect(view.locator(".model-dimension path")).toHaveCount(9);
  await expect(view.locator(".model-dimension rect, .dimension-leader")).toHaveCount(0);
  const widthLabel = model.locator(".model-dimension").first();
  const originalLabel = await widthLabel.getAttribute("transform");
  expect(originalLabel).toContain("rotate(");
  await view.screenshot({ path: info.outputPath("stacked-3d.png") });
  const face = model.locator(".model-front");
  const start = await face.getAttribute("points");
  await model.focus();
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 18; j++) await page.keyboard.press("ArrowDown");
    if (!i) await expect(widthLabel).not.toHaveAttribute("transform", originalLabel!);
    expect(await model.evaluate(svg => {
      const bounds = svg.getBoundingClientRect();
      const labels = Array.from(svg.querySelectorAll("text"), text => text.getBoundingClientRect());
      return labels.length === 3 && labels.every(box => box.left >= bounds.left && box.right <= bounds.right &&
        box.top >= bounds.top && box.bottom <= bounds.bottom);
    })).toBe(true);
    const points = await face.getAttribute("points");
    if (i < 3) expect(points).not.toEqual(start);
    else expect(points!.split(/[ ,]/).map(Number).map(Math.round))
      .toEqual(start!.split(/[ ,]/).map(Number).map(Math.round));
    expect(await model.locator("polygon").evaluateAll(nodes => nodes.every(node =>
      Array.from((node as SVGPolygonElement).points).every(p => p.x > 0 && p.x < 360 && p.y > 30 && p.y < 250)))).toBe(true);
  }
});

test("fits each semiconductor package and heatsink in responsive 2D and 3D cards", async ({ page }, info) => {
  await setup(page);
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  const packageRole = (role: string, label: string, width: number, height: number, depth: number) => ({
    role, label, layout: {
      package_body_width_mm: width, package_body_height_mm: height, package_body_thickness_mm: depth,
    },
  });
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result,
    summary: { ...result.summary, semiconductor_geometry: {
      available: true, recommended_scheme_id: "single", targets: [
        { scheme_id: "single", label: "Single Device", estimated_sink_dims_mm: [188.4, 17.8707, 17.8707],
          roles: [
            { ...packageRole("fast", "Totem-Pole high-frequency switch", 80, 53, 17),
              part_number: "CAB011M12FM3", package: "SiC half-bridge module" },
            { ...packageRole("slow", "Totem-Pole line-frequency synchronous switch", 15.9, 20.9, 5),
              part_number: "E3M0120090D", package: "PG-TO247-3" },
          ] },
        { scheme_id: "alternative", label: "Alternative", estimated_sink_dims_mm: [610, 75, 64],
          roles: [packageRole("fast", "Alternative module", 100, 60, 22)] },
      ],
    } },
  } }));
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`/?job=${id}`);
  await page.getByRole("tab", { name: "半导体", exact: true }).click();
  const figure = page.locator(".semiconductor-geometry");
  const drawings = figure.locator("section").first().locator(".geometry-target svg");
  await expect(drawings).toHaveCount(3);

  for (const mode of ["2D", "3D"] as const) {
    await figure.getByRole("tab", { name: mode }).click();
    await expect(drawings.nth(0)).toContainText("W 80 mm");
    await expect(drawings.nth(1)).toContainText("T 5 mm");
    await expect(drawings.nth(2)).toContainText("W 188.4 mm");
    await expect(drawings.nth(2)).toContainText("D 17.8707 mm");

    for (const [width, columns] of [[1600, 3], [1100, 2], [970, 2], [390, 1], [320, 1]]) {
      await page.setViewportSize({ width, height: 900 });
      const cards = await drawings.evaluateAll((elements, mode) => elements.map(element => {
        const svg = element as SVGSVGElement;
        const shapes = Array.from(svg.querySelectorAll<SVGGraphicsElement>(mode === "2D" ? ".envelope-2d" : "polygon"),
          shape => shape.getBBox());
        const shapeWidth = Math.max(...shapes.map(box => box.x + box.width)) - Math.min(...shapes.map(box => box.x));
        const shapeHeight = Math.max(...shapes.map(box => box.y + box.height)) - Math.min(...shapes.map(box => box.y));
        const view = svg.viewBox.baseVal;
        const box = svg.getBoundingClientRect();
        const labelsInside = Array.from(svg.querySelectorAll("text"), label => label.getBoundingClientRect())
          .every(label => label.left >= box.left && label.right <= box.right &&
            label.top >= box.top && label.bottom <= box.bottom);
        return { top: box.top, width: box.width, fill: Math.max(shapeWidth / view.width, shapeHeight / view.height),
          labelsInside, frontRatio: shapes[0].width / shapes[0].height };
      }), mode);
      expect(Math.min(...cards.map(card => card.fill)), `${mode} at ${width}px`)
        .toBeGreaterThan(mode === "2D" ? .45 : .40);
      if (mode === "2D") {
        [80 / 53, 15.9 / 20.9, 188.4 / 17.8707].forEach((ratio, index) =>
          expect(cards[index].frontRatio).toBeCloseTo(ratio, 4));
      }
      expect(cards.every(card => card.labelsInside)).toBe(true);
      expect(new Set(cards.map(card => Math.round(card.top))).size).toBe(4 - columns);
      expect(Math.max(...cards.map(card => card.width)) - Math.min(...cards.map(card => card.width))).toBeLessThan(1);
      expect(await figure.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      if (width === 1600 || width === 390) {
        await figure.locator("section").first().screenshot({
          path: info.outputPath(`device-fit-${mode}-${width}.png`), animations: "disabled",
          style: ".navigation { visibility: hidden; }",
        });
      }
    }
  }
  const active = drawings.nth(2);
  const before = await active.locator(".model-front").getAttribute("points");
  await active.press("ArrowUp");
  await expect(active.locator(".model-front")).not.toHaveAttribute("points", before!);
  await figure.locator("section").first().getByRole("button", { name: "重置视角" }).last().click();
  await expect(active.locator(".model-front")).toHaveAttribute("points", before!);
  await page.getByRole("tab", { name: "几何", exact: true }).click();
  await figure.getByRole("tab", { name: "2D" }).click();
  await expect(figure.getByRole("img", { name: "二维尺寸标注" }).first()).toContainText("W 80 mm");
});

test("separates parallel schemes and magnifies thin heatsink ends without distorting the outline", async ({ page }, info) => {
  await setup(page);
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  const targets = [[393.2, 12.3511], [598, 9.9698]].map(([width, end], index) => ({
    scheme_id: `parallel-${index + 2}`, label: `${index + 2} Devices in Parallel`,
    estimated_sink_dims_mm: [width, end, end],
    roles: [
      { role: "fast", label: "Totem-Pole high-frequency switch", part_number: "CBB032M12FM3",
        layout: { package_body_width_mm: 80, package_body_height_mm: 53, package_body_thickness_mm: 17 } },
      { role: "slow", label: "Totem-Pole line-frequency synchronous switch", part_number: "E3M0120090D",
        layout: { package_body_width_mm: 15.9, package_body_height_mm: 20.9, package_body_thickness_mm: 5 } },
    ],
  }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result, summary: { ...result.summary, semiconductor_geometry: {
      available: true, recommended_scheme_id: "parallel-2", targets,
    } },
  } }));
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`/?job=${id}`);
  await page.getByRole("tab", { name: "半导体", exact: true }).click();
  const figure = page.locator(".semiconductor-geometry");
  const schemes = figure.locator("section");
  await expect(schemes).toHaveCount(2);
  for (const width of [1600, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    if (width === 390) await page.getByRole("button", { name: "切换到夜间模式" }).click();
    const boxes = await schemes.evaluateAll(elements => elements.map(section => {
      const bounds = section.getBoundingClientRect();
      const heading = section.querySelector("h4")!.getBoundingClientRect();
      const style = getComputedStyle(section);
      return { top: bounds.top, bottom: bounds.bottom, headingTop: heading.top,
        border: parseFloat(style.borderTopWidth), radius: parseFloat(style.borderTopLeftRadius), overflow: style.overflow };
    }));
    expect(boxes[1].headingTop - boxes[0].bottom).toBeGreaterThanOrEqual(14);
    expect(boxes.every(box => box.border === 1 && box.radius === 10 && box.overflow === "hidden")).toBe(true);
    const sink = schemes.last().locator(".geometry-target").last();
    const front = sink.locator(".heatsink-outline");
    const section = sink.locator(".end-section-profile");
    await expect(front).toBeVisible();
    await expect(section).toBeVisible();
    const ratio = async (locator: typeof front) => locator.evaluate(node => {
      const rect = node as SVGRectElement;
      return rect.width.baseVal.value / rect.height.baseVal.value;
    });
    expect(await ratio(front)).toBeCloseTo(598 / 9.9698, 4);
    expect(await ratio(section)).toBeCloseTo(1, 4);
    expect((await section.boundingBox())!.height).toBeGreaterThan(22);
    await expect(sink).toContainText("端面放大 · 独立比例");
    await expect(sink).toContainText("W 598 mm");
    await expect(sink).toContainText("H 9.9698 mm");
    await expect(sink).toContainText("D 9.9698 mm");
    expect(await sink.locator("svg").evaluate(svg => {
      const bounds = svg.getBoundingClientRect();
      return [...svg.querySelectorAll("text")].every(label => {
        const box = label.getBoundingClientRect();
        return box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom;
      });
    })).toBe(true);
    if (width !== 320) await figure.screenshot({ path: info.outputPath(`parallel-schemes-2D-${width}.png`),
      animations: "disabled", style: ".navigation { visibility: hidden; }" });
  }
  await figure.getByRole("tab", { name: "3D" }).click();
  const sink = schemes.last().locator(".geometry-target").last();
  const model = sink.getByRole("img", { name: "旋转查看模型" });
  const inset = sink.getByRole("img", { name: "端面放大 · 独立比例" });
  const face = model.locator(".model-front");
  const before = await face.getAttribute("points");
  await model.press("ArrowDown");
  await expect(face).not.toHaveAttribute("points", before!);
  await expect(inset).toContainText("D 9.9698 mm");
  await sink.getByRole("button", { name: "重置视角" }).click();
  await expect(face).toHaveAttribute("points", before!);
  await sink.screenshot({ path: info.outputPath("thin-heatsink-3D.png"), style: ".navigation { visibility: hidden; }" });
});

test("dense magnetic candidates use fine markers and proportional interactive zoom", async ({ page }, info) => {
  await setup(page);
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  const candidates = Array.from({ length: 420 }, (_, i) => ({
    design_id: `Candidate ${i + 1}`,
    volume_m3: .00003 + (i % 30) * .000004 + Math.floor(i / 30) * .0000008,
    loss_w: .55 + Math.floor(i / 30) * .12 + (i % 30) * .012,
  }));
  candidates.push({ design_id: "Close A", volume_m3: .000076, loss_w: .352 });
  candidates.push({ design_id: "Close B", volume_m3: .000077, loss_w: .352 });
  candidates.push({ design_id: "Close C", volume_m3: .000077, loss_w: .352 });
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result, summary: { ...result.summary, magnetic: { available: true,
      selected_design_id: "Close A", candidate_comparison: candidates } },
  } }));
  await page.goto(`/?job=${id}`);
  await page.getByRole("tab", { name: "磁件 Pareto", exact: true }).click();
  const svg = page.getByRole("img", { name: "磁件候选比较 · 体积/损耗" });
  const plot = page.locator(".report-plot");
  const reading = plot.locator(".plot-reading");
  const point = (name: string) => svg.locator("circle").filter({ hasText: name });
  expect(Number(await point("Candidate 1").first().getAttribute("r"))).toBeLessThanOrEqual(2);
  await expect(svg.locator("circle > title")).toHaveCount(candidates.length);
  await expect(reading).toContainText("Close A");
  await expect(reading).toContainText("已选或推荐");
  await svg.scrollIntoViewIfNeeded();
  const moveNear = async (name: string, click = false, offset = 7) => {
    const center = await point(name).evaluate(node => {
      const mark = node as SVGCircleElement;
      return new DOMPoint(mark.cx.baseVal.value, mark.cy.baseVal.value).matrixTransform(mark.getScreenCTM()!).toJSON();
    });
    if (click) await page.mouse.click(center.x, center.y - offset);
    else await page.mouse.move(center.x, center.y - offset);
  };
  await moveNear("Close B");
  await expect(reading).toContainText("Close B");
  await expect(reading).toContainText("0.000077");
  await moveNear("Close A", true);
  await expect(reading).toContainText("Close A");
  await svg.press("ArrowRight");
  await expect(reading).toContainText("Close B");
  await svg.press("ArrowRight");
  await expect(reading).toContainText("Close C");
  await plot.screenshot({ path: info.outputPath("dense-magnetic-candidates.png"), style: ".navigation { visibility: hidden; }" });
  await page.setViewportSize({ width: 390, height: 844 });
  await svg.scrollIntoViewIfNeeded();
  await moveNear("Close B");
  await expect(reading).toContainText("Close B");
  expect(await plot.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  const zoomIn = plot.getByRole("button", { name: "放大图表" });
  const zoomOut = plot.getByRole("button", { name: "缩小图表" });
  const reset = plot.getByRole("button", { name: "恢复全图" });
  const scale = plot.locator(".plot-scale");
  await expect(zoomIn).toBeVisible();
  await expect(zoomOut).toBeDisabled();
  await expect(reset).toBeDisabled();
  const axes = () => Promise.all(["x", "y"].map(axis => svg.locator(`.plot-tick-${axis}`).allTextContents()));
  const before = await axes();
  const markCoords = async (label: string) => point(label).evaluate(node => {
    const circle = node as SVGCircleElement;
    return { x: circle.cx.baseVal.value, y: circle.cy.baseVal.value };
  });
  const separation = async () => {
    const [a, b] = await Promise.all([markCoords("Candidate 193"), markCoords("Candidate 224")]);
    return { x: b.x - a.x, y: a.y - b.y };
  };
  const originalSeparation = await separation();
  await zoomIn.click();
  await expect(scale).toHaveText("2×");
  const zoomed = await axes();
  expect(zoomed[0]).not.toEqual(before[0]);
  expect(zoomed[1]).not.toEqual(before[1]);
  expect(zoomed.every(labels => labels.length > 1 && new Set(labels).size === labels.length)).toBe(true);
  const zoomedSeparation = await separation();
  expect(zoomedSeparation.x / originalSeparation.x).toBeCloseTo(2);
  expect(zoomedSeparation.y / originalSeparation.y).toBeCloseTo(2);
  expect(await svg.locator("circle > title").count()).toBeLessThan(candidates.length);
  await svg.scrollIntoViewIfNeeded();
  await moveNear("Candidate 193", true, 0);
  await expect(reading).toContainText("Candidate 193");
  await expect(reading).toContainText("0.0000828");
  expect(await plot.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await reset.click();
  expect(await axes()).toEqual(before);
  await expect(svg.locator("circle > title")).toHaveCount(candidates.length);

  await page.setViewportSize({ width: 1440, height: 900 });
  await svg.scrollIntoViewIfNeeded();
  await svg.focus();
  const anchor = await markCoords("Candidate 193");
  const screen = (x: number, y: number) => svg.evaluate((node, coords) =>
    new DOMPoint(coords[0], coords[1]).matrixTransform((node as SVGSVGElement).getScreenCTM()!).toJSON(), [x, y]);
  const pointer = await screen(anchor.x, anchor.y);
  await page.mouse.move(pointer.x, pointer.y);
  await page.mouse.wheel(0, -120);
  await expect(zoomOut).toBeEnabled();
  const anchored = await markCoords("Candidate 193");
  expect(anchored.x).toBeCloseTo(anchor.x, 0);
  expect(anchored.y).toBeCloseTo(anchor.y, 0);
  await page.mouse.move(pointer.x + 10, pointer.y);
  await page.mouse.down();
  await page.mouse.move(pointer.x + 42, pointer.y + 20, { steps: 5 });
  await page.mouse.up();
  const panned = await markCoords("Candidate 193");
  expect(panned.x).toBeGreaterThan(anchored.x + 5);
  expect(panned.y).toBeGreaterThan(anchored.y + 5);
  const pannedSeparation = await separation();
  expect(pannedSeparation.x / originalSeparation.x).toBeCloseTo(pannedSeparation.y / originalSeparation.y);
  await expect(svg).toBeFocused();
  await expect(svg).toHaveCSS("outline-style", "none");
  await plot.screenshot({ path: info.outputPath("zoomed-magnetic-candidates.png"),
    style: ".navigation { visibility: hidden; }" });
  await zoomOut.click();
  await expect(scale).toHaveText("1×");
  expect(await axes()).toEqual(before);
  await svg.press("=");
  await expect(scale).toHaveText("2×");
  await expect(svg).toHaveCSS("outline-style", "solid");
  await expect(svg).toHaveCSS("outline-width", "2px");
  await svg.press("Escape");
  await expect(scale).toHaveText("1×");
});

test("renders Web equivalents for specialized Tkinter result pages", async ({ page }, info) => {
  await setup(page);
  await page.addInitScript(({ id }) => localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })), { id });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result,
    summary: {
      ...result.summary,
      waveform: { available: true, samples: {
        time_s: [0, 0.000005, 0.00001], inductor_current_a: [9, 11, 9],
        switch_node_voltage_v: [0, 48, 0], switch_current_a: [0, 11, 0], gate_s1: [0, 1, 0],
      } },
      capacitor: { available: true, input: { pareto: [
        { part_number: "CAP-A", volume_cm3: 10, loss_w: 0.9, recommended: false },
        { part_number: "CAP-B", volume_cm3: 13, loss_w: 0.5, recommended: true },
      ], representatives: { recommended: { part_number: "CAP-B", volume_cm3: 13, loss_w: 0.5, total_count: 4, recommended: true } } }, output: { pareto: [
        { part_number: "CAP-C", volume_cm3: 8, loss_w: 0.8, recommended: false },
        { part_number: "CAP-D", volume_cm3: 11, loss_w: 0.4, recommended: true },
      ], representatives: { recommended: { part_number: "CAP-D", volume_cm3: 11, loss_w: 0.4, total_count: 2, recommended: true } } } },
      magnetic: { available: true, candidate_comparison: [
        { design_id: "L-A", volume_m3: 0.000002, loss_w: 2.1 },
        { design_id: "L-B", volume_m3: 0.000003, loss_w: 1.2 },
      ], selected_design_id: "L-B", representatives: [{ design_id: "L-B", turns: 12 }] },
      geometry: { available: true, selected_design_id: "L-B", targets: [{ design_id: "L-B", role: "recommended", label: "Recommended", layout: {
        core_name: "E42", turns: 12, outer_width_mm: 42, outer_height_mm: 35,
        window_width_mm: 20, window_height_mm: 12, overall_width_mm: 46,
        overall_height_mm: 39, overall_depth_mm: 22,
      } }] },
      hardware: {
        semiconductor: { selected_devices: { main_switch: "C3M0065090D", rectifier_diode: "C4D20120D" }, selection_status: "pass" },
        capacitor: { input_part_number: "CAP-B", output_part_number: "CAP-D", selection_status: "pass" },
        magnetic: { selected_design_id: "L-B", chosen_design_ids: ["L-B"], selection_status: "pass" },
      },
      efficiency_sweep: { available: true, status: "available", points: [
        { load_ratio: 0.5, efficiency: 0.91, total_loss: 8 },
        { load_ratio: 1, efficiency: 0.94, total_loss: 12 },
      ], pf_points: [
        { power_factor: 0.8, efficiency: 0.9 }, { power_factor: 1, efficiency: 0.94 },
      ] },
      semiconductor_geometry: { available: true, recommended_scheme_id: "single", targets: [
        { scheme_id: "single", label: "Selected devices", part_number: "SW-A", package: "TO-247",
          estimated_sink_dims_mm: [35, 18, 22],
          roles: [
            { role: "main_switch", label: "Main switch", part_number: "SW-A", package: "TO-247",
              layout: { package_body_width_mm: 15, package_body_height_mm: 20,
                package_body_thickness_mm: 5, package_hole_diameter_mm: 3.2 } },
            { role: "rectifier_diode", label: "Rectifier diode", part_number: "D-A", package: "DPAK",
              layout: { package_body_width_mm: 10, package_body_height_mm: 8, package_body_thickness_mm: 4 } },
          ] },
      ] },
    },
  } }));

  await page.goto("/");
  await expect(page.getByRole("tab")).toHaveText([
    "设计摘要", "波形", "电气应力", "半导体", "电容 Pareto", "电容", "磁件 Pareto",
    "电感综合", "磁性器件", "损耗", "热分析", "几何", "效率", "硬件总览", "报告下载",
  ]);
  await page.getByRole("tab", { name: "波形", exact: true }).click();
  await expect(page.getByRole("img", { name: "多通道工作点波形" })).toBeVisible();
  await page.getByRole("tab", { name: "电容 Pareto", exact: true }).click();
  await expect(page.getByRole("img", { name: "输入电容 Pareto · 体积/损耗" })).toBeVisible();
  await expect(page.getByRole("img", { name: "输出电容 Pareto · 体积/损耗" })).toBeVisible();
  await expect(page.getByRole("table", { name: "输入电容 · 候选对比" })).toContainText("CAP-A");
  await page.getByRole("tab", { name: "电容", exact: true }).click();
  await expect(page.getByRole("table", { name: "输出电容 · 代表方案" })).toContainText("CAP-D");
  await page.getByRole("tab", { name: "半导体", exact: true }).click();
  await expect(page.getByRole("table", { name: "已选器件" })).toContainText("C3M0065090D");
  const packageDrawing = page.locator(".semiconductor-geometry");
  await expect(packageDrawing).toContainText("15 × 20 × 5 mm");
  await expect(packageDrawing.getByRole("img", { name: "二维尺寸标注" }).first()).toContainText("W 15 mm");
  await packageDrawing.screenshot({ path: info.outputPath("dimensioned-device-2d.png") });
  await packageDrawing.getByRole("tab", { name: "3D", exact: true }).click();
  const packageModels = packageDrawing.getByRole("img", { name: "旋转查看模型" });
  const packageModel = packageModels.first();
  expect(await packageModels.count()).toBe(3);
  await expect(packageModels.nth(1)).toContainText("T 4 mm");
  const sinkModel = packageModels.last();
  await expect(packageModel).toContainText("W 15 mm");
  await expect(packageModel).toContainText("T 5 mm");
  await expect(packageModel).toContainText("H 20 mm");
  await expect(sinkModel).toContainText("W 35 mm");
  await expect(sinkModel).toContainText("D 22 mm");
  await expect(sinkModel).toContainText("H 18 mm");
  await packageModel.scrollIntoViewIfNeeded();
  const beforeRotation = await packageModel.locator("polygon").first().getAttribute("points");
  const modelBounds = await packageModel.boundingBox();
  if (!modelBounds) throw new Error("Package model has no bounds");
  await packageModel.dragTo(packageModel, {
    sourcePosition: { x: modelBounds.width/2, y: modelBounds.height/2 },
    targetPosition: { x: modelBounds.width/2+70, y: modelBounds.height/2+35 },
  });
  await expect(packageModel.locator("polygon").first()).not.toHaveAttribute("points", beforeRotation ?? "");
  await page.screenshot({ path: info.outputPath("dimensioned-device-model.png") });
  await packageDrawing.getByRole("button", { name: "重置视角", exact: true }).first().click();
  await expect(packageModel.locator("polygon").first()).toHaveAttribute("points", beforeRotation ?? "");
  await packageModel.focus();
  await page.keyboard.press("ArrowRight");
  await expect(packageModel.locator("polygon").first()).not.toHaveAttribute("points", beforeRotation ?? "");
  await page.getByRole("tab", { name: "磁件 Pareto", exact: true }).click();
  await expect(page.locator(".comparison .highlight")).toContainText("L-B");
  await expect(page.getByRole("img", { name: "磁件候选比较 · 体积/损耗" })).toBeVisible();
  await page.getByRole("tab", { name: "电感综合", exact: true }).click();
  const geometry = page.locator(".geometry-comparison").first();
  await expect(geometry.getByRole("img", { name: "二维尺寸标注" })).toBeVisible();
  await expect(geometry).toContainText("W 46 mm");
  await expect(geometry).toContainText("H 39 mm");
  await expect(geometry).toContainText("D 22 mm");
  await geometry.getByRole("tab", { name: "3D", exact: true }).click();
  const magneticModel = geometry.getByRole("img", { name: "旋转查看模型" }).first();
  await expect(magneticModel).toContainText("W 46 mm");
  await expect(magneticModel).toContainText("D 22 mm");
  await expect(magneticModel).toContainText("H 39 mm");
  await expect(geometry.locator(".model-hint")).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("dimensioned-magnetic-model.png") });
  await expect(geometry.locator(".geometry-meta")).toContainText("46 × 39 × 22 mm");
  await page.getByRole("tab", { name: "效率", exact: true }).click();
  await expect(page.getByRole("img", { name: "损耗分解 · 固定硬件负载扫描" })).toBeVisible();
  await expect(page.getByRole("img", { name: "功率因数扫描 · 效率" })).toBeVisible();
  await page.getByRole("tab", { name: "硬件总览", exact: true }).click();
  await expect(page.getByRole("img", { name: "硬件体积分解图" })).toBeVisible();
  await expect(page.getByRole("img", { name: "集成硬件 2D 设计图" })).toBeVisible();
  await expect(page.getByRole("img", { name: "集成硬件 2D 设计图" })).toContainText("D 22 mm");
  const hardwareComponents = page.locator(".hardware-component-list");
  await expect(hardwareComponents).toContainText("C3M0065090D");
  await expect(hardwareComponents).toContainText("CAP-B");
  await expect(hardwareComponents).toContainText("E42");
  await page.getByRole("tab", { name: "3D", exact: true }).click();
  await expect(page.getByRole("img", { name: "集成硬件 3D 设计图" })).toBeVisible();
  const assembly = page.getByRole("img", { name: "集成硬件 3D 设计图" });
  await expect(assembly).toContainText("示意尺寸");
  await expect(assembly).toContainText("H 39 mm");
  await expect(assembly.locator(".model-dimension path")).toHaveCount(3);
  await expect(assembly.locator(".dimension-leader, .model-dimension rect")).toHaveCount(0);
  await assembly.screenshot({ path: info.outputPath("assembly-3d.png") });
  const overviewFace = assembly.locator(".model-front").last();
  const original = await overviewFace.getAttribute("points");
  await assembly.dragTo(assembly, { sourcePosition: { x: 80, y: 80 }, targetPosition: { x: 160, y: 100 } });
  await expect(overviewFace).not.toHaveAttribute("points", original ?? "");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("failed complete job shows saved results and resumes same job", async ({ page }) => {
  await setup(page);
  await page.addInitScript(({ id }) => localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })), { id });
  let resumed=false;
  await page.route(`**${path}`, route => route.fulfill({ json: resumed ? { ...job("running"), attempt:2 } : {
    ...job("failed"), stage:"magnetics", retryable:true, result_url:`${path}/result`, attempt:1,
    stages:{topology:"succeeded", devices:"succeeded", magnetics:"failed"},
    stage_details:{
      topology:{schema_version:"1.0",status:"succeeded",progress:100,warnings:[]},
      devices:{schema_version:"1.0",status:"succeeded",progress:100,warnings:[]},
      magnetics:{schema_version:"1.0",status:"failed",progress:100,warnings:["磁件候选不足"],error:{code:"DESIGN_FAILED",message:"磁件阶段失败"}},
    },
    error:{code:"DESIGN_FAILED",message:"Design failed at magnetics; completed stages were saved"},
  } }));
  await page.route(`**${path}/retry?restart=false`, route => {
    resumed=true;
    return route.fulfill({ status:202, json:{...job("queued"),attempt:1} });
  });
  await page.goto("/");
  await expect(page.getByRole("cell",{name:"candidate.inductance",exact:true})).toBeVisible();
  await page.getByText("阶段状态 · 第 1 次执行", { exact: true }).click();
  await expect(page.getByText("磁件候选不足", { exact: true })).toBeVisible();
  await expect(page.getByText("磁件阶段失败", { exact: true })).toBeVisible();
  await page.getByRole("button",{name:"从已保存阶段恢复",exact:true}).click();
  await expect(page.getByRole("status")).toHaveText("计算中");
  await expect(page.getByRole("cell",{name:"candidate.inductance",exact:true})).toHaveCount(0);
});

test("cancels an active job and stops presenting it as running", async ({ page }) => {
  await setup(page);
  await page.addInitScript(({ id }) => localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })), { id });
  let cancelled = false;
  await page.route(`**${path}`, route => route.fulfill({ json: cancelled
    ? { ...job("cancelled"), stage: "cancelled", finished_at: "2026-09-14T10:01:00Z" }
    : job("running") }));
  await page.route(`**${path}/cancel`, route => {
    cancelled = true;
    return route.fulfill({ json: { ...job("cancelled"), stage: "cancelled", finished_at: "2026-09-14T10:01:00Z" } });
  });

  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("计算中");
  await page.getByRole("button", { name: "取消任务", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("已取消");
  await expect(page.getByText("此任务已结束，可以提交新的设计。", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "取消任务", exact: true })).toHaveCount(0);
});

test("lists, filters and opens only the signed-in user's history", async ({ page }) => {
  await setup(page);
  const historyJob = { ...job("succeeded"), progress: 100 };
  let requested = "";
  await page.route("**/api/v1/design-jobs?*", route => {
    requested = route.request().url();
    return route.fulfill({ json: [historyJob] });
  });
  await page.route(`**${path}`, route => route.fulfill({ json: historyJob }));

  await page.goto("/");
  await page.getByRole("button", { name: "我的任务", exact: true }).click();
  await expect(page.getByRole("heading", { name: "我的历史任务" })).toBeVisible();
  await expect(page.getByRole("cell", { name: id, exact: true })).toBeVisible();
  await page.getByLabel("任务状态").selectOption("succeeded");
  await expect.poll(() => requested).toContain("status=succeeded");
  await page.getByLabel("任务编号").fill(id.slice(0, 8));
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect.poll(() => requested).toContain(`query=${id.slice(0, 8)}`);
  await page.getByRole("button", { name: "查看", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("已完成");
});

test("switching topology clears the workspace and ignores late results from the previous task", async ({ page }) => {
  await setup(page);
  const inverterId = "single_phase_full_bridge_inverter";
  const buck = catalog.topologies.find(entry => entry.id === result.topology)!;
  const inverterFields = buck.fields!.map(field => field.key === "pout" ? { ...field, default: "720" } : field);
  await page.route("**/api/v1/topologies", route => route.fulfill({
    json: { ...catalog, topologies: catalog.topologies.map(entry => entry.id === inverterId
      ? { ...entry, web_enabled: true, fields: inverterFields }
      : entry) },
  }));
  const finished = job("succeeded");
  const inverterJob = { ...finished, job_id: "inverter-job", topology: inverterId };
  const inverterPath = `/api/v1/design-jobs/${inverterJob.job_id}`;
  await page.route("**/api/v1/design-jobs", route => route.fulfill({ status: 202,
    json: route.request().postDataJSON().request.topology === inverterId ? inverterJob : job(),
  }));
  await page.route(`**${inverterPath}`, route => route.fulfill({ json: inverterJob }));
  await page.route(`**${inverterPath}/result`, route => route.fulfill({ json: { ...result, ...inverterJob } }));
  await page.route(`**${inverterPath}/artifacts`, route => route.fulfill({ json: [] }));
  await page.route("**/api/v1/design-jobs?*", route => route.fulfill({ json: [finished] }));
  await page.route(`**${path}`, route => route.fulfill({ json: finished }));
  let releaseResponse!: () => void;
  const held = new Promise<void>(resolve => { releaseResponse = resolve; });
  await page.route(`**${path}/actions/capacitor`, async route => {
    await held;
    await route.fulfill({ json: { action_id: "old-action", status: "failed", error: { message: "Late old task error" } } });
  });
  await openBuck(page);
  await page.locator("#pout").fill("240");
  await reviewAndConfirm(page);
  await expect(page.getByText("已加载", { exact: true })).toBeVisible();
  const actionRequest = page.waitForRequest(`**${path}/actions/capacitor`);
  await page.getByRole("button", { name: "重新运行电容设计" }).click();
  await actionRequest;

  async function openInverter() {
    await page.getByRole("button", { name: "分类", exact: true }).click();
    await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "DC-AC", exact: true }) }).click();
    await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "单相全桥逆变器", exact: true }) }).click();
  }
  try {
    await openInverter();
    await expect(page.getByText("等待设计", { exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "任务状态" })).toHaveCount(0);
    await expect(page.locator(".stage-actions, .operating-point, .warnings")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "检查并确认设计" })).toBeEnabled();
    await expect(page.locator("#pout")).toHaveValue("720");
    await expect(page).not.toHaveURL(/\?job=/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("pe-claw-web-v1") || "{}").jobId)).toBe("");
    await reviewAndConfirm(page);
    await expect(page.getByText("已加载", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\?job=inverter-job$/);
    const response = page.waitForResponse(`**${path}/actions/capacitor`);
    releaseResponse();
    await (await response).finished();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.getByText("Late old task error")).toHaveCount(0);
    await expect(page.getByText("已加载", { exact: true })).toBeVisible();
  } finally {
    releaseResponse();
  }
  await page.getByRole("button", { name: "我的任务", exact: true }).click();
  await page.getByRole("button", { name: "查看", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Buck 单向二极管整流", exact: true })).toBeVisible();
  await expect(page.getByText("已加载", { exact: true })).toBeVisible();
  await expect(page.getByText("Late old task error")).toHaveCount(0);
  await openInverter();
  await page.reload();
  await expect(page.getByRole("heading", { name: "转换器分类", exact: true })).toBeVisible();
  await expect(page).not.toHaveURL(/\?job=/);
});

test("switching topology detaches from a running task without cancelling it", async ({ page }) => {
  await setup(page);
  const boostId = "boost_diode_rectified_unidirectional";
  const buck = catalog.topologies.find(entry => entry.id === result.topology)!;
  await page.route("**/api/v1/topologies", route => route.fulfill({
    json: { ...catalog, topologies: catalog.topologies.map(entry => entry.id === boostId
      ? { ...entry, web_enabled: true, fields: buck.fields }
      : entry) },
  }));
  await page.route(`**${path}`, route => route.fulfill({ json: job("running") }));
  await page.route("**/api/v1/design-jobs?*", route => route.fulfill({ json: [job("running")] }));
  const cancellationRequests: string[] = [];
  page.on("request", request => {
    if (request.url().endsWith(`${path}/cancel`)) cancellationRequests.push(request.url());
  });
  await page.goto(`/?job=${id}`);
  await expect(page.getByRole("status")).toHaveText("计算中");
  await page.getByRole("button", { name: "拓扑列表", exact: true }).click();
  await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "Boost 单向二极管整流", exact: true }) }).click();
  await expect(page.getByText("等待设计", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "检查并确认设计" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "取消任务" })).toHaveCount(0);
  await expect(page).not.toHaveURL(/\?job=/);
  await page.getByRole("button", { name: "我的任务", exact: true }).click();
  await page.getByRole("button", { name: "查看", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("计算中");
  expect(cancellationRequests).toEqual([]);
});

test("workspace parameters remain reachable while reading a long desktop report", async ({ page }, info) => {
  await setup(page);
  await page.setViewportSize({ width: 1280, height: 620 });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.goto(`/?job=${id}`);
  await page.locator(".operating-point").scrollIntoViewIfNeeded();
  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY).toBeGreaterThan(450);
  await expect(page.getByRole("heading", { name: "设计参数", exact: true })).toBeInViewport();
  await expect(page.getByRole("button", { name: "检查并确认设计" })).toBeInViewport({ ratio: 0.95 });
  await page.locator("#pout").fill("245");
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(scrollY - 4);
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  const title = page.getByRole("heading", { name: "设计参数", exact: true });
  expect((await title.boundingBox())!.y).toBeGreaterThan((await page.locator(".navigation").boundingBox())!.height);
  await expect(page.getByRole("button", { name: "检查并确认设计" })).toBeInViewport({ ratio: 0.95 });
  await page.screenshot({ path: info.outputPath("desktop-parameters-and-report.png") });
  const body = page.locator(".parameter-body");
  const atBottom = await page.evaluate(() => window.scrollY);
  await body.hover();
  await page.mouse.wheel(0, 400);
  await expect.poll(() => body.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(atBottom);
  await review(page);
  await expect(page.getByRole("button", { name: "确认并运行完整设计" })).toBeInViewport({ ratio: 0.95 });
  await page.getByRole("button", { name: "返回修改" }).click();
  await expect(page.locator("#pout")).toHaveValue("245");
});

test("workspace parameters open from sticky mobile navigation without moving the report", async ({ page }, info) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.goto(`/?job=${id}`);
  await page.locator(".operating-point").scrollIntoViewIfNeeded();
  const scrollY = await page.evaluate(() => window.scrollY);
  const edit = page.getByRole("button", { name: "编辑参数", exact: true });
  await expect(edit).toBeInViewport();
  await edit.press("Enter");
  const dialog = page.getByRole("dialog", { name: "设计参数" });
  await expect(dialog).toBeVisible();
  await dialog.locator("#pout").fill("245");
  await dialog.getByRole("button", { name: "检查并确认设计" }).click();
  await expect(dialog.getByRole("heading", { name: "确认完整设计" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "确认并运行完整设计" })).toBeInViewport();
  await dialog.getByRole("button", { name: "返回修改" }).click();
  await page.screenshot({ path: info.outputPath("mobile-parameter-dialog.png") });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(edit).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(450);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrollY)).toBeLessThanOrEqual(4);
  await edit.click();
  await expect(dialog.locator("#pout")).toHaveValue("245");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 320, height: 620 });
  await expect(dialog.getByRole("button", { name: "检查并确认设计" })).toBeInViewport({ ratio: 0.95 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: info.outputPath("mobile-parameter-dialog-320.png") });
});

test("idempotent submission reloads results when the server reuses the job ID", async ({ page }) => {
  await setup(page);
  await page.route("**/api/v1/design-jobs", route => route.fulfill({status:202,json:job("succeeded")}));
  await page.route(`**${path}`, route => route.fulfill({json:job("succeeded")}));
  await openBuck(page);
  for (let i=0;i<2;i++) {
    await reviewAndConfirm(page);
    await expect(page.getByRole("cell",{name:"candidate.inductance",exact:true})).toBeVisible();
  }
});

test("waveform and efficiency files belong to unified task and fit mobile", async ({ page }, info) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(({ id }) => localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })), { id });
  await page.route(`**${path}`, route => route.fulfill({ json: job("succeeded") }));
  await page.route(`**${path}/result`, route => route.fulfill({ json: {
    ...result, summary: { ...result.summary, waveform: { available: true, samples: { time_s: [0, 1], inductor_current_a: [1, 2] } } },
  } }));
  const wave = { ...file, id: "waveform-png", name: "waveform.png", stage: "waveform", media_type: "image/png", download_url: `${path}/artifacts/waveform-png` };
  await page.route(`**${path}/artifacts`, route => route.fulfill({ json: [file, wave] }));
  await page.route(`**${path}/artifacts/waveform-png`, route => route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZkAAAAASUVORK5CYII=", "base64") }));
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("已完成");
  await page.getByRole("tab", { name: "波形", exact: true }).click();
  await expect(page.getByRole("img", { name: "波形 · 当前任务计算曲线" })).toHaveAttribute("src", /^blob:/);
  await expect(page.getByText("当前报告提供波形统计值，未包含时域采样序列。")).toHaveCount(0);
  await page.getByRole("tab", { name: "报告下载", exact: true }).click();
  await expect(page.getByText("waveform.png", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("files-mobile.png"), fullPage: true });
});
test("invalid voltage range stays local and does not submit", async ({
  page,
}) => {
  await setup(page);
  let submissions = 0;
  await page.route("**/api/v1/design-jobs", (route) => {
    submissions++;
    return route.fulfill({ json: job() });
  });
  await openBuck(page);
  await page
    .getByRole("spinbutton", { name: "最小输入电压 Vin V", exact: true })
    .fill("80");
  await page
    .getByRole("button", { name: "检查并确认设计", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Vin max 必须大于或等于 Vin min",
  );
  expect(submissions).toBe(0);
});
test("Buck output voltage relationship matches the API contract", async ({ page }) => {
  await setup(page);
  let submissions = 0;
  await page.route("**/api/v1/design-jobs", (route) => {
    submissions++;
    return route.fulfill({ json: job() });
  });
  await openBuck(page);
  await page.getByRole("spinbutton", { name: "输出电压 Vout V", exact: true }).fill("36");
  await page.getByRole("button", { name: "检查并确认设计", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Vout 小于 Vin min");
  expect(submissions).toBe(0);
});
test("design failure is visible and can be resubmitted", async ({ page }) => {
  await setup(page);
  await page.route("**/api/v1/design-jobs", (route) =>
    route.fulfill({ status: 202, json: job() }),
  );
  await page.route(`**${path}`, (route) =>
    route.fulfill({
      json: {
        ...job("failed"),
        error: { code: "DESIGN_FAILED", message: "Design execution failed" },
      },
    }),
  );
  await openBuck(page);
  await reviewAndConfirm(page);
  await expect(page.getByRole("alert")).toContainText(
    "Design execution failed",
  );
  await expect(
    page.getByRole("button", { name: "检查并确认设计", exact: true }),
  ).toBeEnabled();
});
test("lost status connection can be retried without duplicate jobs", async ({
  page,
}) => {
  await setup(page);
  let online = false;
  await page.addInitScript(
    ({ id }) =>
      localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })),
    { id },
  );
  await page.route(`**${path}`, (route) =>
    online ? route.fulfill({ json: job("succeeded") }) : route.abort(),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("无法连接设计服务");
  online = true;
  await page.getByRole("button", { name: "重试查询", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("已完成");
});
test("catalog connection error is recoverable", async ({ page }) => {
  await authenticate(page);
  await page.route("**/api/v1/topologies", (route) => route.abort());
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "设计服务暂不可用" }),
  ).toBeVisible();
  await page.unroute("**/api/v1/topologies");
  await setup(page);
  await page.getByRole("button", { name: "重新连接" }).click();
  await expect(
    page.getByRole("heading", { name: "电力电子设计工作台" }),
  ).toBeVisible();
});

test("sign-in and registration fit desktop and narrow mobile layouts", async ({ page }, info) => {
  await page.goto("/");
  const visual = page.locator(".auth-visual");
  const login = page.getByRole("form", { name: "登录设计工作区" });
  const username = login.getByLabel("用户名", { exact: true });
  await expect(login).toBeVisible();
  await expect(username).toHaveAttribute("autocomplete", "username");
  await expect(login.getByLabel("密码", { exact: true })).toHaveAttribute("autocomplete", "current-password");
  const [visualBox, loginBox] = await Promise.all([visual.boundingBox(), login.boundingBox()]);
  expect(loginBox!.x).toBeGreaterThanOrEqual(visualBox!.x + visualBox!.width);
  await page.screenshot({ path: info.outputPath("login-desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "切换到夜间模式", exact: true }).click();
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await page.getByRole("button", { name: "Create an account", exact: true }).click();
  const register = page.getByRole("form", { name: "Create a design account" });
  await expect(register.getByLabel("Confirm password")).toHaveAttribute("autocomplete", "new-password");
  await expect(register.getByRole("button", { name: "Register and sign in", exact: true })).toBeInViewport();
  const [mobileVisualBox, registerBox] = await Promise.all([visual.boundingBox(), register.boundingBox()]);
  expect(registerBox!.y).toBeGreaterThanOrEqual(mobileVisualBox!.y + mobileVisualBox!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: info.outputPath("register-mobile-dark.png"), fullPage: true });
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("button", { name: "Back to sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in to the design workspace" })).toBeVisible();
});

test("login stores only the bearer session and logout clears prior user workspace", async ({ page }) => {
  await page.addInitScript(({ id }) => {
    sessionStorage.setItem("pe-claw-session-v1", "expired-token");
    localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id, draft: { pout: "999" } }));
  }, { id });
  await page.route("**/api/v1/topologies", (route) => route.fulfill({ json: catalog }));
  await page.route("**/api/v1/auth/session", (route) => route.fulfill({ status: 401, json: { detail: "Session is invalid or expired" } }));
  await page.route("**/api/v1/auth/login", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ username: "student", password: "valid-password" });
    await route.fulfill({ json: { schema_version: "1.0", access_token: "fresh-token", token_type: "bearer", expires_at: "2026-12-01T00:00:00Z", user: { user_id: "test-user", username: "student", role: "user" } } });
  });
  await page.route("**/api/v1/auth/logout", async (route) => {
    expect(route.request().headers().authorization).toBe("Bearer fresh-token");
    await route.fulfill({ status: 204 });
  });
  await page.goto("/");
  await page.getByLabel("用户名").fill("student");
  await page.getByLabel("密码").fill("valid-password");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("banner")).toContainText("student");
  await expect(page.getByRole("heading", { name: "电力电子设计工作台", exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("pe-claw-session-v1"))).toBe("fresh-token");
  expect(await page.evaluate(() => localStorage.getItem("pe-claw-web-v1"))).not.toContain("999");
  await page.getByRole("button", { name: "退出", exact: true }).click();
  await expect(page.getByRole("heading", { name: "登录设计工作区" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("pe-claw-session-v1"))).toBeNull();
});
for (const language of ["zh-CN", "en"]) {
  test(`registration accepts eight characters and blocks seven in ${language}`, async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("语言 / Language", { exact: true }).selectOption(language);
    const english = language === "en";
    await page.getByRole("button", { name: english ? "Create an account" : "创建新账户", exact: true }).click();
    await expect(page.getByText(english
      ? "Usernames may use uppercase and lowercase letters; passwords must contain at least 8 characters."
      : "用户名支持大小写字母；密码至少 8 个字符。", { exact: true })).toBeVisible();
    let requests = 0;
    await page.route("**/api/v1/auth/register", async route => {
      requests++;
      expect(route.request().postDataJSON()).toEqual({ username: "New-Student", password: "test1234" });
      await route.fulfill({ status: 201, json: { access_token: "registered-token", user: { user_id: "new-user", username: "new-student", role: "user" } } });
    });
    await page.route("**/api/v1/topologies", route => route.fulfill({ json: catalog }));
    await page.getByLabel(english ? "Username" : "用户名", { exact: true }).fill("New-Student");
    const password = page.getByLabel(english ? "Password" : "密码", { exact: true });
    const confirmation = page.getByLabel(english ? "Confirm password" : "确认密码", { exact: true });
    const submit = page.getByRole("button", { name: english ? "Register and sign in" : "注册并登录", exact: true });
    await password.fill("test123");
    await confirmation.fill("test123");
    await submit.click();
    expect(await password.evaluate((input: HTMLInputElement) => input.validity.tooShort)).toBe(true);
    expect(requests).toBe(0);
    await password.fill("test1234");
    await submit.click();
    expect(await confirmation.evaluate((input: HTMLInputElement) => input.validity.tooShort)).toBe(true);
    expect(requests).toBe(0);
    await confirmation.fill("test1234");
    await submit.click();
    await expect(page.getByRole("banner")).toContainText("new-student");
    expect(requests).toBe(1);
  });
}

test("registers a user and changes the password with session revocation", async ({ page }) => {
  await page.route("**/api/v1/topologies", route => route.fulfill({ json: catalog }));
  await page.route("**/api/v1/auth/register", async route => {
    expect(route.request().postDataJSON()).toEqual({ username: "New-Student", password: "test1234" });
    await route.fulfill({ status: 201, json: { schema_version: "1.0", access_token: "registered-token", token_type: "bearer", expires_at: "2026-12-01T00:00:00Z", user: { user_id: "new-user", username: "new-student", role: "user" } } });
  });
  await page.route("**/api/v1/auth/change-password", async route => {
    expect(route.request().headers().authorization).toBe("Bearer registered-token");
    expect(route.request().postDataJSON()).toEqual({ current_password: "test1234", new_password: "next1234" });
    await route.fulfill({ status: 204 });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "创建新账户", exact: true }).click();
  await page.getByLabel("用户名").fill("New-Student");
  await page.getByLabel("密码", { exact: true }).fill("test1234");
  await page.getByLabel("确认密码", { exact: true }).fill("test1234");
  await page.getByRole("button", { name: "注册并登录", exact: true }).click();
  await expect(page.getByRole("banner")).toContainText("new-student");
  await page.getByRole("button", { name: "账户", exact: true }).click();
  await page.getByLabel("当前密码").fill("test1234");
  await page.getByLabel("新密码", { exact: true }).fill("next1234");
  await page.getByLabel("确认新密码", { exact: true }).fill("next1234");
  await page.getByRole("button", { name: "修改密码", exact: true }).click();
  await expect(page.getByRole("heading", { name: "登录设计工作区" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("pe-claw-session-v1"))).toBeNull();
});
test("admin manages users and reviews audit events", async ({ page }) => {
  const admin = { user_id: "admin-user", username: "root-admin", role: "admin" };
  const managed = { user_id: "managed-user", username: "student", role: "user", active: true, created_at: "2026-09-01T00:00:00Z" };
  await page.addInitScript(() => sessionStorage.setItem("pe-claw-session-v1", "admin-token"));
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: { schema_version: "1.0", expires_at: "2026-12-01T00:00:00Z", user: admin } }));
  await page.route("**/api/v1/topologies", route => route.fulfill({ json: catalog }));
  await page.route("**/api/v1/admin/users", route => route.request().method() === "GET"
    ? route.fulfill({ json: [{ ...admin, active: true, created_at: "2026-08-01T00:00:00Z" }, managed] })
    : route.fulfill({ status: 201, json: { ...managed, user_id: "new-user", username: "second-student" } }));
  await page.route("**/api/v1/admin/audit-events?limit=100", route => route.fulfill({ json: [{
    event_id: "audit-1", occurred_at: "2026-09-01T01:00:00Z", actor_user_id: admin.user_id,
    action: "admin.user.create", resource_type: "user", resource_id: managed.user_id,
    outcome: "succeeded", details: {},
  }] }));
  let updateBody: unknown;
  await page.route(`**/api/v1/admin/users/${managed.user_id}/update`, async route => {
    updateBody = route.request().postDataJSON();
    await route.fulfill({ json: { ...managed, active: false } });
  });
  let resetBody: unknown;
  await page.route(`**/api/v1/admin/users/${managed.user_id}/reset-password`, async route => {
    resetBody = route.request().postDataJSON();
    await route.fulfill({ status: 204 });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "管理", exact: true }).click();
  await expect(page.getByRole("heading", { name: "用户与审计管理" })).toBeVisible();
  await expect(page.getByText("创建用户账户", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "student 禁用", exact: true }).click();
  await expect.poll(() => updateBody).toEqual({ active: false });
  await page.getByLabel("student 新密码").fill("next123");
  await expect(page.getByRole("button", { name: "student 重置密码", exact: true })).toBeDisabled();
  await page.getByLabel("student 新密码").fill("next1234");
  await page.getByRole("button", { name: "student 重置密码", exact: true }).click();
  await expect.poll(() => resetBody).toEqual({ new_password: "next1234" });
});
test("queue errors preserve inputs and keep submit available", async ({
  page,
}) => {
  await setup(page);
  await page.route("**/api/v1/design-jobs", (route) =>
    route.fulfill({
      status: 503,
      json: { code: "QUEUE_UNAVAILABLE", message: "设计队列暂不可用，请稍后重试。" },
    }),
  );
  await openBuck(page);
  await page
    .getByRole("spinbutton", { name: "输出功率 Pout W", exact: true })
    .fill("200");
  await reviewAndConfirm(page);
  await expect(page.getByRole("alert")).toContainText(
    "设计队列暂不可用",
  );
  await page.getByRole("button", { name: "返回修改", exact: true }).click();
  await expect(
    page.getByRole("spinbutton", { name: "输出功率 Pout W", exact: true }),
  ).toHaveValue("200");
});
test("mobile layout, draft persistence and unavailable topology", async ({
  page,
}, info) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openBuck(page);
  await page
    .getByRole("spinbutton", { name: "输出功率 Pout W", exact: true })
    .fill("240");
  await page.getByRole("button", { name: "拓扑列表", exact: true }).click();
  await expect(
    page
      .getByRole("button")
      .filter({
        has: page.getByRole("heading", {
          name: "Boost 单向二极管整流",
          exact: true,
        }),
      }),
  ).toBeDisabled();
  await page
    .getByRole("button")
    .filter({
      has: page.getByRole("heading", {
        name: "Buck 单向二极管整流",
        exact: true,
      }),
    })
    .click();
  await expect(
    page.getByRole("spinbutton", { name: "输出功率 Pout W", exact: true }),
  ).toHaveValue("240");
  await review(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("buck-confirmation-mobile.png"),
    fullPage: true,
  });
});

test("pending task survives reload without resubmitting", async ({ page }) => {
  await setup(page);
  let submissions = 0;
  await page.route("**/api/v1/design-jobs", (route) => {
    submissions++;
    return route.fulfill({ status: 202, json: job() });
  });
  await page.route(`**${path}`, (route) =>
    route.fulfill({ json: job("running") }),
  );
  await openBuck(page);
  await reviewAndConfirm(page);
  await expect(page.getByRole("status")).toHaveText("计算中");
  await expect(page).toHaveURL(new RegExp(`\\?job=${id}$`));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("计算中");
  await expect(
    page.getByRole("button", { name: "设计运行中…", exact: true }),
  ).toBeDisabled();
  expect(submissions).toBe(1);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("pe-claw-web-v1") || "{}"));
  expect(Object.keys(saved).sort()).toEqual(["draft", "jobId", "topology"]);
  expect(saved.topology).toBe(result.topology);
  expect(Object.values(saved.draft).every((value) => typeof value === "string")).toBe(true);
});

test("expired or missing result does not display stale numbers", async ({
  page,
}) => {
  await setup(page);
  await page.addInitScript(
    ({ id }) =>
      localStorage.setItem("pe-claw-web-v1", JSON.stringify({ jobId: id })),
    { id },
  );
  await page.route(`**${path}`, (route) =>
    route.fulfill({ status: 404, json: { detail: "Job not found" } }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("任务或结果不存在");
  await expect(
    page.getByRole("cell", { name: "candidate.inductance", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "检查并确认设计", exact: true }),
  ).toBeEnabled();
});

test("confirmation submit lock prevents duplicate clicks", async ({ page }) => {
  await setup(page);
  let submissions = 0;
  await page.route("**/api/v1/design-jobs", async (route) => {
    submissions++;
    await new Promise((resolve) => setTimeout(resolve, 150));
    await route.fulfill({ status: 202, json: job() });
  });
  await page.route(`**${path}`, (route) => route.fulfill({ json: job("running") }));
  await openBuck(page);
  await review(page);
  await page
    .getByRole("button", { name: "确认并运行完整设计", exact: true })
    .dblclick();
  await expect(page.getByRole("status")).toHaveText("计算中");
  expect(submissions).toBe(1);
});

for (const failure of ["connection", "502", "504"]) {
  test(`design submission recovers from transient ${failure} with the same payload`, async ({ page }) => {
    await setup(page);
    const bodies: string[] = [];
    let releaseRetry!: () => void;
    const retryResponse = new Promise<void>(resolve => { releaseRetry = resolve; });
    await page.route("**/api/v1/design-jobs", async route => {
      bodies.push(route.request().postData()!);
      if (bodies.length === 1) {
        if (failure === "connection") await route.abort("connectionreset");
        else await route.fulfill({ status: Number(failure), body: "Gateway unavailable" });
        return;
      }
      await retryResponse;
      await route.fulfill({ status: 202, json: job() });
    });
    await page.route(`**${path}`, route => route.fulfill({ json: job("running") }));
    await openBuck(page);
    await reviewAndConfirm(page);
    await expect.poll(() => bodies.length).toBe(2);
    await expect(page.getByRole("button", { name: "正在提交…", exact: true })).toBeDisabled();
    expect(bodies[1]).toBe(bodies[0]);
    await expect(page.getByRole("alert")).toHaveCount(0);
    releaseRetry();
    await expect(page.getByRole("status")).toHaveText("计算中");
    expect(bodies).toHaveLength(2);
  });
}

test("design submission waits for a service response beyond the old 15 second deadline", async ({ page }) => {
  test.setTimeout(35000);
  await setup(page);
  let submissions = 0;
  await page.route("**/api/v1/design-jobs", async route => {
    submissions++;
    await new Promise(resolve => setTimeout(resolve, 16000));
    await route.fulfill({ status: 202, json: job() });
  });
  await page.route(`**${path}`, route => route.fulfill({ json: job("running") }));
  await openBuck(page);
  await reviewAndConfirm(page);
  await expect(page.getByRole("status")).toHaveText("计算中", { timeout: 22000 });
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(submissions).toBe(1);
});

test("persistent submission failure stops after one retry and preserves confirmation for manual recovery", async ({ page }) => {
  await setup(page);
  let submissions = 0;
  let online = false;
  await page.route("**/api/v1/design-jobs", async route => {
    submissions++;
    if (!online) await route.abort("connectionreset");
    else await route.fulfill({ status: 202, json: job() });
  });
  await page.route(`**${path}`, route => route.fulfill({ json: job("running") }));
  await openBuck(page);
  await reviewAndConfirm(page);
  await expect(page.getByRole("alert")).toContainText("无法连接设计服务");
  expect(submissions).toBe(2);
  await expect(page.getByRole("heading", { name: "确认完整设计", exact: true })).toBeVisible();
  online = true;
  await page.getByRole("button", { name: "确认并运行完整设计", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("计算中");
  expect(submissions).toBe(3);
});

test("language switch localizes sign-in errors and remembers the preference after reload", async ({ page }) => {
  await page.route("**/api/v1/auth/login", route => route.fulfill({ status: 401, json: { detail: "Invalid username or password" } }));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { name: "登录设计工作区" })).toBeVisible();
  await page.getByLabel("用户名").fill("student");
  await page.getByLabel("密码", { exact: true }).fill("incorrect-password");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("用户名或密码错误。");
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(page.getByRole("heading", { name: "Sign in to the design workspace" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveText("Invalid username or password");
  await expect(page.getByLabel("Username", { exact: true })).toHaveValue("student");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("PE-Claw · Converter Design");
  await page.reload();
  await expect(page.getByLabel("语言 / Language", { exact: true })).toHaveValue("en");
  await page.getByRole("button", { name: "Create an account", exact: true }).click();
  await expect(page.getByLabel("Confirm password", { exact: true })).toBeVisible();
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("zh-CN");
  await expect(page.getByRole("heading", { name: "注册设计账户" })).toBeVisible();
});

test("switching a draft, confirmation, running job and results preserves engineering values", async ({ page }) => {
  await setup(page);
  let submissions = 0;
  let submitted: unknown;
  let complete = false;
  await page.route("**/api/v1/design-jobs", async route => {
    submissions++;
    submitted = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: job("running") });
  });
  await page.route(`**${path}`, route => route.fulfill({ json: job(complete ? "succeeded" : "running") }));
  await openBuck(page);
  await page.getByRole("spinbutton", { name: "最小输入电压 Vin V", exact: true }).fill("80");
  await page.getByRole("button", { name: "检查并确认设计", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Vin max 必须大于或等于 Vin min。");
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(page.getByRole("alert")).toHaveText("Vin max must be greater than or equal to Vin min.");
  await expect(page.getByRole("spinbutton", { name: "Vin min V", exact: true })).toHaveValue("80");
  await page.getByRole("spinbutton", { name: "Vin min V", exact: true }).fill("40");
  await page.getByRole("combobox", { name: "Main switch category", exact: true }).selectOption("Discrete SiC MOSFET");
  await page.getByRole("button", { name: "Review design", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Confirm complete design" })).toBeVisible();
  await expect(page.getByText("Discrete SiC MOSFET", { exact: true })).toBeVisible();
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("zh-CN");
  await expect(page.getByRole("heading", { name: "确认完整设计" })).toBeVisible();
  await expect(page.getByText("分立 SiC MOSFET", { exact: true })).toBeVisible();
  await expect(page.getByText("40 V", { exact: true })).toBeVisible();
  expect(submissions).toBe(0);
  await page.getByRole("button", { name: "确认并运行完整设计", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("计算中");
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(page.getByRole("status")).toHaveText("Running");
  await expect(page.getByRole("combobox", { name: "Main switch category", exact: true })).toHaveValue("Discrete SiC MOSFET");
  expect(submitted).toMatchObject({ request: { raw_input: { vin_min: 40, main_switch_category: "Discrete SiC MOSFET" } } });
  complete = true;
  await expect(page.getByRole("heading", { name: "Fixed-hardware operating point", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Summary", exact: true }).click();
  await expect(page.getByRole("cell", { name: "candidate.output_current", exact: true }).locator("..")).toContainText(String(result.summary.candidate.output_current.value));
  await page.getByRole("tab", { name: "Waveforms", exact: true }).click();
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("zh-CN");
  await expect(page.getByRole("tab", { name: "波形", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "此阶段尚未提供数据" })).toBeVisible();
  await page.getByRole("tab", { name: "报告下载", exact: true }).click();
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(page.getByRole("tab", { name: "Files", exact: true })).toHaveAttribute("aria-selected", "true");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect(JSON.parse(await readFile((await (await download).path())!, "utf8"))).toEqual(result);
  expect(submissions).toBe(1);
});

test("admin, account and history screens switch without resetting filters or forms", async ({ page }) => {
  await setup(page);
  await page.route("**/api/v1/auth/session", route => route.fulfill({ json: {
    expires_at: "2026-12-01T00:00:00Z", user: { user_id: "test-user", username: "admin", role: "admin" },
  } }));
  await page.route("**/api/v1/admin/users", route => route.fulfill({ json: [{ user_id: "user-2", username: "student", role: "user", active: false, created_at: "2026-09-01T00:00:00Z" }] }));
  await page.route("**/api/v1/admin/audit-events?*", route => route.fulfill({ json: [] }));
  await page.route("**/api/v1/design-jobs?*", route => route.fulfill({ json: [job("succeeded")] }));
  await page.goto("/");
  await page.getByRole("button", { name: "管理", exact: true }).click();
  await page.getByLabel("新用户名", { exact: true }).fill("new-student");
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(page.getByRole("heading", { name: "User and audit management" })).toBeVisible();
  await expect(page.getByLabel("New username", { exact: true })).toHaveValue("new-student");
  await expect(page.getByRole("cell", { name: "Disabled", exact: true })).toBeVisible();
  await expect(page.getByLabel("student role", { exact: true })).toHaveValue("user");
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByLabel("Current password", { exact: true }).fill("existing-password");
  await page.getByLabel("New password", { exact: true }).fill("new-password-123");
  await page.getByLabel("Confirm new password", { exact: true }).fill("different-password");
  await page.getByRole("button", { name: "Change password", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("The new passwords do not match.");
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("zh-CN");
  await expect(page.getByRole("alert")).toHaveText("两次输入的新密码不一致。");
  await expect(page.getByLabel("当前密码", { exact: true })).toHaveValue("existing-password");
  await page.getByRole("button", { name: "我的任务", exact: true }).click();
  await page.getByRole("combobox", { name: "任务状态", exact: true }).selectOption("succeeded");
  await page.getByLabel("任务编号", { exact: true }).fill("job-filter");
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(page.getByRole("heading", { name: "My job history" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Job status", exact: true })).toHaveValue("succeeded");
  await expect(page.getByLabel("Job ID", { exact: true })).toHaveValue("job-filter");
  await expect(page.getByRole("cell", { name: "Buck Diode Rectified Unidirectional", exact: true })).toBeVisible();
});

for (const storage of ["invalid", "disabled"] as const) {
  test(`language falls back to Chinese with ${storage} preference storage`, async ({ page }) => {
    await page.addInitScript((mode) => {
      if (mode === "invalid") localStorage.setItem("pe-claw-language-v1", "unsupported-locale");
      else Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Storage unavailable", "SecurityError"); } });
    }, storage);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "登录设计工作区" })).toBeVisible();
    await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
    await expect(page.getByRole("heading", { name: "Sign in to the design workspace" })).toBeVisible();
  });
}

test("language preference synchronizes between open tabs", async ({ page, context }) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(other.getByRole("heading", { name: "Sign in to the design workspace" })).toBeVisible();
  await other.getByLabel("语言 / Language", { exact: true }).selectOption("zh-CN");
  await expect(page.getByRole("heading", { name: "登录设计工作区" })).toBeVisible();
});

test("light and dark appearance persists without changing workspace state", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const authField = page.locator(".auth-form input").first();
  const authLink = page.locator(".auth-alternative button");
  await authField.focus();
  await expect(authField).toHaveCSS("border-top-color", "rgb(0, 107, 134)");
  await expect(authLink).toHaveCSS("color", "rgb(0, 107, 134)");
  await expect(page.locator(".auth-submit")).toHaveCSS("background-image", /^linear-gradient\(/);
  await expect.poll(() => page.locator(".language-switcher option").first().evaluate((option) => {
    const style = getComputedStyle(option);
    return `${style.color}|${style.backgroundColor}`;
  })).toBe("rgb(32, 58, 86)|rgb(255, 255, 255)");
  await expect(page.getByRole("button", { name: "切换到夜间模式", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "切换到夜间模式", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await authField.focus();
  await expect(authField).toHaveCSS("border-top-color", "rgb(118, 223, 248)");
  await expect(authLink).toHaveCSS("color", "rgb(118, 223, 248)");
  await expect.poll(() => page.locator(".language-switcher option").first().evaluate((option) => {
    const style = getComputedStyle(option);
    return `${style.color}|${style.backgroundColor}`;
  })).toBe("rgb(211, 232, 250)|rgb(14, 29, 52)");
  await expect(page.getByRole("button", { name: "切换到白天模式", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("pe-claw-theme-v1"))).toBe("dark");

  await page.getByLabel("语言 / Language", { exact: true }).selectOption("en");
  await expect(page.getByRole("button", { name: "Switch to light mode", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { name: "Sign in to the design workspace" })).toBeVisible();
  await page.getByRole("button", { name: "Switch to light mode", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("appearance preference synchronizes between open tabs", async ({ page, context }) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  await page.getByRole("button", { name: "切换到夜间模式", exact: true }).click();
  await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
  await other.getByRole("button", { name: "切换到白天模式", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

for (const locale of ["zh-CN", "en"] as const) {
  test(`mobile layout fits the ${locale} interface`, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByLabel("语言 / Language", { exact: true }).selectOption(locale);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await setup(page);
    await page.reload();
    await page.getByRole("button").filter({ has: page.getByRole("heading", { name: "DC-DC", exact: true }) }).click();
    await page.getByRole("button").filter({ has: page.getByRole("heading", { name: locale === "en" ? "Buck Diode Rectified Unidirectional" : "Buck 单向二极管整流", exact: true }) }).click();
    await expect(page.getByRole("button", { name: locale === "en" ? "Review design" : "检查并确认设计", exact: true })).toBeVisible();
    await expect(page.getByLabel("语言 / Language", { exact: true })).toBeVisible();
    await page.getByLabel("语言 / Language", { exact: true }).selectOption(locale === "en" ? "zh-CN" : "en");
    await expect(page.getByRole("heading", { name: locale === "en" ? "Buck 单向二极管整流" : "Buck Diode Rectified Unidirectional", exact: true })).toBeVisible();
    await page.getByLabel("语言 / Language", { exact: true }).selectOption(locale);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`workspace-${locale}-mobile.png`), fullPage: true });
  });
}
