/* 舊網址專用：在首頁提醒已經搬家。作品跟著網址保存，所以不自動轉址 */
'use strict';
(() => {
  const N = 'https://loomtone.github.io/', T = {
    zh: ['織音搬到新網址了：loomtone.github.io', '作品不會自動搬過去。請先在這裡匯出「專案檔」，再到新網址開啟。', '前往新網址', '稍後'],
    hans: ['织音搬到新网址了：loomtone.github.io', '作品不会自动搬过去。请先在这里导出「工程文件」，再到新网址打开。', '前往新网址', '稍后'],
    en: ['Loomtone has moved to loomtone.github.io', 'Your projects do not move by themselves. Export a project file here first, then open it at the new address.', 'Go to the new address', 'Later'],
    ja: ['Loomtoneは loomtone.github.io に移転しました', '作品は自動では移りません。先にここで「プロジェクトファイル」を書き出し、新しいアドレスで開いてください。', '新しいアドレスへ', '後で'],
    ko: ['Loomtone이 loomtone.github.io로 이전했습니다', '프로젝트는 자동으로 옮겨지지 않습니다. 먼저 여기서 ‘프로젝트 파일’을 내보낸 뒤 새 주소에서 여세요.', '새 주소로 이동', '나중에'],
    es: ['Loomtone se ha trasladado a loomtone.github.io', 'Tus proyectos no se trasladan solos. Exporta aquí el «archivo de proyecto» y ábrelo en la nueva dirección.', 'Ir a la nueva dirección', 'Más tarde'] };
  const e = document.createElement('div'); e.id = 'mv'; e.setAttribute('role', 'status'); e.setAttribute('data-notx', ''); const css = document.createElement('style');
  css.textContent = '#mv{position:fixed;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));margin:auto;max-width:560px;z-index:59;background:var(--panel);color:var(--ink);border-radius:10px;box-shadow:0 10px 36px #0007;padding:14px 16px;font-size:15px;line-height:1.5;display:flex;flex-wrap:wrap;gap:8px}#mv p{margin:0;flex:1 0 100%}#mv b{display:block}#mv :is(a,button){min-height:44px;padding:0 16px;border-radius:6px;display:grid;place-items:center;font-size:15px;text-decoration:none}#mv a{background:var(--acc);color:var(--accink)}[data-studio] #mv{display:none}body:has(#mv) .ftr{padding-bottom:230px}';
  const draw = () => { const t = T[LANG] || T.zh; e.replaceChildren(); const p = document.createElement('p'), b = document.createElement('b'), a = document.createElement('a'), c = document.createElement('button'); b.textContent = t[0]; p.append(b, t[1]); a.href = N; a.textContent = t[2]; c.textContent = t[3]; c.onclick = () => e.remove(); e.append(p, a, c); };
  document.head.append(css); document.body.append(e); draw(); new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
