/** The file name a stored input gets inside a render job: numbered, keeping the stored file's own type. */
export function inputFileName(key: string, index: number): string {
  const ext = /\.(png|jpe?g|webp|mp4|mov|webm|mp3|m4a|wav)$/i.exec(key)?.[1]?.toLowerCase() ?? "png";
  return `generated-${index}.${ext}`;
}
