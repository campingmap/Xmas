'use strict';
(() => {
  const panel = document.getElementById('groupReport');
  const table = document.getElementById('groupRows');
  const summary = document.getElementById('groupSummary');
  const format = new Intl.NumberFormat('ko-KR',{style:'percent',maximumFractionDigits:1});
  const pct = (count,total) => total ? format.format(count/total) : '—';
  let displayedAt = 0;

  function show(result) {
    if (result?.version!==1 || !Array.isArray(result.groups) || !result.groups.length) return;
    const updatedAt = Date.parse(result.updatedAt);
    if (!Number.isFinite(updatedAt) || updatedAt<displayedAt) return;
    displayedAt = updatedAt;
    const possibleScore = result.eventWeightTotal ?? result.eventCount;
    const rows = result.groups.map(group => {
      const row = document.createElement('tr');
      const counts = [group.group+'조', group.assigned, group.participated,
        pct(group.participated,group.assigned), group.all, group.photos,
        pct(group.weightedEventParticipations ?? group.eventParticipations,group.assigned*possibleScore)];
      for (const [index,value] of counts.entries()) {
        const cell = document.createElement(index===0?'th':'td');
        if (index===0) cell.scope='row';
        cell.textContent=value;
        row.append(cell);
      }
      return row;
    });
    table.replaceChildren(...rows);
    const assigned=result.groups.reduce((n,g)=>n+g.assigned,0);
    const participated=result.groups.reduce((n,g)=>n+g.participated,0);
    const score=result.groups.reduce((n,g)=>n+(g.weightedEventParticipations ?? g.eventParticipations),0);
    const checked = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(updatedAt);
    summary.textContent=`${result.groups.length}개 조 · 배정 ${assigned}가족 · 인증 ${participated}가족 · 전체 평균 ${pct(score,assigned*possibleScore)} · 집계 ${checked}`;
    document.getElementById('groupUnmatched').textContent = result.unmatched ? `배치표와 대조되지 않은 닉네임 ${result.unmatched}명은 조별 집계에서 제외했습니다.` : '';
    panel.hidden=false;
  }

  addEventListener('hocamp:group-results', event=>show(event.detail));
  fetch('group-results.json',{cache:'no-store',signal:AbortSignal.timeout(8000)})
    .then(response=>response.ok?response.json():null).then(show).catch(()=>{});
})();
