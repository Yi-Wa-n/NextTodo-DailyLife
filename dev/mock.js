// A stand-in for NextTodo's `nt` in a plain browser: enough to boot the page and see it draw.
(() => {
  const store = new Map();
  const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const now = new Date();
  const tags = location.hash.replace(/^#/, "").split("#");
  const seed = !tags.includes("empty");
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
  if (seed) store.set(`diary:${day(now)}`, "# 今天\n\n- 写插件\n- 联调");
  if (seed) store.set(`diary:${day(yesterday)}`, "昨天：整理需求，画了草稿。");
  if (seed) store.set(`diary:${day(new Date(now.getFullYear(), now.getMonth() - 2, 3, 12))}`, "旧记录：十月的工作。");
  const listeners = {};
  const emit = (event) => (listeners[event] ?? []).forEach((fn) => fn(undefined));
  window.nt = {
    context: {
      place: "page",
      id: "diary",
      user: "yiwan",
      language: tags.includes("en") ? "en" : "zh",
      theme: { base: "default", dark: false },
      layout: window.innerWidth < 700 ? "narrow" : "wide",
      can: { notify: false },
    },
    on(event, fn) {
      (listeners[event] ??= []).push(fn);
      return () => {};
    },
    storage: {
      async keys() {
        return [...store.keys()];
      },
      async get(key) {
        return store.get(key);
      },
      async set(key, value) {
        store.set(key, value);
        emit("data");
      },
      async remove(key) {
        store.delete(key);
        emit("data");
      },
    },
    ui: {
      async pickDate() {
        return prompt("date");
      },
      async confirm(text) {
        return tags.includes("interact") || tags.includes("select") || tags.includes("menu") ? true : window.confirm(text);
      },
      async toast(text) {
        window.alert(text);
      },
      async choose(options, how) {
        return tags.includes("menu") ? (options.find((o) => o.value === "delete")?.value ?? null) : null;
      },
    },
    format: {
      async date(d) {
        const [, m, dd] = d.split("-").map(Number);
        return `${m}月${dd}日`;
      },
      async markdown(text) {
        return text;
      },
    },
    id: () => crypto.randomUUID(),
  };
  window.__store = store;
  if (location.hash === "#measure") {
    setTimeout(() => {
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { x: Math.round(box.x), w: Math.round(box.width), display: getComputedStyle(element).display };
      };
      const el = document.createElement("pre");
      el.id = "probe";
      el.textContent = JSON.stringify({
        vw: innerWidth,
        vh: innerHeight,
        body: rect("body"),
        main: rect("main"),
        tab: rect("#tab"),
        pane: rect("#write-pane"),
        cal: rect("#cal"),
        grid: rect("#grid"),
        editor: rect("#editor"),
        dayhead: rect(".dayhead"),
        tools: rect(".tools"),
        mode: rect("#mode"),
        text: rect("#text"),
      });
      document.body.append(el);
    }, 1500);
  }
  if (location.hash === "#entries") {
    setTimeout(() => {
      const t = document.querySelector("#tab");
      t.value = "entries";
      t.dispatchEvent(new Event("change"));
    }, 1200);
  }
  if (location.hash === "#autotest") {
    setTimeout(() => {
      const text = document.querySelector("#text");
      text.value = "自动保存测试";
      text.dispatchEvent(new Event("input"));
    }, 1500);
    setTimeout(() => {
      const el = document.createElement("pre");
      el.id = "probe";
      el.textContent = JSON.stringify({ keys: [...store.keys()], today: store.get(`diary:${day(new Date())}`), status: document.querySelector("#status")?.textContent });
      document.body.append(el);
    }, 3500);
  }
  if (location.hash === "#interact") {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const results = {};
    (async () => {
      await wait(1200);
      document.querySelector('[data-date="2026-12-13"]').click();
      await wait(600);
      results.switchDay = document.querySelector("#text").value;
      const mode = document.querySelector("#mode");
      mode.value = "preview";
      mode.dispatchEvent(new Event("change"));
      await wait(200);
      results.preview = document.querySelector("#preview nt-markdown")?.getAttribute("text") ?? null;
      results.textHidden = document.querySelector("#text").hidden;
      mode.value = "write";
      mode.dispatchEvent(new Event("change"));
      document.querySelector('[data-date="2026-12-01"]').click();
      await wait(600);
      results.emptyDay = document.querySelector("#text").value;
      const text = document.querySelector("#text");
      text.value = "临时";
      text.dispatchEvent(new Event("input"));
      await wait(1200);
      results.tempSaved = store.get("diary:2026-12-01");
      document.querySelector("#clear").click();
      await wait(600);
      results.afterClear = store.get("diary:2026-12-01") ?? null;
      document.querySelector("#prev").click();
      await wait(200);
      results.prevMonth = document.querySelector("#month").textContent;
      results.selectedAfterNav = document.querySelector("#grid .selected")?.dataset.date ?? null;
      const tab = document.querySelector("#tab");
      tab.value = "entries";
      tab.dispatchEvent(new Event("change"));
      await wait(500);
      results.listVisible = !document.querySelector("#list-pane").hidden;
      results.writeHidden = document.querySelector("#write-pane").hidden;
      results.entries = document.querySelectorAll("#list .entry").length;
      results.months = [...document.querySelectorAll("#list .month")].map((m) => m.textContent);
      results.total = document.querySelector("#total").textContent;
      tab.value = "write";
      tab.dispatchEvent(new Event("change"));
      await wait(500);
      results.backToWrite = {
        write: getComputedStyle(document.querySelector("#write-pane")).display,
        list: getComputedStyle(document.querySelector("#list-pane")).display,
      };
      const el = document.createElement("pre");
      el.id = "probe";
      el.textContent = JSON.stringify(results);
      document.body.append(el);
    })();
  }
  if (tags.includes("select")) {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const results = {};
    (async () => {
      await wait(1200);
      const tab = document.querySelector("#tab");
      tab.value = "entries";
      tab.dispatchEvent(new Event("change"));
      await wait(500);
      results.before = [...store.keys()].sort();
      const selectButton = [...document.querySelectorAll("#listactions nt-button")].find((b) => b.textContent === "选择");
      results.hasSelectButton = !!selectButton;
      selectButton.click();
      await wait(300);
      const rows = [...document.querySelectorAll("#list .entry")];
      results.selectingRows = rows.length;
      rows[0].click();
      rows[2].click();
      await wait(300);
      results.selectedCount = document.querySelector("#listactions .summary")?.textContent;
      results.pickedRows = document.querySelectorAll("#list .entry.picked").length;
      const del = [...document.querySelectorAll("#listactions nt-button")].find((b) => b.textContent === "删除");
      results.hasDelete = !!del;
      del.click();
      await wait(1500);
      results.after = [...store.keys()].sort();
      results.rowsLeft = document.querySelectorAll("#list .entry").length;
      const el = document.createElement("pre");
      el.id = "probe";
      el.textContent = JSON.stringify(results);
      document.body.append(el);
    })();
  }
  if (tags.includes("menu")) {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const results = {};
    (async () => {
      await wait(1200);
      const cell = document.querySelector('[data-date="2026-12-13"]');
      const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      cell.dispatchEvent(event);
      await wait(1500);
      results.prevented = event.defaultPrevented;
      results.stillThere = [...store.keys()].filter((k) => k.includes("12-13")).length;
      results.keys = [...store.keys()].sort();
      const el = document.createElement("pre");
      el.id = "probe";
      el.textContent = JSON.stringify(results);
      document.body.append(el);
    })();
  }
})();
