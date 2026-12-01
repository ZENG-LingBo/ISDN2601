// Renders the Padless deck: node pitch/padless-deck/render.js
// Writes padless-deck.pdf, slides/NN.png and notes.json, and reports any slide whose content runs off the bottom.
const path = require('path'), fs = require('fs');
const {chromium} = require('playwright');
(async () => {
  const dir = __dirname, b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 1920, height: 1080}});
  await p.goto('file://' + path.join(dir, 'deck.html'));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  const info = await p.evaluate(() => [...document.querySelectorAll('section')].map((s, i) => {
    let over = 0; const r = s.getBoundingClientRect();
    s.querySelectorAll('*').forEach(e => {
      if (e.closest('aside') || e.classList.contains('foot') || e.classList.contains('pnum')) return;
      const q = e.getBoundingClientRect();
      if (q.width && (q.bottom > r.bottom - 70 || q.right > r.right - 60)) over = Math.max(over, Math.round(Math.max(q.bottom - r.bottom + 70, q.right - r.right + 60)));
    });
    const notes = (s.querySelector('aside') || {}).textContent || '';
    const title = (s.querySelector('h1, .title') || {}).textContent || '';
    return {i: i + 1, over, title: title.replace(/\s+/g, ' ').trim(), notes: notes.trim()};
  }));
  fs.writeFileSync(path.join(dir, 'notes.json'), JSON.stringify(info, null, 1));
  info.forEach(x => x.over > 0 && console.log('OVERFLOW slide', x.i, x.over + 'px'));
  fs.mkdirSync(path.join(dir, 'slides'), {recursive: true});
  const els = await p.$$('section');
  for (let i = 0; i < els.length; i++) {
    await els[i].screenshot({path: path.join(dir, 'slides', String(i + 1).padStart(2, '0') + '.png')});
  }
  await p.pdf({path: path.join(dir, 'padless-deck.pdf'), width: '1920px', height: '1080px', printBackground: true});
  console.log(els.length, 'slides');
  await b.close();
})();
