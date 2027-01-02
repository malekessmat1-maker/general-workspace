import { expect, type Page } from "@playwright/test";

/** Checkout requires an email (client code is sent there) and the Terms checkbox. */
export async function fillCheckout(page: Page, email = "buyer@example.com") {
  await page.locator("#checkout-email").fill(email);
  await page.locator("#checkout-terms").check();
}

export { expect };
