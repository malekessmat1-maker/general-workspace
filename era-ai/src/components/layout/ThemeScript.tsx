/** Sets data-theme before first paint so there is no light/dark flash. */
// The navy theme is the only theme for now (the old light/dark pair is saved in theme-backups/).
const script = `(function(){document.documentElement.dataset.theme='dark'})()`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
