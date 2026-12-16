import { dateText, number } from "../format.js";
import { isRTL, locale } from "../i18n.js";
import { addDaysISO, escapeHTML as esc, parseISO, todayISO } from "../utils.js";

export function createDatePicker(dialog, onSelect) {
  const monthLabel = dialog.querySelector("#date-picker-month");
  const days = dialog.querySelector(".date-picker-days");
  const nextButton = dialog.querySelector('[data-calendar-action="next"]');
  let dayNumber;
  let weekStart;
  let selected;
  let active;

  const dayOfMonth = (date) => Number(dayNumber.format(parseISO(date)));
  const firstOfMonth = (date) => addDaysISO(date, 1 - dayOfMonth(date));
  // A 32-day jump from the first day always lands in the following month.
  const nextMonth = (first) => firstOfMonth(addDaysISO(first, 32));
  const previousMonth = (first) => firstOfMonth(addDaysISO(first, -1));
  const weekdayOffset = (date) => (parseISO(date).getDay() - weekStart + 7) % 7;
  const focusDay = () => days.querySelector('[tabindex="0"]')?.focus();

  function render() {
    const first = firstOfMonth(active);
    const next = nextMonth(first);
    const today = todayISO();
    monthLabel.textContent = `${dateText(first, { month: "long" })} ${dateText(first, { year: "numeric" })}`;
    nextButton.disabled = next > today;

    const firstWeekday = addDaysISO(first, -weekdayOffset(first));
    const cells = Array.from({ length: 7 }, (_, index) =>
      `<span class="date-picker-weekday" aria-hidden="true">${esc(dateText(addDaysISO(firstWeekday, index), { weekday: "short" }))}</span>`);
    for (let index = 0; index < weekdayOffset(first); index++) {
      cells.push('<span aria-hidden="true"></span>');
    }
    for (let date = first; date < next; date = addDaysISO(date, 1)) {
      cells.push(`<button type="button" class="date-picker-day" data-date="${date}"
        aria-label="${esc(dateText(date))}" aria-pressed="${date === selected}"
        ${date === today ? 'aria-current="date"' : ""} ${date > today ? "disabled" : ""}
        tabindex="${date === active ? "0" : "-1"}">${number(dayOfMonth(date))}</button>`);
    }
    days.innerHTML = cells.join("");
  }

  function open(date) {
    if (dialog.open) return;
    dayNumber = new Intl.DateTimeFormat(locale(), {
      calendar: isRTL() ? "persian" : "gregory",
      day: "numeric",
      numberingSystem: "latn",
    });
    weekStart = isRTL() ? 6 : 0;
    active = selected = date;
    render();
    dialog.showModal();
    focusDay();
  }

  function select(date) {
    dialog.close();
    onSelect(date);
  }

  dialog.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (button.dataset.date) {
      select(button.dataset.date);
      return;
    }
    switch (button.dataset.calendarAction) {
      case "close": dialog.close(); return;
      case "today": select(todayISO()); return;
      case "previous": active = previousMonth(firstOfMonth(active)); break;
      case "next": active = nextMonth(firstOfMonth(active)); break;
      default: return;
    }
    render();
    if (button.disabled) focusDay();
  });

  days.addEventListener("keydown", (event) => {
    const date = event.target.dataset.date;
    if (!date) return;
    const visualDirection = isRTL() ? -1 : 1;
    let target;
    switch (event.key) {
      case "ArrowLeft": target = addDaysISO(date, -visualDirection); break;
      case "ArrowRight": target = addDaysISO(date, visualDirection); break;
      case "ArrowUp": target = addDaysISO(date, -7); break;
      case "ArrowDown": target = addDaysISO(date, 7); break;
      case "Home": target = addDaysISO(date, -weekdayOffset(date)); break;
      case "End": target = addDaysISO(date, 6 - weekdayOffset(date)); break;
      case "PageUp":
      case "PageDown": {
        const first = firstOfMonth(date);
        const month = event.key === "PageUp" ? previousMonth(first) : nextMonth(first);
        const last = addDaysISO(nextMonth(month), -1);
        target = addDaysISO(month, Math.min(dayOfMonth(date), dayOfMonth(last)) - 1);
        break;
      }
      default: return;
    }
    event.preventDefault();
    if (target > todayISO()) return;
    active = target;
    render();
    focusDay();
  });

  return { open, close: () => dialog.close() };
}
