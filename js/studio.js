/* كُنّاشة — استوديو الإعداد الصوتي */
'use strict';
(() => {
const ico = A.ico, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const AUD = ['عامة الناس', 'طلاب العلم', 'باحثون', 'أطفال'];
const STY = [['calm', 'قراءة هادئة'], ['teach', 'شرح تعليمي'], ['story', 'سرد قصصي'], ['literary', 'إلقاء أدبي'], ['points', 'خلاصة مركزة'], ['dialog', 'حوار بودكاست ثنائي'], ['faithful', 'قراءة أمينة للنص']];
const DET = ['موجز', 'متوسط', 'موسّع'];
const KEEP = ['الآيات', 'الأحاديث', 'الاقتباسات', 'الأمثلة', 'النتائج والخلاصات'];
const SPK = {A: 'المحاور', B: 'الضيف'};
let ST = null, audioEl = null;

const load = async () => {
  if (ST && ST.nb === A.nb.id) return ST;
  ST = await K.db.get('studio', A.nb.id) || {id: A.nb.id, nb: A.nb.id, script: '', segs: [], speed: 1,
    opts: {min: 3, wpm: K.settings.wpm, audience: AUD[0], style: 'calm', detail: DET[1], keep: ['الآيات', 'الأحاديث', 'الاقتباسات'], pauses: true, src: ''}};
  return ST;
};
const save = () => K.db.put('studio', ST);
const isDialog = () => ST.opts.style === 'dialog';
const speechWords = t => K.words(t.replace(/^(المحاور|الضيف)\s*:/gm, '').replace(/\[وقفة\]/g, ''));
const estSec = t => speechWords(t) / ST.opts.wpm * 60 + (t.match(/\[وقفة\]/g) || []).length * .9;
const target = () => ST.opts.min * 60;
const measured = () => ST.segs.reduce((a, s) => a + (s.dur || 0), 0);
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const segKey = (text, who) => hash([text, who, K.settings.ttsProvider, K.settings.elevenModel, who === 'B' ? K.settings.voiceB : K.settings.voiceA, K.settings.openaiVoiceA, K.settings.openaiVoiceB, ST.speed, JSON.stringify(K.settings.pron)].join('|'));

/* تقسيم النص إلى مقاطع للتوليد */
A.splitScript = (script) => {
  const segs = [];
  if (isDialog()) {
    for (const line of script.split('\n')) { const m = line.match(/^\s*(المحاور|الضيف)\s*:\s*(.+)$/); if (m) segs.push({who: m[1] === 'الضيف' ? 'B' : 'A', text: m[2].trim()}); else if (line.trim() && segs.length) segs[segs.length - 1].text += ' ' + line.trim(); }
    return segs;
  }
  let cur = '';
  for (const p of script.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean)) {
    if (cur && (cur + p).length > 1100) { segs.push({who: 'A', text: cur}); cur = p; } else cur = cur ? cur + '\n\n' + p : p;
    while (cur.length > 2400) { const cut = Math.max(cur.lastIndexOf('.', 2200), cur.lastIndexOf('،', 2200), 1200); segs.push({who: 'A', text: cur.slice(0, cut + 1).trim()}); cur = cur.slice(cut + 1).trim(); }
  }
  if (cur) segs.push({who: 'A', text: cur});
  return segs;
};

A.renderStudio = async (st) => {
  await load(); const o = ST.opts; const S = K.settings;
  const srcOpts = A.drafts.map(d => `<option value="${d.id}" ${o.src === d.id ? 'selected' : ''}>${K.esc(d.title)}، ${K.ar(K.words(d.text))} كلمة</option>`).join('') + `<option value="__sources" ${o.src === '__sources' ? 'selected' : ''}>كل مصادر الكناشة</option>`;
  const voiceLbl = S.ttsProvider === 'elevenlabs' ? `ElevenLabs، ${K.esc(S.voiceAName || 'لم يُختر صوت')}${isDialog() ? ' و' + K.esc(S.voiceBName || '؟') : ''}` : S.ttsProvider === 'openai' ? `OpenAI، ${S.openaiVoiceA}${isDialog() ? ' و' + S.openaiVoiceB : ''}` : 'صوت المتصفح (معاينة)';
  st.innerHTML = `<div class="studio">
   <div>
    <div class="card" style="margin-bottom:16px">
     <div class="sec-h"><h2>إعداد نسخة صوتية</h2></div>
     <label class="f"><span>المادة</span><select id="oSrc">${srcOpts}</select></label>
     <label class="f"><span>المدة المستهدفة</span></label>
     <div class="dur"><b id="oMinV">${K.ar(o.min)}</b><span>دقيقة، نحو ${K.ar(Math.round(o.min * o.wpm))} كلمة</span></div>
     <input type="range" id="oMin" min="1" max="30" step="1" value="${o.min}" aria-label="المدة بالدقائق">
     <div class="opts">${[[1, 'دقيقة للقصير'], [3, '٣ دقائق'], [5, '٥ يوتيوب'], [10, '١٠'], [15, '١٥ بودكاست']].map(([m, l]) => `<button class="chip" data-min="${m}">${l}</button>`).join('')}</div>
     <label class="f"><span>الجمهور</span></label><div class="opts">${AUD.map(a => `<button class="chip" data-aud="${a}" aria-pressed="${o.audience === a}">${a}</button>`).join('')}</div>
     <label class="f"><span>الأسلوب</span></label><div class="opts">${STY.map(([k, l]) => `<button class="chip" data-sty="${k}" aria-pressed="${o.style === k}">${l}</button>`).join('')}</div>
     <label class="f"><span>مقدار التفصيل</span></label><div class="opts">${DET.map(a => `<button class="chip" data-det="${a}" aria-pressed="${o.detail === a}">${a}</button>`).join('')}</div>
     <label class="f"><span>عناصر يجب إبقاؤها بألفاظها</span></label><div class="opts">${KEEP.map(a => `<button class="chip" data-keep="${a}" aria-pressed="${o.keep.includes(a)}">${a}</button>`).join('')}</div>
     <div class="grid2">
      <label class="f"><span>سرعة الإلقاء (كلمة/دقيقة)</span><input type="number" id="oWpm" min="70" max="200" value="${o.wpm}"></label>
      <label class="row" style="margin-top:22px"><input type="checkbox" id="oPause" ${o.pauses ? 'checked' : ''} style="width:22px;height:22px"> وقفات التنفس بعد الآيات والأفكار</label>
     </div>
     <button class="btn pri" id="mkScript" style="width:100%">أعدّ النص المسموع</button>
    </div>
    <div class="card">
     <div class="sec-h"><h2 style="font-size:26px">قاموس النطق</h2><span class="sp"></span><button class="btn sm" id="pAdd">+ كلمة</button></div>
     <p class="small mute" style="margin-top:0">صحّح نطق الأعلام والمصطلحات مرة واحدة؛ يُطبّق على كل التسجيلات.</p>
     <table class="dict"><tbody>${(S.pron || []).map((p, i) => `<tr><td><input type="text" data-pw="${i}" value="${K.esc(p.w)}" placeholder="الكلمة كما تُكتب"></td><td><input type="text" data-ps="${i}" value="${K.esc(p.s)}" placeholder="كما تُنطق (بالشكل)"></td><td><button class="iconbtn light" data-pt="${i}" aria-label="اختبر" style="width:36px;height:36px">${ico('play', 16)}</button></td><td><button class="iconbtn light" data-pd="${i}" aria-label="حذف" style="width:36px;height:36px">${ico('x', 16)}</button></td></tr>`).join('')}</tbody></table>
     ${(S.pron || []).length ? '' : '<p class="small mute">مثال: «ابن تيمية» ← «ابنُ تَيْمِيَّة».</p>'}
    </div>
   </div>
   <div>
    <div class="card">
     <div class="sec-h"><h2>النص المسموع</h2><span class="sp"></span><button class="btn sm" id="tele">${ico('text', 18)} المُلقّن</button><button class="btn sm ghost" id="prev">${ico('play', 16)} معاينة سريعة</button></div>
     ${isDialog() ? '<p class="small mute" style="margin-top:0">الحوار: كل سطر يبدأ بـ «المحاور:» أو «الضيف:».</p>' : ''}
     <textarea id="script" rows="16" style="font-size:21px" placeholder="اضغط «أعدّ النص المسموع»، أو اكتب نصك هنا. ضع [وقفة] حيث تريد سكتة.">${K.esc(ST.script)}</textarea>
     <div class="gauge" style="margin:10px 0"><span>التقدير</span><span class="bar"><i id="gEst"></i></span><span id="gEstT"></span></div>
     <div class="row">
      <button class="btn gold" id="gen">${ico('mic', 20)} ولّد الصوت</button>
      <button class="btn" id="fit">اضبط النص على المدة</button>
      <span class="small mute">${voiceLbl}، <a href="#" id="vSet">تغيير</a></span>
     </div>
    </div>
    <div class="card" style="margin-top:16px" id="outCard"></div>
   </div>
  </div>`;
  const ta = $('#script');
  const gauge = () => { const e = estSec(ta.value), t = target(); $('#gEst').style.width = Math.min(100, e / t * 100) + '%'; $('#gEst').classList.toggle('over', e > t * 1.07); $('#gEstT').textContent = `${K.fmtTime(e)} من ${K.fmtTime(t)}`; };
  gauge();
  let tm; ta.oninput = () => { gauge(); clearTimeout(tm); tm = setTimeout(() => { ST.script = ta.value; save(); }, 500); };
  const setO = (k, v, rerender) => { o[k] = v; save(); if (rerender) A.renderStudio(st); else gauge(); };
  $('#oSrc').onchange = e => setO('src', e.target.value);
  $('#oMin').oninput = e => { o.min = +e.target.value; $('#oMinV').textContent = K.ar(o.min); $('#oMinV').nextElementSibling.textContent = `دقيقة، نحو ${K.ar(Math.round(o.min * o.wpm))} كلمة`; gauge(); renderOut(); };
  $('#oMin').onchange = () => save();
  $$('[data-min]', st).forEach(b => b.onclick = () => setO('min', +b.dataset.min, true));
  $$('[data-aud]', st).forEach(b => b.onclick = () => setO('audience', b.dataset.aud, true));
  $$('[data-sty]', st).forEach(b => b.onclick = () => setO('style', b.dataset.sty, true));
  $$('[data-det]', st).forEach(b => b.onclick = () => setO('detail', b.dataset.det, true));
  $$('[data-keep]', st).forEach(b => b.onclick = () => { const k = b.dataset.keep; o.keep = o.keep.includes(k) ? o.keep.filter(x => x !== k) : [...o.keep, k]; save(); b.setAttribute('aria-pressed', o.keep.includes(k)); });
  $('#oWpm').onchange = e => setO('wpm', Math.max(70, Math.min(200, +e.target.value || 120)), true);
  $('#oPause').onchange = e => setO('pauses', e.target.checked);
  $('#mkScript').onclick = makeScript;
  $('#fit').onclick = () => fitScript(target() / Math.max(1, estSec(ta.value)));
  $('#gen').onclick = () => generate();
  $('#tele').onclick = () => A.teleprompter(ta.value, target());
  $('#prev').onclick = e => browserPreview(ta.value, e.currentTarget);
  $('#vSet').onclick = e => { e.preventDefault(); A.openSettings(); };
  // قاموس النطق
  const pron = () => K.settings.pron || (K.settings.pron = []);
  $('#pAdd').onclick = () => { pron().push({w: '', s: ''}); K.saveSettings(); A.renderStudio(st); };
  $$('[data-pw]', st).forEach(i => i.onchange = () => { pron()[+i.dataset.pw].w = i.value.trim(); K.saveSettings(); });
  $$('[data-ps]', st).forEach(i => i.onchange = () => { pron()[+i.dataset.ps].s = i.value.trim(); K.saveSettings(); });
  $$('[data-pd]', st).forEach(b => b.onclick = () => { pron().splice(+b.dataset.pd, 1); K.saveSettings(); A.renderStudio(st); });
  $$('[data-pt]', st).forEach(b => b.onclick = async () => { const p = pron()[+b.dataset.pt]; if (!p?.s) return; if (K.settings.ttsProvider === 'browser') return browserPreview(p.s); const r = await A.run('جارٍ الاختبار…', signal => K.tts(p.s, {signal})); if (r) play(r); });
  renderOut();
};

/* ───── إعداد النص ───── */
const material = () => {
  const o = ST.opts; const d = A.drafts.find(x => x.id === o.src) || (o.src === '__sources' ? null : A.drafts.find(x => x.text.trim()));
  if (d && d.text.trim()) return {label: 'المادة', text: d.text};
  const c = A.context(); return c.text ? {label: 'المصادر', text: c.text} : null;
};
async function makeScript() {
  const o = ST.opts; const m = material(); if (!m) return A.toast('لا مادة بعد؛ اكتب مسودة أو أضف مصادر.');
  const words = Math.round(o.min * o.wpm);
  const styleTxt = {calm: 'قراءة هادئة متأنية', teach: 'شرح تعليمي يخاطب السامع ويقرّب الفكرة بالأمثلة', story: 'سرد قصصي مشوّق يربط المعلومات بحكاية', literary: 'إلقاء أدبي بليغ مؤثر', points: 'خلاصة مركزة في فوائد مرتبة يُعلن عن عددها في البداية', dialog: 'حوار بودكاست ثنائي بين محاور وضيف يستعرضان المادة', faithful: 'قراءة أمينة للنص'}[o.style];
  const prompt = `أعدّ من ${m.label} الآتية نصًّا يُلقى صوتيًّا، مدته نحو ${o.min} دقيقة، أي نحو ${words} كلمة (بمعدل ${o.wpm} كلمة في الدقيقة). الالتزام بعدد الكلمات مهم جدًّا.
الجمهور: ${o.audience}. الأسلوب: ${styleTxt}. مقدار التفصيل: ${o.detail}.
${o.keep.length ? 'أبقِ هذه العناصر بألفاظها دون تغيير متى اخترتها: ' + o.keep.join('، ') + '.' : ''}
اكتب للأذن لا للعين: جمل قصيرة سهلة النطق، وانتقالات طبيعية بين الأفكار، والأرقام والرموز والتواريخ كلمات منطوقة، ولا عناوين ولا نقاط ولا رموز تنسيق، ولا إحالات صفحات. حوّل الحواشي الضرورية إلى شرح مسموع مختصر.
اضبط بالشكل الكلمات التي قد يخطئ القارئ الآلي في نطقها، والآيات والأحاديث مشكولة.
${o.style === 'faithful' ? 'قراءة أمينة: لا تغيّر ألفاظ النصوص المجموعة ولا أساليب مؤلفيها؛ رتّبها فقط، واربط بينها بجمل انتقالية قصيرة، واحذف ما لا يناسب المدة من الأقل أهمية.' : ''}
${o.pauses ? 'ضع الرمز [وقفة] بعد كل آية، وبعد كل بيت شعر، وبين الأفكار الرئيسة.' : ''}
${o.style === 'dialog' ? 'اكتبه حوارًا حيًّا: كل سطر يبدأ بـ «المحاور:» أو «الضيف:»، وتبادلا الكلام بأدوار قصيرة متوازنة، وابدأ بترحيب قصير واختم بخلاصة.' : 'افصل بين الفقرات بسطر فارغ، وابدأ بمدخل يشدّ السامع، واختم بخلاصة.'}
أخرج النص المسموع وحده.

${m.label}:
${m.text}`;
  let res = await A.run('جارٍ إعداد النص المسموع…', signal => K.llm({system: 'أنت كاتب نصوص صوتية عربي محترف، تكتب بالفصحى الميسّرة، أمين في النقل.', prompt, maxTokens: 16000, temperature: .5, signal}));
  if (res == null) return; res = K.stripFences(res);
  ST.script = res; await save(); A.renderStudio($('#stage'));
  const ratio = target() / Math.max(1, estSec(res));
  if (ratio < .8 || ratio > 1.25) { A.toast('الطول بعيد عن المدة؛ جارٍ ضبطه…'); fitScript(ratio, true); }
}
async function fitScript(ratio, auto) {
  const text = $('#script')?.value || ST.script; if (!text.trim()) return A.toast('لا نص بعد');
  if (!auto && Math.abs(1 - ratio) < .05) return A.toast('النص مطابق للمدة تقريبًا');
  const n = Math.round(speechWords(text) * ratio);
  const p = K.protect(text, A.cards.filter(c => c.locked).map(c => c.text));
  const res = await A.run(ratio < 1 ? 'جارٍ اختصار النص ليطابق المدة…' : 'جارٍ توسيع النص ليطابق المدة…', signal => K.llm({system: 'أنت محرر نصوص صوتية عربي.', maxTokens: 16000, signal,
    prompt: `${ratio < 1 ? 'اختصر' : 'وسّع'} هذا النص المسموع إلى نحو ${n} كلمة بالضبط تقريبًا، محافظًا على صيغته (${isDialog() ? 'أسطر الحوار التي تبدأ بـ المحاور: والضيف:' : 'الفقرات'}) ورموز [وقفة]. ${ratio < 1 ? 'احذف الأقل أهمية أولًا وأوجز العبارات.' : 'زد الشرح والأمثلة من المعاني الموجودة دون اختلاق.'}\n${p.map.length ? K.PROTECT_NOTE + ' ويجوز حذف بعضها عند الاختصار.' : ''}\n\nالنص:\n${p.text}`}));
  if (res == null) return; ST.script = K.restore(K.stripFences(res), p.map).text; await save(); A.renderStudio($('#stage')); A.toast('ضُبط النص: ' + K.fmtTime(estSec(ST.script)));
}

/* ───── التوليد ───── */
async function generate(force = new Set()) {
  ST.script = $('#script').value; await save();
  if (!ST.script.trim()) return A.toast('لا نص للتوليد');
  if (K.settings.ttsProvider === 'browser') return A.toast('صوت المتصفح للمعاينة فقط؛ اختر ElevenLabs أو OpenAI من الإعدادات لتوليد ملف.');
  const parts = A.splitScript(ST.script); if (!parts.length) return A.toast(isDialog() ? 'لم أجد أسطرًا تبدأ بـ «المحاور:» أو «الضيف:»' : 'لا نص');
  const old = new Map(ST.segs.map(s => [s.key, s]));
  const ac = new AbortController(); const b = A.busy('جارٍ توليد الصوت…', {cancel: () => ac.abort()});
  const segs = []; let made = 0;
  try {
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]; const key = segKey(p.text, p.who); const prev = old.get(key);
      b.set(`المقطع ${K.ar(i + 1)} من ${K.ar(parts.length)}`, i / parts.length);
      if (prev?.blob && !force.has(i)) { segs.push(prev); continue; }
      const blob = await K.tts(p.text, {speaker: p.who, speed: ST.speed, signal: ac.signal});
      segs.push({...p, key, blob, dur: await K.audioDuration(blob)}); made++;
      ST.segs = [...segs, ...ST.segs.slice(segs.length)]; await save();
    }
    ST.segs = segs; await save();
    A.toast(made ? `وُلّد ${K.ar(made)} مقطع` : 'لم يتغير شيء؛ المقاطع محفوظة');
  } catch (e) { A.err(e); } finally { b.close(); renderOut(); }
}
A.studioAudio = async () => { await load(); return ST.segs.length && ST.segs.every(s => s.blob) ? {blob: new Blob(ST.segs.map(s => s.blob), {type: 'audio/mpeg'}), segs: ST.segs, script: ST.script} : {segs: [], script: ST.script}; };
A.studioState = load;

function play(blob) { if (audioEl) audioEl.pause(); audioEl = new Audio(URL.createObjectURL(blob)); audioEl.play().catch(() => {}); }
function renderOut() {
  const box = $('#outCard'); if (!box) return;
  if (!ST.segs.length) { box.innerHTML = `<div class="empty">بعد التوليد تظهر هنا المقاطع، والمدة الفعلية مقيسة من الملف، مع إعادة توليد أي مقطع وحده.</div>`; return; }
  const total = measured(), t = target(), over = total > t * 1.05, under = total < t * .85;
  const full = new Blob(ST.segs.filter(s => s.blob).map(s => s.blob), {type: 'audio/mpeg'});
  const speedFix = Math.min(1.2, total / t);
  box.innerHTML = `<div class="sec-h"><h2 style="font-size:26px">التسجيل</h2><span class="sp"></span><button class="btn sm" id="dlMp3">${ico('out', 18)} MP3</button></div>
   <audio controls src="${URL.createObjectURL(full)}" id="fullAudio"></audio>
   <div class="gauge" style="margin:10px 0"><span>الفعلية</span><span class="bar"><i class="${over ? 'over' : ''}" style="width:${Math.min(100, total / t * 100)}%"></i></span><span>${K.fmtTime(total)} من ${K.fmtTime(t)}</span></div>
   ${over ? `<div class="warn">التسجيل أطول من المدة المستهدفة بـ ${K.fmtTime(total - t)}.
     <div class="row" style="margin-top:8px">${speedFix <= 1.15 && K.settings.ttsProvider !== 'browser' ? `<button class="btn sm" id="fxSpeed">سرّع الإلقاء ×${K.ar(speedFix.toFixed(2))} وأعد التوليد</button>` : ''}<button class="btn sm" id="fxCut">اختصر تلقائيًّا ثم أعد التوليد</button></div></div>` : under ? `<div class="warn">التسجيل أقصر من المدة بـ ${K.fmtTime(t - total)}. <button class="btn sm" id="fxCut">وسّع النص ثم أعد التوليد</button></div>` : '<p class="small" style="color:var(--ok);margin:0 0 8px">المدة مطابقة للمستهدف.</p>'}
   ${ST.speed !== 1 ? `<p class="small mute">سرعة الإلقاء الحالية ×${K.ar(ST.speed.toFixed(2))} <button class="btn sm ghost" id="spReset">أعدها ١</button></p>` : ''}
   <div class="segs">${ST.segs.map((s, i) => `<div class="seg"><span class="who">${isDialog() ? SPK[s.who] : K.ar(i + 1)}</span><p title="${K.esc(s.text)}">${K.esc(s.text)}</p><span class="small mute">${K.fmtTime(s.dur || 0)}</span><button class="iconbtn light" data-sp="${i}" aria-label="استمع" style="width:36px;height:36px">${ico('play', 16)}</button><button class="iconbtn light" data-sr="${i}" aria-label="أعد توليد المقطع" style="width:36px;height:36px">${ico('re', 16)}</button></div>`).join('')}</div>`;
  $('#dlMp3').onclick = () => K.saveFile(full, K.safeName(A.nb.name) + '.mp3');
  $$('[data-sp]', box).forEach(b => b.onclick = () => play(ST.segs[+b.dataset.sp].blob));
  $$('[data-sr]', box).forEach(b => b.onclick = () => generate(new Set([+b.dataset.sr])));
  $('#fxSpeed') && ($('#fxSpeed').onclick = async () => { ST.speed = Math.round(speedFix * 100) / 100; await save(); generate(); });
  $('#fxCut') && ($('#fxCut').onclick = async () => { await fitScript(t / total, true); generate(); });
  $('#spReset') && ($('#spReset').onclick = async () => { ST.speed = 1; await save(); renderOut(); });
}

/* معاينة بصوت المتصفح */
function browserPreview(text, btn) {
  const ss = window.speechSynthesis; if (!ss) return A.toast('المتصفح لا يدعم القراءة الصوتية');
  if (ss.speaking) { ss.cancel(); if (btn) btn.innerHTML = ico('play', 16) + ' معاينة سريعة'; return; }
  const clean = K.applyPron(text).replace(/^(المحاور|الضيف)\s*:/gm, '').replace(/\[وقفة\]/g, '،');
  const u = new SpeechSynthesisUtterance(clean); u.lang = 'ar-SA'; u.rate = ST ? ST.opts.wpm / 130 : 1;
  const v = ss.getVoices().find(v => v.lang?.startsWith('ar')); if (v) u.voice = v;
  u.onend = () => { if (btn) btn.innerHTML = ico('play', 16) + ' معاينة سريعة'; };
  ss.speak(u); if (btn) btn.innerHTML = ico('pause', 16) + ' إيقاف';
}

/* ───── المُلقّن ───── */
A.teleprompter = (text, seconds) => {
  if (!text.trim()) return A.toast('لا نص للملقّن');
  const el = document.createElement('div'); el.className = 'prompter';
  el.innerHTML = `<div class="pv"><div class="guide"></div><div class="pt"></div></div>
   <div class="pc"><button class="btn" data-a="close">${ico('x', 18)} إغلاق</button><button class="btn" data-a="slow">أبطأ</button><button class="btn gold" data-a="play">${ico('play', 18)} ابدأ</button><button class="btn" data-a="fast">أسرع</button><button class="btn" data-a="restart">${ico('re', 18)} من البداية</button><button class="btn" data-a="smaller">أ−</button><button class="btn" data-a="bigger">أ+</button><span class="clock"></span></div>`;
  const pt = $('.pt', el), clock = $('.clock', el), pv = $('.pv', el);
  pt.textContent = text.replace(/\[وقفة\]/g, '  ⁂  ');
  document.body.appendChild(el); el.requestFullscreen?.().catch(() => {});
  let y = 0, run = false, last = 0, elapsed = 0, speed = 0, fs = parseFloat(getComputedStyle(pt).fontSize);
  const calc = () => { const dist = pt.scrollHeight - pv.clientHeight * .55; speed = Math.max(5, dist / seconds); };
  calc();
  const draw = () => { pt.style.transform = `translateY(${-y}px)`; clock.textContent = `${K.fmtTime(elapsed)} / ${K.fmtTime(seconds)}`; };
  const tick = (t) => { if (!run) return; const dt = last ? (t - last) / 1000 : 0; last = t; y += speed * dt; elapsed += dt; draw(); if (y < pt.scrollHeight - pv.clientHeight * .4) requestAnimationFrame(tick); else { run = false; $('[data-a=play]', el).innerHTML = ico('play', 18) + ' ابدأ'; } };
  const act = {
    close: () => { run = false; document.fullscreenElement && document.exitFullscreen?.().catch(() => {}); el.remove(); document.removeEventListener('keydown', key); },
    play: () => { run = !run; last = 0; $('[data-a=play]', el).innerHTML = run ? ico('pause', 18) + ' إيقاف' : ico('play', 18) + ' تابع'; if (run) requestAnimationFrame(tick); },
    slow: () => { speed *= .88; }, fast: () => { speed *= 1.12; },
    restart: () => { y = 0; elapsed = 0; draw(); },
    smaller: () => { fs = Math.max(22, fs - 4); pt.style.fontSize = fs + 'px'; calc(); }, bigger: () => { fs = Math.min(96, fs + 4); pt.style.fontSize = fs + 'px'; calc(); },
  };
  $$('[data-a]', el).forEach(b => b.onclick = () => act[b.dataset.a]());
  pv.onclick = () => act.play();
  pv.addEventListener('wheel', e => { y = Math.max(0, y + e.deltaY); draw(); }, {passive: true});
  const key = e => { if (e.key === ' ') { e.preventDefault(); act.play(); } if (e.key === 'Escape') act.close(); if (e.key === 'ArrowUp') act.slow(); if (e.key === 'ArrowDown') act.fast(); };
  document.addEventListener('keydown', key); draw();
};
})();
