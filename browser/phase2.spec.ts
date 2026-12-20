import { test, expect, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const hosted = process.env.DAIRY_TEST_EMAIL;
const origin = hosted
  ? "https://dist-six-rose-83.vercel.app"
  : "http://127.0.0.1:4297";
for (const erase of hosted ? [false] : [true, false])
  test(
    erase
      ? "delete archived ledger across two devices"
      : "two owner devices, offline replay and private customer complaint",
    async ({ playwright }) => {
      test.setTimeout(hosted ? 260000 : 125000);
      const proc = hosted
        ? undefined
        : spawn(
            process.execPath,
            ["--import", "tsx", join(process.cwd(), "server/local.ts")],
            {
              env: { ...process.env, PORT: "4297", TEST_DB: "yes" },
              windowsHide: true,
            },
          );
      proc?.stderr.on("data", (v) => console.log(String(v).slice(0, 220)));
      const browser = await playwright.chromium.launch({
        channel: "chrome",
        headless: true,
      });
      try {
        await expect
          .poll(
            async () => {
              try {
                return (await fetch(origin)).status;
              } catch {
                return 0;
              }
            },
            { timeout: 22000 },
          )
          .toBe(200);
        const a = await browser.newPage(),
          b = await browser.newPage(),
          customer = await browser.newPage();
        const email = hosted || randomUUID() + "@example.test",
          password = process.env.DAIRY_TEST_PASSWORD || randomUUID(),
          pin = "876543";
        let cancelDelete = false;
        function controls(p: Page) {
          p.on("pageerror", (e) => console.log(e.message));
          p.on("dialog", async (d) => {
            if (cancelDelete && d.message().startsWith("Permanently delete")) {
              cancelDelete = false;
              await d.dismiss();
              return;
            }
            if (d.type() === "alert") console.log("ALERT", d.message());
            await d.accept(
              d.type() === "prompt"
                ? d.message().includes("Valid days")
                  ? "30"
                  : "Reviewed"
                : undefined,
            );
          });
          const click = (name: string) =>
            p
              .getByRole("button", { name, exact: true })
              .first()
              .click({ timeout: 40000 });
          const fill = (key: string, value: string) =>
            p
              .locator('input[name="' + key + '"]')
              .fill(value, { timeout: 16000 });
          const serial = () =>
            p
              .getByPlaceholder("Enter serial number")
              .fill("1", { timeout: 16000 });
          return { click, fill, serial };
        }
        const A = controls(a),
          B = controls(b),
          C = controls(customer);
        await a.addInitScript(() => {
          if (!sessionStorage.getItem("upgrade-test")) {
            localStorage.setItem("dairy.dev", "old-local-test");
            localStorage.setItem(
              "sb-vjlkfhwmguuhzdrjwuef-auth-token",
              "old-cloud-test",
            );
            sessionStorage.setItem("upgrade-test", "once");
          }
        });
        await a.goto(origin);
        await a.evaluate(async () => {
          await navigator.serviceWorker.ready;
        });
        for (const [k, v] of Object.entries({
          shop: "Cloud Dairy",
          owner: "Test",
          mobile: "9876543210",
        }))
          await A.fill(k, v);
        await A.click("Continue");
        for (const [k, v] of Object.entries({
          0: "80",
          1: "60",
          2: "100",
          pin,
          repeat: pin,
        }))
          await A.fill(k, v);
        await A.click("Create empty shop");
        await A.click("Customers");
        await A.click("New customer");
        await A.fill("name", "Meera");
        await A.click("Save customer");
        await A.click("More");
        await A.click("Sync Centre");
        if (!hosted) await A.click("Create account");
        await A.fill("email", email);
        await A.fill("password", password);
        await a
          .locator("form")
          .getByRole("button", { name: hosted ? "Sign in" : "Register" })
          .click();
        await expect(
          a.getByRole("button", { name: "Back up and connect" }),
        ).toBeVisible({ timeout: 20000 });
        expect(
          await a.evaluate(() =>
            Object.keys(localStorage).filter(
              (k) => k === "dairy.dev" || k.endsWith("-auth-token"),
            ),
          ),
        ).toEqual([]);
        expect(await a.evaluate(() => document.cookie.includes("dairy-"))).toBe(
          false,
        );
        expect(
          (await a.context().cookies()).some(
            (c) =>
              c.name.endsWith("-access") &&
              c.httpOnly &&
              c.sameSite === "Strict",
          ),
        ).toBe(true);
        await A.click("Back up and connect");
        await A.fill("pin", pin);
        await A.click("Unlock");
        await b.goto(origin);
        await B.click("Open cloud shop");
        await B.fill("email", email);
        await B.fill("password", password);
        await B.click("Sign in");
        await B.fill("pin", pin);
        await B.fill("confirm", pin);
        await B.click("Open shop");
        await A.serial();
        await A.click("2 L");
        const start = Date.now();
        await A.click("Save sale · ₹160.00 on credit");
        await expect(a.getByText("Sale saved")).toBeVisible();
        console.log("Sale click to confirmation ms", Date.now() - start);
        await B.serial();
        await expect(b.getByText(/Meera · ₹160.00 due/)).toBeVisible({
          timeout: 45000,
        });
        if (erase) {
          await A.click("Customers");
          await A.click("Meera");
        } else {
          await a.context().setOffline(true);
          for (let i = 0; i < 10; i++) {
            await A.serial();
            await A.click("1 L");
            await A.click("Save sale · ₹80.00 on credit");
            await expect(a.getByPlaceholder("Enter serial number")).toHaveValue(
              "",
            );
          }
          await A.click("Payments");
          for (let i = 0; i < 5; i++) {
            await A.serial();
            await expect(
              a.getByPlaceholder("Enter serial number"),
            ).toBeFocused();
            await a.getByLabel("Received (₹)").fill("10");
            await A.click("Record payment · ₹10.00");
            await expect(a.getByPlaceholder("Enter serial number")).toHaveValue(
              "",
            );
          }
          await a.reload();
          await A.fill("pin", pin);
          await A.click("Unlock");
          await A.serial();
          await expect(a.getByText(/Meera · ₹910.00 due/)).toBeVisible();
          await B.click("Payments");
          await B.serial();
          await b.getByLabel("Received (₹)").fill("50");
          await B.click("Record payment · ₹50.00");
          await expect(b.getByText("Receipt saved")).toBeVisible();
          await a.context().setOffline(false);
          await B.serial();
          for (const p of [a, b])
            await expect(p.getByText(/Meera · ₹860.00 due/)).toBeVisible({
              timeout: 25000,
            });
          await A.click("Customers");
          await A.click("Meera");
          await a.getByText("Private customer link").click();
          await A.click("Create link");
          const url = await a
            .locator("input[readonly]")
            .inputValue({ timeout: 40000 });
          await customer.goto(url);
          await expect(customer.getByText(/Meera/)).toBeVisible();
          expect(customer.url()).not.toContain("customer=");
          for (const width of [360, 390, 430, 768, 1366, 1920]) {
            await customer.setViewportSize({ width, height: 760 });
            expect(
              await customer.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
            ).toBeTruthy();
          }
          await C.click("Purchases");
          await customer
            .getByRole("button", { name: "Report an issue" })
            .last()
            .click();
          await customer.getByLabel("Actual quantity").fill("1000");
          await C.fill("description", "Only 1 litre");
          await C.click("Submit issue");
          await expect(customer.getByText(/CMP-/)).toBeVisible();
          await A.click("More");
          await A.click("Sync Centre");
          await A.click("Sync now");
          await A.click("Complaints");
          await a
            .locator("summary")
            .filter({ hasText: "Incorrect quantity" })
            .click({ timeout: 15000 });
          await A.click("Approve correction");
          await expect(a.getByText(/Meera.*Resolved/)).toBeVisible({
            timeout: 15000,
          });
          await C.click("Overview");
          await expect(
            customer.getByText("₹780.00 due", { exact: true }),
          ).toBeVisible();
          await A.click("Customers");
          await A.click("Meera");
          await a.getByText("Private customer link").click();
          await A.click("Revoke");
          await expect(
            a.getByRole("button", { name: "Create link" }),
          ).toBeVisible();
          await C.click("Payments");
          await expect(customer.getByText(/expired or revoked/)).toBeVisible();
        }
        if (erase) {
          await a.getByText("Manage customer").click();
          await expect(a.getByText("Delete Permanently")).toHaveCount(0);
          await A.click("Archive");
          await expect(a.getByRole("status")).toContainText("Archived");
          await A.click("More");
          await A.click("Past customers");
          await a.setViewportSize({ width: 360, height: 740 });
          await A.click("Delete Permanently");
          const dialog = a.getByRole("dialog");
          await expect(dialog).toContainText("₹160.00 due");
          const file = a.waitForEvent("download");
          await A.click("Download shop backup");
          expect((await file).suggestedFilename()).toContain("Before-deletion");
          await A.fill("passcode", "112233");
          await A.click("Continue to confirmation");
          await expect(dialog).toContainText("Incorrect passcode");
          await a.screenshot({ path: "test-results/delete-warning.png" });
          await A.click("Cancel");
          await expect(dialog).toBeHidden();
          await A.click("Delete Permanently");
          cancelDelete = true;
          await A.fill("passcode", pin);
          await A.click("Continue to confirmation");
          await expect.poll(() => cancelDelete).toBe(false);
          await expect(dialog).toBeVisible();
          await A.fill("passcode", pin);
          await A.click("Continue to confirmation");
          await expect(a.getByRole("button", { name: "Unlock" })).toBeVisible({
            timeout: 12000,
          });
          await expect(b.getByRole("button", { name: "Unlock" })).toBeVisible({
            timeout: 22000,
          });
          for (const [page, device] of [
            [a, A],
            [b, B],
          ] as const) {
            await device.fill("pin", pin);
            await device.click("Unlock");
            await device.click("More");
            await device.click("Past customers");
            await expect(page.getByText("No matching records")).toBeVisible();
          }
        }
      } finally {
        await browser.close();
        proc?.kill();
      }
    },
  );
