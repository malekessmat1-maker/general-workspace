/**
 * Sets data-theme before first paint so there is no light/dark flash. Ivory
 * (light) is the brand default; a stored choice from the toggle wins.
 */
const script = `(function(){try{var t=localStorage.getItem('era-theme');if(t!=='light'&&t!=='dark'){t='light'}document.documentElement.dataset.theme=t}catch(e){}})()`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
