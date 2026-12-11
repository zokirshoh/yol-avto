'use strict';
// Kirish nuqtasi: ma'lumotlar omborini ochadi, botni va saytni ishga tushiradi.
if (parseInt(process.versions.node.split('.')[0], 10) < 18) {
  console.error(`Xato: Node.js ${process.versions.node} juda eski. Node.js 18 yoki yangiroq o'rnating: https://nodejs.org`);
  process.exit(1);
}
const { TOKEN, ADMINS } = require('./src/config');
const store = require('./src/store');
const { botMain } = require('./src/bot');
const { startServer } = require('./src/api');

process.on('unhandledRejection', (e) => console.error('Kutilmagan xato:', e));

store.dbInit();
if (TOKEN && !ADMINS.length) {
  console.error('DIQQAT: ADMIN_CHAT_IDS berilmagan. Botga /id yozib ID ni oling va qayta ishga tushiring.');
}
if (TOKEN) botMain().catch((e) => console.error("Bot to'xtadi:", e));
else console.log("BOT_TOKEN berilmagan: Telegram bot o'chiq (sayt ishlayveradi).");
startServer();
