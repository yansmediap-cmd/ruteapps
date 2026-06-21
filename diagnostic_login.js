// diagnostic_login.js
const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  const consoleMsgs = [];
  const failedRequests = [];
  page.on('console', msg => {
    const type = msg.type();
    const text = msg.text();
    consoleMsgs.push({type, text});
  });
  page.on('pageerror', err => {
    errors.push({message: err.message, stack: err.stack});
  });
  page.on('requestfailed', req => {
    failedRequests.push({url: req.url(), method: req.method(), failure: req.failure().errorText});
  });
  await page.goto('https://itenary.babeltix.id/login', {waitUntil: 'networkidle2'});
  // give extra time for potential async errors
  await page.waitForTimeout(3000);
  // capture screenshot
  await page.screenshot({path: 'login_error.png', fullPage: true});
  console.log('=== CONSOLE ===');
  consoleMsgs.forEach(m => console.log(`[${m.type}] ${m.text}`));
  console.log('=== PAGE ERRORS ===');
  errors.forEach(e => console.log(e.message));
  console.log('=== FAILED REQUESTS ===');
  failedRequests.forEach(r => console.log(`${r.method} ${r.url} -> ${r.failure}`));
  await browser.close();
})();
