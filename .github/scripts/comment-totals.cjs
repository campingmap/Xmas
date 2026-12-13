const {createHash} = require('node:crypto');

const articleIds = [5182, 5181, 5180, 5179, 5178, 5176, 5175, 5174, 5173, 5172];
const commentKey = (articleId, commentId) => createHash('sha256')
  .update(`hocamp-event:${articleId}:${commentId}`).digest('hex').slice(0, 32);

function merge(previous, completed, checkedAt) {
  const snapshot = previous ? structuredClone(previous) : {version: 1, updatedAt: checkedAt, posts: [], people: []};
  const people = new Map(snapshot.people.map(person => [person.nickname, person]));
  for (const [articleId, post] of completed) {
    let entry = snapshot.posts.find(item => item.articleId === articleId);
    if (!entry) {
      entry = {articleId, title: post.title, total: 0, photo: 0, seen: []};
      snapshot.posts.push(entry);
    }
    const seen = new Set(entry.seen);
    entry.title = post.title;
    entry.checkedAt = checkedAt;
    for (const comment of post.comments) {
      const key = commentKey(articleId, comment.id);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!people.has(comment.nickname)) people.set(comment.nickname, {nickname: comment.nickname, counts: {}});
      const counts = people.get(comment.nickname).counts[articleId] ||= {total: 0, photo: 0};
      counts.total++;
      if (comment.photo) {
        counts.photo++;
        entry.photo++;
      }
    }
    entry.seen = [...seen];
    entry.total = seen.size;
  }
  if (completed.size) snapshot.updatedAt = checkedAt;
  snapshot.posts.sort((a, b) => articleIds.indexOf(a.articleId) - articleIds.indexOf(b.articleId));
  snapshot.people = [...people.values()].sort((a, b) => a.nickname.localeCompare(b.nickname, 'ko'));
  snapshot.checkedCount = completed.size;
  return snapshot;
}

module.exports = {articleIds, merge};
