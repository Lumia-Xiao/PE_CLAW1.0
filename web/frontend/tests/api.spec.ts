import { expect, test } from "@playwright/test";

test("design submission recovers when the accepted response body loses its connection", async ({ page }) => {
  await page.goto("/");
  const recovered = await page.evaluate(async () => {
    const moduleUrl = "/src/api.ts";
    const { createDesignJob } = await import(moduleUrl);
    const bodies: string[] = [];
    window.fetch = async (_url, options) => {
      bodies.push(String(options?.body));
      if (bodies.length === 1) {
        return new Response(new ReadableStream({
          start(controller) { controller.error(new TypeError("Connection reset during response body")); },
        }), { status: 202 });
      }
      return Response.json({ job_id: "already-accepted-job", status: "running" }, { status: 202 });
    };
    const job = await createDesignJob("single_phase_diode_bridge_rectifier_dc_inductor_filter", { vac_rms: 230 });
    return { job, bodies };
  });
  expect(recovered.job).toMatchObject({ job_id: "already-accepted-job", status: "running" });
  expect(recovered.bodies).toHaveLength(2);
  expect(recovered.bodies[1]).toBe(recovered.bodies[0]);
});

test("HTTP validation, authentication, quota, queue and server errors are not automatically resubmitted", async ({ page }) => {
  await page.goto("/");
  const outcomes = await page.evaluate(async () => {
    const moduleUrl = "/src/api.ts";
    const { createDesignJob } = await import(moduleUrl);
    const outcomes = [];
    for (const status of [401, 403, 409, 422, 429, 500, 503]) {
      let calls = 0;
      window.fetch = async () => {
        calls++;
        return Response.json({ message: `Error ${status}` }, { status });
      };
      try { await createDesignJob("buck", { vin_min: 36 }); }
      catch (error) { outcomes.push({ status, calls, message: (error as Error).message }); }
    }
    return outcomes;
  });
  expect(outcomes).toEqual([401, 403, 409, 422, 429, 500, 503].map(status => ({
    status, calls: 1, message: `Error ${status}`,
  })));
});

test("invalid successful JSON is not treated as a transient connection loss", async ({ page }) => {
  await page.goto("/");
  const outcome = await page.evaluate(async () => {
    const moduleUrl = "/src/api.ts";
    const { createDesignJob } = await import(moduleUrl);
    let calls = 0;
    window.fetch = async () => { calls++; return new Response("invalid JSON", { status: 202 }); };
    try { await createDesignJob("buck", {}); }
    catch (error) { return { calls, name: (error as Error).name }; }
  });
  expect(outcome).toEqual({ calls: 1, name: "SyntaxError" });
});

for (const phase of ["headers", "body"]) {
  test(`request deadline during ${phase} reports timeout rather than service disconnected`, async ({ page }) => {
    await page.goto("/");
    const message = await page.evaluate(async phase => {
      const moduleUrl = "/src/api.ts";
      const { request } = await import(moduleUrl);
      window.fetch = async (_url, options) => {
        const signal = options!.signal!;
        if (phase === "headers") {
          return new Promise<Response>((_resolve, reject) => {
            signal.addEventListener("abort", () => reject(signal.reason), { once: true });
          });
        }
        return new Response(new ReadableStream({
          start(controller) {
            signal.addEventListener("abort", () => controller.error(signal.reason), { once: true });
          },
        }));
      };
      try { await request("/api/v1/design-jobs/test", {}, 50); }
      catch (error) { return (error as Error).message; }
    }, phase);
    expect(message).toBe("设计服务响应超时，请稍后重试。");
  });
}

test("caller cancellation remains an abort and other POST operations are not retried", async ({ page }) => {
  await page.goto("/");
  const outcome = await page.evaluate(async () => {
    const moduleUrl = "/src/api.ts";
    const { request } = await import(moduleUrl);
    const controller = new AbortController();
    let calls = 0;
    window.fetch = async () => { calls++; controller.abort(); throw controller.signal.reason; };
    let abortName = "";
    try { await request("/api/v1/design-jobs/test", { signal: controller.signal }); }
    catch (error) { abortName = (error as Error).name; }
    window.fetch = async () => { calls++; throw new TypeError("Network unavailable"); };
    try { await request("/api/v1/auth/password", { method: "POST" }); }
    catch { /* The caller displays this failure. */ }
    return { abortName, calls };
  });
  expect(outcome).toEqual({ abortName: "AbortError", calls: 2 });
});
