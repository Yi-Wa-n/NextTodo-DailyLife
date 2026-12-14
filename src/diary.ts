/** Each day is a key of its own: two devices writing different days keep both, where a list in one key
 * would keep only what reached the server last. */
const PREFIX = "diary:";

/** The entries, `YYYY-MM-DD` to the text as written. */
export const entries = new Map<string, string>();

export async function loadEntries() {
  const keys = await nt.storage.keys();
  const dates = keys.filter((key) => key.startsWith(PREFIX)).map((key) => key.slice(PREFIX.length));
  const values = await Promise.all(dates.map((date) => nt.storage.get(PREFIX + date)));
  entries.clear();
  dates.forEach((date, i) => {
    const value = values[i];
    if (typeof value === "string") entries.set(date, value);
  });
}

/** Keeps `text` as `date`'s entry; an empty one takes it away. */
export async function saveEntry(date: string, text: string) {
  if (text.trim() === "") {
    if (!entries.has(date)) return;
    entries.delete(date);
    await nt.storage.remove(PREFIX + date);
    return;
  }
  entries.set(date, text);
  await nt.storage.set(PREFIX + date, text);
}

/** Takes a day's entry away; a plugin writes 60 times a minute at most, so it waits when told to slow
 * down rather than losing the rest of a batch. */
export async function removeEntry(date: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      await nt.storage.remove(PREFIX + date);
      entries.delete(date);
      return;
    } catch (e) {
      if ((e as { code?: string }).code !== "too_fast" || attempt >= 45) throw e;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

export const pad = (n: number) => String(n).padStart(2, "0");

/** The day on this device, `YYYY-MM-DD`. */
export const day = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The day written, at noon so that a change of clocks doesn't move it to another day. */
export const parseDay = (date: string) => {
  const [year, month, dayOfMonth] = date.split("-").map(Number);
  return new Date(year, month - 1, dayOfMonth, 12);
};

export const monthOf = (date: string) => date.slice(0, 7);

const TEXT = {
  zh: {
    today: "今天",
    todayMark: "今天",
    write: "写",
    preview: "预览",
    tabEntries: "记录",
    clear: "清空",
    clearAsk: (date: string) => `清空 ${date} 的记录？`,
    placeholder: "记下今天做了什么……支持 Markdown",
    monthEntries: (n: number) => `本月 ${n} 篇`,
    recent: "最近记录",
    allEntries: "全部记录",
    total: (n: number) => `共 ${n} 篇`,
    select: "选择",
    cancel: "取消",
    delete: "删除",
    selected: (n: number) => `已选 ${n} 篇`,
    deleteAsk: (n: number) => `删除选中的 ${n} 篇记录？`,
    openDay: (date: string) => `打开 ${date} 的日记`,
    editDay: "编辑",
    deleteOneAsk: (date: string) => `删除 ${date} 的记录？`,
    empty: "还没有记录",
    emptySub: "在上方选一天，写点东西",
    more: "显示更多",
    saved: (time: string) => `已保存 ${time}`,
    saving: "保存中…",
    unsaved: "未保存，稍后会重试",
    count: (n: number) => `${n} 字`,
    previewEmpty: "这一天还没有内容",
    prevMonth: "上个月",
    nextMonth: "下个月",
    jump: "跳到某一天",
    weekdays: ["一", "二", "三", "四", "五", "六", "日"],
  },
  en: {
    today: "Today",
    todayMark: "Today",
    write: "Write",
    preview: "Preview",
    tabEntries: "Entries",
    clear: "Clear",
    clearAsk: (date: string) => `Clear the entry of ${date}?`,
    placeholder: "What did you work on today… Markdown works",
    monthEntries: (n: number) => (n === 1 ? "1 entry this month" : `${n} entries this month`),
    recent: "Recent entries",
    allEntries: "All entries",
    total: (n: number) => (n === 1 ? "1 entry" : `${n} entries`),
    select: "Select",
    cancel: "Cancel",
    delete: "Delete",
    selected: (n: number) => (n === 1 ? "1 selected" : `${n} selected`),
    deleteAsk: (n: number) => (n === 1 ? "Delete the selected entry?" : `Delete the ${n} selected entries?`),
    openDay: (date: string) => `Open the entry of ${date}`,
    editDay: "Edit",
    deleteOneAsk: (date: string) => `Delete the entry of ${date}?`,
    empty: "No entries yet",
    emptySub: "Pick a day above and write something",
    more: "Show more",
    saved: (time: string) => `Saved ${time}`,
    saving: "Saving…",
    unsaved: "Not saved; will retry",
    count: (n: number) => (n === 1 ? "1 word" : `${n} words`),
    previewEmpty: "Nothing written on this day yet",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    jump: "Jump to a day",
    weekdays: ["M", "T", "W", "T", "F", "S", "S"],
  },
};

export const say = () => TEXT[nt.context.language];

export const locale = () => (nt.context.language === "zh" ? "zh-CN" : "en-US");

/** Draws again at midnight: today moves on with no data changing. */
let midnight = 0;
export function drawAtMidnight(draw: () => unknown) {
  const now = new Date();
  clearTimeout(midnight);
  midnight = window.setTimeout(() => void draw(), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
}
