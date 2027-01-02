// Stand-in for @vercel/blob on Cloudflare (files live in R2 there; BLOB_READ_WRITE_TOKEN is never set).
import { unavailable } from "./unavailable";

const no = (): never => unavailable("Vercel Blob");
export const put = no;
export const get = no;
export const head = no;
export const del = no;
export const list = no;
export const copy = no;
