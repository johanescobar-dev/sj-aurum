import { chromium } from "@playwright/test";
// Local optimized-build measurement. No CPU/network throttling; not field Core Web Vitals.
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.qualityMetrics = { lcp: 0, cls: 0 };
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          window.qualityMetrics.lcp = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (!e.hadRecentInput) window.qualityMetrics.cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const result = await page.evaluate(() => {
      const n = performance.getEntriesByType("navigation")[0];
      return {
        ttfbMs: Math.round(n.responseStart - n.startTime),
        domReadyMs: Math.round(n.domContentLoadedEventEnd),
        lcpMs: Math.round(window.qualityMetrics.lcp),
        cls: Number(window.qualityMetrics.cls.toFixed(4)),
        transferredKB: Math.round(
          performance
            .getEntriesByType("resource")
            .reduce((sum, r) => sum + r.transferSize, 0) / 1024,
        ),
      };
    });
    console.log(JSON.stringify({ width, ...result }));
    await context.close();
  }
} finally {
  await browser.close();
}
