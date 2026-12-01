// Renders the Padless poster: node pitch/poster/illustrations/render_padless.js [out.png] [out.pdf]
// Prints each block's height in mm and the page scroll height; it must equal the A1 height (3179 px) to stay one page.
const path = require('path');
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch();
  const mm = 96 / 25.4, W = Math.round(594 * mm), H = Math.round(841 * mm);
  const p = await b.newPage({viewport: {width: W, height: H}, deviceScaleFactor: 1800 / W});
  await p.goto('file://' + path.resolve(__dirname, '..', 'padless.html'));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  const m = await p.evaluate(() => {
    const P = document.querySelector('.poster');
    const kids = [...P.children].map(e => [e.className, Math.round(e.getBoundingClientRect().height / 3.7795)]);
    const last = P.lastElementChild.getBoundingClientRect().bottom;
    const ai = document.querySelector('.ai-band'); let inner = 0; [...ai.children].forEach(c => inner += c.getBoundingClientRect().height);
    return {kids, lastBottomMm: Math.round(last / 3.7795), aiSpareMm: Math.round((ai.getBoundingClientRect().height - inner) / 3.7795), scrollH: document.documentElement.scrollHeight};
  });
  console.log(JSON.stringify(m));
  await p.screenshot({path: process.argv[2] || path.resolve(__dirname, '..', 'padless-poster.png')});
  if (process.argv[3]) await p.pdf({path: process.argv[3], width: '594mm', height: '841mm', printBackground: true, preferCSSPageSize: true});
  await b.close();
})();
