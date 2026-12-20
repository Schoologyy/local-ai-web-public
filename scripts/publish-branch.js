import { cpSync, rmSync, writeFileSync } from 'node:fs';

rmSync('assets', { recursive: true, force: true });
cpSync('dist/assets', 'assets', { recursive: true });
cpSync('dist/favicon.svg', 'favicon.svg');
cpSync('dist/coi-serviceworker.js', 'coi-serviceworker.js');
cpSync('dist/chat.html', 'chat.html');
cpSync('dist/contact.html', 'contact.html');
cpSync('dist/privacy.html', 'privacy.html');
cpSync('dist/terms.html', 'terms.html');
cpSync('dist/index.html', 'index.html');
cpSync('dist/models.html', 'models.html');
writeFileSync('.nojekyll', '');
