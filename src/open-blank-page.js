import './theme-toggle.js';
import './cookie-notice.js';

const button = document.querySelector('#open-blank-page');
const status = document.querySelector('#blank-page-status');

button?.addEventListener('click', () => {
  const blankPage = window.open('about:blank', '_blank');
  if (!blankPage) {
    status.textContent = 'Allow pop-ups to open this page in a blank tab.';
    return;
  }

  blankPage.document.title = document.title;
  Object.assign(blankPage.document.documentElement.style, {
    width: '100%',
    height: '100%',
    margin: '0',
    overflow: 'hidden',
  });
  Object.assign(blankPage.document.body.style, {
    width: '100%',
    height: '100%',
    margin: '0',
    overflow: 'hidden',
  });

  const frame = blankPage.document.createElement('iframe');
  frame.title = document.title;
  frame.src = window.location.href;
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0';
  blankPage.document.body.replaceChildren(frame);
  status.textContent = 'Opened a fresh copy in a blank tab. Saved chats remain available there.';
});
