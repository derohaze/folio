"""Capture the real Folio UI using Playwright and an installed Chrome browser.

Start `bun run dev:web` first, then run this script from the repository root.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

output = Path("docs/screenshots")
output.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page.add_init_script("localStorage.setItem('folio-language', 'en')")
    page.goto("http://127.0.0.1:1420", wait_until="networkidle")
    page.get_by_text("Workspace Guide", exact=True).first.wait_for(timeout=30000)
    page.screenshot(path=str(output / "workspace.png"), animations="disabled")
    # Populate a sample document in this isolated browser context for the editor image.
    page.evaluate("""() => {
      const key = Object.keys(localStorage).find(k => k.startsWith('folio-project:') &&
        JSON.parse(localStorage.getItem(k)).title === 'Workspace Guide');
      const project = JSON.parse(localStorage.getItem(key));
      project.content = `<h1>Workspace Guide</h1>
        <p>A practical guide to keeping project documents organized and ready to share.</p>
        <h2>Getting started</h2>
        <p>Open a project from the workspace and use folders to group related documents.</p>
        <ul><li><p>Write and format text with reusable blocks.</p></li>
        <li><p>Choose a template for your report.</p></li>
        <li><p>Review the preview before exporting a PDF.</p></li></ul>
        <h2>Next steps</h2><p>Review the project checklist with your team.</p>`;
      localStorage.setItem(key, JSON.stringify(project));
    }""")
    page.reload(wait_until="networkidle")
    page.get_by_text("Workspace Guide", exact=True).first.dblclick()
    page.locator('[contenteditable="true"]').first.wait_for(timeout=30000)
    page.wait_for_load_state("networkidle")
    page.screenshot(path=str(output / "editor.png"), animations="disabled")
    browser.close()
