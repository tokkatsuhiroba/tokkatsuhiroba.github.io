/* 特活ひろば アプリの線画アイコン（Codex で作った見本 mock/ui-mihon/icons.js と同じ形。2026-12-19）
   24×24・線幅2・塗りなし・currentColor。形の表はここ1か所。 */
window.HA_ICONS = {
  douga: '<path d="M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM10 9l5 3-5 3Z"/>',   // 動画（画面と再生のしるし。Codex 2026-12-20 mock/icons3）
  manabu: '<path d="M12 6C9 4 6 3 3 4v15c3-1 6 0 9 2 3-2 6-3 9-2V4c-3-1-6 0-9 2Zm0 0v15"/>',   // 学ぶ（開いた本。2026-12-19 Codex）
  plus: '<path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 12h8m-4-4v8"/>',   // 送る（丸に＋。2026-12-19 Codex）
  home: '<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',
  hiroba: '<circle cx="12" cy="6" r="3"/><circle cx="5" cy="11" r="2"/><circle cx="19" cy="11" r="2"/><path d="M7 21v-4a5 5 0 0 1 10 0v4M2 21v-4a3 3 0 0 1 3-3m17 7v-4a3 3 0 0 0-3-3"/>',
  okuru: '<path d="M6 10H3v11h18V10h-3M12 16V3m-5 5 5-5 5 5"/>',
  komari: '<path d="M21 11a9 8 0 0 1-9 8H8l-5 3v-7a8 8 0 0 1-1-4 9 8 0 0 1 19 0Z"/><path d="M9.5 8a2.5 2.5 0 1 1 4 2c-1 .6-1.5 1-1.5 2M12 15h.01"/>',
  settei: '<path d="m10 2-.6 2.7-2 .9L5 4.7 2.7 8.3l2 1.8v3.8l-2 1.8L5 19.3l2.4-.9 2 .9.6 2.7h4l.6-2.7 2-.9 2.4.9 2.3-3.6-2-1.8v-3.8l2-1.8L19 4.7l-2.4.9-2-.9L14 2Z"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="m15 4-8 8 8 8"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  print: '<path d="M7 9V3h10v6M7 17H3v-8h18v8h-4M7 14h10v7H7zM17 11h1"/>',
  share: '<path d="M8 10H4v11h16V10h-4M12 15V2m-5 5 5-5 5 5"/>',
  camera: '<path d="M3 7h4l2-4h6l2 4h4v14H3z"/><circle cx="12" cy="13" r="4"/>',
  photo: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',
  bell: '<path d="M4 18h16l-2-4V9a6 6 0 0 0-12 0v5zM10 21h4M12 2v1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18M7 15h3m4 0h3m-10 3h3"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  timer: '<circle cx="12" cy="14" r="7"/><path d="M9 2h6M12 2v5m7-1 2 2M12 10v5l3 2"/>',
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6"/>',
  memo: '<path d="M4 20h4L20 8l-4-4L4 16zM13 7l4 4"/>',
  filter: '<path d="M3 6h18M3 12h18M3 18h18M7 3v6m10 0v6M9 15v6"/>'
};
window.haIcon = (name, size) => `<svg class="ha-icon" viewBox="0 0 24 24" width="${size||24}" height="${size||24}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${window.HA_ICONS[name]||''}</svg>`;

// 細い線のしるし（2027-01-02。タブ・送る・設定・保存。Codex 作）
window.A_ICONS = {
  home: '<g fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9"/></g>',
  manabu: '<g fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.2C9.7 4.5 6.4 4.2 3 5v14c3.4-.8 6.7-.5 9 1.2 2.3-1.7 5.6-2 9-1.2V5c-3.4-.8-6.7-.5-9 1.2Zm0 0v14"/></g>',
  komari: '<g fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4h11A3.5 3.5 0 0 1 21 7.5v7a3.5 3.5 0 0 1-3.5 3.5H10l-5 3v-3.3A3.5 3.5 0 0 1 3 14.5v-7A3.5 3.5 0 0 1 6.5 4Z"/></g>',
  okuru: '<g fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-7M10 15l1-4L18.5 3.5a1.4 1.4 0 0 1 2 2L13 13l-3 2Zm6.5-9.5 2 2"/></g>',
  settei: '<g fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m10 3-.5 2.4-1.7 1-2.3-.8-2 3.4 1.8 1.6v2.8L3.5 15l2 3.4 2.3-.8 1.7 1 .5 2.4h4l.5-2.4 1.7-1 2.3.8 2-3.4-1.8-1.6v-2.8L20.5 9l-2-3.4-2.3.8-1.7-1L14 3Z"/><circle cx="12" cy="12" r="3"/></g>',
  save: '<g fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/></g>'
};

Object.assign(window.HA_ICONS,window.A_ICONS);window.HA_ICONS.edit=window.A_ICONS.okuru;
