# Хос олох — тест сервер

Нэмэлт багц шаардахгүй. Node 18+ хангалттай.

## Компьютер дээрээ турших
1. https://nodejs.org-оос Node суулгана.
2. Энэ хавтсанд `node server.js` гэж ажиллуулна.
3. Хөтөчөөр http://localhost:3000 нээнэ. Хоёр өөр хөтөч (эсвэл нэг нь нууц цонх) нээж туршиж болно.

## Интернэтэд гаргах (Render, үнэгүй)
1. github.com дээр бүртгүүлээд шинэ repository үүсгэнэ (жишээ нь `hosoo-ol-test`).
2. "Add file → Upload files" дарж энэ хавтсан дахь 4 файлыг (index.html, server.js, package.json, README.md) оруулаад Commit дарна.
3. render.com дээр GitHub-аараа нэвтэрнэ → New → Web Service → тэр repository-г сонгоно.
4. Тохиргоо: Runtime = Node, Build Command = (хоосон эсвэл `npm install`), Start Command = `node server.js`, Instance type = Free.
5. Create Web Service дарна. 1–3 минутын дараа `https://...onrender.com` хаяг гарна. Тэр хаягийг найздаа илгээнэ.

Анхаар: үнэгүй багц 15 минут хэн ч ороогүй бол унтдаг. Дараагийн хүн ороход 30–60 секунд хүлээгдэж байгаад сэрнэ.
