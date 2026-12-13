/* Shared, dependency-free aggregation. No comment text or image URLs are retained. */
(function(root){
function normalizeLink(value){const u=new URL(value.trim());if(u.protocol!=='https:'||u.hostname!=='cafe.naver.com')throw Error('https://cafe.naver.com/hocamp/게시글번호 형식으로 입력해 주세요.');let id=u.pathname.match(/^\/hocamp\/(\d+)\/?$/)?.[1]||u.pathname.match(/^\/ca-fe\/cafes\/30946666\/articles\/(\d+)\/?$/)?.[1];if(!id&&/^\/ArticleRead\.(nhn|naver)$/.test(u.pathname)&&u.searchParams.get('clubid')==='30946666')id=u.searchParams.get('articleid');if(!id||!/^\d+$/.test(id))throw Error('호의로운 캠핑단 게시글 링크만 사용할 수 있습니다.');return 'https://cafe.naver.com/hocamp/'+id;}
function validateData(data){if(data?.version!==1||!Array.isArray(data.posts)||data.posts.length>200)throw Error('지원하지 않는 집계 파일입니다.');return {version:1,posts:data.posts.map(p=>{const url=normalizeLink(p.url);if(!['complete','partial','error'].includes(p.status)||!Array.isArray(p.comments)||p.comments.length>100000)throw Error('게시글 데이터가 올바르지 않습니다.');const seen=new Set();return {url,title:String(p.title||url).slice(0,300),status:p.status,note:String(p.note||'').slice(0,500),collectedAt:String(p.collectedAt||''),comments:p.comments.map(c=>{if(!c.id||typeof c.nickname!=='string'||typeof c.photo!=='boolean'||typeof c.reply!=='boolean')throw Error('댓글 데이터가 올바르지 않습니다.');return {id:String(c.id),nickname:c.nickname.trim().slice(0,100),photo:c.photo,reply:c.reply,date:String(c.date||'').slice(0,60)};}).filter(c=>{if(seen.has(c.id))return false;seen.add(c.id);return !!c.nickname;})};})};}
function aggregate(posts) {
  const people = new Map();
  for (const post of posts) {
    const seen = new Set();
    for (const comment of post.comments) {
      if (seen.has(comment.id)) continue;
      seen.add(comment.id);
      if (!people.has(comment.nickname)) {
        people.set(comment.nickname, {nickname: comment.nickname, total: 0, all: 0, byPost: {}, allByPost: {}, items: []});
      }
      const person = people.get(comment.nickname);
      person.all++;
      person.allByPost[post.url] = (person.allByPost[post.url] || 0) + 1;
      if (comment.photo) {
        person.total++;
        person.byPost[post.url] = (person.byPost[post.url] || 0) + 1;
      }
      person.items.push({...comment, url: post.url, title: post.title});
    }
  }
  return [...people.values()].sort((a, b) => b.total - a.total || a.nickname.localeCompare(b.nickname, 'ko'));
}
root.CampCore={normalizeLink,validateData,aggregate};if(typeof module!=='undefined')module.exports=root.CampCore;
})(globalThis);
