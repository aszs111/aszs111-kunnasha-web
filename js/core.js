/* كُنّاشة — النواة: التخزين، الأدوات، الذكاء الاصطناعي، الصوت */
'use strict';
const K = {};

/* ───── أدوات عامة ───── */
K.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
K.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
K.ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
K.words = t => (String(t || '').match(/[^\s]+/g) || []).length;
K.fmtTime = sec => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return K.ar(m) + ':' + K.ar(String(s).padStart(2, '0')); };
K.fmtDate = t => new Date(t).toLocaleDateString('ar-SA-u-ca-gregory-nu-arab', {year:'numeric', month:'long', day:'numeric'});
K.sleep = ms => new Promise(r => setTimeout(r, ms));
K.AR_DIAC = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
K.norm = s => String(s || '').replace(K.AR_DIAC, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase();
/* بحث يتجاهل التشكيل ويعيد المواضع في النص الأصلي */
K.findAll = (text, q, max = 50) => {
  const nq = K.norm(q).trim(); if (!nq) return [];
  // خريطة من فهرس النص المطبّع إلى الأصلي
  let nt = '', map = [];
  for (let i = 0; i < text.length; i++) { const c = K.norm(text[i]); for (const ch of c) { nt += ch; map.push(i); } }
  const out = []; let p = nt.indexOf(nq);
  while (p >= 0 && out.length < max) { out.push([map[p], map[p + nq.length - 1] + 1]); p = nt.indexOf(nq, p + nq.length); }
  return out;
};
K.snippet = (text, a, b, pad = 60) => {
  const s = Math.max(0, a - pad), e = Math.min(text.length, b + pad);
  return (s > 0 ? '…' : '') + K.esc(text.slice(s, a)) + '<mark>' + K.esc(text.slice(a, b)) + '</mark>' + K.esc(text.slice(b, e)) + (e < text.length ? '…' : '');
};
K.b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
K.dataURL = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });

/* ───── التخزين المحلي (IndexedDB) ───── */
K.db = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('kunnasha', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('notebooks', {keyPath: 'id'});
      for (const s of ['sources', 'cards', 'drafts', 'studio']) d.createObjectStore(s, {keyPath: 'id'}).createIndex('nb', 'nb');
      d.createObjectStore('blobs', {keyPath: 'id'});
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (store, mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out instanceof IDBRequest ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
  return {
    put: (s, v) => tx(s, 'readwrite', st => { st.put(v); return v; }),
    get: (s, id) => tx(s, 'readonly', st => st.get(id)),
    del: (s, id) => tx(s, 'readwrite', st => st.delete(id)),
    all: (s) => tx(s, 'readonly', st => st.getAll()),
    byNb: (s, nb) => tx(s, 'readonly', st => st.index('nb').getAll(nb)),
  };
})();

/* ───── الإعدادات ───── */
K.defaults = {
  provider: 'gemini',
  geminiKey: '', geminiModel: 'gemini-2.5-flash',
  claudeKey: '', claudeModel: 'claude-sonnet-4-5',
  openaiKey: '', openaiModel: 'gpt-4.1-mini',
  ocrProvider: 'same',
  ttsProvider: 'elevenlabs',
  elevenKey: '', elevenModel: 'eleven_multilingual_v2', voiceA: '', voiceB: '', voiceAName: '', voiceBName: '',
  openaiVoiceA: 'onyx', openaiVoiceB: 'nova',
  wpm: 120, theme: '', pron: [],
};
K.settings = (() => { try { return Object.assign({}, K.defaults, JSON.parse(localStorage.getItem('kunnasha.settings') || '{}')); } catch { return Object.assign({}, K.defaults); } })();
K.saveSettings = () => { try { localStorage.setItem('kunnasha.settings', JSON.stringify(K.settings)); } catch {} };

/* ───── النماذج اللغوية ───── */
K.providerReady = (p = K.settings.provider) => !!({gemini: K.settings.geminiKey, claude: K.settings.claudeKey, openai: K.settings.openaiKey}[p]);
K.providerName = {gemini: 'Gemini', claude: 'Claude', openai: 'OpenAI'};

K.llm = async ({system = '', prompt, images = [], audio = null, provider, maxTokens = 8192, temperature = 0.3, signal, geminiParts = [], geminiTools}) => {
  const S = K.settings; provider = provider || S.provider;
  if (!K.providerReady(provider)) throw new Error('أدخل مفتاح ' + K.providerName[provider] + ' من الإعدادات أولًا.');
  let r, j;
  if (provider === 'gemini') {
    const parts = [{text: prompt}];
    for (const im of images) parts.push({inline_data: {mime_type: im.mime, data: im.data}});
    if (audio) parts.push({inline_data: {mime_type: audio.mime, data: audio.data}});
    parts.push(...geminiParts);
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(S.geminiModel)}:generateContent`, {
      method: 'POST', signal, headers: {'content-type': 'application/json', 'x-goog-api-key': S.geminiKey},
      body: JSON.stringify({systemInstruction: system ? {parts: [{text: system}]} : undefined, contents: [{role: 'user', parts}], tools: geminiTools, generationConfig: {temperature, maxOutputTokens: Math.max(maxTokens, 8192)}})});
    j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Gemini: ' + (j.error?.message || r.status));
    const c = j.candidates?.[0];
    const txt = (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
    if (!txt && c?.finishReason) throw new Error('Gemini أوقف الإجابة: ' + c.finishReason);
    return txt.trim();
  }
  if (provider === 'claude') {
    if (audio) throw new Error('Claude لا يفرّغ الصوت؛ استخدم Gemini أو OpenAI للتفريغ.');
    const content = images.map(im => ({type: 'image', source: {type: 'base64', media_type: im.mime, data: im.data}}));
    content.push({type: 'text', text: prompt});
    r = await fetch('https://api.anthropic.com/v1/messages', {method: 'POST', signal,
      headers: {'content-type': 'application/json', 'x-api-key': S.claudeKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true'},
      body: JSON.stringify({model: S.claudeModel, max_tokens: maxTokens, temperature, system: system || undefined, messages: [{role: 'user', content}]})});
    j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Claude: ' + (j.error?.message || r.status));
    return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
  }
  if (provider === 'openai') {
    if (audio) throw new Error('استخدم زر التفريغ الصوتي المخصص.');
    const content = [{type: 'text', text: prompt}, ...images.map(im => ({type: 'image_url', image_url: {url: `data:${im.mime};base64,${im.data}`}}))];
    const msgs = []; if (system) msgs.push({role: 'system', content: system}); msgs.push({role: 'user', content});
    r = await fetch('https://api.openai.com/v1/chat/completions', {method: 'POST', signal,
      headers: {'content-type': 'application/json', authorization: 'Bearer ' + S.openaiKey},
      body: JSON.stringify({model: S.openaiModel, messages: msgs, max_completion_tokens: maxTokens})});
    j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('OpenAI: ' + (j.error?.message || r.status));
    return (j.choices?.[0]?.message?.content || '').trim();
  }
  throw new Error('مزوّد غير معروف');
};
K.stripFences = t => String(t || '').replace(/^```[a-z]*\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();

/* التعرف الضوئي على صورة */
K.ocrImage = async (blob, {splitNotes = true, signal} = {}) => {
  const S = K.settings; let provider = S.ocrProvider === 'same' ? S.provider : S.ocrProvider;
  if (!K.providerReady(provider)) provider = ['gemini', 'claude', 'openai'].find(p => K.providerReady(p));
  if (!provider) throw new Error('أدخل مفتاح مزوّد ذكاء اصطناعي من الإعدادات لاستخراج النص من الصور.');
  const data = await K.b64(blob);
  const prompt = `انسخ النص الظاهر في هذه الصورة نسخًا حرفيًّا أمينًا، كما هو بلغته وتشكيله، دون شرح أو تعليق أو تلخيص.
- حافظ على ترتيب الأسطر والفقرات والعناوين.
- اكتب الآيات بين القوسين ﴿ ﴾ إن كانت كذلك في الأصل.
${splitNotes ? '- افصل الحواشي (الهوامش السفلية) عن المتن: اكتب المتن أولًا، ثم سطرًا فيه: ـــــــ ثم الحواشي.' : '- تجاهل الحواشي ورقم الصفحة وترويستها.'}
- لا تكتب أي شيء غير النص المنسوخ. إن لم يكن في الصورة نص فاكتب: (لا نص)`;
  const t = await K.llm({provider, prompt, images: [{mime: blob.type || 'image/jpeg', data}], temperature: 0, signal});
  return K.stripFences(t).replace(/^\(لا نص\)$/, '');
};

/* التفريغ الصوتي */
K.transcribe = async (file, {signal} = {}) => {
  const S = K.settings;
  if (S.openaiKey && (S.provider === 'openai' || !S.geminiKey)) {
    const fd = new FormData(); fd.append('file', file, file.name || 'audio.mp3'); fd.append('model', 'whisper-1'); fd.append('language', 'ar');
    const r = await fetch('https://api.openai.com/v1/audio/transcriptions', {method: 'POST', signal, headers: {authorization: 'Bearer ' + S.openaiKey}, body: fd});
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('OpenAI: ' + (j.error?.message || r.status));
    return j.text || '';
  }
  if (S.geminiKey) {
    if (file.size > 19 * 1024 * 1024) throw new Error('حجم الملف أكبر من ٢٠ ميغابايت؛ قسّمه أو استخدم مفتاح OpenAI.');
    const data = await K.b64(file);
    return K.llm({provider: 'gemini', prompt: 'فرّغ هذا التسجيل الصوتي تفريغًا نصيًّا أمينًا بالعربية الفصحى كما نُطق، مع علامات الترقيم وتقسيم الفقرات. اكتب الآيات بين ﴿ ﴾. لا تضف شرحًا.', audio: {mime: file.type || 'audio/mpeg', data}, temperature: 0, signal});
  }
  throw new Error('التفريغ الصوتي يحتاج مفتاح Gemini أو OpenAI.');
};

/* ───── حماية الآيات والاقتباسات المقفلة ───── */
K.protect = (text, lockedList = []) => {
  const map = []; let t = text;
  const put = s => { map.push(s); return `⟦${map.length}⟧`; };
  for (const q of lockedList) { if (q && q.length > 3 && t.includes(q)) t = t.split(q).join(put(q)); }
  t = t.replace(/﴿[^﴾]{1,4000}﴾(\s*\[[^\]]{1,40}\])?/g, m => put(m));
  t = t.replace(/«[^»]{1,2000}»/g, m => put(m));
  return {text: t, map};
};
K.restore = (text, map) => {
  const missing = [];
  map.forEach((s, i) => { const tok = `⟦${i + 1}⟧`; if (text.includes(tok)) text = text.split(tok).join(s); else missing.push(s); });
  text = text.replace(/⟦\d+⟧/g, '');
  return {text, missing};
};
K.PROTECT_NOTE = 'تنبيه مهم: الرموز التي على شكل ⟦رقم⟧ تمثّل نصوصًا محمية (آيات أو اقتباسات). أبقها كما هي تمامًا في مواضعها المناسبة، ولا تحذف أيًّا منها، ولا تكتب محتواها.';

/* ───── تصفية الشوائب محليًّا ───── */
K.clean = (t) => {
  let s = String(t || '');
  s = s.replace(/[\x00-\x08\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\uFFFE\uFFFD\u00AD]/g, '');
  s = s.replace(/\r\n?/g, '\n');
  s = s.replace(/ـ{1,}/g, '');                                   // التطويل
  s = s.replace(/\s*\[\s*[\d٠-٩]{1,3}\s*\]/g, '');               // [1]
  s = s.replace(/([^\s\d٠-٩(])[\(（]\s*[\d٠-٩]{1,3}\s*[\)）]/g, '$1'); // كلمة(1)
  s = s.replace(/^\s*[-–—]?\s*[\d٠-٩]{1,4}\s*[-–—]?\s*$/gm, '');  // أسطر أرقام الصفحات
  s = s.replace(/(\S)-\n(\S)/g, '$1$2');                         // كلمات مقطوعة بشرطة
  // دمج الأسطر المقطوعة وسط الجملة
  const special = l => /^\s*(#{1,3}\s|>|[-•*]\s|\[\^|[\d٠-٩]+[.)-]\s)/.test(l);
  const out = [];
  for (const l of s.split('\n')) {
    const prev = out[out.length - 1];
    if (prev && prev.trim() && l.trim() && !special(prev) && !special(l) && !/[.!؟?:؛»﴾)\]]\s*$/.test(prev)) out[out.length - 1] = prev.replace(/\s+$/, '') + ' ' + l.trim();
    else out.push(l);
  }
  s = out.join('\n');
  s = s.replace(/[ \t]{2,}/g, ' ').replace(/ +([،؛:.!؟])/g, '$1').replace(/([،؛])(?=\S)/g, '$1 ');
  s = s.replace(/\n{3,}/g, '\n\n').replace(/^[ \t]+|[ \t]+$/gm, '');
  return s.trim();
};

/* ───── مقارنة الكلمات (لإظهار الفروق) ───── */
K.diffHTML = (a, b) => {
  const A = a.split(/(\s+)/), B = b.split(/(\s+)/);
  if (A.length * B.length > 6e6) return null;
  const n = A.length, m = B.length, dp = new Uint32Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i * (m + 1) + j] = A[i] === B[j] ? dp[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
  let i = 0, j = 0, L = '', R = '';
  while (i < n && j < m) {
    if (A[i] === B[j]) { L += K.esc(A[i]); R += K.esc(B[j]); i++; j++; }
    else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) { L += /\S/.test(A[i]) ? '<del>' + K.esc(A[i]) + '</del>' : K.esc(A[i]); i++; }
    else { R += /\S/.test(B[j]) ? '<ins>' + K.esc(B[j]) + '</ins>' : K.esc(B[j]); j++; }
  }
  while (i < n) { L += /\S/.test(A[i]) ? '<del>' + K.esc(A[i]) + '</del>' : K.esc(A[i]); i++; }
  while (j < m) { R += /\S/.test(B[j]) ? '<ins>' + K.esc(B[j]) + '</ins>' : K.esc(B[j]); j++; }
  return [L, R];
};

/* ───── تحويل النص إلى كلام ───── */
K.applyPron = (t) => {
  for (const p of K.settings.pron || []) { if (p.w && p.s) t = t.split(p.w).join(p.s); }
  return t;
};
K.elevenVoices = async () => {
  const r = await fetch('https://api.elevenlabs.io/v1/voices', {headers: {'xi-api-key': K.settings.elevenKey}});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('ElevenLabs: ' + (j.detail?.message || j.detail || r.status));
  return (j.voices || []).map(v => ({id: v.voice_id, name: v.name, cat: v.category}));
};
K.tts = async (text, {speaker = 'A', speed = 1, signal} = {}) => {
  const S = K.settings; text = K.applyPron(text);
  if (S.ttsProvider === 'elevenlabs') {
    if (!S.elevenKey) throw new Error('أدخل مفتاح ElevenLabs من الإعدادات.');
    const voice = speaker === 'B' ? (S.voiceB || S.voiceA) : S.voiceA;
    if (!voice) throw new Error('اختر صوتًا من ElevenLabs في الإعدادات.');
    const brk = /v3/.test(S.elevenModel) ? '[pause]' : '<break time="0.9s" />';
    const body = {text: text.replace(/\[وقفة\]/g, brk), model_id: S.elevenModel, voice_settings: {stability: .5, similarity_boost: .8, style: .15, use_speaker_boost: true, speed: Math.min(1.2, Math.max(.7, speed))}};
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {method: 'POST', signal, headers: {'xi-api-key': S.elevenKey, 'content-type': 'application/json', accept: 'audio/mpeg'}, body: JSON.stringify(body)});
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error('ElevenLabs: ' + (j.detail?.message || JSON.stringify(j.detail || '') || r.status)); }
    return new Blob([await r.arrayBuffer()], {type: 'audio/mpeg'});
  }
  if (S.ttsProvider === 'openai') {
    if (!S.openaiKey) throw new Error('أدخل مفتاح OpenAI من الإعدادات.');
    const r = await fetch('https://api.openai.com/v1/audio/speech', {method: 'POST', signal, headers: {authorization: 'Bearer ' + S.openaiKey, 'content-type': 'application/json'},
      body: JSON.stringify({model: 'gpt-4o-mini-tts', voice: speaker === 'B' ? S.openaiVoiceB : S.openaiVoiceA, input: text.replace(/\[وقفة\]/g, '…'), response_format: 'mp3', speed: Math.min(4, Math.max(.25, speed)), instructions: 'اقرأ بالعربية الفصحى بإلقاء هادئ وواضح ووقور، مع مراعاة الوقف عند علامات الترقيم.'})});
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error('OpenAI: ' + (j.error?.message || r.status)); }
    return new Blob([await r.arrayBuffer()], {type: 'audio/mpeg'});
  }
  throw new Error('اختر خدمة صوت تولّد ملفات (ElevenLabs أو OpenAI).');
};
K.audioDuration = async (blob) => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext; const ctx = new Ctx();
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer()); ctx.close?.(); return buf.duration;
  } catch {
    return new Promise(res => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => res(isFinite(a.duration) ? a.duration : 0); a.onerror = () => res(0); a.src = URL.createObjectURL(blob); });
  }
};

/* ───── الحفظ والطباعة (ويب وأندرويد) ───── */
K.isAndroid = !!window.KunnashaAndroid;
K.saveFile = async (blob, name) => {
  if (K.isAndroid) {
    const data = await K.b64(blob);
    window.KunnashaAndroid.saveFile(name, blob.type || 'application/octet-stream', data);
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
};
K.printHTML = (html, title) => {
  if (K.isAndroid) { window.KunnashaAndroid.printHtml(html, title); return; }
  const w = window.open('', '_blank');
  if (!w) { K.saveFile(new Blob([html], {type: 'text/html'}), title + '.html'); return; }
  w.document.open(); w.document.write(html); w.document.close();
  w.onload = () => setTimeout(() => { w.focus(); w.print(); }, 600);
};
K.copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } };
K.safeName = s => String(s || 'كناشة').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'كناشة';
