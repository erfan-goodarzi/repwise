import { SCREENS } from "./config.js";

export function createRouter(els, state, screens, beforeNavigate) {
  function render() {
    const name = location.hash.slice(1);
    const screen = name === "history" ? "progress" : SCREENS.includes(name) ? name : "log";
    if (screen !== state.screen) {
      beforeNavigate();
      screens[state.screen].leave?.();
      state.screen = screen;
    }
    for (const name of SCREENS) {
      els.screens[name].hidden = name !== screen;
    }
    for (const tab of els.navTabs) {
      const current = tab.dataset.nav === (name === "history" ? name : screen);
      if (current) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
    screens[screen].render();
  }

  window.addEventListener("hashchange", () => {
    if (!state.loaded) return;
    render();
    window.scrollTo(0, 0);
  });

  return { render };
}
