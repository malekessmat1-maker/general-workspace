// Stand-in for @vercel/blob/client on Cloudflare (the upload API never answers driver "blob" there).
import { unavailable } from "./unavailable";

const no = (): never => unavailable("Vercel Blob");
export const upload = no;
export const handleUpload = no;
export const generateClientTokenFromReadWriteToken = no;
export type HandleUploadBody = Record<string, unknown>;
