/* 画面が組み上がってから見せる（2027-01-02）：blocking="render" defer で読み、ページを最後まで読んだ時に1回だけ動く。
   帯とタブをここで先に付けるので、切りかわりの動きの間、帯とタブは動かない（中身は hiroba-app.js の onReady） */
if (window.haJunbi) window.haJunbi();
