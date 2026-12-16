const LANG_KEY = "repwise.lang";
let lang = document.documentElement.lang === "fa" ? "fa" : "en";
let messages;

export async function loadMessages() {
  if (messages) return;
  const tables = await Promise.all(["en", "fa"].map(async (code) => {
    const response = await fetch(new URL(`./messages/${code}.json`, import.meta.url));
    if (!response.ok) throw new Error(`Could not load ${code} translations`);
    return response.json();
  }));
  messages = { en: tables[0], fa: tables[1] };
}

export function isRTL() {
  return lang === "fa";
}

export function locale() {
  return isRTL() ? "fa-IR" : "en-US";
}

export function t(key, params = {}) {
  const template = messages?.[lang][key] ?? messages?.en[key] ?? key;
  return template.replace(/{(\w+)}/g, (match, name) => params[name] ?? match);
}

export function applyStaticText(els) {
  document.documentElement.lang = lang;
  document.documentElement.dir = isRTL() ? "rtl" : "ltr";
  document.title = t("app.title");

  for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const [attribute, dataset] of [
    ["aria-label", "i18nAria"], ["placeholder", "i18nPlaceholder"], ["title", "i18nTitle"],
  ]) {
    const selector = "data-" + dataset.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase());
    for (const element of document.querySelectorAll(`[${selector}]`)) {
      element.setAttribute(attribute, t(element.dataset[dataset]));
    }
  }
  els.langToggle.textContent = t("lang.toggle");
}

export function toggleLanguage() {
  lang = isRTL() ? "en" : "fa";
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Translation still works when storage is disabled.
  }
}
