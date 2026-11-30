/* كُنّاشة — «حرّر»: أدوات التحرير المستقلة ومساعد الكناشة */
'use strict';
(() => {
const ico = A.ico, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const toLatin = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
A.lock = (() => { try { return localStorage.getItem('kunnasha.lock') !== '0'; } catch { return true; } })();
A.strict = (() => { try { return localStorage.getItem('kunnasha.strict') !== '0'; } catch { return true; } })();
A.panel = 'ask'; A.panelOut = {};

const SYS = 'أنت محرّر عربي متمكّن في تحرير النصوص الشرعية والبحثية والأدبية، دقيق في اللغة والضبط. أخرج النص المطلوب وحده، دون مقدمة أو تعليق أو خاتمة، ودون أسوار الشيفرة. حافظ على ألفاظ الآيات والأحاديث وأقوال العلماء المنقولة كما هي.';
const TOOLS = {
  order: {label: 'رتّب', hint: 'يجمع المتشابه ويقترح أبوابًا وعناوين', prompt: 'رتّب هذا النص: اجمع الأفكار المتشابهة في مواضع متجاورة، واقترح أبوابًا وعناوين مناسبة؛ اكتب العنوان الرئيس في سطر يبدأ بـ "# " والفرعي في سطر يبدأ بـ "## ". لا تحذف أي معلومة أو شاهد أو عزو، ولا تغيّر الألفاظ إلا بقدر ما يلزم للربط بين الفقرات.'},
  revise: {label: 'نقّح', hint: 'الإملاء والترقيم وحذف التكرار', chunk: true, prompt: 'نقّح هذا النص: صحّح الأخطاء الإملائية والنحوية والطباعية، وضع علامات الترقيم العربية في مواضعها الصحيحة (، ؛ . : ؟ ! « »)، ووحّد الهمزات، واحذف التكرار والحشو. لا تغيّر الأسلوب ولا المعنى ولا ترتيب الأفكار ولا العناوين.'},
  tfull: {label: 'تشكيل كامل', hint: 'للإلقاء الدقيق والنصوص الأدبية', chunk: true, prompt: 'شكّل هذا النص تشكيلًا كاملًا دقيقًا على كل حرف وفق قواعد العربية الفصحى، دون تغيير أي حرف أو كلمة أو علامة ترقيم أو سطر.'},
  tirab: {label: 'تشكيل الإعراب', hint: 'أواخر الكلمات فقط', chunk: true, prompt: 'شكّل أواخر الكلمات فقط (حركات الإعراب والبناء)، مع الشدّة حيث تلزم، دون تشكيل بنية الكلمات من الداخل، ودون تغيير أي حرف أو علامة ترقيم.'},
  tlabs: {label: 'تشكيل اللَّبس', hint: 'ما يتغير معناه بتغير ضبطه', chunk: true, prompt: 'شكّل فقط الكلمات التي يُحتمل أن تلتبس قراءتها أو يتغير معناها بتغير ضبطها (مثل: عِلْم وعَلَم، يُعلَم ويَعلَم، قُدِّر وقَدَر)، وأسماء الأعلام المشكلة، واترك سائر الكلمات بلا تشكيل. لا تغيّر أي حرف.'},
  rResearch: {label: 'بحثي', hint: 'رصين دقيق', chunk: true, prompt: 'أعد صياغة هذا النص بأسلوب بحثي علمي رصين: عبارات دقيقة، وربط منطقي بين الأفكار، وتجنّب المبالغة والعاطفة. لا تضف معلومات ليست في النص، وأبقِ العزو والإحالات.'},
  rLit: {label: 'أدبي', hint: 'بليغ مشرق', chunk: true, prompt: 'أعد صياغة هذا النص بأسلوب أدبي عربي بليغ مشرق، مع المحافظة الكاملة على المعاني والشواهد. لا تضف معلومات ليست في النص.'},
  rSimple: {label: 'مبسّط', hint: 'لعامة الناس', chunk: true, prompt: 'أعد صياغة هذا النص بأسلوب مبسّط واضح يفهمه عامة الناس: جمل قصيرة، وكلمات مألوفة، وشرح المصطلح الصعب بكلمات يسيرة. لا تضف معلومات ليست في النص.'},
  rSpeech: {label: 'إلقائي', hint: 'مهيّأ للأذن', chunk: true, prompt: 'أعد صياغة هذا النص ليُلقى على السامعين: جمل قصيرة سهلة النطق، وانتقالات واضحة بين الأفكار، وتحويل الأرقام والرموز والاختصارات إلى كلمات منطوقة، وحذف الإحالات الشكلية مثل (ص ١٢). لا تضف معلومات ليست في النص.'},
  saff: {label: 'صفّاف', hint: 'تهيئة العناوين والحواشي للطباعة', prompt: 'هيّئ هذا النص للصفّ الطباعي بالترميز التالي فقط: العنوان الرئيس في سطر يبدأ بـ "# "، والفرعي "## "، وما دونه "### "؛ والاقتباس الطويل في سطر يبدأ بـ "> "؛ والحواشي بعلامة [^رقم] في موضعها من المتن، وتعريفها في آخر النص بصيغة "[^رقم]: نص الحاشية". انقل العزو الطويل والتعليقات الجانبية إلى الحواشي. قسّم الفقرات تقسيمًا حسنًا. لا تغيّر ألفاظ المتن.'},
};

/* ───── السياق: المصادر والبطاقات ───── */
A.context = (limit) => {
  limit = limit || (K.settings.provider === 'gemini' ? 400000 : 150000);
  let out = '', cut = false;
  A.sources.forEach((s, i) => {
    out += `\n\n=== المصدر م${K.ar(i + 1)}: ${s.title}${s.author ? ' — ' + s.author : ''} ===\n`;
    (s.pages || []).forEach((p, j) => { if (!p.text?.trim()) return; const blk = `[م${K.ar(i + 1)} ص${p.pg || K.ar(j + 1)}]\n${p.text.trim()}\n`; if (out.length + blk.length > limit) { cut = true; return; } out += blk; });
  });
  const ideas = A.cards.filter(c => c.tag === 'فكرة مني');
  if (ideas.length) out += '\n\n=== أفكاري (بطاقات صاحب الكناشة) ===\n' + ideas.map(c => '- ' + c.text).join('\n');
  return {text: out.trim(), cut};
};
A.citeHTML = (txt) => K.esc(txt).replace(/\[م\s*([0-9٠-٩]+)\s*(?:[،,]?\s*ص\s*([^\]\[]{1,12}))?\]/g, (m, s, p) => `<button class="cite ref" data-s="${toLatin(s)}" data-pg="${K.esc(p || '')}">${m}</button>`);
A.bindCites = (root) => $$('.cite', root).forEach(b => b.onclick = () => {
  const s = A.sources[+b.dataset.s - 1]; if (!s) return A.toast('المصدر غير موجود');
  const pg = b.dataset.pg.trim(); let idx = s.pages.findIndex(p => p.pg && K.norm(p.pg) === K.norm(pg));
  if (idx < 0) idx = Math.max(0, (parseInt(toLatin(pg)) || 1) - 1);
  A.openRef(s.id, Math.min(idx, s.pages.length - 1));
});
const draft = () => A.drafts.find(d => d.id === A.draftId);
const lockedTexts = () => A.cards.filter(c => c.locked).map(c => c.text.trim());

/* ───── شاشة التحرير ───── */
A.renderEdit = (st) => {
  const d = draft();
  st.innerHTML = `<div class="edit"><div>
   <div class="row" style="margin-bottom:10px">
    <select id="dSel" style="width:auto;flex:1;max-width:360px">${A.drafts.map(x => `<option value="${x.id}" ${x.id === d.id ? 'selected' : ''}>${K.esc(x.title)}</option>`).join('')}</select>
    <button class="btn sm" id="dNew">+ مسودة</button><button class="btn sm ghost" id="dRen">إعادة تسمية</button>${A.drafts.length > 1 ? '<button class="btn sm ghost danger" id="dDel">حذف</button>' : ''}
   </div>
   <div class="tools" id="tools">
    <button class="btn sm" data-tool="order" title="${TOOLS.order.hint}">رتّب</button>
    <button class="btn sm" data-tool="revise" title="${TOOLS.revise.hint}">نقّح</button>
    <button class="btn sm" id="tClean" title="أرقام الإحالات والرموز التالفة والأسطر المقطوعة">تصفية الشوائب</button>
    <div class="tool"><button class="btn sm" data-menu="mTash">شكّل ▾</button><div class="menu" id="mTash">${['tfull', 'tirab', 'tlabs'].map(k => `<button data-tool="${k}">${TOOLS[k].label}<small>${TOOLS[k].hint}</small></button>`).join('')}<button id="tStrip">إزالة التشكيل<small>محليًّا دون ذكاء اصطناعي</small></button></div></div>
    <div class="tool"><button class="btn sm" data-menu="mRew">صُغ ▾</button><div class="menu" id="mRew">${['rResearch', 'rLit', 'rSimple', 'rSpeech'].map(k => `<button data-tool="${k}">${TOOLS[k].label}<small>${TOOLS[k].hint}</small></button>`).join('')}</div></div>
    <button class="btn sm" id="tLen">اختصر / وسّع</button>
    <button class="btn sm" data-tool="saff" title="${TOOLS.saff.hint}">صفّاف</button>
    <button class="btn sm" id="tReview">راجع</button>
    <span class="sep"></span>
    <button class="btn sm" id="tLock" aria-pressed="${A.lock}" title="يحمي الآيات ﴿﴾ والنصوص بين «» والبطاقات المقفلة من أي تغيير">${ico('lock', 18)} قفل النصوص</button>
    <button class="btn sm ghost" id="tUndo" title="تراجع" ${d.history?.length ? '' : 'disabled'}>${ico('undo', 18)} تراجع</button>
   </div>
   <textarea class="draft" id="draftTA" placeholder="اكتب هنا، أو أدرج البطاقات من اللوحة الجانبية… &#10;العنوان: سطر يبدأ بـ # &#10;الحاشية: [^1] وتعريفها في الآخر: [^1]: نصها">${K.esc(d.text)}</textarea>
   <div class="statusbar"><span id="sWords"></span><span id="sListen"></span><span id="sSel"></span><span class="sp" style="flex:1"></span><span id="sSaved">محفوظ</span></div>
  </div>
  <aside id="side"></aside></div>`;
  const ta = $('#draftTA');
  const stat = () => { const w = K.words(ta.value); $('#sWords').textContent = K.ar(w) + ' كلمة'; $('#sListen').textContent = 'نحو ' + K.fmtTime(w / K.settings.wpm * 60) + ' استماعًا'; };
  stat();
  let tm; ta.oninput = () => { stat(); $('#sSaved').textContent = '…'; clearTimeout(tm); tm = setTimeout(async () => { d.text = ta.value; d.updated = Date.now(); await K.db.put('drafts', d); A.touch(); $('#sSaved').textContent = 'محفوظ'; }, 600); };
  const selU = () => { const n = ta.selectionEnd - ta.selectionStart; $('#sSel').textContent = n ? 'التحرير على المحدد: ' + K.ar(K.words(ta.value.slice(ta.selectionStart, ta.selectionEnd))) + ' كلمة' : ''; };
  ['select', 'keyup', 'mouseup', 'touchend'].forEach(e => ta.addEventListener(e, () => setTimeout(selU, 10)));
  if (A.pendingPos != null) { const p = A.pendingPos; A.pendingPos = null; setTimeout(() => { ta.focus(); ta.setSelectionRange(p, p + 1); }, 50); }

  $('#dSel').onchange = e => { A.draftId = e.target.value; A.renderEdit(st); };
  $('#dNew').onclick = () => A.newDraft('');
  $('#dRen').onclick = () => A.modal({title: 'اسم المسودة', size: 'sm', body: `<input type="text" id="dn" value="${K.esc(d.title)}">`, foot: [{label: 'احفظ', cls: 'pri', onClick: async c => { d.title = $('#dn').value.trim() || d.title; await K.db.put('drafts', d); c(); A.renderEdit(st); }}]});
  $('#dDel') && ($('#dDel').onclick = async () => { if (!await A.confirm('حذف «' + d.title + '»؟', 'احذف')) return; await K.db.del('drafts', d.id); A.drafts = A.drafts.filter(x => x !== d); A.draftId = A.drafts[0].id; A.renderEdit(st); });

  $$('[data-menu]', st).forEach(b => b.onclick = e => { e.stopPropagation(); const m = $('#' + b.dataset.menu); const open = m.classList.contains('open'); $$('.menu.open').forEach(x => x.classList.remove('open')); if (!open) m.classList.add('open'); });
  document.onclick = () => $$('.menu.open').forEach(x => x.classList.remove('open'));
  $$('[data-tool]', st).forEach(b => b.onclick = () => A.applyTool(b.dataset.tool));
  $('#tClean').onclick = () => A.scoped((t, apply) => A.compare({title: 'تصفية الشوائب', before: t, after: K.clean(t), onAccept: x => apply(x, 'تصفية الشوائب')}));
  $('#tStrip').onclick = () => A.scoped((t, apply) => { const p = A.lock ? K.protect(t, lockedTexts()) : {text: t, map: []}; A.compare({title: 'إزالة التشكيل', before: t, after: K.restore(p.text.replace(K.AR_DIAC, ''), p.map).text, onAccept: x => apply(x, 'إزالة التشكيل')}); });
  $('#tLen').onclick = A.lengthTool;
  $('#tReview').onclick = A.review;
  $('#tLock').onclick = e => { A.lock = !A.lock; e.currentTarget.setAttribute('aria-pressed', A.lock); try { localStorage.setItem('kunnasha.lock', A.lock ? '1' : '0'); } catch {} A.toast(A.lock ? 'الآيات والاقتباسات محمية من التغيير' : 'أُلغيت حماية النصوص'); };
  $('#tUndo').onclick = A.undo;
  A.renderSide();
};
A.newDraft = async (text, title) => {
  const d = {id: K.uid(), nb: A.nb.id, title: title || 'مسودة ' + K.ar(A.drafts.length + 1), text, history: [], created: Date.now()};
  await K.db.put('drafts', d); A.drafts.push(d); A.draftId = d.id;
  if (A.tab !== 'edit') A.go('#nb-' + A.nb.id + '-edit'); else A.renderTab();
};

/* تطبيق على المحدد أو كامل المسودة */
A.scoped = (fn) => {
  const ta = $('#draftTA'), d = draft(); const s = ta.selectionStart, e = ta.selectionEnd; const has = e > s;
  const text = has ? ta.value.slice(s, e) : ta.value;
  if (!text.trim()) return A.toast('المسودة فارغة؛ أدرج بطاقات أو اكتب نصًّا أولًا.');
  fn(text, async (newText, label) => {
    const full = ta.value; d.history = d.history || []; d.history.push({t: Date.now(), label, text: full}); if (d.history.length > 40) d.history.splice(1, 1);
    d.text = has ? full.slice(0, s) + newText + full.slice(e) : newText; d.updated = Date.now();
    await K.db.put('drafts', d); A.touch(); A.renderEdit($('#stage'));
    if (has) { const t2 = $('#draftTA'); t2.focus(); t2.setSelectionRange(s, s + newText.length); }
    A.toast('اعتُمد: ' + label + ' — يمكنك التراجع');
  }, has);
};
A.undo = async () => {
  const d = draft(); const h = d.history?.pop(); if (!h) return;
  d.text = h.text; await K.db.put('drafts', d); A.renderEdit($('#stage')); A.toast('تراجعت عن: ' + h.label);
};

/* تشغيل أداة ذكية */
A.applyTool = (key, extra = '') => A.scoped(async (text, apply) => {
  const T = TOOLS[key]; const p = A.lock ? K.protect(text, lockedTexts()) : {text, map: []};
  const res = await A.run(`جارٍ: ${T.label}…`, async (signal, b) => {
    const prompt = T.prompt + extra + (p.map.length ? '\n\n' + K.PROTECT_NOTE : '');
    const chunks = T.chunk ? A.chunkText(p.text, 1800) : [p.text]; let out = [];
    for (let i = 0; i < chunks.length; i++) {
      if (chunks.length > 1) b.set(`${T.label}: الجزء ${K.ar(i + 1)} من ${K.ar(chunks.length)}`, i / chunks.length);
      if (!chunks[i].trim()) { out.push(chunks[i]); continue; }
      out.push(K.stripFences(await K.llm({system: SYS, prompt: prompt + '\n\nالنص:\n' + chunks[i], maxTokens: 16000, signal})));
    }
    return out.join('\n\n');
  });
  if (res == null) return;
  const r = K.restore(res, p.map);
  A.compare({title: T.label, before: text, after: r.text, missing: r.missing, onAccept: x => apply(x, T.label)});
});
A.chunkText = (t, maxWords) => {
  const paras = t.split(/\n{2,}/); const out = []; let cur = '';
  for (const p of paras) { if (cur && K.words(cur) + K.words(p) > maxWords) { out.push(cur); cur = p; } else cur = cur ? cur + '\n\n' + p : p; }
  if (cur) out.push(cur); return out;
};
A.lengthTool = () => A.scoped((text, apply) => {
  const w = K.words(text);
  const m = A.modal({title: 'اختصر أو وسّع', size: 'sm', body: `
    <p style="margin-top:0">الطول الحالي: <b>${K.ar(w)}</b> كلمة</p>
    <div class="dur"><b id="lw">${K.ar(Math.round(w / 2))}</b><span>كلمة</span></div>
    <input type="range" id="lr" min="20" max="${Math.max(400, w * 3)}" step="10" value="${Math.max(20, Math.round(w / 2))}">
    <div class="opts">${[['أوجز جدًّا', .2], ['نصف', .5], ['ثلثان', .66], ['ضعف', 2]].map(([l, f]) => `<button class="chip" data-f="${f}">${l}</button>`).join('')}</div>
    <label class="f"><span>طريقة الاختصار أو التوسيع</span><select id="lm"><option value="prose">نص متصل</option><option value="points">نقاط رئيسة</option><option value="exec">خلاصة تنفيذية</option></select></label>
    <label class="row"><input type="checkbox" id="lc" checked style="width:22px;height:22px"> عند التوسيع: استعن بمصادر الكناشة</label>`,
    onOpen: el => { const r = $('#lr', el); r.oninput = () => $('#lw', el).textContent = K.ar(r.value); $$('[data-f]', el).forEach(b => b.onclick = () => { r.value = Math.max(20, Math.round(w * +b.dataset.f)); r.oninput(); }); },
    foot: [{label: 'نفّذ', cls: 'pri', onClick: async c => {
      const n = +$('#lr').value, mode = $('#lm').value, useCtx = $('#lc').checked; c();
      const expand = n > w; const fmt = {prose: 'نصًّا متصلًا', points: 'نقاطًا رئيسة مرقمة', exec: 'خلاصة تنفيذية موجزة تبدأ بالنتيجة'}[mode];
      const p = A.lock ? K.protect(text, lockedTexts()) : {text, map: []};
      let prompt = expand
        ? `وسّع هذا النص إلى نحو ${n} كلمة، ${fmt}، بالشرح والتوضيح والربط وضرب الأمثلة${useCtx ? '، مستعينًا بالمصادر المرفقة' : ''}، دون اختلاق معلومات أو نسبة أقوال لم ترد في المصادر.`
        : `اختصر هذا النص إلى نحو ${n} كلمة، ${fmt}، مع الإبقاء على الأفكار الجوهرية والشواهد الأهم والعزو.`;
      if (p.map.length) prompt += '\n\n' + K.PROTECT_NOTE + ' ويجوز عند الاختصار حذف بعض الرموز المحمية إن لم تكن من الشواهد الأهم.';
      prompt += '\n\nالنص:\n' + p.text;
      if (expand && useCtx && A.sources.length) prompt += '\n\nالمصادر المرفقة:\n' + A.context(120000).text;
      const res = await A.run(expand ? 'جارٍ التوسيع…' : 'جارٍ الاختصار…', signal => K.llm({system: SYS, prompt, maxTokens: 16000, signal}));
      if (res == null) return; const r = K.restore(K.stripFences(res), p.map);
      A.compare({title: expand ? 'توسيع' : 'اختصار', before: text, after: r.text, note: `الناتج: ${K.ar(K.words(r.text))} كلمة (المطلوب ${K.ar(n)})`, missing: expand ? r.missing : [], onAccept: x => apply(x, expand ? 'توسيع' : 'اختصار')});
    }}]});
});
A.review = () => A.scoped(async (text) => {
  const res = await A.run('جارٍ مراجعة النص…', signal => K.llm({system: 'أنت مراجع علمي ولغوي دقيق ومنصف.', prompt: `راجع النص الآتي مراجعة نقدية، وأخرج قائمة ملاحظات مرقمة. اكتب كل ملاحظة هكذا: «كلمات قليلة من الموضع» ← المشكلة ← الاقتراح.
ابحث عن: العبارات الغامضة، والتعارض بين المواضع، والآيات بلا عزو للسورة والآية، والأحاديث بلا تخريج، والأقوال المنسوبة بلا مصدر، والاقتباسات الناقصة، والدعاوى التي تحتاج دليلًا، والأخطاء اللغوية الظاهرة.
لا تُعِد كتابة النص. وإن وجدت حديثًا أو قولًا تشك في ثبوته أو نسبته فقل ذلك صراحة واطلب التحقق منه، ولا تجزم بتخريج لم تتحقق منه.
${A.sources.length ? 'قارن الاقتباسات بالمصادر المرفقة وأحل إليها بصيغة [م١ ص٣].\n\nالمصادر:\n' + A.context(100000).text + '\n\n' : ''}النص:\n${text}`, signal}));
  if (res == null) return;
  A.panel = 'review'; A.panelOut.review = res; A.renderSide();
  if (innerWidth < 1050) $('#side').scrollIntoView({behavior: 'smooth'});
});

/* نافذة المقارنة قبل الاعتماد */
A.compare = ({title, before, after, missing = [], note = '', onAccept}) => {
  const d = K.diffHTML(before, after);
  A.modal({title: 'معاينة: ' + title, body: `
    ${missing.length ? `<div class="warn">تنبيه: سقط من الناتج ${K.ar(missing.length)} نص محمي (آية أو اقتباس). راجع قبل الاعتماد:<br>${missing.map(m => '— ' + K.esc(m.slice(0, 90))).join('<br>')}</div>` : ''}
    ${note ? `<p class="small mute" style="margin-top:0">${K.esc(note)}</p>` : ''}
    <div class="cmp"><div><h4>الأصل، ${K.ar(K.words(before))} كلمة</h4>${d ? d[0] : K.esc(before)}</div><div><h4>المقترح، ${K.ar(K.words(after))} كلمة</h4><div id="cmpAfter">${d ? d[1] : K.esc(after)}</div></div></div>`,
    foot: [{label: 'اعتمد التعديل', cls: 'pri', onClick: c => { c(); onAccept(after); }}, {label: 'انسخ المقترح', onClick: async () => { await K.copy(after); A.toast('نُسخ'); }}, {label: 'ارفض', onClick: c => c()}]});
};

/* ───── اللوحة الجانبية: مساعد الكناشة ───── */
const PANELS = [['ask', 'اسأل كناشتك'], ['gaps', 'اكشف النقص'], ['cmp', 'قارن'], ['gen', 'أنشئ نسخة'], ['review', 'المراجعة'], ['cards', 'البطاقات'], ['hist', 'السجل']];
A.renderSide = () => {
  const s = $('#side'); if (!s) return; const P = A.panel;
  let body = '';
  const out = A.panelOut[P];
  const outBox = out ? `<div class="answer" id="pOut">${A.citeHTML(out)}</div><div class="row" style="margin-top:8px"><button class="btn sm" id="oIns">أدرج في المسودة</button><button class="btn sm" id="oNew">مسودة جديدة منه</button><button class="btn sm ghost" id="oCopy">انسخ</button></div>` : '';
  const strict = `<label class="row small" style="margin:8px 0"><input type="checkbox" id="pStrict" ${A.strict ? 'checked' : ''} style="width:20px;height:20px"> الالتزام بمصادري فقط (يميّز الاقتباس من التلخيص والاستنتاج)</label>`;
  if (P === 'ask') body = `<textarea id="pQ" rows="3" placeholder="مثال: ما الأقوال الواردة في هذه المسألة؟ ومن قال بكل قول؟"></textarea>${strict}<button class="btn pri" id="pGo">اسأل</button>`;
  if (P === 'gaps') body = `<p class="small mute" style="margin-top:0">يحلل موضوع الكناشة ومصادرها، ويبيّن المحاور التي لم تُغطَّ وما يحتاج إلى مصدر أو تحقق.</p><button class="btn pri" id="pGo">اكشف النقص</button>`;
  if (P === 'cmp') body = `<p class="small mute" style="margin-top:0">اختر نصين أو أكثر:</p><div id="cmpList">${A.sources.map((x, i) => `<label class="row small"><input type="checkbox" value="s${i}" style="width:20px;height:20px"> م${K.ar(i + 1)}، ${K.esc(x.title)}</label>`).join('')}${A.drafts.map((x, i) => `<label class="row small"><input type="checkbox" value="d${i}" style="width:20px;height:20px"> ${K.esc(x.title)}</label>`).join('')}</div><button class="btn pri" id="pGo" style="margin-top:8px">قارن</button>`;
  if (P === 'gen') body = `<label class="f"><span>نوع النسخة (من المسودة الحالية، أو من المصادر إن كانت فارغة)</span><select id="pType"><option>مقال</option><option>ملخص</option><option>نص إلقاء</option><option>منشور قصير لوسائل التواصل</option><option>أسئلة مراجعة مع إجاباتها</option><option>خطة بحث (أبواب وفصول)</option></select></label>${strict}<button class="btn pri" id="pGo">أنشئ</button>`;
  if (P === 'review') body = out ? '' : `<p class="small mute" style="margin-top:0">اضغط «راجع» في شريط الأدوات لتظهر هنا ملاحظات على العبارات الغامضة والتعارضات والاقتباسات الناقصة.</p>`;
  if (P === 'cards') body = `<div class="cards">${A.cards.length ? A.cards.map(c => A.cardHTML(c, true)).join('') : '<div class="empty">لا بطاقات بعد. اصنعها من تبويب «اجمع».</div>'}</div>`;
  if (P === 'hist') { const d = draft(); body = (d.history || []).length ? `<div class="cards">${d.history.map((h, i) => `<div class="qcard"><div class="qm"><b>${K.esc(h.label)}</b><span>${new Date(h.t).toLocaleString('ar-SA-u-ca-gregory-nu-arab', {dateStyle: 'short', timeStyle: 'short'})}</span><span class="sp"></span><button class="btn sm" data-h="${i}">استعد ما قبله</button></div></div>`).reverse().join('')}</div><p class="small mute">كل تعديل معتمد يحفظ النسخة السابقة هنا.</p>` : '<div class="empty">لم تُعتمد تعديلات بعد.</div>'; }
  s.innerHTML = `<div class="panel"><div class="opts">${PANELS.map(([k, l]) => `<button class="chip" data-p="${k}" aria-pressed="${k === P}">${l}</button>`).join('')}</div>${body}${P !== 'cards' && P !== 'hist' ? outBox : ''}</div>`;
  $$('[data-p]', s).forEach(b => b.onclick = () => { A.panel = b.dataset.p; A.renderSide(); });
  $('#pStrict') && ($('#pStrict').onchange = e => { A.strict = e.target.checked; try { localStorage.setItem('kunnasha.strict', A.strict ? '1' : '0'); } catch {} });
  $('#pGo') && ($('#pGo').onclick = () => A.panelGo(P));
  if (P === 'cards') A.bindCards(s);
  $$('[data-h]', s).forEach(b => b.onclick = async () => { const d = draft(); const i = +b.dataset.h; const h = d.history[i]; d.history.push({t: Date.now(), label: 'استعادة', text: d.text}); d.text = h.text; await K.db.put('drafts', d); A.renderEdit($('#stage')); A.toast('استُعيدت النسخة'); });
  if (out) {
    A.bindCites(s);
    $('#oIns').onclick = () => { const ta = $('#draftTA'); ta.setRangeText(out, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); A.toast('أُدرج'); };
    $('#oNew').onclick = () => A.newDraft(out, (PANELS.find(x => x[0] === P) || [])[1]);
    $('#oCopy').onclick = async () => { await K.copy(out); A.toast('نُسخ'); };
  }
};
const STRICT = 'أجب من المصادر المرفقة وحدها، ولا تضف معلومة من خارجها. أحل كل معلومة إلى موضعها بصيغة [م١ ص٢٣] كما هي مكتوبة في رؤوس المقاطع. ميّز بوضوح: ما نقلته بلفظه اجعله بين «»، وما لخّصته بلا علامات، وما استنتجته أنت فابدأه بكلمة (استنتاج:). إن لم تجد الجواب في المصادر فقل: لم أجد هذا في مصادر الكناشة.';
const LOOSE = 'اعتمد على المصادر المرفقة أولًا وأحل إليها بصيغة [م١ ص٢٣]. ويجوز أن تضيف من معرفتك العامة، بشرط أن تميّزه بقولك (من خارج مصادر الكناشة:)، وألا تنسب إلى أحد قولًا أو حديثًا لست متأكدًا من ثبوته.';
A.panelGo = async (P) => {
  const nbInfo = `الكناشة: ${A.nb.name}${A.nb.domain ? ' — المجال: ' + A.nb.domain : ''}${A.nb.desc ? '\nوصفها: ' + A.nb.desc : ''}`;
  const ctx = A.context();
  if (!ctx.text && P !== 'gen') return A.toast('أضف مصادر إلى الكناشة أولًا.');
  let prompt, system = 'أنت باحث مساعد أمين في كناشة بحثية عربية. اكتب بالعربية الفصحى بإيجاز ووضوح، ودون تنسيق markdown ثقيل.';
  if (P === 'ask') { const q = $('#pQ').value.trim(); if (!q) return $('#pQ').focus(); prompt = `${A.strict ? STRICT : LOOSE}\n\n${nbInfo}\n\nالسؤال: ${q}\n\nالمصادر:\n${ctx.text}`; }
  if (P === 'gaps') prompt = `${nbInfo}\n\nبناءً على موضوع الكناشة والمصادر المرفقة: ما المحاور والمسائل المهمة في هذا الموضوع التي لم تغطّها المصادر بعد؟ وما الذي ورد فيها ناقصًا أو يحتاج إلى تحقق أو توثيق؟ رتّبها حسب الأهمية، واقترح لكل محور نوع المصدر المناسب لاستكماله (دون اختلاق أسماء كتب لست متأكدًا منها). أحل إلى المواضع بصيغة [م١ ص٢].\n\nالمصادر:\n${ctx.text}`;
  if (P === 'cmp') {
    const pick = $$('#cmpList input:checked').map(i => i.value); if (pick.length < 2) return A.toast('اختر نصين على الأقل');
    const parts = pick.map(v => { const i = +v.slice(1); if (v[0] === 'd') return `=== ${A.drafts[i].title} ===\n${A.drafts[i].text}`; const s = A.sources[i]; return `=== المصدر م${K.ar(i + 1)}: ${s.title} ===\n` + s.pages.map((p, j) => `[م${K.ar(i + 1)} ص${p.pg || K.ar(j + 1)}]\n${p.text}`).join('\n'); }).join('\n\n');
    prompt = `قارن بين النصوص الآتية: أوجه الاتفاق، ثم أوجه الاختلاف، ثم ما انفرد به كل نص، ثم خلاصة. أحل إلى المواضع بصيغة [م١ ص٢] حيث أمكن.\n\n${parts.slice(0, 300000)}`;
  }
  if (P === 'gen') {
    const type = $('#pType').value; const d = draft(); const base = d.text.trim() ? 'المسودة:\n' + d.text : '';
    prompt = `${A.strict ? STRICT.replace('أجب', 'اكتب') : LOOSE}\n\n${nbInfo}\n\nأنشئ «${type}» ${base ? 'من المسودة الآتية مستعينًا بالمصادر' : 'من المصادر المرفقة'}. اجعله محكم البناء مناسبًا لنوعه.${type.startsWith('نص إلقاء') ? ' اكتبه للأذن: جمل قصيرة وانتقالات واضحة.' : ''}\n\n${base}\n\nالمصادر:\n${ctx.text}`;
  }
  const res = await A.run('جارٍ العمل…', signal => K.llm({system, prompt, maxTokens: 12000, signal}));
  if (res == null) return; A.panelOut[P] = K.stripFences(res); A.renderSide();
};
})();
