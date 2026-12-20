import { chromium, expect } from "@playwright/test";
const url = "https://dist-six-rose-83.vercel.app/";
const context = await chromium.launchPersistentContext("", {
  channel: "chrome",
  headless: true,
});
try {
  const page = context.pages()[0];
  const res = await page.goto(url);
  console.log(res.status(), page.url());
  await expect(
    page.getByRole("heading", { name: "Set up your dairy" }),
  ).toBeVisible();
  const manifest = await page.evaluate(
    async () => await (await fetch("/manifest.webmanifest")).json(),
  );
  console.log(manifest.name, manifest.display);
  await expect
    .poll(
      () =>
        page.evaluate(
          async () =>
            (await navigator.serviceWorker.getRegistration())?.active?.state,
        ),
      { timeout: 90000 },
    )
    .toEqual("activated");
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Set up your dairy" }),
  ).toBeVisible();
  console.log("Offline reload verified", await page.title());
} finally {
  await context.close();
}

