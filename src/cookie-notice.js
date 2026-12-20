const noticeKey = 'local-studio-cookie-notice-v1';

function showCookieNotice() {
  try {
    if (localStorage.getItem(noticeKey) === 'dismissed') return;
  } catch (error) {
    console.warn('Could not read the cookie notice preference.', error);
  }

  const notice = document.createElement('aside');
  notice.className = 'cookie-notice';
  notice.id = 'cookie-notice';
  notice.setAttribute('aria-labelledby', 'cookie-notice-title');
  notice.innerHTML = `
    <div class="cookie-notice-copy">
      <strong id="cookie-notice-title">Cookies &amp; browser storage</strong>
      <p>We don’t use tracking cookies. Local Studio uses browser storage for chats and preferences. <a href="./privacy.html">Read the Privacy Policy</a>.</p>
    </div>
    <button class="cookie-notice-dismiss" type="button">Got it</button>
  `;

  const dismiss = () => {
    try {
      localStorage.setItem(noticeKey, 'dismissed');
    } catch (error) {
      console.warn('Could not save the cookie notice preference.', error);
    }
    notice.remove();
  };
  notice.querySelector('.cookie-notice-dismiss').addEventListener('click', dismiss);
  document.body.append(notice);
}

function initializeCookieNotice() {
  showCookieNotice();

  document.querySelectorAll('[data-cookie-settings]').forEach((button) => {
    button.addEventListener('click', () => {
      try {
        localStorage.removeItem(noticeKey);
      } catch (error) {
        console.warn('Could not reset the cookie notice preference.', error);
      }
      if (!document.querySelector('#cookie-notice')) showCookieNotice();
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeCookieNotice, { once: true });
} else {
  initializeCookieNotice();
}
