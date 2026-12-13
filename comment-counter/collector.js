/* Runs in a Naver article tab via chrome.scripting; deliberately DOM-only. */
async function collectArticleDOM(){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 for(let i=0;i<80&&!document.querySelector('.CommentBox');i++)await sleep(250);
 const box=document.querySelector('.CommentBox');
 if(!box)return {status:'error',note:'댓글 영역을 찾지 못했습니다. 로그인·가입 권한과 게시글 접근을 확인해 주세요.',comments:[]};
 const title=document.querySelector('.title_text')?.textContent.trim()||document.querySelector('h3')?.textContent.trim()||document.title;
 const comments=new Map();let status='partial',note='댓글 페이지 구조를 확인하지 못했습니다.';const pages=new Set();
 const rows=()=>[...box.querySelectorAll('li.CommentItem')];
 const signature=()=>rows().map(e=>e.id).join('|');
 const read=()=>{for(const el of rows()){const nickname=el.querySelector('.comment_nickname')?.textContent.trim();if(!nickname||!el.id)continue;comments.set(el.id,{id:el.id,nickname,photo:!!el.querySelector('.CommentItemImage img[alt="첨부사진"], .comment_image_link img'),reply:el.classList.contains('CommentItem--reply')||el.classList.contains('reply'),date:el.querySelector('.comment_info_date')?.textContent.trim()||''});}};
 for(let page=0;page<500;page++){
  read();const sig=signature();if(pages.has(sig)&&page>0){note='같은 댓글 페이지가 반복되어 중단했습니다.';break;}pages.add(sig);
  const pagination=box.querySelector('.CommentPagination, .comment_paginate, .paginate, .Pagination');
  const more=[...box.querySelectorAll('button,a')].find(e=>/^(댓글\s*)?더\s*보기$/.test(e.textContent.trim())&&!e.disabled);
  let next=more;
  if(pagination){const controls=[...pagination.querySelectorAll('a,button')];const current=controls.find(e=>e.getAttribute('aria-current')==='page'||e.getAttribute('aria-pressed')==='true'||e.classList.contains('on')||e.classList.contains('active'));const n=Number(current?.textContent.trim());next=next||controls.find(e=>Number(e.textContent.trim())===n+1&&n>0)||controls.find(e=>/다음/.test(e.getAttribute('aria-label')||e.textContent)&&!e.disabled&&!e.classList.contains('disabled')&&e.getAttribute('aria-disabled')!=='true');if(!next&&!current){note='페이지 이동 구조를 확인하지 못했습니다. 일부 댓글만 수집됐을 수 있습니다.';break;}}
  if(!next){status='complete';note='모든 표시 가능한 댓글 페이지 수집 완료';break;}
  next.click();let changed=false;for(let t=0;t<60;t++){await sleep(250);if(signature()!==sig){changed=true;break;}}if(!changed){note='다음 댓글 페이지가 열리지 않았습니다. 일부 결과입니다.';break;}await sleep(400);
 }
 // A count mismatch must never be presented as a verified complete result.
 const countText=document.querySelector('.ArticleTool .button_comment, .ArticleTool .num, .article_info .button_comment')?.textContent;
 const expected=countText?Number(countText.replace(/[^0-9]/g,'')):null;
 if(expected!==null&&expected>comments.size){status='partial';note=`표시 댓글 ${expected}개 중 ${comments.size}개 수집. 숨김·삭제·페이지 이동을 확인해 주세요.`;}
 return {title,status,note,comments:[...comments.values()],collectedAt:new Date().toISOString()};
}
