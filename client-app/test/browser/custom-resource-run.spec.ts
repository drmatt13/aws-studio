import type { CustomResourceRunRequest } from "../../shared/custom-resources";
import type { DevelopmentLogEvent } from "../../shared/development-logs";
import { logEvent, logPage } from "../support/development-logs";
import { assertAccessible, expect, test } from "./support/test";
import { installLocalRuntime, localRuntimeView } from "./support/local-runtime";

for (const width of [1440, 390]) test(`Custom Resource batch testing uses the ready Development map at ${width}px`, async ({ page, studio }, testInfo) => {
  await page.setViewportSize({ width, height: 900 });
  const runtime = installLocalRuntime(studio);
  const button = page.getByRole("button", { name: "Run Custom Resources", exact: true });
  const dialog = page.getByRole("dialog", { name: "Run Custom Resources", exact: true });
  const source = page.getByRole("group", { name: "Source environment", exact: true });
  const create = dialog.getByRole("button", { name: "Create", exact: true });
  const modify = dialog.getByRole("button", { name: "Modify", exact: true });
  const remove = dialog.getByRole("button", { name: "Delete", exact: true });
  const list = dialog.getByRole("list", { name: "Custom Resource test order" });
  const targets = ["lambda:fixture-1", "lambda:fixture-0"];
  const hover = page.getByRole("dialog", { name: "Test Fixture handler 0 locally" });
  const updateTargets = (custom: boolean, revision: string, local = true) => {
    const model = studio.response.snapshot.models.dev;
    const targets = model.targets.map((target, index) => index < 3 ? { ...target,
      role: custom ? "customResource" : "http", lanes: { ...target.lanes, local: local && index !== 2 },
    } : target);
    Object.assign(model, { targets });
    Object.assign(studio.response.snapshot, { revision });
    return studio.emit("snapshot", { revision, external: [] });
  };
  let finish!: () => void;
  const resume = new Promise<void>(resolve => { finish = resolve; });
  studio.reply("POST", "/api/custom-resources/run", async route => {
    const request = route.request().postDataJSON() as CustomResourceRunRequest;
    if (request.operation === "modify") await resume;
    if (request.operation === "delete") return route.fulfill({ status: 409, json: { error: "The runner needs a restart." } });
    return route.fulfill({ json: { operation: request.operation, operationId: "batch-fixture",
      results: request.targets!.map(target => ({ target,
        status: target === "lambda:fixture-1" && request.operation === "modify" ? "failed" : "succeeded",
      })),
    } });
  });

  runtime.set(localRuntimeView("ready"));
  await studio.goto();
  await expect(page.locator("[data-ui=compose-preview]")).toHaveAttribute("data-scene", "running");
  await expect(button).toHaveCount(0);
  await updateTargets(true, "custom-resource-revision");
  await expect(button).toBeVisible();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(create).toBeFocused();
  await expect(dialog).toContainText("2 local functions");
  const bounds = await dialog.boundingBox();
  const triggerBounds = await button.boundingBox();
  expect(bounds).toBeTruthy();
  expect(triggerBounds).toBeTruthy();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
  expect(bounds!.y + bounds!.height).toBeLessThan(triggerBounds!.y);
  await assertAccessible(page);
  const rows = list.getByRole("listitem");
  await expect(rows).toHaveText(["Fixture handler 0", "Fixture handler 1", "Fixture handler 2Not enabled locally"]);
  await expect(list.locator('[data-entity-icon][src*="lambda"]')).toHaveCount(3);
  await expect(list.locator('[data-entity-badge="customResource"]')).toHaveCount(3);
  if (width === 1440) {
    await rows.first().locator('[data-ui="custom-resource-drag-handle"]').dragTo(rows.nth(1));
  } else {
    const move = list.getByRole("button", { name: "Move Fixture handler 0 down" });
    await move.focus();
    await page.keyboard.press("Enter");
    await expect(move).toBeFocused();
  }
  await expect(rows).toHaveText(["Fixture handler 1", "Fixture handler 0", "Fixture handler 2Not enabled locally"]);
  await modify.click();
  try {
    await expect(dialog).toContainText("Running modify test…");
    await expect(remove).toHaveAttribute("aria-disabled", "true");
  } finally { finish(); }
  await expect(dialog).toContainText("Modify results");
  await expect(dialog.getByText("Succeeded", { exact: true })).toHaveCount(1);
  await expect(dialog.getByText("Failed", { exact: true })).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath("custom-resource-results.png") });
  await create.click();
  await expect(dialog.getByText("Succeeded", { exact: true })).toHaveCount(2);
  await remove.click();
  await expect(dialog.getByRole("alert")).toContainText("The runner needs a restart.");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
  if (width === 1440) {
    const point = await page.evaluate(() => {
      const landscape = (window as unknown as { __studioLandscape: {
        screenOf(id: string): { building: { x: number; y: number }; card?: { x: number; y: number } };
      } }).__studioLandscape;
      const resource = landscape.screenOf("lambda:fixture-0");
      const { x, y } = resource.card ?? resource.building;
      const canvas = document.querySelector("canvas")!.getBoundingClientRect();
      return { x: x + canvas.left, y: y + canvas.top };
    });
    await page.mouse.move(point.x, point.y);
    await expect(hover).toBeVisible();
    await hover.getByRole("button", { name: "Create", exact: true }).click();
    await expect(hover).toContainText("Succeeded");
    await expect(hover.getByRole("region", { name: "Logs from Fixture handler 0" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(hover).toHaveCount(0);
    const entity = page.locator('button[data-hover-id="lambda:fixture-0"]');
    await entity.focus();
    await expect(hover).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(hover.getByRole("button", { name: "Create", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(entity).toBeFocused();
  }
  await source.getByRole("button", { name: "Production", exact: true }).click();
  await expect(button).toHaveCount(0);
  await source.getByRole("button", { name: "Development", exact: true }).click();
  await expect(button).toBeVisible();
  await button.click();
  await expect(rows).toHaveText(["Fixture handler 1", "Fixture handler 0", "Fixture handler 2Not enabled locally"]);
  await runtime.publish(localRuntimeView());
  await expect(button).toHaveCount(0);
  await updateTargets(true, "custom-resources-disabled", false);
  await runtime.publish(localRuntimeView("ready"));
  await button.click();
  await expect(dialog).toContainText("No Custom Resources are enabled locally.");
  await expect(list.getByText("Not enabled locally")).toHaveCount(3);
  await expect(create).toHaveAttribute("aria-disabled", "true");
  expect(studio.requests.filter(request => request.path === "/api/custom-resources/run").map(request => request.body)).toEqual([
    { mode: "dev", operation: "modify", revision: "custom-resource-revision", targets },
    { mode: "dev", operation: "create", revision: "custom-resource-revision", targets },
    { mode: "dev", operation: "delete", revision: "custom-resource-revision", targets },
    ...(width === 1440 ? [{ mode: "dev", operation: "create", revision: "custom-resource-revision", targets: ["lambda:fixture-0"] }] : []),
  ]);
});

test("a run-once function starts on one click and stays out of lifecycle tests", async ({ page, studio }, testInfo) => {
  const runtime = installLocalRuntime(studio);
  const model = studio.response.snapshot.models.dev;
  Object.assign(model, { targets: model.targets.map((target, index) => index < 3 ? { ...target, role: "customResource",
    ...(index ? { trigger: "manual" } : {}), lanes: { ...target.lanes, local: index !== 2 } } : target) });
  let finish!: () => void;
  const resume = new Promise<void>(resolve => { finish = resolve; });
  studio.reply("POST", "/api/custom-resources/run", async route => {
    const request = route.request().postDataJSON() as CustomResourceRunRequest;
    if (request.operation === "invoke") await resume;
    return route.fulfill({ json: { operation: request.operation, operationId: "run",
      results: (request.targets ?? ["lambda:fixture-0"]).map(target => ({ target, status: "succeeded" })) } });
  });
  runtime.set(localRuntimeView("ready"));
  await studio.goto();
  await page.getByRole("button", { name: "Run Custom Resources", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Run Custom Resources", exact: true });
  await expect(dialog).toContainText("1 local function in the order below");
  await expect(dialog.getByRole("list", { name: "Custom Resource test order" }).getByRole("listitem")).toHaveText(["Fixture handler 0"]);
  const once = dialog.getByRole("region", { name: "Run once" });
  const run = once.getByRole("button", { name: "Run Fixture handler 1", exact: true });
  await expect(once.getByRole("button", { name: "Run Fixture handler 2", exact: true })).toHaveAttribute("aria-disabled", "true");
  await assertAccessible(page);

  // One click runs it; the second click of a double click must not start another.
  await run.dblclick();
  try {
    await expect(once).toContainText("Running…");
    await expect(dialog.getByRole("button", { name: "Delete", exact: true })).toHaveAttribute("aria-disabled", "true");
    await expect(run).toHaveAttribute("aria-busy", "true");
    await page.screenshot({ path: testInfo.outputPath("run-once-running.png") });
  } finally { finish(); }
  await expect(once).toContainText("Succeeded");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).toContainText("Delete results");
  const revision = studio.response.snapshot.revision;
  expect(studio.requests.filter(request => request.path === "/api/custom-resources/run").map(request => request.body)).toEqual([
    { mode: "dev", operation: "invoke", revision, targets: ["lambda:fixture-1"] },
    { mode: "dev", operation: "delete", revision },
  ]);
});

for (const outcome of ["succeeded", "failed"] as const) test(`a run started from the hover card shows its logs below as it works, then ${outcome}`, async ({ page, studio }, testInfo) => {
  // A short window makes the logs outgrow the room below the pointer.
  if (outcome === "failed") await page.setViewportSize({ width: 1440, height: 760 });
  const runtime = installLocalRuntime(studio);
  const ref = "lambda:fixture-1";
  const model = studio.response.snapshot.models.dev;
  Object.assign(model, { targets: model.targets.map(target => target.ref === ref
    ? { ...target, role: "customResource", trigger: "manual", lanes: { ...target.lanes, local: true } } : target) });
  const record = (sequence: number, traceId: string, overrides: Partial<DevelopmentLogEvent>) => logEvent(sequence, {
    resource: { id: ref, kind: "lambda" }, level: "info", outcome: undefined, message: undefined, details: undefined, omissions: [],
    correlation: { traceId, invocationId: `invocation-${traceId}` }, ...overrides });
  const line = (sequence: number, message: string, traceId = "run") => record(sequence, traceId, { kind: "lambda.output", stream: "stdout", message: `${message}\n` });
  let events = [record(1, "before", { kind: "lambda.invocation.started" }), line(2, "Output of an older run", "before"),
    record(3, "before", { kind: "lambda.invocation.completed", outcome: "succeeded", durationMs: 12 })];
  studio.reply("GET", "/api/development-logs/entries", (route, url) =>
    route.fulfill({ json: logPage(events.slice(-Number(url.searchParams.get("limit")))) }));
  let finish!: () => void;
  const resume = new Promise<void>(resolve => { finish = resolve; });
  studio.reply("POST", "/api/custom-resources/run", async route => {
    events = [...events, record(4, "run", { kind: "lambda.invocation.started" }), line(5, "Seeding the workspace {")];
    await resume;
    return route.fulfill({ json: { operation: "invoke", operationId: "run", results: [{ target: ref, status: outcome }] } });
  });
  runtime.set(localRuntimeView("ready"));
  await studio.goto();
  await expect(page.locator("[data-ui=compose-preview]")).toHaveAttribute("data-scene", "running");
  const point = await page.evaluate(id => {
    const landscape = (window as unknown as { __studioLandscape: {
      screenOf(id: string): { building: { x: number; y: number }; card?: { x: number; y: number } };
    } }).__studioLandscape;
    const { building, card } = landscape.screenOf(id);
    const canvas = document.querySelector("canvas")!.getBoundingClientRect();
    return { x: (card ?? building).x + canvas.left, y: (card ?? building).y + canvas.top };
  }, ref);
  await page.mouse.move(point.x, point.y);
  const hover = page.getByRole("dialog", { name: "Run Fixture handler 1 locally" });
  await expect(hover).toBeVisible();
  const logs = hover.getByRole("region", { name: "Logs from Fixture handler 1" });
  await expect(logs).toHaveCount(0);
  const run = hover.getByRole("button", { name: "Run Fixture handler 1", exact: true });
  const opened = (await hover.boundingBox())!, pressed = (await run.boundingBox())!;
  await run.click();

  await expect(hover.getByRole("status").first()).toHaveText("Running…");
  try { await expect(logs).toHaveText("Seeding the workspace {"); }
  finally {
    events = [...events, ...Array.from({ length: 40 }, (_, index) => line(6 + index, `  person ${index + 1}`)), line(46, "}"),
      outcome === "succeeded" ? record(47, "run", { kind: "lambda.invocation.completed", outcome, durationMs: 9472, details: { result: null } })
        : record(47, "run", { kind: "lambda.invocation.failed", level: "error", outcome, durationMs: 9472,
          details: { error: { name: "Error", message: "Pool is missing", stack: "Error: Pool is missing\n    at lambdaHandler (index.ts:9:11)" } } })];
    finish();
  }
  await expect(hover.getByRole("status").first()).toHaveText(outcome === "succeeded" ? "Succeeded" : "Failed");
  await expect(logs).toContainText("person 40");
  await expect(logs).not.toContainText("older run");
  if (outcome === "failed") await expect(logs).toContainText("Error: Pool is missing");
  await expect(hover).toContainText("Took 9.472 s");
  // The newest line is in view, and the card grew without leaving the pointer or the window.
  expect(await logs.evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight)).toBeLessThan(2);
  const bounds = (await hover.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  if (outcome === "failed") expect(bounds.y).toBeLessThan(opened.y);
  const pointer = pressed.y + pressed.height / 2;
  expect(pointer).toBeGreaterThan(bounds.y);
  expect(pointer).toBeLessThan(bounds.y + bounds.height);
  await assertAccessible(page);
  await page.screenshot({ path: testInfo.outputPath(`run-logs-${outcome}.png`) });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await hover.getByRole("button", { name: "Copy logs from Fixture handler 1" }).click();
  await expect(hover).toContainText("Copied");
  // Windows returns clipboard text with its own line endings.
  expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n")).toMatch(/^Seeding the workspace \{\n {2}person 1\n/);

  // The logs stay with the result when the card closes and opens again.
  await page.keyboard.press("Escape");
  await expect(hover).toHaveCount(0);
  await page.mouse.move(4, 4);
  await page.mouse.move(point.x, point.y);
  await expect(logs).toContainText("person 40");
});
