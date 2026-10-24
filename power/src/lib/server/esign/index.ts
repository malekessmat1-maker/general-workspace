import "server-only";
import type { ESignProvider } from "./types";
import { createDropboxSignProvider, dropboxSignConfigured } from "./dropboxsign";
import { createDemoESignProvider } from "./demo";

export function getESignProvider(): ESignProvider {
  if (dropboxSignConfigured()) return createDropboxSignProvider();
  return createDemoESignProvider();
}
