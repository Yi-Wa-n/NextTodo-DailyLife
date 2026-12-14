import "./style.css";
import { day, drawAtMidnight, entries, loadEntries, locale, monthOf, pad, parseDay, removeEntry, saveEntry, say } from "./diary";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const tab = $<HTMLElement & { value: string }>("#tab");
const writePane = $("#write-pane");
const listPane = $("#list-pane");
const listTitle = $("#listtitle");
const listActions = $("#listactions");
const list = $("#list");
const morewrap = $("#morewrap");
const more = $("#more");
const monthLabel = $<HTMLButtonElement>("#month");
const prev = $("#prev");
const next = $("#next");
const todayButton = $("#today");
const weekdays = $("#weekdays");
const grid = $("#grid");
const stat = $("#stat");
const editor = $("#editor");
const dayNum = $("#daynum");
const dayMonth = $("#daymonth");
const dayWeek = $("#dayweek");
const modeElement = $<HTMLElement & { value: string }>("#mode");
const clearButton = $("#clear");
const text = $<HTMLTextAreaElement>("#text");
const preview = $("#preview");
const status = $("#status");
const count = $("#count");

let tabValue: "write" | "entries" = "write";
let mode: "write" | "preview" = "write";
let selected = day(new Date());
let shown = { year: new Date().getFullYear(), month: new Date().getMonth() };
let limit = 20;
let dirty = false;
let saveTimer = 0;
let tabLanguage = "";
let selecting = false;
const picked = new Set<string>();

/** The last word on each day, in order: saves run one after another so that an older text never lands
 * after a newer one. */
let queue: Promise<void> = Promise.resolve();

const clock = () => {
  const now = new Date();
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

function updateCount() {
  const value = text.value;
  const n = nt.context.language === "zh" ? value.replace(/\s/g, "").length : value.trim() ? value.trim().split(/\s+/).length : 0;
  count.textContent = say().count(n);
}

function scheduleSave() {
  dirty = true;
  status.textContent = say().saving;
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void flush(), 800);
}

/** Writes what the user typed, if anything; a day left empty takes its entry away. */
function flush(): Promise<void> {
  clearTimeout(saveTimer);
  if (!dirty) return queue;
  dirty = false;
  const date = selected;
  const value = text.value;
  status.textContent = say().saving;
  queue = queue
    .then(async () => {
      await saveEntry(date, value);
      if (!dirty && date === selected) status.textContent = say().saved(clock());
      drawCalendar();
      if (tabValue === "entries") drawList();
    })
    .catch((e: unknown) => {
      dirty = true;
      status.textContent = say().unsaved;
      console.error(e);
    });
  return queue;
}

function drawTabs() {
  const t = say();
  if (tabLanguage !== nt.context.language) {
    tabLanguage = nt.context.language;
    tab.replaceChildren(new Option(t.write, "write"), new Option(t.tabEntries, "entries"));
  }
  if (tab.value !== tabValue) tab.value = tabValue;
  tab.setAttribute("value", tabValue);
}

function showTab(value: "write" | "entries") {
  tabValue = value;
  if (value === "write") {
    selecting = false;
    picked.clear();
  }
  writePane.hidden = value !== "write";
  listPane.hidden = value !== "entries";
  drawTabs();
  if (value === "entries") drawList();
}

function drawCalendar() {
  const { year, month } = shown;
  monthLabel.textContent = new Intl.DateTimeFormat(locale(), { year: "numeric", month: "long" }).format(new Date(year, month, 1));
  prev.setAttribute("aria-label", say().prevMonth);
  next.setAttribute("aria-label", say().nextMonth);
  monthLabel.setAttribute("aria-label", say().jump);
  weekdays.replaceChildren(
    ...say().weekdays.map((name) => {
      const cell = document.createElement("span");
      cell.textContent = name;
      return cell;
    }),
  );
  const offset = (new Date(year, month, 1, 12).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;
  const today = day(new Date());
  const cells: HTMLElement[] = [];
  for (let i = 0; i < totalCells; i++) {
    const n = i - offset + 1;
    if (n < 1 || n > daysInMonth) {
      const blank = document.createElement("div");
      blank.className = "blank";
      cells.push(blank);
      continue;
    }
    const date = `${year}-${pad(month + 1)}-${pad(n)}`;
    const cell = document.createElement("button");
    cell.textContent = String(n);
    cell.dataset.date = date;
    cell.classList.toggle("on", entries.has(date));
    cell.classList.toggle("today", date === today);
    cell.classList.toggle("selected", date === selected);
    cell.setAttribute("aria-pressed", String(date === selected));
    cell.setAttribute("aria-label", date);
    cell.addEventListener("click", () => void selectDay(date, true));
    cell.addEventListener("contextmenu", (event) => void dayMenu(event, date));
    cells.push(cell);
  }
  grid.replaceChildren(...cells);
  const written = [...entries.keys()].filter((date) => monthOf(date) === `${year}-${pad(month + 1)}`).length;
  stat.textContent = say().monthEntries(written);
}

function drawListBar() {
  const t = say();
  listTitle.textContent = t.allEntries;
  listActions.replaceChildren();
  const summary = document.createElement("span");
  summary.className = "summary";
  summary.textContent = selecting ? t.selected(picked.size) : t.total(entries.size);
  listActions.append(summary);
  if (selecting) {
    const cancel = document.createElement("nt-button");
    cancel.setAttribute("variant", "text");
    cancel.textContent = t.cancel;
    cancel.addEventListener("click", () => {
      selecting = false;
      picked.clear();
      drawList();
    });
    const remove = document.createElement("nt-button");
    remove.setAttribute("variant", "danger");
    remove.textContent = t.delete;
    remove.setAttribute("aria-disabled", String(picked.size === 0));
    remove.addEventListener("click", () => void deletePicked());
    listActions.append(cancel, remove);
  } else {
    const choose = document.createElement("nt-button");
    choose.setAttribute("variant", "text");
    choose.textContent = t.select;
    choose.addEventListener("click", () => {
      selecting = true;
      picked.clear();
      drawList();
    });
    listActions.append(choose);
  }
}

function drawList() {
  const t = say();
  drawListBar();
  more.textContent = t.more;
  const dates = [...entries.keys()].sort().reverse();
  morewrap.hidden = dates.length <= limit;
  const shownDates = dates.slice(0, limit);
  if (!shownDates.length) {
    const empty = document.createElement("nt-empty");
    empty.setAttribute("icon", "book");
    const sub = document.createElement("span");
    sub.slot = "sub";
    sub.textContent = t.emptySub;
    empty.append(t.empty, sub);
    list.replaceChildren(empty);
    return;
  }
  const nodes: HTMLElement[] = [];
  let lastMonth = "";
  for (const date of shownDates) {
    const parsed = parseDay(date);
    const month = date.slice(0, 7);
    if (month !== lastMonth) {
      lastMonth = month;
      const head = document.createElement("div");
      head.className = "month";
      head.textContent = new Intl.DateTimeFormat(locale(), { year: "numeric", month: "long" }).format(parsed);
      nodes.push(head);
    }
    const row = document.createElement("section");
    row.className = "entry";
    row.dataset.date = date;
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    if (selecting) {
      row.classList.add("selecting");
      row.classList.toggle("picked", picked.has(date));
      row.setAttribute("aria-pressed", String(picked.has(date)));
    }
    if (selecting) {
      const check = document.createElement("span");
      check.className = "check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = picked.has(date) ? "✓" : "";
      row.append(check);
    }
    const dateColumn = document.createElement("div");
    dateColumn.className = "entry-date";
    const dayNumber = document.createElement("span");
    dayNumber.className = "daynum";
    dayNumber.textContent = String(parsed.getDate());
    const weekday = document.createElement("span");
    weekday.className = "entry-sub";
    weekday.textContent = new Intl.DateTimeFormat(locale(), { weekday: "short" }).format(parsed);
    dateColumn.append(dayNumber, weekday);
    const body = document.createElement("div");
    body.className = "entry-body";
    const markdown = document.createElement("nt-markdown");
    markdown.setAttribute("text", entries.get(date) ?? "");
    body.append(markdown);
    row.append(dateColumn, body);
    const act = () => (selecting ? togglePick(date) : void openDay(date));
    row.addEventListener("click", act);
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        act();
      }
    });
    row.addEventListener("contextmenu", (event) => void dayMenu(event, date));
    nodes.push(row);
  }
  list.replaceChildren(...nodes);
}

function togglePick(date: string) {
  if (picked.has(date)) picked.delete(date);
  else picked.add(date);
  drawList();
}

async function deletePicked() {
  const dates = [...picked];
  if (!dates.length) return;
  if (!(await nt.ui.confirm(say().deleteAsk(dates.length)))) return;
  await flush();
  for (const date of dates) await removeEntry(date);
  picked.clear();
  selecting = false;
  if (!entries.has(selected)) {
    dirty = false;
    text.value = "";
  }
  drawCalendar();
  drawList();
  syncEditor();
}

/** The menu NextTodo draws, for a day: edit it, or delete it. */
async function dayMenu(event: MouseEvent, date: string) {
  event.preventDefault();
  const t = say();
  const options = [{ value: "edit", label: t.editDay }];
  if (entries.has(date)) options.push({ value: "delete", label: t.delete });
  const choice = await nt.ui.choose(options, { at: event.currentTarget as Element });
  if (choice === "edit") {
    await openDay(date);
    return;
  }
  if (choice !== "delete") return;
  if (!(await nt.ui.confirm(t.deleteOneAsk(date)))) return;
  await flush();
  await removeEntry(date);
  if (selected === date) {
    dirty = false;
    text.value = "";
  }
  drawCalendar();
  if (tabValue === "entries") drawList();
  syncEditor();
}

function drawPreview() {
  if (mode === "write") return;
  const value = text.value;
  if (!value.trim()) {
    const hint = document.createElement("div");
    hint.className = "hint";
    hint.textContent = say().previewEmpty;
    preview.replaceChildren(hint);
    return;
  }
  const markdown = document.createElement("nt-markdown");
  markdown.setAttribute("text", value);
  preview.replaceChildren(markdown);
}

function syncEditor() {
  const stored = entries.get(selected) ?? "";
  if (!dirty && text.value !== stored) text.value = stored;
  updateCount();
  drawPreview();
}

function drawEditor() {
  const parsed = parseDay(selected);
  dayNum.textContent = String(parsed.getDate());
  dayMonth.textContent = new Intl.DateTimeFormat(locale(), { year: "numeric", month: "long" }).format(parsed);
  const weekday = new Intl.DateTimeFormat(locale(), { weekday: "long" }).format(parsed);
  dayWeek.textContent = selected === day(new Date()) ? `${weekday} · ${say().todayMark}` : weekday;
  syncEditor();
}

function drawTools() {
  const t = say();
  modeElement.replaceChildren(new Option(t.write, "write"), new Option(t.preview, "preview"));
  if (modeElement.value !== mode) modeElement.value = mode;
  modeElement.setAttribute("value", mode);
  text.hidden = mode === "preview";
  preview.hidden = mode === "write";
  clearButton.textContent = t.clear;
  todayButton.textContent = t.today;
  text.placeholder = t.placeholder;
  drawPreview();
}

function draw() {
  document.body.classList.toggle("wide", nt.context.layout === "wide");
  drawTabs();
  drawTools();
  drawCalendar();
  drawEditor();
  if (tabValue === "entries") drawList();
}

async function selectDay(date: string, scroll = false) {
  await flush();
  selected = date;
  const parsed = parseDay(date);
  shown = { year: parsed.getFullYear(), month: parsed.getMonth() };
  dirty = false;
  draw();
  if (scroll && nt.context.layout === "narrow") editor.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Opens a day's entry in the editor, from the list. */
async function openDay(date: string) {
  await flush();
  selected = date;
  const parsed = parseDay(date);
  shown = { year: parsed.getFullYear(), month: parsed.getMonth() };
  dirty = false;
  showTab("write");
  draw();
  if (nt.context.layout === "narrow") editor.scrollIntoView({ behavior: "smooth", block: "start" });
}

function shiftMonth(by: number) {
  const moved = new Date(shown.year, shown.month + by, 1);
  shown = { year: moved.getFullYear(), month: moved.getMonth() };
  drawCalendar();
}

prev.addEventListener("click", () => shiftMonth(-1));
next.addEventListener("click", () => shiftMonth(1));
todayButton.addEventListener("click", () => void selectDay(day(new Date()), true));
monthLabel.addEventListener("click", async () => {
  const pickedDate = await nt.ui.pickDate();
  if (pickedDate) await selectDay(pickedDate, true);
});
more.addEventListener("click", () => {
  limit += 20;
  drawList();
});
clearButton.addEventListener("click", async () => {
  if (!(await nt.ui.confirm(say().clearAsk(await nt.format.date(selected))))) return;
  text.value = "";
  dirty = true;
  await flush();
  updateCount();
  drawPreview();
});
text.addEventListener("input", () => {
  scheduleSave();
  updateCount();
  drawPreview();
});
text.addEventListener("keydown", (e) => {
  if (e.key === "s" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    void flush();
  }
});
modeElement.addEventListener("change", () => {
  mode = modeElement.value === "preview" ? "preview" : "write";
  text.hidden = mode === "preview";
  preview.hidden = mode === "write";
  drawPreview();
});
tab.addEventListener("change", () => {
  const value = tab.value === "entries" ? "entries" : "write";
  if (value === tabValue) return;
  if (value === "entries") void flush();
  showTab(value);
});

document.addEventListener("contextmenu", (event) => {
  const target = event.target as HTMLElement | null;
  if (target?.closest("textarea, input, #preview, nt-markdown")) return;
  event.preventDefault();
});

let reloadTimer = 0;
nt.on("data", () => {
  clearTimeout(reloadTimer);
  reloadTimer = window.setTimeout(async () => {
    await loadEntries();
    for (const date of [...picked]) if (!entries.has(date)) picked.delete(date);
    drawCalendar();
    if (tabValue === "entries") drawList();
    if (!dirty) syncEditor();
  }, 400);
});
nt.on("context", () => draw());
window.addEventListener("pagehide", () => void flush());
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") void flush();
});

async function boot() {
  await loadEntries();
  showTab(tabValue);
  draw();
  drawAtMidnight(draw);
}

void boot();
