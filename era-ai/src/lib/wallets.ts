/**
 * Apple Pay and Google Pay through PayPal's JS SDK (browser only).
 * Docs: https://developer.paypal.com/docs/checkout/apm/apple-pay/ and …/google-pay/
 * Each wallet is offered only when PayPal says the account and this browser are eligible.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

const scripts = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  let p = scripts.get(src);
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.onload = () => resolve();
      el.onerror = () => {
        scripts.delete(src);
        el.remove();
        reject(new Error(`Couldn't load ${new URL(src).host}`));
      };
      document.head.appendChild(el);
    });
    scripts.set(src, p);
  }
  return p;
}

export type WalletItem = { label: string; amount: string; currency: string };
export type PayPalPublic = { clientId: string; env: "live" | "sandbox" };

/** Server calls the wallets use: create the order, then capture it once the wallet confirmed it. */
export type WalletServer = {
  createOrder: () => Promise<string>;
  capture: (orderId: string) => Promise<void>;
};

const w = () => window as any;

async function loadPayPal(cfg: PayPalPublic) {
  const q = new URLSearchParams({
    "client-id": cfg.clientId,
    components: "applepay,googlepay",
    currency: "USD",
    intent: "capture",
  });
  await loadScript(`https://www.paypal.com/sdk/js?${q}`);
  return w().paypal;
}

/* ---------------- Apple Pay ---------------- */

export type ApplePay = {
  pay: (item: WalletItem, server: WalletServer) => Promise<void>;
};

export async function setupApplePay(
  cfg: PayPalPublic,
): Promise<ApplePay | null> {
  // Apple Pay only exists in Safari (and other WebKit browsers on Apple devices).
  if (!w().ApplePaySession?.canMakePayments?.()) return null;
  await loadScript(
    "https://applepay.cdn-apple.com/jsapi/v1.1.0/apple-pay-sdk.js",
  );
  const paypal = await loadPayPal(cfg);
  if (!paypal?.Applepay) return null;
  const applepay = paypal.Applepay();
  const config = await applepay.config();
  if (!config?.isEligible) return null;

  return {
    // Must be called straight from a click: Safari only opens the sheet inside a user gesture.
    pay: (item, server) =>
      new Promise<void>((resolve, reject) => {
        const total = { label: item.label, type: "final", amount: item.amount };
        const ApplePaySession = w().ApplePaySession;
        const session = new ApplePaySession(4, {
          countryCode: config.countryCode,
          currencyCode: item.currency,
          merchantCapabilities: config.merchantCapabilities,
          supportedNetworks: config.supportedNetworks,
          requiredBillingContactFields: ["postalAddress", "name"],
          total,
        });
        // A failed attempt leaves Apple's sheet open so the buyer can retry; if they close it, show what went wrong.
        let lastError: Error | null = null;
        session.onvalidatemerchant = (event: any) => {
          applepay
            .validateMerchant({ validationUrl: event.validationURL })
            .then((r: any) =>
              session.completeMerchantValidation(r.merchantSession),
            )
            .catch(() => {
              session.abort();
              reject(
                new Error(
                  "Apple Pay couldn't start. Please try another way to pay.",
                ),
              );
            });
        };
        session.onpaymentmethodselected = () =>
          session.completePaymentMethodSelection({ newTotal: total });
        session.onpaymentauthorized = async (event: any) => {
          try {
            const orderId = await server.createOrder();
            await applepay.confirmOrder({
              orderId,
              token: event.payment.token,
              billingContact: event.payment.billingContact,
            });
            await server.capture(orderId);
            session.completePayment(ApplePaySession.STATUS_SUCCESS);
            resolve();
          } catch (err) {
            lastError =
              err instanceof Error
                ? err
                : new Error("The payment didn't go through.");
            session.completePayment(ApplePaySession.STATUS_FAILURE);
          }
        };
        session.oncancel = () => reject(lastError ?? new WalletCancelled());
        session.begin();
      }),
  };
}

/* ---------------- Google Pay ---------------- */

export type GooglePay = {
  button: (onClick: () => void) => HTMLElement;
  pay: (item: WalletItem, server: WalletServer) => Promise<void>;
};

export async function setupGooglePay(
  cfg: PayPalPublic,
): Promise<GooglePay | null> {
  await loadScript("https://pay.google.com/gp/p/js/pay.js");
  const paypal = await loadPayPal(cfg);
  if (!paypal?.Googlepay || !w().google?.payments?.api) return null;
  const googlepay = paypal.Googlepay();
  const config = await googlepay.config();
  if (!config?.isEligible) return null;

  // The payment-authorised callback is fixed when the client is made, so it reads the current attempt from here.
  let current: {
    server: WalletServer;
    captured: boolean;
    needsAction: string | null;
    lastError: Error | null;
  } | null = null;

  const client = new (w().google.payments.api.PaymentsClient)({
    environment: cfg.env === "live" ? "PRODUCTION" : "TEST",
    paymentDataCallbacks: {
      onPaymentAuthorized: async (paymentData: any) => {
        const attempt = current;
        if (!attempt)
          return {
            transactionState: "ERROR",
            error: {
              intent: "PAYMENT_AUTHORIZATION",
              reason: "OTHER_ERROR",
              message: "Please try again.",
            },
          };
        try {
          const orderId = await attempt.server.createOrder();
          const confirmed = await googlepay.confirmOrder({
            orderId,
            paymentMethodData: paymentData.paymentMethodData,
          });
          if (confirmed?.status === "PAYER_ACTION_REQUIRED") {
            // The bank wants extra verification (3-D Secure): it's shown after Google's sheet closes.
            attempt.needsAction = orderId;
            return { transactionState: "SUCCESS" };
          }
          if (confirmed?.status !== "APPROVED")
            throw new Error("Google Pay didn't approve the payment.");
          await attempt.server.capture(orderId);
          attempt.captured = true;
          return { transactionState: "SUCCESS" };
        } catch (err) {
          // Google keeps its sheet open so the buyer can retry or pick another card.
          attempt.lastError =
            err instanceof Error
              ? err
              : new Error("The payment didn't go through.");
          return {
            transactionState: "ERROR",
            error: {
              intent: "PAYMENT_AUTHORIZATION",
              reason: "PAYMENT_DATA_INVALID",
              message: attempt.lastError.message,
            },
          };
        }
      },
    },
  });

  const base = {
    apiVersion: config.apiVersion,
    apiVersionMinor: config.apiVersionMinor,
    allowedPaymentMethods: config.allowedPaymentMethods,
  };
  const ready = await client.isReadyToPay(base).catch(() => null);
  if (!ready?.result) return null;

  return {
    button: (onClick) =>
      client.createButton({
        onClick,
        allowedPaymentMethods: config.allowedPaymentMethods,
        buttonColor: "black",
        buttonType: "pay",
        buttonSizeMode: "fill",
        buttonRadius: 999,
      }),
    pay: async (item, server) => {
      const attempt = (current = {
        server,
        captured: false,
        needsAction: null as string | null,
        lastError: null as Error | null,
      });
      try {
        await client.loadPaymentData({
          ...base,
          merchantInfo: config.merchantInfo,
          transactionInfo: {
            countryCode: config.countryCode,
            currencyCode: item.currency,
            totalPriceStatus: "FINAL",
            totalPrice: item.amount,
            totalPriceLabel: "Total",
          },
          callbackIntents: ["PAYMENT_AUTHORIZATION"],
        });
      } catch (err: any) {
        // statusCode CANCELED = the buyer closed the sheet.
        if (err?.statusCode === "CANCELED")
          throw attempt.lastError ?? new WalletCancelled();
        throw new Error(
          "Google Pay couldn't finish. Please try another way to pay.",
        );
      } finally {
        if (current === attempt) current = null;
      }
      if (attempt.captured) return;
      if (!attempt.needsAction)
        throw new Error("The payment didn't go through.");
      await googlepay.initiatePayerAction({ orderId: attempt.needsAction });
      await server.capture(attempt.needsAction);
    },
  };
}

export class WalletCancelled extends Error {
  constructor() {
    super("Cancelled");
  }
}
