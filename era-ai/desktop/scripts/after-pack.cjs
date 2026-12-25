/**
 * electron-builder afterPack hook. Windows builds skip electron-builder's own exe editing (it needs Wine on a Mac or
 * Linux build machine), so this sets Era's icon and name on "Era AI.exe" with resedit, which is plain JavaScript and
 * works on every OS.
 */
const fs = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "win32") return;
  const { NtExecutable, NtExecutableResource, Data, Resource } = await import("resedit");
  const exe = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const version = context.packager.appInfo.version;
  const pe = NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const res = NtExecutableResource.from(pe);
  const ico = Data.IconFile.from(fs.readFileSync(path.join(__dirname, "..", "build", "icon.ico")));
  const groups = Resource.IconGroupEntry.fromEntries(res.entries);
  const groupId = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  Resource.IconGroupEntry.replaceIconsForResource(res.entries, groupId, lang, ico.icons.map((i) => i.data));
  const [vi] = Resource.VersionInfo.fromEntries(res.entries);
  if (vi) {
    const parts = version.split(".").map((n) => Number.parseInt(n, 10) || 0);
    while (parts.length < 4) parts.push(0);
    vi.setFileVersion(...parts);
    vi.setProductVersion(...parts);
    const strings = { ProductName: "Era AI", FileDescription: "Era AI", CompanyName: "Era AI", InternalName: "Era AI", OriginalFilename: "Era AI.exe", LegalCopyright: "Era AI", FileVersion: version, ProductVersion: version };
    for (const lang of vi.getAllLanguagesForStringValues()) vi.setStringValues(lang, strings);
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(pe);
  fs.writeFileSync(exe, Buffer.from(pe.generate()));
  console.log(`  • set Era's icon and name on ${path.basename(exe)}`);
};
