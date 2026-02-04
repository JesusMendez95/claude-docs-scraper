# Claude Docs Scraper

A browser-based JavaScript scraper that extracts all documentation pages from [code.claude.com/docs](https://code.claude.com/docs) and exports them into a single Markdown file.

No dependencies. No build step. Runs directly in the browser console.

---

## How It Works — High-Level Workflow

```
1. SCAN        Reads all <a> tags on the current page, filters for /docs links
2. DEDUPLICATE Removes duplicate URLs and anchor fragments (#section)
3. ITERATE     Opens a popup window, navigates it through each doc page one by one
4. EXTRACT     Grabs the text content from each page, strips out noise (nav, scripts, etc.)
5. COMPILE     Assembles everything into a single Markdown string
6. DOWNLOAD    Triggers a browser download of the final .md file
```

---

## Code Breakdown

### 1. Status Box (Live UI Feedback)

```js
const statusBox = document.createElement('div');
Object.assign(statusBox.style, { ... });
document.body.appendChild(statusBox);
const log = (msg) => { statusBox.innerText = msg; };
```

- Creates a fixed-position overlay panel on the page.
- Acts as a real-time log — every status update renders directly on screen.
- Uses `Object.assign` to apply all inline styles in a single call instead of setting them one by one.
- Auto-removes itself 8 seconds after the scrape finishes.

### 2. Link Discovery

```js
const links = Array.from(document.querySelectorAll('a'))
    .map(a => a.href)
    .filter(href => href.includes('/docs'))
    .map(href => href.split('#')[0]);

const queue = [...new Set(links)];
```

- `querySelectorAll('a')` grabs every anchor tag on the page.
- `.filter` keeps only URLs that contain `/docs`.
- `.split('#')[0]` strips anchor fragments (e.g., `/docs/setup#install` becomes `/docs/setup`). This avoids scraping the same page multiple times just because different links point to different sections.
- `new Set()` deduplicates the resulting array.

### 3. Popup Window — The Scraping Engine

```js
const win = window.open('', 'scraper_win', 'width=800,height=800');
```

- Opens a **named** popup window (`scraper_win`).
- The script navigates this popup to each doc URL in sequence.
- Why a popup and not an iframe? Same-origin iframes on some sites are blocked or sandboxed. A `window.open` popup on the same domain gives full `document` access without cross-origin issues.
- If the browser blocks the popup, the script detects `win === null` and shows an error in the status box.

### 4. The Scraping Loop

```js
for (let i = 0; i < queue.length; i++) {
    win.location.href = url;
    await new Promise(r => setTimeout(r, 2500));

    const contentEl = doc.querySelector('article') || doc.querySelector('main') || doc.body;

    const clone = contentEl.cloneNode(true);
    clone.querySelectorAll('script, style, nav, footer, .sidebar').forEach(el => el.remove());

    const text = clone.innerText.trim();
}
```

Key points:

- **2.5-second delay** after each navigation. The docs site likely renders content dynamically (React, Next.js, or similar). The delay gives the JavaScript framework time to hydrate the page before the scraper reads it.
- **Intelligent selector chain:** tries `<article>` first (most doc sites wrap content here), falls back to `<main>`, then to `<body>`. This avoids pulling in sidebars and navigation by default.
- **Clone before mutate:** the script clones the DOM node before removing elements. This avoids modifying the live page in the popup, which could break navigation for subsequent iterations.
- **Noise removal:** strips `script`, `style`, `nav`, `footer`, and `.sidebar` elements from the clone so only the actual documentation text is captured.
- **`.innerText` vs `.textContent`:** `innerText` is layout-aware — it respects `display: none`, line breaks, and visual structure. The result reads much closer to what a human would see on the page.

### 5. Markdown Assembly

```js
markdownContent += `\n\n---\n\n`;
markdownContent += `# Page: ${pageName}\n`;
markdownContent += `**Source:** ${url}\n\n`;
markdownContent += `${text}\n`;
```

- Each page gets its own section, separated by a horizontal rule (`---`).
- Includes the page name as an `<h1>` and the source URL for traceability.
- All sections accumulate into a single `markdownContent` string.

### 6. Download Trigger

```js
const blob = new Blob([markdownContent], { type: 'text/markdown' });
const link = document.createElement('a');
link.href = URL.createObjectURL(blob);
link.download = 'claude_docs_complete.md';
link.click();
```

- Creates a `Blob` from the final string — this is how you represent file data in memory in the browser.
- `URL.createObjectURL` turns that Blob into a downloadable URL.
- A temporary `<a>` tag with the `download` attribute is programmatically clicked to trigger the browser's download dialog.
- The link is immediately removed from the DOM after the click.

---

## Frameworks and APIs Used

| API / Feature | Purpose |
|---|---|
| `document.querySelectorAll` | DOM querying — find all anchor tags |
| `window.open` | Open a popup window to navigate pages |
| `cloneNode(true)` | Deep-clone a DOM subtree without mutating the original |
| `.innerText` | Extract visible text respecting layout |
| `Blob` + `URL.createObjectURL` | Build a file in memory and make it downloadable |
| `async/await` + `Promise` (setTimeout) | Sequential async flow with manual delays |
| `Object.assign` | Bulk-apply CSS styles to an element |

No external libraries or frameworks are used. This is vanilla JavaScript running natively in the browser.

---

## Tutorial: How to Run It

### Prerequisites

- A modern browser (Chrome, Firefox, Edge). Chrome is recommended.
- You must be on the **code.claude.com/docs** page (or any page within that domain that has doc links in its navigation).

### Steps

1. **Navigate** to [https://code.claude.com/docs](https://code.claude.com/docs) in your browser.

2. **Allow popups** for the site. The script opens a popup window to load each page. If your browser blocks it, you will see a prompt in the URL bar — click it and select "Allow".

3. **Open the browser console.**
   - Chrome / Edge: `F12` → click the **Console** tab.
   - Firefox: `F12` → click the **Console** tab.

4. **Paste the script.** Copy the entire contents of `claude_docs_scraper.js` and paste it into the console input line. Press **Enter**.

   > Note: Chrome intentionally blocks pasting code that starts with `javascript:` into the console. If that happens, type `javascript:` manually first, then paste the rest. Alternatively, just paste the code block as-is — it does not use the `javascript:` prefix.

5. **Watch the status box.** A green panel will appear in the top-right corner of the page showing real-time progress:
   ```
   Processing [3/42]:
   /docs/setup
   ```

6. **Wait.** The scraper processes one page every ~2.5 seconds. For a full documentation site this can take a few minutes depending on the number of pages.

7. **Download triggers automatically.** Once all pages are scraped, the browser will download a file called `claude_docs_complete.md`. The status box will show a confirmation and disappear after 8 seconds.

8. **Done.** Open the downloaded `.md` file in any Markdown viewer (VS Code, GitHub, Obsidian, etc.) to read the full documentation dump.

### Troubleshooting

| Problem | Solution |
|---|---|
| Popup gets blocked | Allow popups for `code.claude.com` in your browser settings, then re-run the script. |
| Some pages show `[ERROR SCRAPING ...]` | The page may have taken longer than 2.5s to load. You can increase the delay in the script by changing `2500` to a higher value (e.g., `4000`). |
| Status box disappears but no download | Check the browser's download manager. The file may have downloaded silently. |
| Empty or incomplete text on a page | The page may use a non-standard DOM structure. Check the page manually and adjust the selector chain (`article`, `main`, `body`) if needed. |

---

## Output Format

The exported file `claude_docs_complete.md` is structured as follows:

```markdown
# Claude Code Documentation Dump

---

# Page: setup
**Source:** https://code.claude.com/docs/setup

[page content here]

---

# Page: usage
**Source:** https://code.claude.com/docs/usage

[page content here]
```

Each page is cleanly separated and labeled with its source URL.
