# Yo'l Avto

Moshina savdosi sayti, backend va Telegram bot. Faqat Node.js 18+ kerak, hech narsa o'rnatish shart emas.

## Papka tuzilmasi

```
yol-avto-loyiha/
├── server.js            kirish nuqtasi (botni va saytni ishga tushiradi)
├── start.bat            Windows: ikki marta bosib ishga tushirish
├── build.js             hamma fayldan bitta fayl yig'adi -> dist/yol_avto.js
├── scripts/
│   ├── dev.js           npm run dev (o'zgarishda avtomatik qayta ishga tushadi)
│   └── smoke.js         npm test (sayt va API tekshiruvi)
├── package.json
├── src/
│   ├── config.js        sozlamalar va ro'yxatlar (viloyatlar, yoqilg'i turlari...)
│   ├── api.js           veb-server va API (e'lonlar, rasmlar, arizalar)
│   ├── validate.js      saytdan kelgan ma'lumotni tekshirish
│   ├── store.js         ma'lumotlar ombori (db.json va rasm fayllari)
│   ├── bot.js           Telegram bot (katalog, kredit, ariza, admin buyruqlari)
│   ├── telegram.js      Telegram API bilan ishlash
│   ├── text.js          Telegram xabarlari matni
│   ├── util.js          narx, telefon, kredit hisobi
│   ├── assets.js        sayt fayllarini berish
│   └── seed.json        13 ta namunaviy e'lon
├── public/              sayt
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── favicon.svg
└── dist/yol_avto.js     HAMMASINI o'z ichiga olgan bitta fayl (build.js yasaydi)
```

## Ishga tushirish

Avval terminalni shu papkada oching (VS Code: File -> Open Folder -> `yol-avto-loyiha`, so'ng Terminal -> New Terminal).
`dir` (yoki `ls`) da `package.json` va `server.js` ko'rinishi kerak. Keyin:

```
npm install
npm run dev
```

Brauzerda `http://localhost:8000` ni oching. `npm run dev` kodni o'zgartirsangiz serverni o'zi qayta ishga tushiradi.
Loyiha tashqi paketlarsiz ishlaydi, shuning uchun `npm install` bir zumda tugaydi.

Windows'da yana ham oson: `start.bat` fayliga ikki marta bosing. U o'zi to'g'ri papkaga kirib, hammasini bajaradi.

Ishlayotganini tekshirish: `npm test` (serverni vaqtincha ishga tushirib sayt va API ni tekshiradi).

Boshqa buyruqlar: `npm start` (qayta ishga tushirmasdan), `node server.js`.

Yoki bitta fayl bilan (papkaning keragi yo'q):

```
node dist/yol_avto.js
```

Brauzerda `http://localhost:8000` ni oching.

`public/` yoki `src/` dagi faylni o'zgartirsangiz, bitta faylni yangilash uchun `node build.js` ni qayta ishga tushiring.

## Telegram botni ulash

1. Telegramda @BotFather ga kiring, `/newbot` yozing, bot nomi va username bering. U sizga token beradi.
   Botingiz havolasi: `https://t.me/<bergan_username_ingiz>`
2. `.env.example` faylini `.env` nomiga ko'chiring va `BOT_TOKEN=` dan keyin tokenni yozing.
   Keyin `npm run dev` ni qayta ishga tushiring. (Yoki terminalda: `BOT_TOKEN="123456:ABC..." node server.js`;
   Windows PowerShell: `$env:BOT_TOKEN="123456:ABC..."; node server.js`)
3. Botga Telegramda `/id` yozing. U sizning chat ID raqamingizni qaytaradi.
4. `.env` ga `ADMIN_CHAT_IDS=11111111` deb yozing (bir nechta bo'lsa vergul bilan) va qayta ishga tushiring.

Shundan keyin saytdagi har bir ariza va yangi e'lon (barcha ma'lumoti, rasmi va tugmalari bilan)
adminlarga Telegramda keladi.

Admin buyruqlari: `/stats` (statistika), `/leads` (oxirgi arizalar), `/del 15` (e'lonni o'chirish).

## Sozlamalar (muhit o'zgaruvchilari, hammasi ixtiyoriy)

| O'zgaruvchi | Standart | Ma'nosi |
| --- | --- | --- |
| `PORT` | 8000 | sayt porti |
| `HOST` | 0.0.0.0 | tinglanadigan manzil |
| `DATA_DIR` | yol_avto_data | e'lonlar, rasmlar, arizalar papkasi |
| `CREDIT_RATE` | 22 | kredit yillik foizi |
| `USD_UZS` | 12800 | dollar kursi |
| `BOT_TOKEN`, `ADMIN_CHAT_IDS` | | Telegram bot (yuqoriga qarang) |
| `TRUST_PROXY` | | `1` bo'lsa nginx/Cloudflare orqasida haqiqiy IP olinadi |

## Eslatmalar

- Dastlabki 13 ta e'lon namuna: telefon raqamlari soxta. Haqiqiy e'lonlar kelgach `/del` bilan o'chiring.
- Ma'lumotlar `yol_avto_data` papkasidagi fayllarda saqlanadi. Undan vaqti-vaqti bilan zaxira nusxa oling.
- Internetga chiqarish uchun fayl doim ishlab turadigan serverga (VPS) qo'yiladi. HTTPS uchun oldiga nginx yoki Caddy qo'ying.
  Doim ishlashi uchun: `npm i -g pm2 && pm2 start server.js`
- Tokenni hech kimga bermang va kodga yozmang.
