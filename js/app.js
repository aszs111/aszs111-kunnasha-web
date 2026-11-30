/* كُنّاشة — الواجهة: الهيكل، الرئيسية، الإعدادات، البحث، «اجمع» */
'use strict';
const A = window.A = {nb: null, tab: 'collect', sources: [], cards: [], drafts: [], draftId: null, srcId: null, page: 0, cardFilter: 'all', cardQ: ''};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const ico = (id, s = 22) => `<svg width="${s}" height="${s}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
A.ico = ico;

/* ───── تنبيهات ونوافذ ───── */
A.toast = (msg, ms = 2600) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), ms); };
A.busy = (msg, {cancel} = {}) => {
  const el = document.createElement('div'); el.className = 'busy';
  el.innerHTML = `<div class="box"><div class="spin"></div><div class="bm"></div><div class="prog hidden"><i></i></div>${cancel ? '<button class="btn sm" style="margin-top:12px">إلغاء</button>' : ''}</div>`;
  $('.bm', el).textContent = msg; document.body.appendChild(el);
  if (cancel) $('button', el).onclick = cancel;
  return {set: (m, p) => { $('.bm', el).textContent = m; if (p != null) { $('.prog', el).classList.remove('hidden'); $('.prog i', el).style.width = Math.round(p * 100) + '%'; } }, close: () => el.remove()};
};
A.modal = ({title, body = '', foot = [], size = '', onOpen}) => {
  const el = document.createElement('div'); el.className = 'modal';
  el.innerHTML = `<div class="dlg ${size}" role="dialog" aria-modal="true"><div class="dlg-h"><h3></h3><button class="iconbtn light" data-x aria-label="إغلاق">${ico('x')}</button></div><div class="dlg-b">${body}</div>${foot.length ? '<div class="dlg-f"></div>' : ''}</div>`;
  $('h3', el).textContent = title;
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  $('[data-x]', el).onclick = close;
  el.addEventListener('mousedown', e => { if (e.target === el) close(); });
  foot.forEach(b => { const bt = document.createElement('button'); bt.className = 'btn ' + (b.cls || ''); bt.textContent = b.label; bt.onclick = () => b.onClick(close, el); $('.dlg-f', el).appendChild(bt); });
  document.body.appendChild(el); onOpen?.(el, close);
  return {el, close};
};
A.confirm = (msg, okLabel = 'نعم') => new Promise(res => {
  A.modal({title: 'تأكيد', size: 'sm', body: `<p style="margin:0;font-size:21px">${K.esc(msg)}</p>`,
    foot: [{label: okLabel, cls: 'pri', onClick: c => { c(); res(true); }}, {label: 'تراجع', onClick: c => { c(); res(false); }}]});
});
A.err = e => { console.error(e); if (e?.name === 'AbortError') return A.toast('أُلغيت العملية'); A.modal({title: 'تعذّر الإكمال', size: 'sm', body: `<p style="margin:0">${K.esc(e?.message || e)}</p>`, foot: [{label: 'حسنًا', cls: 'pri', onClick: c => c()}, {label: 'الإعدادات', onClick: c => { c(); A.openSettings(); }}]}); };
A.pickFile = (accept, multiple = false) => new Promise(res => {
  const inp = $('#filePick'); inp.value = ''; inp.accept = accept; inp.multiple = multiple;
  inp.onchange = () => res([...inp.files]); inp.click();
});
/* تشغيل مهمة ذكاء اصطناعي مع مؤشر انتظار وإمكانية الإلغاء */
A.run = async (msg, fn) => {
  const ac = new AbortController(); const b = A.busy(msg, {cancel: () => ac.abort()});
  try { return await fn(ac.signal, b); } catch (e) { A.err(e); return null; } finally { b.close(); }
};

/* ───── السمة ───── */
A.applyTheme = () => { const t = K.settings.theme; if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };

/* ───── التوجيه ───── */
A.go = (hash) => { if (location.hash !== hash) location.hash = hash; else A.route(); };
A.route = async () => {
  const h = location.hash.slice(1);
  const m = h.match(/^nb-([a-z0-9]+)(?:-(collect|edit|studio|export))?$/);
  if (m) { await A.openNotebook(m[1], m[2] || 'collect'); } else { A.nb = null; A.renderHome(); }
};
window.addEventListener('hashchange', A.route);
$('#goHome').onclick = () => A.go('#home');

/* ───── الرئيسية ───── */
A.renderHome = async () => {
  $('#crumb').textContent = '';
  const nbs = (await K.db.all('notebooks')).sort((a, b) => b.updated - a.updated);
  const [srcs, cards] = await Promise.all([K.db.all('sources'), K.db.all('cards')]);
  const cnt = (arr, id) => arr.filter(x => x.nb === id).length;
  app.innerHTML = `
  <section class="hero">
   <svg class="orn" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width=".6">${Array.from({length: 12}, (_, i) => `<ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(${i * 15} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="12"/></g></svg>
   <h1>كُنّاشتك للمصادر والنصوص</h1>
   <p>اجمع النصوص والكتب المصوّرة والتسجيلات في كناشة واحدة، ثم حرّرها وشكّلها، وأعدّ منها نصًّا مسموعًا بالمدة التي تريد، وصدّره كتابًا أو صوتًا أو بطاقات.</p>
   <div class="steps"><span>١ اجمع</span><span>٢ حرّر</span><span>٣ استمع</span><span>٤ صدّر</span></div>
  </section>
  <div class="nbgrid">
   <button class="nb new" id="newNb">${ico('home', 34)}<span>كناشة جديدة</span></button>
   ${nbs.map(n => `<article class="nb" data-id="${K.esc(n.id)}" tabindex="0">
     <span class="dom">${K.esc(n.domain || 'عام')}</span>
     <h3>${K.esc(n.name)}</h3>
     <p>${K.esc(n.desc || '')}</p>
     <div class="meta"><span>${K.ar(cnt(srcs, n.id))} مصدر</span><span>${K.ar(cnt(cards, n.id))} بطاقة</span><span>${K.fmtDate(n.created)}</span></div>
   </article>`).join('')}
   ${nbs.length ? '' : `<button class="nb new" id="sampleNb"><span>جرّب كناشة نموذجية</span><span class="small mute">عن الاستغفار، فيها آيات وأحاديث</span></button>`}
  </div>`;
  $('#newNb').onclick = () => A.editNotebook();
  $('#sampleNb') && ($('#sampleNb').onclick = A.createSample);
  $$('.nb[data-id]').forEach(el => { el.onclick = () => A.go('#nb-' + el.dataset.id + '-collect'); el.onkeydown = e => { if (e.key === 'Enter') el.click(); }; });
};

A.editNotebook = (nb) => {
  const isNew = !nb; nb = nb || {id: K.uid(), name: '', domain: '', desc: '', created: Date.now()};
  A.modal({title: isNew ? 'كناشة جديدة' : 'بيانات الكناشة', size: 'sm', body: `
   <label class="f"><span>اسم الكناشة</span><input type="text" id="nbName" value="${K.esc(nb.name)}" placeholder="مثل: فوائد في الاستغفار"></label>
   <label class="f"><span>المجال</span><input type="text" id="nbDom" value="${K.esc(nb.domain)}" placeholder="فقه، حديث، تفسير، أدب…" list="doms"></label>
   <datalist id="doms"><option>عقيدة</option><option>تفسير</option><option>حديث</option><option>فقه</option><option>سيرة وتاريخ</option><option>لغة وأدب</option><option>تربية ورقائق</option><option>بحث علمي</option></datalist>
   <label class="f"><span>وصف مختصر</span><textarea id="nbDesc" rows="3">${K.esc(nb.desc)}</textarea></label>
   <p class="small mute" style="margin:0">تاريخ الإنشاء: ${K.fmtDate(nb.created)}</p>`,
   foot: [{label: isNew ? 'أنشئ' : 'احفظ', cls: 'pri', onClick: async c => {
     const name = $('#nbName').value.trim(); if (!name) return $('#nbName').focus();
     Object.assign(nb, {name, domain: $('#nbDom').value.trim(), desc: $('#nbDesc').value.trim(), updated: Date.now()});
     await K.db.put('notebooks', nb);
     if (isNew) await K.db.put('drafts', {id: K.uid(), nb: nb.id, title: 'المسودة الرئيسية', text: '', history: [], created: Date.now()});
     c(); if (isNew) A.go('#nb-' + nb.id + '-collect'); else { A.nb = nb; A.renderNotebook(); }
   }}, ...(isNew ? [] : [{label: 'حذف الكناشة', cls: 'danger', onClick: async c => {
     if (!await A.confirm('ستُحذف الكناشة بكل مصادرها وبطاقاتها ومسوداتها وصوتياتها. هل أنت متأكد؟', 'احذف')) return;
     for (const s of ['sources', 'cards', 'drafts', 'studio']) for (const x of await K.db.byNb(s, nb.id)) await K.db.del(s, x.id);
     await K.db.del('notebooks', nb.id); c(); A.go('#home');
   }}])],
   onOpen: () => setTimeout(() => $('#nbName').focus(), 50)});
};

A.createSample = async () => {
  const nb = {id: K.uid(), name: 'فوائد في الاستغفار', domain: 'تربية ورقائق', desc: 'كناشة نموذجية لتجربة رحلة الجمع والتحرير والإعداد الصوتي.', created: Date.now(), updated: Date.now()};
  await K.db.put('notebooks', nb);
  const src = {id: K.uid(), nb: nb.id, type: 'text', title: 'نصوص في فضل الاستغفار', author: 'جمع', tags: ['اقتباس'], created: Date.now(), pages: [{n: 1, pg: '١', text:
`قال الله تعالى حكايةً عن نوح عليه السلام: ﴿فَقُلْتُ اسْتَغْفِرُوا رَبَّكُمْ إِنَّهُ كَانَ غَفَّارًا ۝ يُرْسِلِ السَّمَاءَ عَلَيْكُم مِّدْرَارًا ۝ وَيُمْدِدْكُم بِأَمْوَالٍ وَبَنِينَ وَيَجْعَل لَّكُمْ جَنَّاتٍ وَيَجْعَل لَّكُمْ أَنْهَارًا﴾ [نوح: ١٠-١٢].

وعن أبي هريرة رضي الله عنه قال: سمعت رسول الله ﷺ يقول: «وَاللَّهِ إِنِّي لَأَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ فِي اليَوْمِ أَكْثَرَ مِنْ سَبْعِينَ مَرَّةً» رواه البخاري.

وعن الأغر المزني رضي الله عنه قال: قال رسول الله ﷺ: «يَا أَيُّهَا النَّاسُ تُوبُوا إِلَى اللهِ، فَإِنِّي أَتُوبُ فِي الْيَوْمِ إِلَيْهِ مِائَةَ مَرَّةٍ» رواه مسلم.`}]};
  await K.db.put('sources', src);
  await K.db.put('cards', {id: K.uid(), nb: nb.id, src: src.id, page: 0, text: 'وَاللَّهِ إِنِّي لَأَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ فِي اليَوْمِ أَكْثَرَ مِنْ سَبْعِينَ مَرَّةً', tag: 'اقتباس', locked: true, created: Date.now()});
  await K.db.put('cards', {id: K.uid(), nb: nb.id, text: 'الاستغفار سبب للأرزاق الظاهرة كالمطر والمال والولد، وللأرزاق الباطنة كطمأنينة القلب.', tag: 'فكرة مني', created: Date.now()});
  await K.db.put('drafts', {id: K.uid(), nb: nb.id, title: 'المسودة الرئيسية', text: '', history: [], created: Date.now()});
  A.go('#nb-' + nb.id + '-collect');
};

/* ───── الإعدادات ───── */
A.openSettings = () => {
  const S = K.settings;
  const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`;
  const m = A.modal({title: 'الإعدادات', body: `
   <div class="warn">المفاتيح تُحفظ في هذا الجهاز فقط، وتُرسل مباشرة إلى الخدمة التي تختارها.</div>
   <details class="sum" open><summary>الذكاء الاصطناعي (التحرير والبحث والتعرف الضوئي)</summary>
    <label class="f"><span>المزوّد الأساسي</span><select id="sProv">${opt('gemini', 'Gemini (Google)', S.provider)}${opt('claude', 'Claude (Anthropic)', S.provider)}${opt('openai', 'OpenAI', S.provider)}</select></label>
    <div class="grid2">
     <label class="f"><span>مفتاح Gemini</span><input type="password" id="sGk" value="${K.esc(S.geminiKey)}" dir="ltr"></label>
     <label class="f"><span>نموذج Gemini</span><input type="text" id="sGm" value="${K.esc(S.geminiModel)}" dir="ltr"></label>
     <label class="f"><span>مفتاح Claude</span><input type="password" id="sCk" value="${K.esc(S.claudeKey)}" dir="ltr"></label>
     <label class="f"><span>نموذج Claude</span><input type="text" id="sCm" value="${K.esc(S.claudeModel)}" dir="ltr"></label>
     <label class="f"><span>مفتاح OpenAI</span><input type="password" id="sOk" value="${K.esc(S.openaiKey)}" dir="ltr"></label>
     <label class="f"><span>نموذج OpenAI</span><input type="text" id="sOm" value="${K.esc(S.openaiModel)}" dir="ltr"></label>
    </div>
    <label class="f"><span>مزوّد التعرف الضوئي على الصور وPDF المصوّر</span><select id="sOcr">${opt('same', 'نفس المزوّد الأساسي', S.ocrProvider)}${opt('gemini', 'Gemini (الأفضل للمخطوطات والكتب المصوّرة)', S.ocrProvider)}${opt('claude', 'Claude', S.ocrProvider)}${opt('openai', 'OpenAI', S.ocrProvider)}</select></label>
   </details>
   <details class="sum" open><summary>الصوت</summary>
    <label class="f"><span>خدمة تحويل النص إلى كلام</span><select id="sTts">${opt('elevenlabs', 'ElevenLabs (صوتك المستنسخ والأصوات الاحترافية)', S.ttsProvider)}${opt('openai', 'OpenAI TTS', S.ttsProvider)}${opt('browser', 'صوت المتصفح (معاينة فقط، بلا ملف)', S.ttsProvider)}</select></label>
    <div class="grid2">
     <label class="f"><span>مفتاح ElevenLabs</span><input type="password" id="sEk" value="${K.esc(S.elevenKey)}" dir="ltr"></label>
     <label class="f"><span>نموذج ElevenLabs</span><input type="text" id="sEm" value="${K.esc(S.elevenModel)}" dir="ltr" list="elModels"></label>
    </div>
    <datalist id="elModels"><option>eleven_multilingual_v2</option><option>eleven_v3</option><option>eleven_turbo_v2_5</option><option>eleven_flash_v2_5</option></datalist>
    <div class="row" style="margin-bottom:10px"><button class="btn sm" id="loadVoices">جلب أصواتي من ElevenLabs</button><span class="small mute" id="vMsg"></span></div>
    <div class="grid2">
     <label class="f"><span>الصوت الأول (القارئ / المحاور)</span><select id="sVA"><option value="${K.esc(S.voiceA)}">${K.esc(S.voiceAName || S.voiceA || '— اختر —')}</option></select></label>
     <label class="f"><span>الصوت الثاني (الضيف في الحوار)</span><select id="sVB"><option value="${K.esc(S.voiceB)}">${K.esc(S.voiceBName || S.voiceB || '— اختر —')}</option></select></label>
     <label class="f"><span>أصوات OpenAI: الأول</span><select id="sOA">${['onyx', 'alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'nova', 'sage', 'shimmer', 'verse'].map(v => opt(v, v, S.openaiVoiceA)).join('')}</select></label>
     <label class="f"><span>أصوات OpenAI: الثاني</span><select id="sOB">${['nova', 'onyx', 'alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'sage', 'shimmer', 'verse'].map(v => opt(v, v, S.openaiVoiceB)).join('')}</select></label>
    </div>
    <label class="f"><span>سرعة الإلقاء المعتادة (كلمة في الدقيقة)</span><input type="number" id="sWpm" min="70" max="200" value="${S.wpm}"></label>
   </details>
   <details class="sum"><summary>المظهر</summary>
    <label class="f"><span>السمة</span><select id="sTheme">${opt('', 'حسب الجهاز', S.theme)}${opt('light', 'فاتحة', S.theme)}${opt('dark', 'داكنة', S.theme)}</select></label>
   </details>`,
   foot: [{label: 'احفظ', cls: 'pri', onClick: c => {
     const v = id => $('#' + id).value.trim();
     const selName = id => { const s = $('#' + id); return s.selectedOptions[0]?.textContent || ''; };
     Object.assign(K.settings, {provider: v('sProv'), geminiKey: v('sGk'), geminiModel: v('sGm') || K.defaults.geminiModel, claudeKey: v('sCk'), claudeModel: v('sCm') || K.defaults.claudeModel,
       openaiKey: v('sOk'), openaiModel: v('sOm') || K.defaults.openaiModel, ocrProvider: v('sOcr'), ttsProvider: v('sTts'), elevenKey: v('sEk'), elevenModel: v('sEm') || K.defaults.elevenModel,
       voiceA: v('sVA'), voiceB: v('sVB'), voiceAName: selName('sVA'), voiceBName: selName('sVB'), openaiVoiceA: v('sOA'), openaiVoiceB: v('sOB'), wpm: +v('sWpm') || 120, theme: v('sTheme')});
     K.saveSettings(); A.applyTheme(); c(); A.toast('حُفظت الإعدادات');
     if (A.nb && A.tab === 'studio') A.renderTab();
   }}]});
  $('#loadVoices', m.el).onclick = async () => {
    K.settings.elevenKey = $('#sEk').value.trim(); $('#vMsg').textContent = 'جارٍ الجلب…';
    try {
      const vs = await K.elevenVoices(); const mk = cur => vs.map(x => `<option value="${K.esc(x.id)}" ${x.id === cur ? 'selected' : ''}>${K.esc(x.name)}${x.cat === 'cloned' ? ' (مستنسخ)' : ''}</option>`).join('');
      $('#sVA').innerHTML = '<option value="">— اختر —</option>' + mk(S.voiceA); $('#sVB').innerHTML = '<option value="">— اختر —</option>' + mk(S.voiceB);
      $('#vMsg').textContent = 'وُجد ' + K.ar(vs.length) + ' صوتًا';
    } catch (e) { $('#vMsg').textContent = e.message; }
  };
};
$('#openSettings').onclick = A.openSettings;

/* ───── البحث الشامل ───── */
A.search = async (q) => {
  const out = []; if (K.norm(q).trim().length < 2) return out;
  const [nbs, srcs, cards, drafts] = await Promise.all(['notebooks', 'sources', 'cards', 'drafts'].map(s => K.db.all(s)));
  const nbName = id => nbs.find(n => n.id === id)?.name || '';
  for (const s of srcs) (s.pages || []).forEach((p, i) => { for (const [a, b] of K.findAll(p.text || '', q, 3)) out.push({kind: 'src', nb: s.nb, id: s.id, page: i, where: `${nbName(s.nb)} ← ${s.title} ← ص ${p.pg || K.ar(i + 1)}`, html: K.snippet(p.text, a, b)}); });
  for (const c of cards) for (const [a, b] of K.findAll(c.text, q, 1)) out.push({kind: 'card', nb: c.nb, id: c.id, where: `${nbName(c.nb)} ← بطاقة (${c.tag})`, html: K.snippet(c.text, a, b)});
  for (const d of drafts) for (const [a, b] of K.findAll(d.text || '', q, 3)) out.push({kind: 'draft', nb: d.nb, id: d.id, pos: a, where: `${nbName(d.nb)} ← ${d.title}`, html: K.snippet(d.text, a, b)});
  for (const n of nbs) if (K.findAll(n.name + ' ' + (n.desc || ''), q, 1).length) out.unshift({kind: 'nb', nb: n.id, where: 'كناشة', html: K.esc(n.name)});
  return out.slice(0, 120);
};
A.showResults = (box, res, q) => {
  box.innerHTML = res.length ? res.map((r, i) => `<button data-i="${i}"><b>${K.esc(r.where)}</b><p>${r.html}</p></button>`).join('') : `<p class="mute" style="padding:10px;margin:0">لا نتائج لـ«${K.esc(q)}»</p>`;
  $$('button', box).forEach(b => b.onclick = async () => {
    const r = res[+b.dataset.i]; box.classList.add('hidden');
    if (r.kind === 'src') { A.srcId = r.id; A.page = r.page; A.go('#nb-' + r.nb + '-collect'); if (A.nb?.id === r.nb) A.renderTab(); }
    else if (r.kind === 'draft') { A.draftId = r.id; A.pendingPos = r.pos; A.go('#nb-' + r.nb + '-edit'); if (A.nb?.id === r.nb) A.renderTab(); }
    else if (r.kind === 'card') { A.cardQ = ''; A.go('#nb-' + r.nb + '-collect'); }
    else A.go('#nb-' + r.nb + '-collect');
  });
};
{
  let tm; const gq = $('#gq'), gres = $('#gres');
  gq.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(async () => { const q = gq.value; if (!q.trim()) return gres.classList.add('hidden'); A.showResults(gres, await A.search(q), q); gres.classList.remove('hidden'); }, 250); });
  document.addEventListener('mousedown', e => { if (!e.target.closest('.gsearch')) gres.classList.add('hidden'); });
  const mS = $('#mSearch');
  const mq = matchMedia('(max-width:700px)'); const upd = () => mS.style.display = mq.matches ? 'grid' : 'none'; mq.addEventListener?.('change', upd); upd();
  mS.onclick = () => {
    const m = A.modal({title: 'البحث في كل الكناشات', body: `<input type="search" id="mq" placeholder="اكتب كلمة؛ يتجاهل البحث التشكيل"><div id="mres" class="results" style="position:static;width:100%;box-shadow:none;margin-top:10px;max-height:none"></div>`});
    let t2; $('#mq', m.el).focus();
    $('#mq', m.el).oninput = e => { clearTimeout(t2); t2 = setTimeout(async () => { const q = e.target.value; A.showResults($('#mres', m.el), await A.search(q), q); $$('#mres button', m.el).forEach(b => b.addEventListener('click', () => m.close())); }, 250); };
  };
}

/* ───── فتح الكناشة ───── */
A.TABS = [['collect', 'اجمع', 'collect', 'المصادر والبطاقات'], ['edit', 'حرّر', 'pen', 'أدوات التحرير'], ['studio', 'الصوت', 'mic', 'استوديو الإعداد'], ['export', 'صدّر', 'out', 'كتاب وصوت وبطاقات']];
A.openNotebook = async (id, tab) => {
  const nb = await K.db.get('notebooks', id); if (!nb) return A.go('#home');
  if (A.nb?.id !== id) { A.srcId = A.srcId && (await K.db.get('sources', A.srcId))?.nb === id ? A.srcId : null; if (!A.srcId) A.page = 0; A.draftId = null; A.cardFilter = 'all'; }
  A.nb = nb; A.tab = tab; await A.load(); A.renderNotebook();
};
A.load = async () => {
  const id = A.nb.id;
  [A.sources, A.cards, A.drafts] = await Promise.all([K.db.byNb('sources', id), K.db.byNb('cards', id), K.db.byNb('drafts', id)]);
  A.sources.sort((a, b) => a.created - b.created); A.cards.sort((a, b) => b.created - a.created); A.drafts.sort((a, b) => a.created - b.created);
  if (!A.drafts.length) { const d = {id: K.uid(), nb: id, title: 'المسودة الرئيسية', text: '', history: [], created: Date.now()}; await K.db.put('drafts', d); A.drafts.push(d); }
  if (!A.draftId || !A.drafts.find(d => d.id === A.draftId)) A.draftId = A.drafts[0].id;
};
A.touch = () => { A.nb.updated = Date.now(); K.db.put('notebooks', A.nb); };
A.renderNotebook = () => {
  $('#crumb').textContent = '› ' + A.nb.name;
  app.innerHTML = `<nav class="tabs" role="tablist">${A.TABS.map(([k, l, i, s]) => `<button class="tab" role="tab" data-t="${k}" aria-selected="${k === A.tab}">${ico(i)}<span>${l}</span></button>`).join('')}</nav><section class="stage" id="stage"></section>`;
  $$('.tab').forEach(b => b.onclick = () => A.go('#nb-' + A.nb.id + '-' + b.dataset.t));
  A.renderTab();
};
A.renderTab = () => {
  $$('.tab').forEach(b => b.setAttribute('aria-selected', b.dataset.t === A.tab));
  const st = $('#stage'); if (!st) return;
  ({collect: A.renderCollect, edit: A.renderEdit, studio: A.renderStudio, export: A.renderExport})[A.tab](st);
};

/* ───── المراجع ───── */
A.srcIndex = id => A.sources.findIndex(s => s.id === id);
A.refLabel = (srcId, page) => {
  const s = A.sources.find(x => x.id === srcId); if (!s) return '';
  const p = s.pages?.[page]; const pg = p?.pg || K.ar((page || 0) + 1);
  return `${s.author ? s.author + '، ' : ''}${s.title}${s.pages?.length > 1 || p?.pg ? '، ص ' + pg : ''}`;
};
A.openRef = (srcId, page) => { A.srcId = srcId; A.page = page || 0; if (A.tab !== 'collect') A.go('#nb-' + A.nb.id + '-collect'); else A.renderTab(); };

/* ════════ «اجمع» ════════ */
const TAGS = [['اقتباس', 'tag-quote'], ['فكرة مني', 'tag-idea'], ['بحاجة للتحقق', 'tag-check'], ['جاهز للإدراج', 'tag-ready']];
A.TAGS = TAGS;
const tagCls = t => (TAGS.find(x => x[0] === t) || [])[1] || '';
const SRC_ICON = {text: 'text', pdf: 'pdf', image: 'img', audio: 'audio', link: 'link'};
const SRC_NAME = {text: 'نص', pdf: 'PDF', image: 'صور', audio: 'تسجيل', link: 'رابط'};

A.renderCollect = (st) => {
  const src = A.sources.find(s => s.id === A.srcId) || A.sources[0];
  if (src) { A.srcId = src.id; A.page = Math.min(A.page, (src.pages?.length || 1) - 1); }
  const fq = K.norm(A.cardQ);
  const cards = A.cards.filter(c => (A.cardFilter === 'all' || c.tag === A.cardFilter) && (!fq || K.norm(c.text).includes(fq)));
  st.innerHTML = `<div class="collect">
   <div>
    <div class="sec-h"><h2>المصادر</h2><span class="sp"></span><button class="btn sm ghost" id="nbInfo">بيانات الكناشة</button></div>
    <div class="addbar">
     <button class="btn" data-add="text">${ico('text', 26)}نص</button>
     <button class="btn" data-add="pdf">${ico('pdf', 26)}PDF</button>
     <button class="btn" data-add="image">${ico('img', 26)}صور</button>
     <button class="btn" data-add="audio">${ico('audio', 26)}تسجيل صوتي</button>
     <button class="btn" data-add="link">${ico('link', 26)}رابط</button>
    </div>
    <div class="srclist">${A.sources.length ? A.sources.map((s, i) => `<div class="src" data-id="${s.id}" aria-current="${s.id === A.srcId}" tabindex="0">
      <span class="ic">${ico(SRC_ICON[s.type] || 'text', 20)}</span>
      <span class="tt"><b>م${K.ar(i + 1)} — ${K.esc(s.title)}</b><span>${SRC_NAME[s.type] || ''}، ${K.ar(s.pages?.length || 0)} صفحة${s.author ? '، ' + K.esc(s.author) : ''}${s.status ? '، ' + K.esc(s.status) : ''}</span></span>
      ${(s.tags || []).map(t => `<span class="chip ${tagCls(t)}">${K.esc(t)}</span>`).join('')}
     </div>`).join('') : `<div class="empty">ابدأ بإضافة مصدر: نص تلصقه، أو كتاب PDF، أو صور صفحات، أو تسجيل صوتي.</div>`}</div>

    <div class="sec-h" style="margin-top:26px"><h2>البطاقات</h2><span class="sp"></span><button class="btn sm" id="newIdea">+ فكرة مني</button></div>
    <div class="opts"><button class="chip" data-f="all" aria-pressed="${A.cardFilter === 'all'}">الكل ${K.ar(A.cards.length)}</button>${TAGS.map(([t]) => `<button class="chip" data-f="${t}" aria-pressed="${A.cardFilter === t}">${t} ${K.ar(A.cards.filter(c => c.tag === t).length)}</button>`).join('')}</div>
    <input type="search" id="cardQ" placeholder="ابحث في البطاقات" value="${K.esc(A.cardQ)}" style="margin-bottom:10px">
    <div class="cards">${cards.length ? cards.map(c => A.cardHTML(c)).join('') : `<div class="empty">حدّد نصًّا من أي مصدر ثم اضغط «اقتبس» لتصنع بطاقة تحفظ لفظه ومرجعه.</div>`}</div>
   </div>
   <div id="viewer">${src ? '' : '<div class="empty" style="min-height:300px;display:grid;place-items:center">يظهر هنا المصدر المختار بصفحاته، لتصحيح نصه واقتباس ما تريد.</div>'}</div>
  </div>`;
  $('#nbInfo').onclick = () => A.editNotebook(A.nb);
  $$('[data-add]', st).forEach(b => b.onclick = () => A.addSource(b.dataset.add));
  $$('.src', st).forEach(el => { el.onclick = () => { A.srcId = el.dataset.id; A.page = 0; A.renderCollect(st); if (innerWidth < 980) $('#viewer').scrollIntoView({behavior: 'smooth'}); }; el.onkeydown = e => { if (e.key === 'Enter') el.click(); }; });
  $$('[data-f]', st).forEach(b => b.onclick = () => { A.cardFilter = b.dataset.f; A.renderCollect(st); });
  let tq; $('#cardQ').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { A.cardQ = e.target.value; const pos = e.target.selectionStart; A.renderCollect(st); const n = $('#cardQ'); n.focus(); n.setSelectionRange(pos, pos); }, 300); };
  $('#newIdea').onclick = () => A.editCard({id: K.uid(), nb: A.nb.id, text: '', tag: 'فكرة مني', created: Date.now()}, true);
  A.bindCards(st);
  if (src) A.renderViewer(src);
};

A.cardHTML = (c, compact) => `<div class="qcard ${c.locked ? 'locked' : ''}" data-card="${c.id}">
  <div class="qt">${K.esc(c.text)}</div>
  ${c.note ? `<div class="small mute">${K.esc(c.note)}</div>` : ''}
  <div class="qm"><span class="chip ${tagCls(c.tag)}">${K.esc(c.tag)}</span>${c.locked ? `<span title="لفظ مقفل لا يتغير">${ico('lock', 16)}</span>` : ''}
   ${c.src ? `<button class="ref" data-ref="${c.src}" data-p="${c.page || 0}">${K.esc(A.refLabel(c.src, c.page))}</button>` : ''}
   <span class="sp"></span>
   <button class="btn sm" data-ins="${c.id}">أدرج</button>${compact ? '' : `<button class="btn sm ghost" data-ed="${c.id}">تعديل</button>`}
  </div></div>`;
A.bindCards = (root) => {
  $$('[data-ref]', root).forEach(b => b.onclick = () => A.openRef(b.dataset.ref, +b.dataset.p));
  $$('[data-ins]', root).forEach(b => b.onclick = () => A.insertCard(A.cards.find(c => c.id === b.dataset.ins)));
  $$('[data-ed]', root).forEach(b => b.onclick = () => A.editCard(A.cards.find(c => c.id === b.dataset.ed)));
};
A.cardInsertText = (c) => {
  const ref = c.src ? ` (${A.refLabel(c.src, c.page)})` : '';
  if (c.tag === 'فكرة مني') return c.text;
  const t = c.text.trim(); const quoted = /^[«﴿"]/.test(t) ? t : `«${t}»`;
  return quoted + ref;
};
A.insertCard = async (c) => {
  const d = A.drafts.find(x => x.id === A.draftId); const ins = A.cardInsertText(c);
  const ta = $('#draftTA');
  if (ta) { const s = ta.selectionStart, e = ta.selectionEnd; ta.setRangeText(ins, s, e, 'end'); ta.dispatchEvent(new Event('input')); ta.focus(); }
  else { d.text = (d.text ? d.text.replace(/\s*$/, '') + '\n\n' : '') + ins; await K.db.put('drafts', d); A.toast('أُدرجت في «' + d.title + '»'); }
  if (c.tag !== 'جاهز للإدراج' && c.tag !== 'فكرة مني' && c.tag !== 'بحاجة للتحقق') {}
};
A.editCard = (c, isNew) => {
  A.modal({title: isNew ? 'بطاقة جديدة' : 'تعديل البطاقة', size: 'sm', body: `
   <label class="f"><span>النص</span><textarea id="cT" rows="6">${K.esc(c.text)}</textarea></label>
   <div class="opts" id="cTags">${TAGS.map(([t, cl]) => `<button class="chip ${cl}" data-t="${t}" aria-pressed="${c.tag === t}">${t}</button>`).join('')}</div>
   <label class="f"><span>ملاحظة</span><input type="text" id="cN" value="${K.esc(c.note || '')}"></label>
   <label class="row" style="margin:6px 0"><input type="checkbox" id="cL" ${c.locked ? 'checked' : ''} style="width:22px;height:22px"> قفل اللفظ (لا يغيّره التحرير والصياغة)</label>
   ${c.src ? `<p class="small mute" style="margin:0">المرجع: ${K.esc(A.refLabel(c.src, c.page))}</p>` : ''}`,
   onOpen: el => { $$('#cTags .chip', el).forEach(b => b.onclick = () => { $$('#cTags .chip', el).forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); }); },
   foot: [{label: 'احفظ', cls: 'pri', onClick: async cl => {
     c.text = $('#cT').value.trim(); if (!c.text) return; c.tag = $('#cTags [aria-pressed=true]')?.dataset.t || c.tag; c.note = $('#cN').value.trim(); c.locked = $('#cL').checked;
     await K.db.put('cards', c); if (!A.cards.includes(c)) A.cards.unshift(c); A.touch(); cl(); A.renderTab();
   }}, ...(isNew ? [] : [{label: 'حذف', cls: 'danger', onClick: async cl => { await K.db.del('cards', c.id); A.cards = A.cards.filter(x => x !== c); cl(); A.renderTab(); }}])]});
};

/* عارض المصدر */
A.renderViewer = (src) => {
  const v = $('#viewer'); const n = src.pages?.length || 0; const p = src.pages?.[A.page] || {text: ''};
  const img = p.img ? URL.createObjectURL(p.img) : '';
  v.innerHTML = `<div class="viewer">
   <div class="viewer-h">
    <h3>${K.esc(src.title)}</h3>
    ${n > 1 ? `<div class="pager"><button class="iconbtn light" id="pPrev" aria-label="السابقة" style="width:36px;height:36px">›</button><input type="number" id="pNum" min="1" max="${n}" value="${A.page + 1}"><span class="small mute">من ${K.ar(n)}</span><button class="iconbtn light" id="pNext" aria-label="التالية" style="width:36px;height:36px">‹</button></div>` : ''}
    <button class="btn sm" id="srcMeta">البيانات</button>
   </div>
   <div class="row" style="padding:8px 12px;border-bottom:1px solid var(--line);gap:6px">
    <span class="small mute" id="selInfo">حدّد نصًّا لاقتباسه</span><span class="sp" style="flex:1"></span>
    ${TAGS.map(([t, cl]) => `<button class="btn sm" data-q="${t}" disabled>${t === 'اقتباس' ? 'اقتبس' : t}</button>`).join('')}
   </div>
   ${src.type === 'link' && src.url ? `<div class="row" style="padding:8px 12px;border-bottom:1px solid var(--line)"><a href="${K.esc(src.url)}" target="_blank" rel="noopener" dir="ltr" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${K.esc(src.url)}</a><button class="btn sm" id="pullLink">اسحب النص</button></div>` : ''}
   ${src.audio ? `<div style="padding:8px 12px;border-bottom:1px solid var(--line)"><audio controls src="${URL.createObjectURL(src.audio)}"></audio></div>` : ''}
   <div class="pagebody ${img ? 'withimg' : ''}">
    ${img ? `<img src="${img}" alt="صورة الصفحة">` : ''}
    <textarea class="pagetext" id="pageTA" placeholder="لا نص في هذه الصفحة بعد…">${K.esc(p.text)}</textarea>
   </div>
   <div class="row" style="padding:8px 12px;border-top:1px solid var(--line)">
    <span class="small mute" id="pgSaved">${p.pg ? 'ص ' + K.esc(p.pg) + ' في الأصل، ' : ''}${K.ar(K.words(p.text))} كلمة</span><span class="sp" style="flex:1"></span>
    ${p.img ? '<button class="btn sm" id="reOcr">أعد استخراج النص</button>' : ''}
    <button class="btn sm" id="cleanPg">صفِّ الشوائب</button>
    <button class="btn sm danger" id="delSrc">${ico('trash', 18)} حذف المصدر</button>
   </div></div>`;
  const ta = $('#pageTA');
  const go = i => { A.page = Math.max(0, Math.min(n - 1, i)); A.renderViewer(src); };
  if (n > 1) { $('#pPrev').onclick = () => go(A.page - 1); $('#pNext').onclick = () => go(A.page + 1); $('#pNum').onchange = e => go(+e.target.value - 1); }
  let tm; ta.oninput = () => { clearTimeout(tm); tm = setTimeout(async () => { p.text = ta.value; await K.db.put('sources', src); $('#pgSaved').textContent = 'حُفظ، ' + K.ar(K.words(p.text)) + ' كلمة'; }, 500); };
  const selUpd = () => { const s = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim(); $$('[data-q]', v).forEach(b => b.disabled = !s); $('#selInfo').textContent = s ? `محدد: ${K.ar(K.words(s))} كلمة` : 'حدّد نصًّا لاقتباسه'; };
  ['select', 'keyup', 'mouseup', 'touchend'].forEach(ev => ta.addEventListener(ev, () => setTimeout(selUpd, 10)));
  A._selUpd = () => { if (document.activeElement === ta) selUpd(); };
  $$('[data-q]', v).forEach(b => b.onclick = async () => {
    const s = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim(); if (!s) return;
    const c = {id: K.uid(), nb: A.nb.id, src: src.id, page: A.page, text: s, tag: b.dataset.q, locked: b.dataset.q === 'اقتباس', created: Date.now()};
    await K.db.put('cards', c); A.cards.unshift(c); A.touch(); A.toast('صُنعت بطاقة: ' + b.dataset.q);
    const sc = scrollY; A.renderCollect($('#stage')); scrollTo(0, sc);
  });
  $('#srcMeta').onclick = () => A.editSourceMeta(src);
  $('#cleanPg').onclick = () => A.compare({title: 'تصفية شوائب الصفحة', before: ta.value, after: K.clean(ta.value), onAccept: async t => { p.text = t; await K.db.put('sources', src); A.renderViewer(src); }});
  $('#delSrc').onclick = async () => { if (!await A.confirm('حذف المصدر «' + src.title + '»؟ تبقى البطاقات المأخوذة منه.', 'احذف')) return; await K.db.del('sources', src.id); A.sources = A.sources.filter(s => s !== src); A.srcId = null; A.renderTab(); };
  $('#reOcr') && ($('#reOcr').onclick = () => A.run('جارٍ استخراج النص من الصورة…', async signal => { p.text = await K.ocrImage(p.img, {signal, splitNotes: src.splitNotes !== false}); await K.db.put('sources', src); A.renderViewer(src); }));
  $('#pullLink') && ($('#pullLink').onclick = () => A.pullLink(src));
};
A.editSourceMeta = (src) => {
  A.modal({title: 'بيانات المصدر', size: 'sm', body: `
   <label class="f"><span>العنوان</span><input type="text" id="sT" value="${K.esc(src.title)}"></label>
   <label class="f"><span>المؤلف (يظهر في العزو)</span><input type="text" id="sA" value="${K.esc(src.author || '')}"></label>
   <label class="f"><span>بيانات النشر (المحقق، الطبعة، الناشر)</span><input type="text" id="sP" value="${K.esc(src.pub || '')}"></label>
   ${src.pages?.length > 1 ? `<label class="f"><span>رقم أول صفحة في الكتاب المطبوع (لتصحيح ترقيم العزو)</span><input type="number" id="sO" value="${parseInt(src.pages[0].pg) || 1}"></label>` : ''}
   <div class="opts" id="sTags">${TAGS.map(([t, cl]) => `<button class="chip ${cl}" data-t="${t}" aria-pressed="${(src.tags || []).includes(t)}">${t}</button>`).join('')}</div>`,
   onOpen: el => $$('#sTags .chip', el).forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')),
   foot: [{label: 'احفظ', cls: 'pri', onClick: async c => {
     src.title = $('#sT').value.trim() || src.title; src.author = $('#sA').value.trim(); src.pub = $('#sP').value.trim();
     src.tags = $$('#sTags [aria-pressed=true]').map(b => b.dataset.t);
     if ($('#sO')) { const o = parseInt($('#sO').value) || 1; src.pages.forEach((p, i) => p.pg = K.ar(o + i)); }
     await K.db.put('sources', src); c(); A.renderTab();
   }}]});
};

/* ───── إضافة المصادر ───── */
A.newSource = (type, title, extra = {}) => ({id: K.uid(), nb: A.nb.id, type, title, author: '', tags: [], pages: [], created: Date.now(), ...extra});
A.saveNewSource = async (s) => { await K.db.put('sources', s); if (!A.sources.includes(s)) A.sources.push(s); A.srcId = s.id; A.page = 0; A.touch(); };
A.addSource = async (type) => {
  if (type === 'text') return A.modal({title: 'إضافة نص', body: `
    <div class="grid2"><label class="f"><span>العنوان</span><input type="text" id="tT" placeholder="اسم الكتاب أو المقال"></label><label class="f"><span>المؤلف</span><input type="text" id="tA"></label></div>
    <label class="f"><span>رقم الصفحة في الأصل (اختياري)</span><input type="text" id="tP"></label>
    <label class="f"><span>النص</span><textarea id="tX" rows="12" placeholder="الصق النص هنا…"></textarea></label>
    <label class="row"><input type="checkbox" id="tC" checked style="width:22px;height:22px"> صفِّ الشوائب تلقائيًّا (أرقام الإحالات، الأسطر المقطوعة، الرموز التالفة)</label>`,
    foot: [{label: 'أضف', cls: 'pri', onClick: async c => {
      let t = $('#tX').value; if (!t.trim()) return $('#tX').focus(); if ($('#tC').checked) t = K.clean(t);
      const s = A.newSource('text', $('#tT').value.trim() || 'نص ' + K.ar(A.sources.length + 1), {author: $('#tA').value.trim()});
      s.pages = [{n: 1, pg: $('#tP').value.trim(), text: t}]; await A.saveNewSource(s); c(); A.renderTab();
    }}]});
  if (type === 'link') return A.modal({title: 'إضافة رابط', size: 'sm', body: `
    <label class="f"><span>الرابط (مقال، تغريدة، مقطع يوتيوب)</span><input type="text" id="lU" dir="ltr" placeholder="https://"></label>
    <label class="f"><span>العنوان</span><input type="text" id="lT"></label>
    <label class="f"><span>نص من الصفحة (اختياري؛ أو اسحبه آليًّا بعد الإضافة)</span><textarea id="lX" rows="5"></textarea></label>
    <p class="small mute" style="margin:0">سحب نص المقالات وتفريغ يوتيوب آليًّا يعمل بمفتاح Gemini.</p>`,
    foot: [{label: 'أضف', cls: 'pri', onClick: async c => {
      const url = $('#lU').value.trim(); if (!/^https?:\/\//.test(url)) return $('#lU').focus();
      const s = A.newSource('link', $('#lT').value.trim() || url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 50), {url});
      s.pages = [{n: 1, text: $('#lX').value.trim()}]; await A.saveNewSource(s); c(); A.renderTab();
      if (!s.pages[0].text && K.settings.geminiKey) A.pullLink(s);
    }}]});
  if (type === 'audio') {
    const [f] = await A.pickFile('audio/*,video/mp4,.m4a,.mp3,.wav,.ogg,.opus'); if (!f) return;
    const s = A.newSource('audio', f.name.replace(/\.[^.]+$/, ''), {audio: f});
    s.pages = [{n: 1, text: ''}]; await A.saveNewSource(s); A.renderTab();
    await A.run('جارٍ تفريغ التسجيل… قد يستغرق دقائق', async signal => { s.pages[0].text = await K.transcribe(f, {signal}); await K.db.put('sources', s); });
    return A.renderTab();
  }
  if (type === 'image') {
    const files = await A.pickFile('image/*', true); if (!files.length) return;
    const s = A.newSource('image', files.length === 1 ? files[0].name.replace(/\.[^.]+$/, '') : 'صور ' + K.ar(files.length) + ' صفحات', {splitNotes: true});
    for (const f of files) s.pages.push({n: s.pages.length + 1, text: '', img: await A.shrinkImage(f)});
    await A.saveNewSource(s); A.renderTab();
    return A.ocrPages(s, s.pages.map((_, i) => i));
  }
  if (type === 'pdf') {
    const [f] = await A.pickFile('application/pdf,.pdf'); if (!f) return;
    let pdf; try { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; pdf = await pdfjsLib.getDocument({data: await f.arrayBuffer()}).promise; } catch (e) { return A.err(new Error('تعذّر فتح ملف PDF: ' + e.message)); }
    const N = pdf.numPages;
    A.modal({title: 'استيراد PDF', size: 'sm', body: `
      <p style="margin-top:0"><b>${K.esc(f.name)}</b>، ${K.ar(N)} صفحة</p>
      <div class="grid2"><label class="f"><span>من صفحة</span><input type="number" id="pF" min="1" max="${N}" value="1"></label><label class="f"><span>إلى صفحة</span><input type="number" id="pT" min="1" max="${N}" value="${N}"></label></div>
      <label class="f"><span>رقم أول صفحة في الكتاب المطبوع</span><input type="number" id="pO" value="1"></label>
      <label class="f"><span>طريقة الاستخراج</span><select id="pM"><option value="auto">تلقائي: النص المضمَّن، والمصوّر بالذكاء الاصطناعي</option><option value="ocr">عامل كل الصفحات كمصوّرة (أدق للكتب العربية المصوّرة)</option><option value="text">النص المضمَّن فقط (بلا تكلفة)</option></select></label>
      <label class="row"><input type="checkbox" id="pN" checked style="width:22px;height:22px"> افصل الحواشي عن المتن</label>`,
      foot: [{label: 'ابدأ الاستيراد', cls: 'pri', onClick: async c => {
        const from = Math.max(1, +$('#pF').value || 1), to = Math.min(N, +$('#pT').value || N), off = +$('#pO').value || 1, mode = $('#pM').value, splitNotes = $('#pN').checked; c();
        const s = A.newSource('pdf', f.name.replace(/\.pdf$/i, ''), {splitNotes, status: 'جارٍ الاستيراد'});
        const ac = new AbortController(); const b = A.busy('جارٍ قراءة الصفحات…', {cancel: () => ac.abort()});
        const needOcr = [];
        try {
          for (let i = from; i <= to; i++) {
            if (ac.signal.aborted) break;
            const page = await pdf.getPage(i); let text = '';
            let bad = 0;
            if (mode !== 'ocr') { const tc = await page.getTextContent(); const raw = tc.items.map(it => it.str + (it.hasEOL ? '\n' : '')).join(''); bad = (raw.match(/[\x00-\x08\uFFFD]/g) || []).length + (raw.match(/[\uFB50-\uFEFC]/g) || []).length / 10; text = K.clean(raw.normalize('NFKC')); }
            const scanned = mode === 'ocr' || (mode === 'auto' && (K.words(text) < 8 || bad > 2));
            const pg = {n: i, pg: K.ar(off + i - from), text};
            if (scanned) { pg.img = await A.renderPdfPage(page); if (bad > 2) pg.text = ''; needOcr.push(s.pages.length); }
            s.pages.push(pg); b.set(`قراءة الصفحة ${K.ar(i)} من ${K.ar(to)}`, (i - from + 1) / (to - from + 1));
          }
        } catch (e) { A.err(e); } finally { b.close(); }
        s.status = needOcr.length ? 'بانتظار التعرف الضوئي' : ''; await A.saveNewSource(s); A.renderTab();
        if (needOcr.length) await A.ocrPages(s, needOcr);
      }}]});
  }
};
A.renderPdfPage = async (page) => {
  const vp1 = page.getViewport({scale: 1}); const scale = Math.min(2.2, 1500 / vp1.width);
  const vp = page.getViewport({scale}); const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  await page.render({canvasContext: ctx, viewport: vp}).promise;
  return new Promise(r => cv.toBlob(r, 'image/jpeg', .82));
};
A.shrinkImage = async (f) => {
  try {
    const bmp = await createImageBitmap(f); const sc = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    if (sc === 1 && f.size < 1.5e6) return f;
    const cv = document.createElement('canvas'); cv.width = bmp.width * sc; cv.height = bmp.height * sc; cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise(r => cv.toBlob(r, 'image/jpeg', .85));
  } catch { return f; }
};
A.ocrPages = async (s, idxs) => {
  const ac = new AbortController(); const b = A.busy('جارٍ استخراج النص من الصفحات المصوّرة…', {cancel: () => ac.abort()});
  let done = 0, failed = 0, firstErr; const queue = [...idxs];
  const worker = async () => { while (queue.length && !ac.signal.aborted) { const i = queue.shift();
    try { s.pages[i].text = await K.ocrImage(s.pages[i].img, {signal: ac.signal, splitNotes: s.splitNotes !== false}); }
    catch (e) { if (e.name === 'AbortError') return; failed++; firstErr = firstErr || e; if (/مفتاح|key|401|403/i.test(e.message)) { ac.abort(); } }
    done++; b.set(`التعرف الضوئي: ${K.ar(done)} من ${K.ar(idxs.length)}`, done / idxs.length); await K.db.put('sources', s); } };
  await Promise.all([worker(), worker(), worker()]); b.close();
  s.status = ac.signal.aborted && done < idxs.length ? 'توقف التعرف الضوئي' : failed ? `تعذّر ${K.ar(failed)} صفحة` : '';
  await K.db.put('sources', s); A.renderTab();
  if (firstErr) A.err(firstErr); else if (!ac.signal.aborted) A.toast('اكتمل استخراج النص');
};
A.pullLink = (s) => A.run('جارٍ سحب نص الرابط…', async signal => {
  if (!K.settings.geminiKey) throw new Error('سحب الروابط آليًّا يحتاج مفتاح Gemini. يمكنك لصق النص يدويًّا في الصفحة.');
  const yt = /youtu\.?be/.test(s.url);
  const t = yt
    ? await K.llm({provider: 'gemini', prompt: 'فرّغ كلام هذا المقطع تفريغًا نصيًّا أمينًا بالعربية كما قيل، مع الترقيم وتقسيم الفقرات. اكتب الآيات بين ﴿ ﴾. لا تضف شرحًا.', geminiParts: [{file_data: {file_uri: s.url}}], temperature: 0, signal})
    : await K.llm({provider: 'gemini', prompt: `اقرأ هذه الصفحة: ${s.url}\nوانسخ نصها الرئيس (المقال أو التغريدة أو السلسلة) نسخًا أمينًا كما هو، دون القوائم والإعلانات والتعليقات. اكتب في السطر الأول عنوان الصفحة مسبوقًا بـ «العنوان:» ثم النص.`, geminiTools: [{url_context: {}}], temperature: 0, signal});
  let txt = K.stripFences(t); const m = txt.match(/^العنوان:\s*(.+)\n/);
  if (m) { if (/^[\w.-]+\.\w+/.test(s.title)) s.title = m[1].trim(); txt = txt.slice(m[0].length).trim(); }
  s.pages[0].text = txt; await K.db.put('sources', s); A.renderTab();
});


/* ───── استقبال نص مُشارَك من تطبيقات أخرى (أندرويد) ───── */
A.receiveShared = async ({text = '', title = ''} = {}) => {
  if (!text.trim()) return;
  const url = (text.match(/https?:\/\/\S+/) || [])[0];
  const add = async (nbId) => {
    if (A.nb?.id !== nbId) await A.openNotebook(nbId, 'collect');
    const isLink = url && text.trim() === url;
    const s = A.newSource(isLink ? 'link' : 'text', title || (isLink ? url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 50) : 'نص مُشارَك'), isLink ? {url} : {});
    s.pages = [{n: 1, text: isLink ? '' : K.clean(text)}]; await A.saveNewSource(s);
    A.go('#nb-' + nbId + '-collect'); A.tab = 'collect'; A.renderTab(); A.toast('أُضيف إلى «' + A.nb.name + '»');
    if (isLink && K.settings.geminiKey) A.pullLink(s);
  };
  if (A.nb) return add(A.nb.id);
  const nbs = (await K.db.all('notebooks')).sort((a, b) => b.updated - a.updated);
  if (!nbs.length) return A.toast('أنشئ كناشة أولًا ثم شارك النص إليها');
  const m = A.modal({title: 'أضف النص المُشارَك إلى…', size: 'sm', body: `<p class="small mute" style="margin-top:0">${K.esc(text.slice(0, 140))}…</p>${nbs.map(n => `<button class="btn" data-n="${n.id}" style="width:100%;margin-bottom:6px;justify-content:flex-start">${K.esc(n.name)}</button>`).join('')}`});
  $$('[data-n]', m.el).forEach(b => b.onclick = () => { m.close(); add(b.dataset.n); });
};

/* ───── الانطلاق ───── */
A.applyTheme();
document.addEventListener('selectionchange', () => A._selUpd?.());
if ('serviceWorker' in navigator && location.protocol === 'https:' && !K.isAndroid) navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('DOMContentLoaded', () => A.route());
