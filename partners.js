(() => {
  'use strict';
  const button = document.getElementById('share-page');
  const status = document.getElementById('share-status');
  const shareUrl = 'https://campingmap.github.io/Xmas/partners.html';
  let timer;

  function announce(message) {
    clearTimeout(timer);
    status.textContent = message;
    status.classList.add('visible');
    timer = setTimeout(() => status.classList.remove('visible'), 4000);
  }

  async function copyLink() {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        return;
      } catch (_) {
        // Some in-app browsers expose the API but deny clipboard permission.
      }
    }
    const input = document.createElement('textarea');
    input.value = shareUrl;
    input.setAttribute('readonly', '');
    input.setAttribute('aria-label', '공유할 필독 공지 주소');
    input.style.cssText = 'position:fixed;top:0;left:-9999px;font-size:16px';
    document.body.appendChild(input);
    input.select();
    input.setSelectionRange(0, input.value.length);
    let copied;
    try {
      copied = document.execCommand('copy');
    } finally {
      input.remove();
      button.focus({ preventScroll: true });
    }
    if (!copied) throw new Error('Copy unavailable');
  }

  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (navigator.share) {
        try {
          await navigator.share({
            title: '미클캠 사이트 필독 공지',
            text: '사이트 배치와 행사 일정, 파트너사 이벤트를 확인해 주세요.',
            url: shareUrl
          });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      await copyLink();
      announce('필독 공지 링크를 복사했어요.');
    } catch (_) {
      announce('공유가 어려우면 브라우저 주소창의 링크를 복사해 주세요.');
    } finally {
      button.disabled = false;
    }
  });
})();
