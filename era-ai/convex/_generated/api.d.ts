/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as auth from "../auth.js";
import type * as crons from "../crons.js";
import type * as entitlements from "../entitlements.js";
import type * as gateway from "../gateway.js";
import type * as http from "../http.js";
import type * as lib_billing from "../lib/billing.js";
import type * as lib_claude from "../lib/claude.js";
import type * as lib_entitlement from "../lib/entitlement.js";
import type * as lib_util from "../lib/util.js";
import type * as mailer from "../mailer.js";
import type * as migrate_import from "../migrate/import.js";
import type * as migrate_smoke from "../migrate/smoke.js";
import type * as migrate_staging from "../migrate/staging.js";
import type * as premiumSweep from "../premiumSweep.js";
import type * as rpc_assistant from "../rpc/assistant.js";
import type * as rpc_billing from "../rpc/billing.js";
import type * as rpc_claude from "../rpc/claude.js";
import type * as rpc_epoch from "../rpc/epoch.js";
import type * as rpc_kashier from "../rpc/kashier.js";
import type * as rpc_legacy from "../rpc/legacy.js";
import type * as rpc_mail from "../rpc/mail.js";
import type * as rpc_premium from "../rpc/premium.js";
import type * as rpc_removal from "../rpc/removal.js";
import type * as rpc_review from "../rpc/review.js";
import type * as rpc_social from "../rpc/social.js";
import type * as rpc_status from "../rpc/status.js";
import type * as rpc_teams from "../rpc/teams.js";
import type * as socialDue from "../socialDue.js";
import type * as statusProbe from "../statusProbe.js";
import type * as webhooks_node from "../webhooks/node.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  auth: typeof auth;
  crons: typeof crons;
  entitlements: typeof entitlements;
  gateway: typeof gateway;
  http: typeof http;
  "lib/billing": typeof lib_billing;
  "lib/claude": typeof lib_claude;
  "lib/entitlement": typeof lib_entitlement;
  "lib/util": typeof lib_util;
  mailer: typeof mailer;
  "migrate/import": typeof migrate_import;
  "migrate/smoke": typeof migrate_smoke;
  "migrate/staging": typeof migrate_staging;
  premiumSweep: typeof premiumSweep;
  "rpc/assistant": typeof rpc_assistant;
  "rpc/billing": typeof rpc_billing;
  "rpc/claude": typeof rpc_claude;
  "rpc/epoch": typeof rpc_epoch;
  "rpc/kashier": typeof rpc_kashier;
  "rpc/legacy": typeof rpc_legacy;
  "rpc/mail": typeof rpc_mail;
  "rpc/premium": typeof rpc_premium;
  "rpc/removal": typeof rpc_removal;
  "rpc/review": typeof rpc_review;
  "rpc/social": typeof rpc_social;
  "rpc/status": typeof rpc_status;
  "rpc/teams": typeof rpc_teams;
  socialDue: typeof socialDue;
  statusProbe: typeof statusProbe;
  "webhooks/node": typeof webhooks_node;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
