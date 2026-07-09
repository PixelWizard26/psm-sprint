export const THEME_KEY = "sprint-theme";

/**
 * Runs before paint (injected in <head>) so the right theme is on <html>
 * before React hydrates — no flash of the wrong colors. Falls back to the
 * OS preference when the user hasn't chosen.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;
