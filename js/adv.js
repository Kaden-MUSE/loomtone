'use strict';
/* 凍結音軌、片段專屬效果、自動化形狀、跨音軌範圍剪輯。
   這裡只處理資料與聲音，不碰畫面；選單、對話框與復原在 app.js */

/* ───── 凍結音軌 ─────
   t.fz = { arr 編曲的成品片段, ses { 片段編號: Session 的成品片段 }, kit 鼓件位置已算進聲音, k 凍結當時內容的摘要 }。
   原本的樂器、效果與片段都留在音軌上，解凍就是拿掉 fz。播放與匯出時引擎改用 fzT() 傳回的音軌 */
const fzC = new WeakMap();
function fzT(t) {
  const z = t.fz; if (!z) return t; const M = fzC.get(z) || fzC.set(z, new Map()).get(z), kitK = k => /^(pan|s[xyz])$/.test(k);
  const clips = (t.clips || []).map(c => { if (!c) return null; const f = z.ses[c.id] || { len: c.len }; let o = M.get(c.id); if (!o) M.set(c.id, o = { ...f, id: c.id }); o.fl = c.fl; o.name = c.name; return o; });
  const fz0 = z.kit ? { ...t, sp: null, pan: 0, auto: Object.fromEntries(Object.entries(t.auto || {}).filter(([k]) => !kitK(k))) } : t;
  return { ...t, ...(z.kit ? { sp: null, pan: 0, auto: fz0.auto } : {}), type: 'audio', inst: null, mfx: [], fx: [], src: null, arr: z.arr, clips, fz0 };
}
/* 凍結後不能改的內容。名稱、顏色、音量、聲像、傳送與它們的自動化仍然可以改 */
const fzCore = t => {
  const dev = A => A && Object.fromEntries(Object.entries(A).filter(([k, v]) => !AMIX.includes(k) && v.length)), cl = c => c && { l: c.len, n: c.notes, s: c.sample, b: c.sb, w: c.warp, t: c.tr, g: c.gain, q: c.nq, f: c.fx, a: dev(c.auto) || {} };
  return [t.inst, t.mfx, t.fx, t.src, dev(t.auto) || {}, t.fz?.kit ? t.sp : 0, t.arr.map(a => [a.start, a.len, a.off, a.mu ? 1 : 0, a.fi || 0, a.fo || 0, a.ic || 0, a.oc || 0, cl(a.clip)]), t.clips.filter(Boolean).map(c => [c.id, cl(c)])];
};
const fzKey = t => { const s = JSON.stringify(fzCore(t)); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };
const fzSeal = P => { for (const t of P.tracks) if (t.fz) t.fz.k = fzKey(t); };
const fzBad = P => P.tracks.filter(t => t.fz && t.fz.k !== fzKey(t));
const fzSmp = t => t.fz ? [...t.fz.arr.map(a => a.clip.sample), ...Object.values(t.fz.ses).flatMap(c => [c.sample, c.s2])] : [];
/* 把一條音軌算成聲音。save(名稱, { buf, bytes }) 存音檔並傳回編號 */
async function fzMake(P, t, { save, prog } = {}) {
  const L = t.arr.filter(a => !a.mu), S = t.clips.filter(Boolean), N = (L.length ? 1 : 0) + S.length, out = { arr: [], ses: {}, kit: kitOn(t) }, name = `${t.name} 凍結`; let i = 0; const p = q => prog?.((i + q) / Math.max(1, N)), t1 = { ...t, auto: {} };
  const piece = async (b, a, n) => { const x = new AudioBuffer({ numberOfChannels: b.numberOfChannels, length: Math.max(1, n), sampleRate: b.sampleRate }), D = []; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c).slice(a, a + n); x.copyToChannel(d, c); D.push(d); } return save(name, { buf: x, bytes: encodeWav(D, b.sampleRate) }); };
  if (L.length) {
    const r = await renderClips(P, t, L, { tail: Math.max(8, fullTail(new OfflineAudioContext(1, 1, 44100), [t])), pre: 4, prog: p }), sr = r.buf.sampleRate, z = secAt(P, r.start), end = r.start + r.len;
    /* 中間安靜超過一秒的地方不存，長曲子才不會占太多空間 */
    let R = r.peak < -90 ? [] : loudParts(r.buf, Math.min(-50, -84 - r.gain), 1); if (R.length > 80) R = [[0, r.buf.duration]];
    for (const [s, e] of R) { const a = Math.round(s * sr), n = Math.min(r.buf.length, Math.round(e * sr)) - a, st = s < 1e-6 ? r.start : beatAt(P, z + a / sr), len = Math.min(end, beatAt(P, z + (a + n) / sr)) - st; if (len < 1e-3) continue; out.arr.push({ id: uid(), start: st, len, off: 0, clip: { id: uid(), name: t.name, len, sb: len, sample: await piece(r.buf, a, n), warp: r.raw ? 'raw' : 'beats', tr: 0, gain: r.gain, nq: 1, hd: 1 } }); } i++;
  }
  /* Session 片段會循環：算兩輪，第一輪與之後各存一份，接縫處的餘音才會和原本一樣 */
  for (const c of S) {
    const r = await renderClips({ ...P, marks: [] }, t1, [{ id: uid(), start: 0, len: c.len * 2, off: 0, clip: c }], { prog: p }), h = Math.round(r.buf.length / 2), o = { len: c.len, sb: c.len, warp: 'beats', tr: 0, gain: r.gain, nq: 1, hd: 1 }; i++;
    if (r.peak < -90) { out.ses[c.id] = { len: c.len }; continue; } o.sample = await piece(r.buf, 0, h); o.s2 = await piece(r.buf, h, r.buf.length - h); out.ses[c.id] = o;
  } return out;
}

/* ───── 片段專屬效果 ─────
   clip.fx 的格式和音軌的效果相同。片段播放時聲音先經過自己的效果，再進音軌的效果 */
const cfOn = c => c?.fx?.some(f => f.on);
{
  const S = Strip.prototype;
  S.cfWire = function (x, F) {
    const c = this.c, old = x.fx || []; x.sig = F.map(f => f.id + f.type).join(); x.in.disconnect(); for (const f of old) f.out.disconnect();
    x.fx = F.map(f => { const o = old.find(o => o.id === f.id) || FX[f.type].make(c); o.id = f.id; return o; }); for (const f of old) if (!x.fx.includes(f)) f.kill?.();
    let n = x.in; for (const f of x.fx) { n.connect(f.in); n = f.out; } n.connect(this.in);
  };
  S.cfSet = function (x, clip) { const F = (clip.fx || []).filter(f => f.on); if (F.map(f => f.id + f.type).join() !== x.sig) this.cfWire(x, F); for (const f of x.fx) f.set(F.find(q => q.id === f.id).p, this.eng.bpm, this.eng.P); };
  /* 取得這個片段的效果鏈，第一次用到才建立；沒有開啟的效果時傳回 null */
  S.chain = function (key, clip, t = 0) {
    const M = this.cx ||= new Map(); let x = M.get(key); if (!x) { if (!cfOn(clip)) return null; x = { key, in: G(this.c), last: t }; this.cfSet(x, clip); M.set(key, x); } x.last = Math.max(x.last, t); return x;
  };
  S.cfEnd = function (x, sec) { const c = this.c, n = c.currentTime; x.in.gain.setValueAtTime(1, n); x.in.gain.linearRampToValueAtTime(0, n + .03); const k = () => { x.in.disconnect(); for (const f of x.fx) { f.out.disconnect(); f.kill?.(); } }; for (const f of x.fx) f.reset?.(); sec ? setTimeout(k, sec * 1000) : k(); };
  S.cfClip = function (tr, key) { return key[0] === 'a' ? tr.arr?.find(a => 'a' + a.id === key)?.clip : tr.clips?.find(c => c && 's' + c.id === key); };
  S.cfSync = function (tr) { if (this.cx) for (const [k, x] of [...this.cx]) { const c = this.cfClip(tr, k); if (c) this.cfSet(x, c); else { this.cx.delete(k); this.cfEnd(x, 3); } } };
  S.cfDrop = function (sec) { if (this.cx) { for (const x of this.cx.values()) this.cfEnd(x, sec); this.cx.clear(); } };
  /* 太久沒用到的收掉；編曲裡快要播到的先建好，開頭才不會趕不上 */
  S.cfTidy = function (tr, sp, t, arr) { if (arr) for (const a of tr.arr) if (!a.mu && a.start > sp && a.start < sp + 4 && cfOn(a.clip)) this.chain('a' + a.id, a.clip, t); if (this.cx && !this.eng.offline) for (const [k, x] of [...this.cx]) if (x.last < t - 15) { this.cx.delete(k); this.cfEnd(x, 0); } };
}

/* ───── 自動化形狀 ───── */
const ASH = [['sin', '正弦'], ['tri', '三角'], ['up', '鋸齒 往上'], ['dn', '鋸齒 往下'], ['sq', '方波'], ['rnd', '隨機階梯'], ['in', '淡入'], ['out', '淡出'], ['ins', '淡入 慢起'], ['outs', '淡出 慢收']], ashFade = k => /^(in|out)/.test(k);
/* 在 a–b 拍產生節點。per 是一個循環幾拍，lo、hi 是 0–1，n 是選項式參數的選項數（連續的參數給 0） */
function autoShape(k, a, b, per, lo, hi, n = 0, rnd = Math.random) {
  const P1 = [], J = Math.min(TJ, per / 64), put = (t, v) => P1.push({ t, v: lo + (hi - lo) * v }); if (ashFade(k)) { const w = b - a, m = k.length > 3 || k === 'ins' ? 24 : 1, f = { in: x => x, out: x => 1 - x, ins: x => x * x * x, outs: x => (1 - x) ** 3 }[k]; for (let i = 0; i <= m; i++) put(a + w * i / m, f(i / m)); }
  else for (let t = a, i = 0; t < b - 1e-6 && i < 4096; t = a + ++i * per) {
    if (k === 'sin') for (let j = 0; j < 16; j++) put(t + per * j / 16, .5 - .5 * Math.cos(Math.PI * j / 8)); else if (k === 'tri') { put(t, 0); put(t + per / 2, 1); } else if (k === 'up') { put(t, 0); put(t + per - J, 1); } else if (k === 'dn') { put(t, 1); put(t + per - J, 0); }
    else if (k === 'sq') { put(t, 1); put(t + per / 2 - J, 1); put(t + per / 2, 0); put(t + per - J, 0); } else { const v = rnd(); put(t, v); put(t + per - J, v); }
  }
  if (/^(sin|tri)$/.test(k)) { const e = P1.at(-1).t + (k === 'sin' ? per / 16 : per / 2); put(e, 0); }
  const end = b - Math.min(TJ, (b - a) / 64), ev = autoVal(P1, end), X = [...P1.filter(p => p.t < end - 1e-6), { t: end, v: ev }]; if (!n) return autoThin(X, .002);
  /* 選項式的參數：換到下一個選項時才放節點 */
  const o = [], q = v => Math.round(v * (n - 1)) / (n - 1), st = ashFade(k) ? (b - a) / 64 : per / 32; for (let t = a; t < b - 1e-6 && o.length < 8192; t += st) { const v = q(autoVal(P1, t + 1e-6)); if (!o.length || o.at(-1).v !== v) o.push({ t, v }); } return o;
}
/* 把一段節點放進 a–b，範圍外維持原樣。stay：後面沒有節點時停在最後的數值 */
function autoLay(L, X, a, b, hold, def, stay) {
  const has = L.length, v0 = has ? autoVal(L, a - TJ, hold) : def, v1 = has ? autoVal(L, b, hold) : def, post = L.filter(p => p.t > b + EPS);
  return [...L.filter(p => p.t < a - TJ - EPS), ...(a > TJ ? [{ t: a - TJ, v: v0 }] : []), ...X.map(p => ({ ...p })), ...(stay && !post.length ? [] : [{ t: b, v: v1 }]), ...post];
}

/* ───── 跨音軌範圍 ─────
   sel：[{ t 音軌, keys }]，keys 為 null 表示整軌（片段和所有自動化），否則只有指定的自動化 */
const rgKeys = s => Object.keys(s.t.auto || {}).filter(k => s.t.auto[k].length && (!s.keys || s.keys.includes(k)));
/* 拷貝範圍裡的內容，時間從範圍開頭算起 */
function rgGet(P, sel, a, b, hold, au = true) {
  return { w: b - a, rows: sel.map(s => {
    const q = { arr: structuredClone(s.t.arr || []) }, auto = {}; if (s.keys || !s.t.arr) q.arr = []; clearRange(q, 0, a); clearRange(q, b, 1e9); for (const c of q.arr) c.start -= a;
    if (au || s.keys) for (const k of rgKeys(s)) { const L = s.t.auto[k], h = hold(s.t, k), v = x => autoVal(L, x, h); auto[k] = [{ t: 0, v: v(a) }, ...L.filter(p => p.t > a + EPS && p.t < b - TJ - EPS).map(p => ({ ...p, t: p.t - a })), { t: b - a - TJ, v: v(b - TJ) }]; }
    return { id: s.t.id, i: P.tracks.indexOf(s.t), ty: s.t.type, keys: s.keys, arr: q.arr, auto };
  }) };
}
/* 清空範圍，後面的內容不往前移 */
function rgDel(P, sel, a, b, hold, au = true) {
  for (const s of sel) {
    if (!s.keys && s.t.arr) clearRange(s.t, a, b); if (!au && !s.keys) continue;
    for (const k of rgKeys(s)) { const L = s.t.auto[k], h = hold(s.t, k); if (!L.some(p => p.t > a - EPS && p.t < b + EPS)) continue; const x = autoVal(L, a, h), y = autoVal(L, b, h), pre = L.filter(p => p.t < a - EPS), post = L.filter(p => p.t > b + EPS); s.t.auto[k] = pre.length || post.length ? [...pre, { t: a, v: x }, ...(Math.abs(x - y) > 1e-4 || !h ? [{ t: b, v: y }] : []), ...post] : []; if (!s.t.auto[k].length) delete s.t.auto[k]; }
  }
}
/* 放到 at 拍。to(row) 傳回目標音軌，沒有就略過；傳回放進去的編曲片段 */
function rgPut(P, R, at, to, hold, def) {
  const N = []; for (const r of R.rows) {
    const t = to(r); if (!t) continue; if (!r.keys && t.arr) { clearRange(t, at, at + R.w); for (const c of r.arr) { const x = { ...structuredClone(c), id: uid(), start: at + c.start }; x.clip.id = uid(); placeClip(t, x); N.push([t, x]); } }
    for (const k in r.auto) { if (t.id !== r.id && !AMIX.includes(k) || !autoRef(t, k)) continue; t.auto[k] = autoLay(t.auto[k] || [], r.auto[k].map(p => ({ ...p, t: p.t + at })), at, at + R.w, hold(t, k), def(t, k)); }
  } return N;
}
/* 只在範圍的頭尾切開 */
function rgCut(sel, a, b) { const N = []; for (const s of sel) if (!s.keys && s.t.arr) { for (const x of [a, b]) for (const c of [...s.t.arr]) cutClip(s.t, c, x); for (const c of s.t.arr) if (c.start > a - EPS && c.start + c.len < b + EPS) N.push([s.t, c]); } return N; }
