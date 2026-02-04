(async function() {
    // --- UI HELPER: Status Box ---
    const statusBox = document.createElement('div');
    Object.assign(statusBox.style, {
        position: 'fixed', top: '20px', right: '20px', width: '320px',
        padding: '15px', background: '#1a1a1a', color: '#00ff9d', zIndex: '99999',
        fontFamily: 'monospace', fontSize: '13px', border: '2px solid #00ff9d',
        borderRadius: '8px', boxShadow: '0 10px 40px rgba(0,0,0,0.6)',
        whiteSpace: 'pre-wrap'
    });
    document.body.appendChild(statusBox);
    const log = (msg) => { statusBox.innerText = msg; console.log(msg); };

    log("🚀 Initialization: Scanning for links...");

    // 1. Gather all documentation links from the sidebar/navigation
    const links = Array.from(document.querySelectorAll('a'))
        .map(a => a.href)
        .filter(href => href.includes('/docs'))
        .map(href => href.split('#')[0]); // Remove anchors

    // Deduplicate
    const queue = [...new Set(links)];
    log(`Found ${queue.length} unique pages.\nLaunching Scraper Window...`);

    // 2. Open the Helper Window
    const win = window.open('', 'scraper_win', 'width=800,height=800');

    if (!win) {
        log("❌ ERROR: Popup blocked!\nPlease allow popups in the URL bar (top right) and re-run.");
        return;
    }

    let markdownContent = "# Claude Code Documentation Dump\n\n";

    // 3. Iterate through pages
    for (let i = 0; i < queue.length; i++) {
        const url = queue[i];
        const pageName = url.split('/').pop() || "index";

        log(`Processing [${i+1}/${queue.length}]:\n/docs/${pageName}`);

        // Navigate the popup
        win.location.href = url;

        // Wait for dynamic content to render (2.5s is safer for heavier pages)
        await new Promise(r => setTimeout(r, 2500));

        try {
            const doc = win.document;

            // INTELLIGENT SELECTOR:
            // 1. Try to find the main article content specifically to avoid navbars
            // 2. Fallback to main, then body
            const contentEl = doc.querySelector('article') || doc.querySelector('main') || doc.body;

            // Cleanup: Remove scripts, styles, and navs from the grab if possible
            const clone = contentEl.cloneNode(true);
            const rubbish = clone.querySelectorAll('script, style, nav, footer, .sidebar');
            rubbish.forEach(el => el.remove());

            const text = clone.innerText.trim();

            // Formatting
            markdownContent += `\n\n---\n\n`;
            markdownContent += `# Page: ${pageName}\n`;
            markdownContent += `**Source:** ${url}\n\n`;
            markdownContent += `${text}\n`;

        } catch (e) {
            console.error(e);
            markdownContent += `\n\n> [ERROR SCRAPING ${url}]\n`;
        }
    }

    // 4. Cleanup and Download
    win.close();
    log("✅ Done! Downloading Markdown file...");

    const blob = new Blob([markdownContent], { type: 'text/markdown' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'claude_docs_complete.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => statusBox.remove(), 8000);
})();
