import { t } from "./i18n.js";

export async function api(path, { method = "GET", body, keepalive = false } = {}) {
  const options = { method, cache: "no-store", keepalive };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, options);
  } catch (error) {
    throw new Error(t("error.network"));
  }

  if (response.status === 204) return null;

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (error) {
      data = null;
    }
  }

  if (!response.ok) {
    const message = data && typeof data.error === "string" ? data.error : t("error.request");
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}
