const {readFile, writeFile} = require('node:fs/promises');
const {resolve} = require('node:path');
const {chromium} = require('playwright');
const {articleIds, merge} = require('./comment-totals.cjs');

const root = resolve(__dirname, '../..');
const output = resolve(root, 'comment-counter/shared-results.json');
const collector = resolve(root, 'comment-counter/collector.js');

async function main() {
  const previous = JSON.parse(await readFile(output, 'utf8'));
  const collectSource = await readFile(collector, 'utf8');
  const completed = new Map();
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({locale: 'ko-KR'});
    const page = await context.newPage();
    await page.route('**/*', route => {
      if (['image', 'media', 'font'].includes(route.request().resourceType())) return route.abort();
      return route.continue();
    });
    for (const id of articleIds) {
      try {
        const path = `/ca-fe/cafes/30946666/articles/${id}`;
        const response = await page.goto(`https://cafe.naver.com${path}`, {waitUntil: 'domcontentloaded', timeout: 25000});
        if (!response?.ok() || new URL(page.url()).pathname !== path) throw Error('게시글 접근 실패');
        await page.waitForFunction(() => {
          const label = document.querySelector('.ArticleTool .button_comment')?.textContent;
          const count = label?.match(/댓글\s*([\d,]+)/)?.[1];
          return count != null && (Number(count.replaceAll(',', '')) === 0 || !!document.querySelector('.CommentBox li.CommentItem'));
        }, undefined, {timeout: 15000});
        const label = await page.locator('.ArticleTool .button_comment').first().textContent({timeout: 3000});
        const expected = Number(label.match(/댓글\s*([\d,]+)/)[1].replaceAll(',', ''));
        const post = await page.evaluate(`${collectSource}\ncollectArticleDOM()`);
        if (post.status !== 'complete' || post.comments.length !== expected) throw Error('네이버 표시 댓글 수 불일치');
        completed.set(id, post);
        console.log(`${id}: ${expected} comments verified`);
      } catch {
        console.log(`${id}: previous counts kept (could not verify current comments)`);
      }
    }
  } finally {
    await browser.close();
  }
  if (!completed.size) throw Error('No posts could be verified. The existing snapshot is unchanged.');
  const snapshot = merge(previous, completed, new Date().toISOString());
  const countsChanged = JSON.stringify(snapshot.people) !== JSON.stringify(previous.people);
  if (countsChanged || snapshot.checkedCount !== previous.checkedCount) {
    await writeFile(output, JSON.stringify(snapshot) + '\n');
  }
  console.log(`Verified ${completed.size}/${articleIds.length} posts`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
