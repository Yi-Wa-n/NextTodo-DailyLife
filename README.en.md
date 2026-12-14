# Work Diary

Write down each day's work: pick a day on the calendar and write, in Markdown with a preview; recent entries are listed newest first. Entries live in the plugin's own storage, synced across your devices; your tasks are never read or changed.

- Month calendar: days with an entry carry a dot; pick any day to read or write, past days too
- Autosave: saves shortly after you stop typing, and before switching days
- Entries view: switch to “Entries” on the same page for all entries newest first by month, fully rendered Markdown, paged when there are many
- Tidy up: tap an entry to edit that day; “Select” picks several to delete at once; right-click an entry or a calendar day for Edit / Delete

## Development

```sh
npm install
npm run build   # makes dist/plugin.zip
npm run check -- --strict
```

Install `dist/plugin.zip` in NextTodo's Settings → Plugins → Add plugin → From file; then `npm run dev` with developer mode on in Settings → Plugins reloads the page within seconds as files change.

## Data

One key per day, `diary:YYYY-MM-DD`, holding that day's Markdown; clearing it removes the key. The plugin asks for no permissions.
