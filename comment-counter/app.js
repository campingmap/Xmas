'use strict';
const $=id=>document.getElementById(id), isExtension=location.protocol==='chrome-extension:', STORAGE='hocamp-photo-v1';
let data={version:1,posts:[]},busy=false;
let sharedPeople = null;
let latestShared = null;
const SHARED_CACHE = 'hocamp-shared-v3';
const excludedSharedNicknames = new Set(['호이대전', '쭈리대전']);
const status=message=>{$('progress').textContent=message;};
const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(data));}catch{status('브라우저 저장 공간이 부족합니다. JSON 파일로 저장해 주세요.');}}
const eventBrands = new Map([
  ['5182', '아이앤유 키즈풀'], ['5181', '쎄마비'], ['5180', '캠핑본'], ['5179', '꾸버스'],
  ['5178', '알마센'], ['5176', '아민푸드'], ['5175', '배꼽한상 & 배꼽푸드'],
  ['5174', '소스마녀'], ['5173', '조선미담'], ['5172', '올따옴'],
  ['5184', '스노우라인'], ['5185', '파빌라'], ['5187', '맥스부탄'], ['5188', '캠핑여지도']
]);
function postLabel(post) {
  const id = post.url.split('/').at(-1);
  const brand = eventBrands.get(id) || post.title || post.url;
  return id === '5188' ? `${brand} (2배)` : brand;
}

function postCount(counts, post, unknown = '?') {
  return counts[post.url] ?? (post.status === 'complete' ? 0 : unknown);
}

function render() {
  const people = sharedPeople || CampCore.aggregate(data.posts);
  const photoView = document.querySelector('input[name="comment-view"]:checked').value === 'photo';
  const query = $('search').value.trim().toLocaleLowerCase();
  const visible = people.filter(person =>
    (!photoView || person.total > 0) && person.nickname.toLocaleLowerCase().includes(query)
  );
  if (!photoView) {
    visible.sort((a, b) => b.all - a.all || a.nickname.localeCompare(b.nickname, 'ko'));
  }

  const setCount = (id, count, unit) => {
    $(id).replaceChildren(document.createTextNode(count.toLocaleString('ko-KR')), node('small', unit));
  };
  setCount('commentCount', people.reduce((sum, person) => sum + person.all, 0), '개');
  setCount('photoCount', people.reduce((sum, person) => sum + person.total, 0), '개');
  setCount('peopleCount', people.length, '명');
  setCount('postCount', data.posts.filter(post => post.status === 'complete').length, '개 글');

  const head = node('tr');
  const totals = photoView ? ['포토댓글', '전체 댓글'] : ['전체 댓글', '포토댓글'];
  for (const title of ['닉네임', ...totals]) {
    const cell = node('th', title);
    cell.scope = 'col';
    head.append(cell);
  }
  for (const post of data.posts) {
    const cell = node('th', postLabel(post));
    cell.scope = 'col';
    cell.title = post.title || post.url;
    head.append(cell);
  }
  $('thead').replaceChildren(head);
  const rows = document.createDocumentFragment();
  for (const person of visible) {
    const row = node('tr');
    const name = node('td');
    if (sharedPeople) {
      name.textContent = person.nickname;
    } else {
      const button = node('button', person.nickname, 'nick');
      button.onclick = () => showDetail(person, photoView);
      name.append(button);
    }
    const counts = photoView ? [person.total, person.all] : [person.all, person.total];
    row.append(name, node('td', String(counts[0]), 'count'), node('td', String(counts[1])));
    for (const post of data.posts) {
      row.append(node('td', String(postCount(photoView ? person.byPost : person.allByPost, post))));
    }
    rows.append(row);
  }
  $('tbody').replaceChildren(rows);

  $('empty').hidden = visible.length > 0;
  const emptyTitle = data.posts.length ? '조건에 맞는 참여자가 없어요' : '집계 결과가 없습니다';
  const emptyHint = data.posts.length ? '검색 조건과 게시글 수집 상태를 확인해 주세요.' :
    isExtension ? '게시글 링크를 입력하고 집계를 시작해 보세요.' : 'PC에서 저장한 JSON 파일을 불러오세요.';
  $('empty').replaceChildren(node('b', emptyTitle), document.createTextNode(emptyHint));

  $('posts').replaceChildren();
  data.posts.forEach(post => {
    const card = node('div', undefined, 'post ' + post.status);
    const link = node('a', postLabel(post));
    link.href = post.url;
    link.title = post.title || post.url;
    link.target = '_blank';
    link.rel = 'noopener';
    const labels = {complete: '완료', partial: '일부 수집', error: '수집 실패', pending:'수집 대기'};
    const total = sharedPeople ? post.total : post.comments.length;
    const photos = sharedPeople ? post.photo : post.comments.filter(comment => comment.photo).length;
    card.append(link, node('small', `전체 ${total}개 · 포토 ${photos}개 · ${labels[post.status]}`));
    if (post.note) card.append(node('small', post.note));
    if (post.collectedAt) card.append(node('small', new Date(post.collectedAt).toLocaleString('ko-KR')));
    $('posts').append(card);
  });
  for (const id of ['collect', 'clear', 'import', 'importButton']) $(id).disabled = busy;
}

function showDetail(person, photoView) {
  $('detailTitle').textContent = person.nickname;
  const content = $('detailBody');
  content.replaceChildren(node('p', `전체 ${person.all}개 · 포토 ${person.total}개`));
  const items = photoView ? person.items.filter(comment => comment.photo) : person.items;
  for (const comment of items) {
    const row = node('div', undefined, 'detail-row');
    const link = node('a', comment.title || comment.url);
    link.href = comment.url;
    link.target = '_blank';
    link.rel = 'noopener';
    const type = `${comment.photo ? '사진' : '일반'} ${comment.reply ? '답글' : '댓글'}`;
    row.append(link, node('div', [type, comment.date].filter(Boolean).join(' · ')), node('small', `댓글 ID ${comment.id}`));
    content.append(row);
  }
  $('detail').showModal();
}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function csvCell(v){let s=String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
async function collect(){
 if(busy)return;
 if(!isExtension){$('setup').open=true;status('자동 수집은 크롬 확장 프로그램에서 실행해 주세요. 아래 설치 안내를 확인하거나 수집한 JSON을 불러오세요.');$('setup').scrollIntoView({behavior:'smooth',block:'center'});return;}
 let links;try{const lines=$('links').value.split(/\n/).map(s=>s.trim()).filter(Boolean);if(!lines.length)throw Error('게시글 링크를 입력해 주세요.');links=[...new Set(lines.map(CampCore.normalizeLink))];if(links.length>100)throw Error('한 번에 최대 100개까지 집계할 수 있습니다.');}catch(e){status(e.message);return;}
 busy=true;data={version:1,posts:[]};render();
 try{for(let i=0;i<links.length;i++){const url=links[i],articleId=url.split('/').pop();status(`${i+1}/${links.length} 게시글 수집 중… 집계 화면을 닫지 마세요.`);let tab;
  try{tab=await chrome.tabs.create({url:`https://cafe.naver.com/ca-fe/cafes/30946666/articles/${articleId}`,active:false});for(let t=0;t<80;t++){const state=await chrome.tabs.get(tab.id);if(state.status==='complete')break;await new Promise(r=>setTimeout(r,250));}
   const results=await chrome.scripting.executeScript({target:{tabId:tab.id},func:collectArticleDOM});const result=results[0]?.result;if(!result)throw Error('수집 결과가 없습니다.');data.posts.push({url,...result});
  }catch(e){data.posts.push({url,title:url,status:'error',note:e.message||'게시글을 열지 못했습니다.',comments:[],collectedAt:new Date().toISOString()});}finally{if(tab)await chrome.tabs.remove(tab.id).catch(()=>{});}
  persist();render();await new Promise(r=>setTimeout(r,600));
 }status(`집계 종료 · 완료 ${data.posts.filter(p=>p.status==='complete').length}개, 일부 수집 ${data.posts.filter(p=>p.status==='partial').length}개, 실패 ${data.posts.filter(p=>p.status==='error').length}개`);
 }finally{busy=false;render();}
}
$('collect').onclick = collect;
$('search').oninput = render;
for (const input of document.querySelectorAll('input[name="comment-view"]')) input.onchange = render;
$('close').onclick = () => $('detail').close();
$('openImport').onclick = $('openSaved').onclick = $('importButton').onclick = () => $('import').click();
$('csv').onclick = () => {
  if (!data.posts.length) {
    (sharedPeople ? $('sharedStatus') : $('progress')).textContent = '아직 저장할 결과가 없습니다.';
    return;
  }
  const titles = data.posts.flatMap(post => [`${postLabel(post)} (전체)`, `${postLabel(post)} (포토)`]);
  const people = [...(sharedPeople || CampCore.aggregate(data.posts))];
  people.sort((a, b) => b.all - a.all || a.nickname.localeCompare(b.nickname, 'ko'));
  const rows = [['닉네임', '전체 댓글 합계', '포토댓글 합계', ...titles]];
  for (const person of people) {
    const counts = data.posts.flatMap(post => [
      postCount(person.allByPost, post, '미확인'), postCount(person.byPost, post, '미확인')
    ]);
    rows.push([person.nickname, person.all, person.total, ...counts]);
  }
  rows.push([], ['게시글', '수집 상태', '안내'], ...data.posts.map(post => [post.url, post.status, post.note]));
  download('호캠프-댓글집계.csv', '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
};
$('save').onclick=()=>download('호캠프-포토댓글.json',JSON.stringify(data,null,2),'application/json');
$('import').onchange=async e=>{if(busy)return;try{const file=e.target.files[0];if(!file)return;if(file.size>20000000)throw Error('20MB 이하 파일을 선택해 주세요.');data=CampCore.validateData(JSON.parse(await file.text()));sharedPeople=null;if(!isExtension)$('sharedStatus').textContent='이 기기에서 연 JSON 파일을 보고 있습니다.';const unique=new Map(data.posts.map(p=>[p.url,p]));data.posts=[...unique.values()];persist();render();status('집계 결과를 불러왔습니다.');document.querySelector('.results').scrollIntoView({block:'start'});}catch(error){status(error.message);}finally{e.target.value='';}};
$('clear').onclick=()=>{if(busy)return;data={version:1,posts:[]};persist();render();status('저장된 집계 결과를 비웠습니다.');};
try{const saved=localStorage.getItem(STORAGE);if(saved)data=CampCore.validateData(JSON.parse(saved));}catch{status('저장된 데이터를 읽지 못했습니다. 다시 집계해 주세요.');}
if (isExtension) {
  $('mode').textContent = '크롬 확장 프로그램';
  $('setup').hidden = true;
  $('webImport').hidden = true;
  $('collect').hidden = false;
  status('네이버에 로그인한 크롬에서 바로 집계할 수 있어요.');
}
render();

function renderPrintDelta(panel, result) {
  if (!panel) return;
  if (result?.basis !== 'individual') {
    panel.hidden = true;
    return;
  }
  const format = new Intl.NumberFormat('ko-KR');
  const baseline = new Intl.DateTimeFormat('ko-KR', {
    timeZone:'Asia/Seoul', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  }).format(new Date(result.capturedAt));
  panel.querySelector('.print-delta-summary').replaceChildren(
    node('strong', `추가 인쇄 필요 ${format.format(result.tickets)}장`),
    ` · 새 댓글 ${format.format(result.comments)}개 · 새 포토댓글 ${format.format(result.photos)}개`
  );
  const printed = result.printedTickets ? ` · 추가 인쇄분 ${format.format(result.printedTickets)}장 반영` : '';
  panel.querySelector('.hint').textContent = `${baseline} 수집분 기준${printed} · 참가자마다 이벤트별 1장, 캠핑여지도는 2장입니다. 추가 인쇄 수량은 사이트별로 이미 인쇄한 수량을 뺀 값입니다.`;
  const batchHistory = panel.querySelector('.print-delta-batches');
  if (batchHistory) {
    const batches = result.batches ?? [];
    const lastBatch = batches.at(-1);
    panel.querySelector('h2').textContent = lastBatch ? `${lastBatch.number}차 PDF 이후` : '추가 인쇄본 이후';
    batchHistory.hidden = !batches.length;
    batchHistory.textContent = `PDF 기록 · ${batches.map(({number,tickets})=>`${number}차 ${format.format(tickets)}장`).join(' · ')}`;
  }
  const unassigned = panel.querySelector('.print-delta-unassigned');
  if (unassigned) {
    unassigned.hidden = result.unassigned.length===0;
    unassigned.textContent = `사이트 미배정 · ${result.unassigned.map(({nickname,tickets})=>`${nickname} ${format.format(tickets)}장`).join(' · ')}`;
  }
  panel.querySelector('tbody').replaceChildren(...result.families.map(({site,printed,tickets,people}) => {
    const row = node('tr');
    const siteCell = node('th', site);
    siteCell.scope = 'row';
    const participants = node('td');
    participants.append(...people.map(person=>node('div', `${person.nickname} ${format.format(person.tickets)}장`)));
    row.append(siteCell, participants, node('td', `${format.format(printed)}장`), node('td', `${format.format(tickets)}장`));
    return row;
  }));
  panel.querySelector('details').hidden = result.families.length === 0;
  panel.hidden = false;
}


function applyShared(snapshot) {
  if (snapshot?.version !== 1 || !Array.isArray(snapshot.posts) || !Array.isArray(snapshot.people) ||
    !Number.isFinite(Date.parse(snapshot.updatedAt))) {
    throw Error('공유 집계 형식을 확인할 수 없습니다.');
  }
  if (latestShared && Date.parse(latestShared.updatedAt) > Date.parse(snapshot.updatedAt)) snapshot = latestShared;
  const excluded = snapshot.people.filter(({nickname}) => excludedSharedNicknames.has(nickname.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '')));
  const posts = snapshot.posts.map(post => ({
    url: CampCore.normalizeLink(`https://cafe.naver.com/hocamp/${post.articleId}`),
    id: post.articleId,
    title: post.title,
    status: post.checkedAt ? 'complete' : 'pending',
    note: '',
    collectedAt: post.checkedAt,
    total: post.total - excluded.reduce((sum, person) => sum + (person.counts[post.articleId]?.total || 0), 0),
    photo: post.photo - excluded.reduce((sum, person) => sum + (person.counts[post.articleId]?.photo || 0), 0)
  }));
  sharedPeople = snapshot.people.filter(person => !excluded.includes(person)).map(person => {
    const row = {nickname: person.nickname, all: 0, total: 0, allByPost: {}, byPost: {}};
    for (const post of posts) {
      const counts = person.counts[post.id];
      if (!counts) continue;
      row.all += counts.total;
      row.total += counts.photo;
      row.allByPost[post.url] = counts.total;
      row.byPost[post.url] = counts.photo;
    }
    return row;
  }).sort((a, b) => b.total - a.total || a.nickname.localeCompare(b.nickname, 'ko'));
  data = {version: 1, posts};
  latestShared = snapshot;
  renderPrintDelta($('supplementalPrintReport'), snapshot.pdfPrintDelta ?? snapshot.supplementalPrintDelta);
  renderPrintDelta($('printDeltaReport'), snapshot.printDelta);
  if (snapshot.groups) dispatchEvent(new CustomEvent('hocamp:group-results',{detail:snapshot.groups}));
  try {localStorage.setItem(SHARED_CACHE, JSON.stringify(snapshot));} catch {}
  render();
  const checked = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short'
  }).format(new Date(snapshot.updatedAt));
  $('sharedStatus').textContent = `저장된 집계 ${checked} · 게시글 ${snapshot.checkedCount}/${posts.length}개 확인`;
}

const operatorOrigin = location.hostname === '127.0.0.1' ? 'http://127.0.0.1:8788' :
  'https://hocamp-comment-operator.hoyjjury.workers.dev';
let mappingKey = '';
let submittingRequest = false;
let watchTimer;
let watchUntil = 0;

async function operatorFetch(path, key, body) {
  const request = path === '/results' ? {cache:'no-store'} : {method:'POST', headers:{}};
  if (key) request.headers.Authorization = `Bearer ${key}`;
  if (body) {
    request.headers['Content-Type']='application/json';
    request.body=JSON.stringify(body);
  }
  const response = await fetch(operatorOrigin + path, {...request, signal:AbortSignal.timeout(10000)});
  const payload = await response.json().catch(()=>null);
  if (!response.ok || !payload) throw Error(payload?.error || '운영 PC 수집 서버에 연결할 수 없습니다.');
  return payload;
}

function operatorStatus(payload) {
  const job = payload.job;
  const total = job?.total ?? payload.snapshot.posts.length;
  const text = {
    queued:'요청 접수 · 운영 PC 응답 대기 중',
    running:`수집 중 · 게시글 ${job?.checked ?? 0}/${total}개 확인`,
    done:`수집 완료 · 새 댓글 ${job?.added ?? 0}개 · 새 포토댓글 ${job?.addedPhotos ?? 0}개`,
    partial:`일부 수집 · 게시글 ${job?.checked ?? 0}/${total}개 확인 · 새 댓글 ${job?.added ?? 0}개`,
    failed:'댓글을 확인할 수 없습니다. 운영 PC의 네이버 로그인 상태를 확인해 주세요.',
    timeout:'10분 이내에 수집을 끝내지 못했습니다. 운영 PC를 확인하고 다시 요청해 주세요.'
  };
  const running = ['queued','running'].includes(job?.phase);
  let status = job ? text[job.phase] : '운영 PC 연결됨';
  if (!payload.workerOnline) status = running ? '운영 PC 응답이 끊겼습니다. 재연결을 기다리는 중입니다.' : '운영 PC 오프라인';
  $('operatorStatus').textContent = status;
  $('requestComments').disabled = running || submittingRequest;
  return running;
}

async function updateFromOperator(payload) {
  const data = payload || await operatorFetch('/results');
  applyShared(data.snapshot);
  return operatorStatus(data);
}

function watchJob() {
  clearTimeout(watchTimer);
  watchTimer = setTimeout(async () => {
    try {
      const pending = await updateFromOperator();
      if (pending && Date.now() < watchUntil) watchJob();
    } catch {
      $('operatorStatus').textContent = '연결을 다시 확인하고 있습니다. 이전 집계를 계속 표시합니다.';
      if (Date.now() < watchUntil) watchJob();
      else $('requestComments').disabled = false;
    }
  }, 3500);
}

async function requestComments() {
  submittingRequest = true;
  $('requestComments').disabled = true;
  let pending = false;
  try {
    pending = await updateFromOperator(await operatorFetch('/request'));
    if (pending) {
      watchUntil = Date.now() + 10 * 60 * 1000 + 10000;
      watchJob();
    }
  } catch (error) {
    $('operatorStatus').textContent = error.message;
  } finally {
    submittingRequest = false;
    $('requestComments').disabled = pending;
  }
}

let aliasDirectory;
function selectedAlias() {
  const nickname = $('aliasName').value.trim();
  const person = aliasDirectory?.people.find(entry=>entry.nickname === nickname);
  $('aliasSlot').value = person?.manual ? (person.slot || 'unassigned') : 'default';
  const team = aliasDirectory?.slots.find(entry=>entry.slot === person?.slot);
  $('aliasStatus').textContent = team ? `현재 ${team.group}조 · ${team.site || team.slot} · ${team.nickname}` :
    (nickname ? '현재 연결된 팀이 없습니다.' : '연결할 닉네임을 입력하세요.');
}

async function loadAliasOptions() {
  const adminKey = $('aliasKey').value.trim() || mappingKey;
  if (!adminKey) throw Error('웹 운영 키를 먼저 입력해 주세요.');
  aliasDirectory = await operatorFetch('/mapping',adminKey);
  mappingKey = adminKey;
  $('aliasKey').value = '';
  const choices = [new Option('기본 연결 사용','default'),new Option('조에 배정하지 않기','unassigned')];
  for (const {group,slot,site,nickname} of aliasDirectory.slots) choices.push(new Option(`${group}조 · ${site || slot} · ${nickname}`,slot));
  $('aliasSlot').replaceChildren(...choices);
  $('aliasPeople').replaceChildren(...aliasDirectory.people.map(({nickname})=>new Option(nickname,nickname)));
  $('aliasForm').hidden = false;
  selectedAlias();
}

async function saveAlias(event) {
  event.preventDefault();
  const nickname = $('aliasName').value.trim();
  const choice = $('aliasSlot').value;
  $('saveAlias').disabled = true;
  try {
    const action = choice==='default' ? 'reset' : 'set';
    const slot = choice==='unassigned' ? null : choice;
    const payload = await operatorFetch('/mapping',mappingKey,{action,nickname,slot});
    await updateFromOperator(payload);
    await loadAliasOptions();
    $('aliasStatus').textContent = `${nickname} 연결을 저장하고 조별 집계를 갱신했습니다.`;
  } catch (error) {
    $('aliasStatus').textContent = error.message;
  } finally {
    $('saveAlias').disabled = false;
  }
}

async function refreshShared() {
  const button = $('reloadShared');
  button.disabled = true;
  try {
    if (location.hostname === 'campingmap.github.io' || location.hostname === '127.0.0.1') {
      try {
        const pending = await updateFromOperator();
        if (pending) {
          watchUntil = Date.now() + 10 * 60 * 1000 + 10000;
          watchJob();
        }
        return;
      } catch {
        $('operatorStatus').textContent = '운영 PC 수집 서버에 연결할 수 없습니다.';
      }
    }
    const liveSource = 'https://raw.githubusercontent.com/campingmap/Xmas/main/comment-counter/shared-results.json';
    const baseSource = new URL('shared-results.json', location.href);
    const liveURL = new URL(liveSource);
    liveURL.searchParams.set('v', String(Math.floor(Date.now() / 60000)));
    const response = await fetch(location.hostname === 'campingmap.github.io' ? liveURL : baseSource,
      {cache: 'no-store', signal: AbortSignal.timeout(12000)});
    if (!response.ok) throw Error('공유 집계를 가져올 수 없습니다.');
    applyShared(await response.json());
  } catch {
    if (!sharedPeople) {
      try {
        const fallback = await fetch('shared-results.json', {signal: AbortSignal.timeout(6000)});
        if (!fallback.ok) throw Error('공유 집계 없음');
        applyShared(await fallback.json());
        $('sharedStatus').textContent += ' · 배포 시점에 저장된 결과';
        return;
      } catch {
        $('sharedStatus').textContent = '공유 결과를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
      }
    } else {
      $('sharedStatus').textContent = '새로고침에 실패했습니다. 이전에 불러온 결과를 표시합니다.';
    }
  } finally {
    button.disabled = false;
  }
}

if (!isExtension) {
  document.body.classList.add('shared-mode');
  $('sharedToolbar').hidden = false;
  for (const id of ['localPanel', 'localFiles', 'localPrivacy']) $(id).hidden = true;
  $('tableHint').textContent = '전체 댓글과 포토댓글을 전환해 게시글별 건수를 확인할 수 있어요.';
  $('empty').textContent = '공유 집계를 불러오는 중입니다.';
  try {
    localStorage.removeItem('miclcamp-operator-collection-key');
    const cached = localStorage.getItem(SHARED_CACHE);
    if (cached) applyShared(JSON.parse(cached));
  } catch {};
  $('reloadShared').onclick = refreshShared;
  $('openOperator').onclick = () => { $('operatorDialog').showModal(); };
  $('closeOperator').onclick = () => $('operatorDialog').close();
  $('requestComments').onclick = requestComments;
  $('aliasForm').onsubmit = saveAlias;
  $('aliasName').oninput = selectedAlias;
  $('loadAliases').onclick = () => loadAliasOptions().catch(error => { $('aliasStatus').textContent=error.message; });
  setInterval(() => {
    if (sharedPeople && !document.hidden && !$('reloadShared').disabled) refreshShared();
  },60000);
  refreshShared();
}
