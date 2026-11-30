/* كُنّاشة — «صدّر»: كتاب PDF، وورد، نص، صوت، ترجمة SRT، بطاقات الفوائد، النسخ الاحتياطي */
'use strict';
(() => {
const ico = A.ico, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const draft = () => A.drafts.find(d => d.id === A.draftId) || A.drafts[0];
let EX = {font: 'Amiri', size: 'A5', title: true, toc: true, refs: true, by: (() => { try { return localStorage.getItem('kunnasha.by') || ''; } catch { return ''; } })()};
let CM = {tpl: 'leather', font: 'Amiri', shape: 'square', text: '', ref: '', brand: true};

/* ───── تحليل ترميز المسودة ───── */
A.parseDoc = (text) => {
  const notes = {}; const body = [];
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const rest = [];
  for (const l of lines) { const m = l.match(/^\s*\[\^([^\]]+)\]:\s*(.+)$/); if (m) notes[m[1]] = m[2].trim(); else rest.push(l); }
  let para = [];
  const flush = () => { if (para.length) { body.push({t: 'p', text: para.join(' ')}); para = []; } };
  for (const l of rest) {
    const h = l.match(/^\s*(#{1,3})\s+(.+)$/);
    if (h) { flush(); body.push({t: 'h' + h[1].length, text: h[2].trim()}); continue; }
    const q = l.match(/^\s*>\s?(.*)$/);
    if (q) { flush(); const last = body[body.length - 1]; if (last?.t === 'quote') last.text += '\n' + q[1]; else body.push({t: 'quote', text: q[1]}); continue; }
    if (!l.trim()) { flush(); continue; }
    para.push(l.trim());
  }
  flush();
  return {body, notes};
};
const inline = (s, noteFn) => K.esc(s)
  .replace(/﴿[^﴾]*﴾/g, m => `<span class="ayah">${m}</span>`)
  .replace(/«[^»]*»/g, m => `<span class="q">${m}</span>`)
  .replace(/\[\^([^\]]+)\]/g, (m, k) => noteFn ? noteFn(k) : '');
const fontData = {};
const fontFace = async (fam, files) => {
  let css = '';
  for (const [w, f] of files) {
    try { fontData[f] = fontData[f] || await K.dataURL(await (await fetch('fonts/' + f)).blob()); css += `@font-face{font-family:"${fam}";src:url(${fontData[f]}) format("woff2");font-weight:${w}}`; } catch {}
  }
  return css;
};
const FONTS = {
  'Amiri': [[400, 'amiri-arabic-400-normal.woff2'], [700, 'amiri-arabic-700-normal.woff2']],
  'Markazi Text': [[400, 'markazi-text-arabic-400-normal.woff2'], [700, 'markazi-text-arabic-700-normal.woff2']],
  'Aref Ruqaa': [[400, 'aref-ruqaa-arabic-400-normal.woff2'], [700, 'aref-ruqaa-arabic-700-normal.woff2']],
  'Reem Kufi': [[500, 'reem-kufi-arabic-500-normal.woff2'], [700, 'reem-kufi-arabic-700-normal.woff2']],
};

/* ───── كتاب للطباعة / PDF ───── */
A.bookHTML = async (d, opt) => {
  const {body, notes} = A.parseDoc(d.text);
  const css = await fontFace(opt.font, FONTS[opt.font]) + (opt.font !== 'Aref Ruqaa' ? await fontFace('Aref Ruqaa', FONTS['Aref Ruqaa']) : '');
  const base = opt.font === 'Markazi Text' ? (opt.size === 'A5' ? 14.5 : 16) : (opt.size === 'A5' ? 12.5 : 14);
  let sec = [], secNotes = [], html = '', toc = [], hn = 0, n = 0;
  const flushNotes = () => { if (secNotes.length) { html += `<div class="notes">${secNotes.map(x => `<p><sup>${K.ar(x.n)}</sup> ${inline(x.t)}</p>`).join('')}</div>`; secNotes = []; } };
  const noteFn = k => { if (!notes[k]) return ''; n++; secNotes.push({n, t: notes[k]}); return `<sup class="fn">${K.ar(n)}</sup>`; };
  body.forEach((b, i) => {
    if (b.t === 'h1') { flushNotes(); hn++; toc.push({lvl: 1, t: b.text, id: 'h' + hn}); html += `<h1 id="h${hn}" class="${i === 0 ? 'first' : ''}">${inline(b.text, noteFn)}</h1>`; }
    else if (b.t === 'h2') { hn++; toc.push({lvl: 2, t: b.text, id: 'h' + hn}); html += `<h2 id="h${hn}">${inline(b.text, noteFn)}</h2>`; }
    else if (b.t === 'h3') html += `<h3>${inline(b.text, noteFn)}</h3>`;
    else if (b.t === 'quote') html += `<blockquote>${inline(b.text, noteFn).replace(/\n/g, '<br>')}</blockquote>`;
    else html += `<p>${inline(b.text, noteFn)}</p>`;
  });
  flushNotes();
  const refs = opt.refs && A.sources.length ? `<section class="refs"><h1>المصادر والمراجع</h1><ol>${A.sources.map(s => `<li>${s.author ? `<b>${K.esc(s.author)}</b>، ` : ''}${K.esc(s.title)}${s.pub ? '، ' + K.esc(s.pub) : ''}.</li>`).join('')}</ol></section>` : '';
  const title = `<section class="cover"><div class="frame"><div class="orn">۞</div><h1 class="ct">${K.esc(A.nb.name)}</h1>${A.nb.desc ? `<p class="cd">${K.esc(A.nb.desc)}</p>` : ''}${opt.by ? `<p class="cb">${K.esc(opt.by)}</p>` : ''}<p class="cy">${K.fmtDate(Date.now())}</p></div></section>`;
  const tocH = opt.toc && toc.length > 1 ? `<section class="toc"><h1>الفهرس</h1>${toc.map(t => `<p class="l${t.lvl}"><a href="#${t.id}">${K.esc(t.t)}</a></p>`).join('')}</section>` : '';
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${K.esc(A.nb.name)}</title><style>${css}
@page{size:${opt.size};margin:${opt.size === 'A5' ? '18mm 16mm 20mm' : '24mm 22mm 26mm'};@bottom-center{content:counter(page,arabic-indic);font-family:"${opt.font}";font-size:11pt}}
@page:first{@bottom-center{content:none}}
html{font-family:"${opt.font}","Amiri","Traditional Arabic",serif;font-size:${base}pt;line-height:1.85;color:#111}
body{margin:0}
p{margin:0 0 .35em;text-align:justify;text-indent:1.2em}
h1{font-family:"Aref Ruqaa","${opt.font}",serif;font-size:1.9em;text-align:center;margin:0 0 .8em;break-before:page;color:#0f4c45}
h1.first{break-before:avoid}
h1::after{content:"";display:block;width:30%;height:1px;background:#b8862b;margin:.35em auto 0}
h2{font-size:1.3em;margin:1em 0 .4em;color:#0f4c45;break-after:avoid}
h3{font-size:1.1em;margin:.8em 0 .3em;break-after:avoid}
blockquote{margin:.6em 1.2em;padding:.2em 1em;border-inline-start:3px solid #b8862b;background:#faf7ee}
.ayah{color:#0b5d3b;font-weight:700}
.q{color:#222}
sup.fn{font-size:.65em;color:#b8862b;margin-inline-start:1px}
.notes{margin-top:1em;font-size:.82em;line-height:1.6}
.notes::before{content:"";display:block;width:35%;border-top:1px solid #999;margin-bottom:.4em}
.notes p{text-indent:0}
.cover{height:${opt.size === 'A5' ? '170mm' : '240mm'};display:flex;align-items:center;justify-content:center;break-after:page}
.frame{border:2px solid #0f4c45;outline:1px solid #b8862b;outline-offset:6px;padding:3em 2em;text-align:center;width:85%}
.orn{font-size:2em;color:#b8862b}
.ct{break-before:avoid;font-size:2.6em;margin:.3em 0}.ct::after{display:none}
.cd{text-indent:0;text-align:center;font-size:1.1em;color:#444}.cb{text-indent:0;text-align:center;font-size:1.2em;margin-top:1.5em}.cy{text-indent:0;text-align:center;color:#777}
.toc{break-after:page}.toc p{text-indent:0}.toc .l2{padding-inline-start:2em;font-size:.95em}.toc a{color:#111;text-decoration:none}
.refs ol{padding-inline-start:1.5em;list-style:arabic-indic}.refs li{margin-bottom:.3em}
</style></head><body>${opt.title ? title : ''}${tocH}<main>${html}</main>${refs}</body></html>`;
};
A.wordHTML = (d) => {
  const {body, notes} = A.parseDoc(d.text); let n = 0; const all = [];
  const noteFn = k => { if (!notes[k]) return ''; n++; all.push({n, t: notes[k]}); return `<sup>${n}</sup>`; };
  const html = body.map(b => b.t[0] === 'h' ? `<${b.t}>${inline(b.text, noteFn)}</${b.t}>` : b.t === 'quote' ? `<blockquote>${inline(b.text, noteFn).replace(/\n/g, '<br>')}</blockquote>` : `<p>${inline(b.text, noteFn)}</p>`).join('');
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" dir="rtl"><head><meta charset="utf-8"><title>${K.esc(d.title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>body{font-family:"Amiri","Traditional Arabic","Simplified Arabic";font-size:15pt;direction:rtl;line-height:170%}p{text-align:justify;margin:0 0 6pt;direction:rtl}h1{font-size:22pt;text-align:center;color:#0f4c45}h2{font-size:17pt;color:#0f4c45}h3{font-size:15pt}blockquote{border-right:3px solid #b8862b;padding-right:10pt;margin-right:14pt}.ayah{color:#0b5d3b;font-weight:bold}.notes{font-size:12pt;border-top:1px solid #999;margin-top:18pt}</style></head>
<body><h1>${K.esc(A.nb.name)}</h1>${html}${all.length ? `<div class="notes">${all.map(x => `<p><sup>${x.n}</sup> ${inline(x.t)}</p>`).join('')}</div>` : ''}${A.sources.length ? `<h2>المصادر والمراجع</h2>${A.sources.map((s, i) => `<p>${i + 1}. ${s.author ? K.esc(s.author) + '، ' : ''}${K.esc(s.title)}${s.pub ? '، ' + K.esc(s.pub) : ''}.</p>`).join('')}` : ''}</body></html>`;
};

/* ───── ملف الترجمة SRT ───── */
A.makeSRT = (segs) => {
  const ts = s => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), sc = Math.floor(ms % 60000 / 1000), r = ms % 1000; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')},${String(r).padStart(3, '0')}`; };
  let t = 0, i = 1, out = '';
  for (const s of segs) {
    const text = s.text.replace(/\[وقفة\]/g, ' ').replace(/\s+/g, ' ').trim();
    const words = text.split(' '); const chunks = []; let cur = [];
    for (const w of words) { cur.push(w); if (cur.length >= 11 || (cur.length >= 5 && /[.،؛:!؟?]$/.test(w))) { chunks.push(cur.join(' ')); cur = []; } }
    if (cur.length) chunks.push(cur.join(' '));
    const pauses = (s.text.match(/\[وقفة\]/g) || []).length * .9; const speak = Math.max(.5, (s.dur || 0) - pauses);
    const totalLen = chunks.reduce((a, c) => a + c.length, 0) || 1;
    let st = t;
    for (const c of chunks) { const d = speak * c.length / totalLen; out += `${i++}\n${ts(st)} --> ${ts(st + d)}\n${c}\n\n`; st += d + pauses / Math.max(1, chunks.length); }
    t += s.dur || 0;
  }
  return out;
};

/* ───── النسخ الاحتياطي ───── */
A.exportBackup = async (withMedia) => {
  const b = A.busy('جارٍ تجهيز النسخة الاحتياطية…');
  try {
    const conv = async (o) => { if (o instanceof Blob) return withMedia ? {__blob: await K.dataURL(o)} : null; if (Array.isArray(o)) return Promise.all(o.map(conv)); if (o && typeof o === 'object') { const r = {}; for (const k in o) r[k] = await conv(o[k]); return r; } return o; };
    const studio = await K.db.get('studio', A.nb.id);
    const data = {app: 'kunnasha', v: 1, at: Date.now(), notebook: A.nb, sources: await conv(A.sources), cards: A.cards, drafts: A.drafts, studio: studio ? await conv(studio) : null};
    await K.saveFile(new Blob([JSON.stringify(data)], {type: 'application/json'}), K.safeName(A.nb.name) + '.kunnasha.json');
  } catch (e) { A.err(e); } finally { b.close(); }
};
A.importBackup = async () => {
  const [f] = await A.pickFile('.json,application/json'); if (!f) return;
  const b = A.busy('جارٍ الاستيراد…');
  try {
    const data = JSON.parse(await f.text()); if (data.app !== 'kunnasha') throw new Error('هذا الملف ليس نسخة احتياطية لكناشة.');
    const back = async (o) => { if (o && o.__blob) return (await fetch(o.__blob)).blob(); if (Array.isArray(o)) return Promise.all(o.map(back)); if (o && typeof o === 'object') { const r = {}; for (const k in o) r[k] = await back(o[k]); return r; } return o; };
    const ids = {}; const nid = id => ids[id] || (ids[id] = K.uid());
    const nb = {...data.notebook, id: nid(data.notebook.id), updated: Date.now()};
    if (await K.db.get('notebooks', data.notebook.id)) nb.name += ' (نسخة)';
    await K.db.put('notebooks', nb);
    for (const s of await back(data.sources || [])) await K.db.put('sources', {...s, id: nid(s.id), nb: nb.id, pages: (s.pages || []).map(p => ({...p, img: p.img || undefined}))});
    for (const c of data.cards || []) await K.db.put('cards', {...c, id: nid(c.id), nb: nb.id, src: c.src ? nid(c.src) : undefined});
    for (const d of data.drafts || []) await K.db.put('drafts', {...d, id: nid(d.id), nb: nb.id});
    if (data.studio) { const s = await back(data.studio); s.segs = (s.segs || []).filter(x => x.blob); await K.db.put('studio', {...s, id: nb.id, nb: nb.id}); }
    b.close(); A.go('#nb-' + nb.id + '-collect'); A.toast('استُوردت الكناشة');
  } catch (e) { b.close(); A.err(e); }
};

/* ───── شاشة التصدير ───── */
A.renderExport = async (st) => {
  const d = draft(); const au = await A.studioAudio();
  st.innerHTML = `
  <div class="sec-h"><h2>صدّر</h2><span class="sp"></span><label class="row small">المسودة: <select id="xD" style="width:auto">${A.drafts.map(x => `<option value="${x.id}" ${x.id === d.id ? 'selected' : ''}>${K.esc(x.title)}</option>`).join('')}</select></label></div>
  <div class="exp">
   <div class="card"><h3>${ico('home')} كتاب PDF</h3><p>صفّ بطابع الكتب: غلاف، وفهرس، وعناوين، وحواشٍ، وترقيم صفحات، وقائمة مراجع. احفظه PDF من نافذة الطباعة.</p>
    <div class="grid2"><label class="f"><span>الخط</span><select id="xF"><option value="Amiri" ${EX.font === 'Amiri' ? 'selected' : ''}>أميري (تراثي)</option><option value="Markazi Text" ${EX.font === 'Markazi Text' ? 'selected' : ''}>المركزي</option></select></label>
    <label class="f"><span>القطع</span><select id="xS"><option value="A5" ${EX.size === 'A5' ? 'selected' : ''}>A5 كتاب</option><option value="A4" ${EX.size === 'A4' ? 'selected' : ''}>A4</option></select></label></div>
    <label class="f"><span>جمع وإعداد (يظهر على الغلاف)</span><input type="text" id="xBy" value="${K.esc(EX.by)}"></label>
    <div class="opts"><button class="chip" data-x="title" aria-pressed="${EX.title}">غلاف</button><button class="chip" data-x="toc" aria-pressed="${EX.toc}">فهرس</button><button class="chip" data-x="refs" aria-pressed="${EX.refs}">المراجع</button></div>
    <button class="btn pri" id="xPdf">صفّ وأنشئ PDF</button></div>
   <div class="card"><h3>${ico('text')} وورد ونص</h3><p>ملف Word بالعناوين والحواشي والمراجع، أو نص خام للنسخ.</p>
    <div class="row"><button class="btn" id="xDoc">Word (.doc)</button><button class="btn" id="xTxt">نص .txt</button><button class="btn" id="xCopy">انسخ النص</button></div></div>
   <div class="card"><h3>${ico('mic')} الصوت</h3><p>${au.segs.length ? `التسجيل جاهز: ${K.ar(au.segs.length)} مقطع، ${K.fmtTime(au.segs.reduce((a, s) => a + (s.dur || 0), 0))}.` : 'ولّد الصوت من «استوديو الصوت» أولًا.'}</p>
    <div class="row"><button class="btn" id="xMp3" ${au.blob ? '' : 'disabled'}>MP3</button><button class="btn" id="xSrt" ${au.blob ? '' : 'disabled'}>ترجمة SRT للمونتاج</button><button class="btn" id="xScript" ${au.script ? '' : 'disabled'}>النص المسموع</button></div></div>
   <div class="card"><h3>${ico('collect')} نسخة احتياطية</h3><p>انقل الكناشة كاملة إلى جهاز آخر، أو بين الويب والتطبيق.</p>
    <div class="row"><button class="btn" id="xBk">صدّر الكناشة</button><button class="btn ghost" id="xBkM">مع الصور والصوت</button><button class="btn ghost" id="xImp">استورد</button></div></div>
  </div>
  <div class="sec-h" style="margin-top:30px"><h2>مولّد بطاقات الفوائد</h2></div>
  <div class="cardmaker">
   <div>
    <label class="f"><span>من البطاقات</span><select id="cmPick"><option value="">— اكتب نصًّا أو اختر بطاقة —</option>${A.cards.map(c => `<option value="${c.id}">${K.esc(c.text.slice(0, 70))}</option>`).join('')}</select></label>
    <label class="f"><span>النص</span><textarea id="cmText" rows="5">${K.esc(CM.text)}</textarea></label>
    <label class="f"><span>العزو</span><input type="text" id="cmRef" value="${K.esc(CM.ref)}"></label>
    <label class="f"><span>القالب</span></label><div class="swatches">${Object.entries(TPL).map(([k, t]) => `<button class="sw" data-tpl="${k}" aria-pressed="${CM.tpl === k}" style="background:${t.bg}" aria-label="${t.name}" title="${t.name}"></button>`).join('')}</div>
    <div class="grid2" style="margin-top:12px"><label class="f"><span>الخط</span><select id="cmFont">${[['Amiri', 'أميري (نسخ)'], ['Aref Ruqaa', 'رقعة'], ['Reem Kufi', 'كوفي'], ['Markazi Text', 'المركزي']].map(([v, l]) => `<option value="${v}" ${CM.font === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f"><span>المقاس</span><select id="cmShape"><option value="square" ${CM.shape === 'square' ? 'selected' : ''}>مربع ١:١</option><option value="portrait" ${CM.shape === 'portrait' ? 'selected' : ''}>طولي ٤:٥</option><option value="story" ${CM.shape === 'story' ? 'selected' : ''}>قصة ٩:١٦</option></select></label></div>
    <label class="row"><input type="checkbox" id="cmBrand" ${CM.brand ? 'checked' : ''} style="width:22px;height:22px"> اسم الكناشة في التذييل</label>
    <button class="btn gold" id="cmSave" style="margin-top:10px">${ico('out', 18)} احفظ الصورة PNG</button>
   </div>
   <div><canvas id="cmCanvas" width="1080" height="1080"></canvas></div>
  </div>`;
  const getD = () => A.drafts.find(x => x.id === $('#xD').value);
  $('#xD').onchange = e => { A.draftId = e.target.value; };
  $('#xF').onchange = e => EX.font = e.target.value; $('#xS').onchange = e => EX.size = e.target.value;
  $('#xBy').onchange = e => { EX.by = e.target.value.trim(); try { localStorage.setItem('kunnasha.by', EX.by); } catch {} };
  $$('[data-x]', st).forEach(b => b.onclick = () => { EX[b.dataset.x] = !EX[b.dataset.x]; b.setAttribute('aria-pressed', EX[b.dataset.x]); });
  const need = () => { const x = getD(); if (!x.text.trim()) { A.toast('المسودة فارغة'); return null; } return x; };
  $('#xPdf').onclick = async () => { const x = need(); if (!x) return; const b = A.busy('جارٍ الصف…'); try { K.printHTML(await A.bookHTML(x, EX), K.safeName(A.nb.name)); } finally { b.close(); } };
  $('#xDoc').onclick = () => { const x = need(); if (x) K.saveFile(new Blob(['﻿' + A.wordHTML(x)], {type: 'application/msword'}), K.safeName(x.title === 'المسودة الرئيسية' ? A.nb.name : x.title) + '.doc'); };
  $('#xTxt').onclick = () => { const x = need(); if (x) K.saveFile(new Blob([x.text], {type: 'text/plain;charset=utf-8'}), K.safeName(A.nb.name) + '.txt'); };
  $('#xCopy').onclick = async () => { const x = need(); if (x && await K.copy(x.text)) A.toast('نُسخ النص'); };
  $('#xMp3').onclick = () => K.saveFile(au.blob, K.safeName(A.nb.name) + '.mp3');
  $('#xSrt').onclick = () => K.saveFile(new Blob([A.makeSRT(au.segs)], {type: 'application/x-subrip'}), K.safeName(A.nb.name) + '.srt');
  $('#xScript').onclick = () => K.saveFile(new Blob([au.script], {type: 'text/plain;charset=utf-8'}), K.safeName(A.nb.name) + ' - نص مسموع.txt');
  $('#xBk').onclick = () => A.exportBackup(false); $('#xBkM').onclick = () => A.exportBackup(true); $('#xImp').onclick = A.importBackup;
  // البطاقات
  const upd = () => { CM.text = $('#cmText').value; CM.ref = $('#cmRef').value; CM.font = $('#cmFont').value; CM.shape = $('#cmShape').value; CM.brand = $('#cmBrand').checked; drawCard($('#cmCanvas')); };
  if (!CM.text && A.cards.length) { const c = A.cards.find(x => x.tag !== 'فكرة مني') || A.cards[0]; CM.text = c.text; CM.ref = c.src ? A.refLabel(c.src, c.page) : ''; $('#cmText').value = CM.text; $('#cmRef').value = CM.ref; }
  $('#cmPick').onchange = e => { const c = A.cards.find(x => x.id === e.target.value); if (!c) return; $('#cmText').value = c.text; $('#cmRef').value = c.src ? A.refLabel(c.src, c.page) : ''; upd(); };
  ['cmText', 'cmRef'].forEach(id => $('#' + id).oninput = upd); ['cmFont', 'cmShape', 'cmBrand'].forEach(id => $('#' + id).onchange = upd);
  $$('[data-tpl]', st).forEach(b => b.onclick = () => { CM.tpl = b.dataset.tpl; $$('[data-tpl]', st).forEach(x => x.setAttribute('aria-pressed', x === b)); upd(); });
  $('#cmSave').onclick = () => $('#cmCanvas').toBlob(b => K.saveFile(b, 'فائدة - ' + K.safeName(CM.text.slice(0, 30)) + '.png'), 'image/png');
  upd();
};

/* ───── رسم بطاقة الفائدة ───── */
const TPL = {
  leather: {name: 'جلد أخضر', bg: '#0f4c45', ink: '#f6f1e3', acc: '#d4a64a', sub: '#cfe3dc'},
  paper: {name: 'ورق', bg: '#fbf8f0', ink: '#1b2422', acc: '#b8862b', sub: '#5f6b67'},
  night: {name: 'ليل', bg: '#121a1e', ink: '#f0ead8', acc: '#c9a35a', sub: '#93a3a8'},
  sand: {name: 'رمل', bg: '#e8dbbd', ink: '#3a2a12', acc: '#7b4f1d', sub: '#6d5735'},
  indigo: {name: 'نيلي', bg: '#1f2a52', ink: '#f4f1e6', acc: '#e0b65c', sub: '#c3c9e0'},
};
async function drawCard(cv) {
  const t = TPL[CM.tpl], W = 1080, H = {square: 1080, portrait: 1350, story: 1920}[CM.shape];
  cv.width = W; cv.height = H; const x = cv.getContext('2d');
  try { await Promise.all([document.fonts.load(`700 60px "${CM.font}"`, 'بسم'), document.fonts.load(`400 40px "Markazi Text"`, 'بسم')]); } catch {}
  x.fillStyle = t.bg; x.fillRect(0, 0, W, H);
  // إطار مزدوج
  x.strokeStyle = t.acc; x.lineWidth = 4; x.strokeRect(48, 48, W - 96, H - 96); x.lineWidth = 1.5; x.strokeRect(64, 64, W - 128, H - 128);
  // نجمة ثمانية في الأعلى
  const star = (cx, cy, r) => { x.save(); x.translate(cx, cy); x.strokeStyle = t.acc; x.lineWidth = 3; for (let k = 0; k < 2; k++) { x.rotate(Math.PI / 4); x.strokeRect(-r, -r, r * 2, r * 2); } x.beginPath(); x.arc(0, 0, r * .35, 0, 7); x.fillStyle = t.acc; x.fill(); x.restore(); };
  star(W / 2, 150, 30);
  x.strokeStyle = t.acc; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 260, 150); x.lineTo(W / 2 - 60, 150); x.moveTo(W / 2 + 60, 150); x.lineTo(W / 2 + 260, 150); x.stroke();
  // النص
  const text = (CM.text || 'اكتب الفائدة هنا').trim();
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = t.ink;
  const boxW = W - 240, top = 230, bottom = H - (CM.ref ? 300 : 220);
  const wrap = (size) => { x.font = `700 ${size}px "${CM.font}", "Amiri", serif`; const lines = []; for (const para of text.split('\n')) { let cur = ''; for (const w of para.split(/\s+/)) { const tryL = cur ? cur + ' ' + w : w; if (x.measureText(tryL).width > boxW && cur) { lines.push(cur); cur = w; } else cur = tryL; } lines.push(cur); } return lines; };
  let size = 96, lines, lh;
  const lhF = CM.font === 'Aref Ruqaa' ? 1.75 : CM.font === 'Reem Kufi' ? 1.6 : 1.9;
  do { lines = wrap(size); lh = size * lhF; if (lines.length * lh <= bottom - top) break; size -= 3; } while (size > 26);
  const startY = top + (bottom - top - lines.length * lh) / 2 + lh / 2;
  lines.forEach((l, i) => x.fillText(l, W / 2, startY + i * lh));
  // العزو
  if (CM.ref) { x.font = `400 38px "Markazi Text", serif`; x.fillStyle = t.sub; x.fillText('— ' + CM.ref, W / 2, H - 230, W - 260); }
  if (CM.brand) { x.font = `700 40px "Aref Ruqaa", serif`; x.fillStyle = t.acc; x.fillText(A.nb.name, W / 2, H - 130, W - 300); }
}

/* زر الاستيراد في الرئيسية */
const _home = A.renderHome;
A.renderHome = async () => { await _home(); const g = document.querySelector('.nbgrid'); if (!g) return; const b = document.createElement('button'); b.className = 'btn ghost'; b.style.gridColumn = '1/-1'; b.style.justifySelf = 'start'; b.textContent = 'استيراد كناشة من نسخة احتياطية'; b.onclick = A.importBackup; g.appendChild(b); };
})();
