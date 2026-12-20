import { test, expect } from "@playwright/test";
test("production onboarding, manifest, offline checkout and reopening", async ({
  playwright,
}) => {
  const context = await playwright.chromium.launchPersistentContext("", {
    headless: true,
    timeout: 12000,
    channel: "chrome",
    baseURL: "http://127.0.0.1:4196",
  });
  let page = context.pages()[0];
  page.setDefaultTimeout(8000);
  page.on("console", (m) => console.log(m.text()));
  const errors: string[] = [];
  function watch() {
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on("dialog", async (d) => {
      console.log(d.message());
      await d.accept();
    });
  }
  watch();
  await page.addInitScript(() =>
    window.addEventListener("beforeinstallprompt", () =>
      Object.assign(window, { canInstall: true }),
    ),
  );
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fill = (name: string, v: string) =>
    page.locator('input[name="' + name + '"]').fill(v);
  console.log("navigating");
  await page.goto("/");
  await expect(page.getByText("Set up your dairy")).toBeVisible();
  console.log("loaded");
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const r = await navigator.serviceWorker.getRegistration();
          return [
            r?.active?.state,
            r?.installing?.state,
            r?.waiting?.state,
          ].join();
        }),
      { timeout: 8000 },
    )
    .toContain("activated");
  const cdp = await context.newCDPSession(page);
  const { errors: manifestErrors } = await cdp.send("Page.getAppManifest");
  expect(manifestErrors).toEqual([]);
  const manifest = await page.evaluate(
    async () => await (await fetch("/manifest.webmanifest")).json(),
  );
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons)
    expect(
      await page.evaluate(async (src) => {
        let i = new Image();
        i.src = src;
        await i.decode();
        return i.width + "x" + i.height;
      }, icon.src),
    ).toBe(icon.sizes);
  console.log("reload");
  await page.reload({ timeout: 9000 });
  expect(
    await page.evaluate(() => !!navigator.serviceWorker.controller),
  ).toBeTruthy();
  await page.waitForFunction(
    () => !!(window as Window & { canInstall?: boolean }).canInstall,
    null,
    { timeout: 9000 },
  );
  console.log("Install prompt available");
  await page.screenshot({ path: "test-results/setup.png" });
  await fill("shop", "Valley Dairy");
  await fill("owner", "Anu");
  await fill("mobile", "9876543210");
  await click("Continue");
  for (const [n, v] of ["80", "60", "100"].entries()) await fill(String(n), v);
  const pin = String(Math.floor(100000 + Math.random() * 899999));
  await fill("pin", pin);
  await fill("repeat", pin);
  await click("Create empty shop");
  await expect(page.getByPlaceholder("Enter serial number")).toBeVisible();
  await context.setOffline(true);
  console.log("reload");
  await page.reload({ timeout: 9000 });
  await fill("pin", pin);
  await click("Unlock");
  await click("Customers");
  await click("New customer");
  await fill("name", "Meera");
  await click("Save customer");
  await expect(page.getByText("Meera", { exact: true })).toBeVisible();
  await click("Quick Sale");
  await expect(page.getByText("Current bill")).toHaveCount(0);
  await page.getByPlaceholder("Enter serial number").fill("001");
  await click("1 L");
  for (const width of [360, 390, 430, 768, 1366, 1920]) {
    await page.setViewportSize({ width, height: width < 400 ? 540 : 825 });
    if (width === 390)
      await page.screenshot({
        path: "test-results/mobile.png",
        fullPage: true,
      });
    await expect(page.getByText("Current bill")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    expect(
      await page.locator(".pay button").evaluate((el) => {
        const r = el.getBoundingClientRect(),
          n = document.querySelector("nav")!.getBoundingClientRect();
        return (
          (!n.height || r.bottom <= n.top) && el.scrollWidth <= el.clientWidth
        );
      }),
    ).toBeTruthy();
  }
  await page.getByPlaceholder("Enter serial number").fill("001");
  await page.screenshot({ path: "test-results/sale.png" });
  await click("Save sale · ₹80.00 on credit");
  await expect(page.getByText("Sale saved")).toBeVisible();
  await click("Payments");
  await page.getByPlaceholder("Enter serial number").fill("01");
  await page.getByLabel("Received (₹)").fill("30");
  await click("Record payment · ₹30.00");
  await expect(page.getByText("Receipt saved")).toBeVisible();
  await page.close();
  page = await context.newPage();
  watch();
  console.log("navigating");
  await page.goto("/");
  await fill("pin", pin);
  await click("Unlock");
  await page.getByPlaceholder("Enter serial number").fill("1");
  await expect(page.getByText(/Meera · ₹50.00 due/)).toBeVisible();
  for (const name of [
    "Home",
    "Register",
    "Customers",
    "Money due",
    "Monthly bills",
    "Prices",
    "Reports",
    "Past customers",
    "Settings",
  ]) {
    if (!["Home", "Register", "Customers"].includes(name)) await click("More");
    await click(name);
    await expect(page.locator(".heading h2")).toHaveText(name);
    await page.setViewportSize({ width: 360, height: 680 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    ).toBeTruthy();
    await page.setViewportSize({ width: 1366, height: 768 });
  }
  await page.getByText("Backup and files").click();
  const download = page.waitForEvent("download");
  await click("Export backup");
  const file = await (await download).path();
  await expect(page.getByText("Backup exported")).toBeVisible();
  await click("Customers");
  await click("Meera");
  await page.getByText("View statement").click();
  const pdf = page.waitForEvent("download");
  await click("Download PDF");
  expect((await pdf).suggestedFilename()).toContain(".pdf");
  await page.getByText("Manage customer").click();
  await click("Archive");
  await expect(page.getByText("No matching records")).toBeVisible();
  await click("New customer");
  await fill("name", "Rahul");
  await click("Save customer");
  await expect(
    page.getByRole("row").filter({ hasText: "Rahul" }),
  ).toContainText("Settled");
  await click("More");
  await click("Settings");
  await page.getByText("Backup and files").click();
  await page.locator('input[accept=".json"]').setInputFiles(file);
  await expect(page.getByText("Restored")).toBeVisible();
  await page.getByPlaceholder("Enter serial number").fill("1");
  await expect(page.getByText(/Meera · ₹50.00 due/)).toBeVisible();
  await click("Walk-in");
  await click("Rupees");
  await click("₹100");
  await click("Save sale · ₹100.00");
  await expect(page.getByText("Sale saved")).toBeVisible();
  await click("Register");
  await click("Monthly");
  await expect(page.locator("tbody tr").first()).toContainText("Meera");
  await click("Transactions");
  await expect(page.getByText("Walk-in", { exact: true })).toBeVisible();
  await context.close();
  expect(errors).toEqual([]);
});
import { preview } from "vite";
let server: Awaited<ReturnType<typeof preview>>;
test.beforeAll(async () => {
  server = await preview({
    preview: { host: "127.0.0.1", port: 4196, strictPort: true },
  });
});
test.afterAll(() => {
  server.httpServer.closeAllConnections();
  server.httpServer.close();
});
test("temporary standalone installation and relaunch", async ({
  playwright,
}) => {
  const context = await playwright.chromium.launchPersistentContext("", {
    viewport: null,
    headless: true,
    channel: "chrome",
  });
  const page = context.pages()[0],
    manifestId = "http://127.0.0.1:4196/";
  await page.goto(manifestId);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const session = await context.newCDPSession(page);
  try {
    await session.send("PWA.install", {
      manifestId,
      installUrlOrBundleUrl: manifestId,
    });
    await session.send("PWA.changeAppUserSettings", {
      manifestId,
      displayMode: "standalone",
    });
    try {
      for (const offline of [false, true]) {
        await context.setOffline(offline);
        const launched = context.waitForEvent("page", { timeout: 9000 });
        console.log(await session.send("PWA.launch", { manifestId }));
        const app = await launched;
        await expect(app.getByText("Set up your dairy")).toBeVisible();
        await expect
          .poll(() =>
            app.evaluate(
              () => matchMedia("(display-mode: standalone)").matches,
            ),
          )
          .toBe(true);
        await app.close();
      }
    } finally {
      await session.send("PWA.uninstall", { manifestId });
    }
  } finally {
    await context.close();
  }
});

test("Back navigation, retained searches and compact layouts", async ({
  page,
}) => {
  page.setDefaultTimeout(15000);
  await page.goto(
    process.env.CHECK_LIVE_UI === "yes"
      ? "https://dist-six-rose-83.vercel.app/"
      : "http://127.0.0.1:4196/",
  );
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const heading = (name: string) =>
    expect(page.locator(".heading h2")).toHaveText(name);
  const fill = (name: string, v: string) =>
    page.locator('input[name="' + name + '"]').fill(v);
  await fill("shop", "Valley Dairy");
  await fill("owner", "Anu");
  await fill("mobile", "9876543210");
  await click("Continue");
  for (const [n, v] of ["80", "60", "100"].entries()) await fill(String(n), v);
  await fill("pin", "728364");
  await fill("repeat", "728364");
  await click("Create empty shop");
  await heading("Quick Sale");
  await click("Back");
  await heading("Home");
  await click("Customers");
  await click("New customer");
  await fill("name", "Meera");
  await click("Save customer");
  await heading("Customers");
  await page.getByPlaceholder("Search customers").fill("Mee");
  await click("Meera");
  await heading("Account");
  await click("Monthly bill");
  await heading("Statement");
  await click("Back");
  await heading("Account");
  await page.goBack();
  await heading("Customers");
  await expect(page.getByPlaceholder("Search customers")).toHaveValue("Mee");
  await page.goForward();
  await heading("Account");
  await page.getByText("Manage customer").click();
  await click("Edit");
  await click("Back");
  await heading("Account");
  await click("Quick Sale");
  await page.getByPlaceholder("Enter serial number").fill("001");
  await click("1 L");
  await click("Save sale · ₹80.00 on credit");
  await expect(page.getByText("Sale saved")).toBeVisible();
  await click("Payments");
  await page.getByPlaceholder("Enter serial number").fill("01");
  await page.getByLabel("Received (₹)").fill("30");
  await click("Record payment · ₹30.00");
  await expect(page.getByText("Receipt saved")).toBeVisible();
  await click("Register");
  await page.getByPlaceholder("Search register").fill("Mee");
  for (const width of [320, 360, 390, 768, 1366, 1920]) {
    await page.setViewportSize({ width, height: 850 });
    await heading("Register");
    const checkLayout = async () => {
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      for (const row of await page
        .locator(".register .row,.account-actions .row,.heading")
        .all()) {
        expect(
          await row.evaluate((el) => {
            const boxes = Array.from(el.children)
              .map((child) => child.getBoundingClientRect())
              .filter((r) => r.width > 0);
            return boxes.every((a, i) =>
              boxes
                .slice(i + 1)
                .every(
                  (b) =>
                    a.right <= b.left ||
                    a.bottom <= b.top ||
                    b.right <= a.left ||
                    b.bottom <= a.top,
                ),
            );
          }),
        ).toBeTruthy();
      }
    };
    await checkLayout();
    if (width <= 900) {
      const cards = page.locator(".phone-register");
      for (const tab of ["Daily", "Monthly", "Transactions"]) {
        await click(tab);
        await expect(cards).toBeVisible();
        await expect(cards.locator(".register-name").first()).toContainText(
          "#001 Meera",
        );
        if (tab !== "Transactions")
          await expect(cards.locator("dd")).toHaveText([
            "₹80.00",
            "₹30.00",
            "₹50.00 due",
          ]);
        expect(
          await page
            .locator(".register")
            .evaluate((el) =>
              [el, ...el.querySelectorAll("article,.amounts,dd")].every(
                (node) => node.scrollWidth <= node.clientWidth + 1,
              ),
            ),
        ).toBeTruthy();
      }
      await click("Daily");
      await cards.getByText("Details", { exact: true }).click();
      await expect(cards.locator(".entry-info")).toHaveCount(2);
      await cards.getByText("Details", { exact: true }).click();
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    if ([360, 1366].includes(width))
      await page.screenshot({
        path: "test-results/register-" + width + ".png",
      });
    await click("#001 Meera");
    await heading("Account");
    await page.getByText("Manage customer").click();
    await checkLayout();
    if ([360, 1366].includes(width))
      await page.screenshot({ path: "test-results/account-" + width + ".png" });
    await click("Back");
    await heading("Register");
    await expect(page.getByPlaceholder("Search register")).toHaveValue("Mee");
  }
  await click("More");
  for (const label of [
    "Reports",
    "Settings",
    "Prices",
    "Money due",
    "Past customers",
    "Monthly bills",
    "Payments",
    "Sync Centre",
  ]) {
    await page
      .locator(".menu")
      .getByRole("button", { name: label, exact: true })
      .click();
    await click("Back");
    await heading("More");
  }
});

test("remove a local archived ledger without affecting a reused serial", async ({
  page,
}) => {
  const url =
    process.env.CHECK_LIVE_UI === "yes"
      ? "https://dist-six-rose-83.vercel.app/"
      : "http://127.0.0.1:4196/";
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fill = (name: string, v: string) =>
    page.locator('input[name="' + name + '"]').fill(v);
  const pin = String(Math.floor(100000 + Math.random() * 899999));
  await page.goto(url);
  await fill("shop", "Isolated test dairy");
  await fill("owner", "Test");
  await fill("mobile", "9999999999");
  await click("Continue");
  for (const [n, v] of ["80", "60", "100"].entries()) await fill(String(n), v);
  await fill("pin", pin);
  await fill("repeat", pin);
  await click("Create empty shop");
  await click("Customers");
  await click("New customer");
  await fill("name", "Test Archived");
  await click("Save customer");
  await click("Test Archived");
  await page.getByText("Manage customer").click();
  page.once("dialog", (d) => d.accept());
  await click("Archive");
  await expect(page.getByRole("status")).toContainText("Archived");
  await click("New customer");
  await fill("name", "Test Replacement");
  await click("Save customer");
  await expect(page.getByText("Test Replacement")).toBeVisible();
  await click("More");
  await click("Past customers");
  await page.setViewportSize({ width: 360, height: 740 });
  await click("Delete Permanently");
  await expect(page.getByRole("dialog")).toContainText("Settled");
  await fill("passcode", pin);
  page.on("dialog", async (d) => {
    if (
      d.type() === "confirm" &&
      !d.message().startsWith("Permanently delete #001 Test Archived")
    )
      return d.dismiss();
    await d.accept();
  });
  await click("Continue to confirmation");
  await expect(page.getByRole("button", { name: "Unlock" })).toBeVisible();
  await fill("pin", pin);
  await click("Unlock");
  await click("Customers");
  await expect(
    page.getByRole("row").filter({ hasText: "Test Replacement" }),
  ).toContainText("#001");
  await click("More");
  await click("Past customers");
  await expect(page.getByText("No matching records")).toBeVisible();
});
