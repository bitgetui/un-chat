// unishanchat — frontend. No login. API key stays on the server; the browser
// only talks to this app's own /api/chat endpoint.
//
// Professional modes (Lawyer / IT Officer / Wedom Care): the user IS the
// professional. They write a draft in their own language ("I wrote in" is
// Auto — the app detects Bangla, Hindi, or Romanized Bangla by itself) and
// get a professional reply in the language they choose ("Answer in") — only
// a light professional touch (about 5%), 95% their own words same-to-same,
// every point kept, reply always finished. Normal mode is free chat on any
// topic, plus scam analysis and photo generation.
//
// Three groups, each option only where it is needed — nothing mixes:
//   Professional — Cyber Lawyer, IT Officer, Wedom Care (drafts; the
//     "I wrote in" / "Answer in" / Improve controls live only here).
//   Normal — free chat + Photo + Poster (the Chat/Photo/Poster toggle and
//     the photo controls live only here; the Scam Analysis chip only in
//     Chat; the Reference photo button in Photo and Poster).
//   Voice — Send speaks the text out loud (the voice picker lives
//     only here; no chat model, no photo controls, no Translate).
// The group and the persona stay picked, even after reload.
(function () {
  "use strict";

  // v4.12 mobile-app shell: no pinch / double-tap / ctrl zoom.
  ["gesturestart", "gesturechange", "gestureend"].forEach(function (type) {
    document.addEventListener(type, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener("touchmove", function (e) {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener("wheel", function (e) {
    if (e.ctrlKey || e.metaKey) e.preventDefault();
  }, { passive: false });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "0"].indexOf(e.key) !== -1) e.preventDefault();
  });

  var MODES = {
    lawyer: { name: "Cyber Lawyer", subtitle: "Write your draft — get a short professional reply", placeholder: "Write your message in your language...", hint: "Write your draft in your language. You will get a short professional reply in the language you choose — only as much as needed, nothing extra." },
    officer: { name: "IT Officer", subtitle: "Write your draft — get a short professional reply", placeholder: "Write your message in your language...", hint: "Write your draft in your language. You will get a short professional reply in the language you choose — only as much as needed, nothing extra." },
    care: { name: "Wedom Care", subtitle: "Write your draft — get a short professional reply", placeholder: "Write your message in your language...", hint: "Write your draft in your language. You will get a short professional reply in the language you choose — only as much as needed, nothing extra." },
    normal: { name: "Normal", subtitle: "Ask anything — or tap Photo or Poster to create", placeholder: "Ask anything, or write a photo prompt...", hint: "You are chatting with the Normal expert. Tap Photo above to generate a photo from any prompt, or Poster to make a Facebook ad poster — just tell me what you want in Bangla or English and I'll build it, then keep improving it until you like it. Upload a Reference photo to keep the same face in every photo." },
    trading: { name: "Trading", subtitle: "Crypto trading — sotti kotha, live market", placeholder: "Trading niye jiges koro, ba mic a Bangla bolo...", hint: "Trading: live data dekhe direct answer — kon coin, LONG na SHORT, entry, stop-loss, take-profit. Mic a Bangla bolo ba likhe jiges koro." },
    hidden: { name: "XXC", subtitle: "XXC — ক্রিপ্টো গভীর বিশ্লেষণ, লাইভ ডেটা", placeholder: "ক্রিপ্টো ট্রেডিং নিয়ে প্রশ্ন লিখুন...", hint: "XXC: লাইভ ডেটা দেখে সরাসরি উত্তর — কোন coin, LONG না SHORT, entry, stop-loss, take-profit সব বাংলায়।" },
    voice: { name: "Voice", subtitle: "Write the text — I'll speak it out loud", placeholder: "Write the text to speak...", hint: "Write any text and tap Send — I'll speak it in the voice you pick below." },
  };
  var PRO_MODES = ["lawyer", "officer", "care"];
  var LANG_NAMES = { en: "English", hi: "Hindi", bn: "Bangla" };

  // Photo models, named Unreal Fast / Art / Anime / Photo on the site.
  // "auto" picks the best model for each prompt by itself. "reference" is
  // the edit model — it keeps the face from the uploaded reference photo.
  var IMAGE_MODELS = {
    auto: "Auto",
    flux: "Unreal Fast",
    dreamshaper: "Unreal Art",
    ilustmix: "Unreal Anime",
    juggernaut: "Unreal Photo",
    reference: "Reference photo",
    poster: "Poster",
  };
  var IMAGE_MODEL_KEY = "unchat-image-model";

  function loadImageModel() {
    try {
      var saved = localStorage.getItem(IMAGE_MODEL_KEY);
      if (saved && IMAGE_MODELS[saved]) return saved;
    } catch (e) { /* ignore */ }
    return "auto"; // Auto is the default — best model per photo, by itself
  }

  function saveImageModel(model) {
    try { localStorage.setItem(IMAGE_MODEL_KEY, model); } catch (e) { /* ignore */ }
  }

  // "I wrote in" is Auto: detect the language the user actually wrote in.
  // Bengali script → Bangla, Devanagari → Hindi, Romanized Bangla words
  // (ami, koro, ganart, chobi...) → Bangla, anything else → English.
  var BANGLISH_WORDS = /\b(ami|tumi|apni|apnake|amake|tomake|tmr|tmi|amr|koro|korbo|korbe|korchi|korlam|chai|lagbe|dorkar|akta|ekta|eita|oita|sheta|kivabe|keno|kemon|kothay|kokhon|koto|amar|tomar|tar|hobe|hoyeche|hoyaca|hoya|gese|gache|ganarat|ganart|genarat|jenarat|chobi|mayer|meye|chele|bhalo|valo|taka|dao|dow|daw|dibo|diba|nibo|jabo|asbo|achi|ache|nei|nai|parbo|parbe|jani|bujhi|bujlam|thik|bhul|shundor|sundor|boro|choto|notun|kotha|bolbo|bolo|shuno|shono|dekho|dekhi|holo|ashche|jachche|khub|onek|ki|ta|na|hoy|jay|ase|kore|theke|diye|jonno|shathe|sathe|pore|akhon|ekhon|tokhon|shekhane|ekhane|okhane)\b/;
  function detectInputLanguage(text) {
    if (/[\u0980-\u09FF]/.test(text)) return "bn";
    if (/[\u0900-\u097F]/.test(text)) return "hi";
    if (BANGLISH_WORDS.test(text.toLowerCase())) return "bn";
    return "en";
  }

  // First understand what KIND of photo it is, then pick the model for it.
  // No type hint in the prompt → Unreal Fast (fast, general).
  function pickModelForPrompt(text) {
    var t = text.toLowerCase();
    if (/(anime|cartoon|manga|illustration|illustrated|chibi|ghibli|comic)/.test(t)) return "ilustmix";
    if (/(photoreal|realistic|real photo|photograph|dslr|cinematic|sexy|sexcy|hot|glamorous|glamour|fashion|bikini|lingerie)/.test(t)) return "juggernaut";
    if (/(painting|oil paint|watercolor|fantasy art|digital art|concept art|artwork)/.test(t)) return "dreamshaper";
    return "flux";
  }

  // UNCENSORED chat models ONLY: GLM 5.3 Flash Uncensored and DeepSeek
  // V4.1 Flash Uncensored, shown under Ishan names with a quality score
  // (%) — the original model names are never displayed. Scores are
  // SWE-bench Verified results. No other chat model may be added here;
  // a saved pick of a removed model falls back to glm in loadChatModel.
  var CHAT_MODELS = {
    glm: "Ishan Pro Max – 95%",
    deepseek: "Ishan Pro – 85%",
  };
  var CHAT_MODEL_KEY = "unchat-chat-model";
  function loadChatModel() {
    try {
      var saved = localStorage.getItem(CHAT_MODEL_KEY);
      if (saved && CHAT_MODELS[saved]) return saved;
    } catch (e) { /* ignore */ }
    return "glm";
  }
  function saveChatModel(model) {
    try { localStorage.setItem(CHAT_MODEL_KEY, model); } catch (e) { /* ignore */ }
  }

  // Real voices for the Voice tab (AudioDojo / Kokoro-82M). "myvoice" is
  // the user's own recorded voice — cloned by Qwen3-TTS on the same chute.
  var VOICES = {
    af_heart: "Heart – female, US",
    af_bella: "Bella – female, US",
    am_adam: "Adam – male, US",
    am_michael: "Michael – male, US",
    bf_emma: "Emma – female, UK",
    bm_george: "George – male, UK",
    hf_alpha: "Alpha – female, Hindi",
    hm_omega: "Omega – male, Hindi",
    myvoice: "My voice",
  };
  var VOICE_KEY = "unchat-voice";
  function loadVoice() {
    try {
      var saved = localStorage.getItem(VOICE_KEY);
      if (saved && VOICES[saved]) return saved;
    } catch (e) { /* ignore */ }
    return "af_heart";
  }
  function saveVoice(voice) {
    try { localStorage.setItem(VOICE_KEY, voice); } catch (e) { /* ignore */ }
  }

  // "My voice": the user records their own voice once (~6 seconds of clear
  // speech). It is saved in their browser only, and the clone endpoint
  // speaks every text in that voice — exactly like the built-in voices.
  var MY_VOICE_KEY = "unchat-my-voice";
  var MY_VOICE_MAX_SEC = 6;
  var myVoiceSample = null;
  function loadMyVoice() {
    if (myVoiceSample) return myVoiceSample;
    try {
      var saved = localStorage.getItem(MY_VOICE_KEY);
      if (saved && saved.indexOf("data:audio/") === 0) { myVoiceSample = saved; return saved; }
    } catch (e) { /* ignore */ }
    return null;
  }
  function saveMyVoice(dataUrl) {
    myVoiceSample = dataUrl;
    try {
      if (dataUrl) localStorage.setItem(MY_VOICE_KEY, dataUrl);
      else localStorage.removeItem(MY_VOICE_KEY);
    } catch (e) { /* storage full — the sample still works this session */ }
    updateMyVoiceUI();
  }
  function updateMyVoiceUI() {
    // The chip + record button live only in the Voice group; refreshUI
    // draws them from the state.
    refreshUI();
  }
  function arrayBufferToBase64(buf) {
    var bytes = new Uint8Array(buf);
    var bin = "";
    var CHUNK = 8192;
    for (var i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(bin);
  }
  function encodeWav16k(samples) {
    // Float32Array, 16 kHz mono, -1..1 → 16-bit PCM WAV bytes.
    var n = samples.length;
    var buf = new ArrayBuffer(44 + n * 2);
    var v = new DataView(buf);
    function str(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
    str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE");
    str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, 16000, true);
    v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, "data"); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) {
      var s = Math.max(-1, Math.min(1, samples[i]));
      v.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true);
    }
    return buf;
  }
  // Turn a recorded/uploaded audio blob into a 6-second 16 kHz mono WAV
  // (base64 data URL) — the format the voice clone endpoint wants.
  function processVoiceSample(blob, done) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { showToast("This browser cannot process audio — try Chrome"); done(null); return; }
    var ctx = new AC();
    blob.arrayBuffer().then(function (ab) {
      return ctx.decodeAudioData(ab);
    }).then(function (audioBuf) {
      var ch = audioBuf.getChannelData(0);
      var ratio = audioBuf.sampleRate / 16000;
      var max = MY_VOICE_MAX_SEC * 16000;
      var outLen = Math.min(Math.floor(ch.length / ratio), max);
      var out = new Float32Array(outLen);
      for (var i = 0; i < outLen; i++) out[i] = ch[Math.floor(i * ratio)];
      var b64 = arrayBufferToBase64(encodeWav16k(out));
      done("data:audio/wav;base64," + b64);
      if (ctx.close) ctx.close();
    }).catch(function () {
      showToast("That audio could not be read — try recording again");
      done(null);
    });
  }
  // Record the user's own voice: tap once to start, tap again to stop
  // (stops by itself after 8 seconds). Speak clearly for ~6 seconds.
  var myVoiceRecorder = null;
  var myVoiceChunks = [];
  var myVoiceTimer = null;
  var myVoiceSeconds = 0;
  function updateRecordBtn() {
    if (!recordVoiceLabel) return;
    recordVoiceLabel.textContent = myVoiceRecorder
      ? "Stop recording (" + myVoiceSeconds + "s)"
      : "Record my voice";
  }
  function stopMyVoiceRecording() {
    if (myVoiceTimer) { clearInterval(myVoiceTimer); myVoiceTimer = null; }
    if (myVoiceRecorder && myVoiceRecorder.state !== "inactive") myVoiceRecorder.stop();
    updateRecordBtn();
  }
  function startMyVoiceRecording() {
    if (myVoiceRecorder) { stopMyVoiceRecording(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("This browser cannot record — try Chrome");
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      myVoiceChunks = [];
      myVoiceRecorder = new MediaRecorder(stream);
      myVoiceRecorder.ondataavailable = function (e) { if (e.data && e.data.size) myVoiceChunks.push(e.data); };
      myVoiceRecorder.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        var blob = new Blob(myVoiceChunks, { type: (myVoiceRecorder && myVoiceRecorder.mimeType) || "audio/webm" });
        myVoiceRecorder = null;
        updateRecordBtn();
        processVoiceSample(blob, function (dataUrl) {
          if (dataUrl) {
            saveMyVoice(dataUrl);
            voiceSelect.value = "myvoice";
            saveVoice("myvoice");
            showToast("My voice saved — type the text and Send to hear it in your voice");
          }
        });
      };
      myVoiceRecorder.start();
      myVoiceSeconds = 0;
      updateRecordBtn();
      myVoiceTimer = setInterval(function () {
        myVoiceSeconds++;
        updateRecordBtn();
        if (myVoiceSeconds >= 8) stopMyVoiceRecording();
      }, 1000);
    }).catch(function () {
      showToast("Microphone is blocked — allow microphone access and try again");
    });
  }

  // Reference photo: the user uploads one photo (their face), it stays
  // saved in the browser, and every photo generated after that keeps the
  // same face. Downscaled to 768px so it stays small in storage and fast
  // to send.
  var REF_PHOTO_KEY = "unchat-ref-photo";
  var refPhoto = loadRefPhoto();
  function loadRefPhoto() {
    try {
      var saved = localStorage.getItem(REF_PHOTO_KEY);
      if (saved && saved.indexOf("data:image/") === 0) return saved;
    } catch (e) { /* ignore */ }
    return null;
  }
  function saveRefPhoto(dataUrl) {
    refPhoto = dataUrl;
    try {
      if (dataUrl) localStorage.setItem(REF_PHOTO_KEY, dataUrl);
      else localStorage.removeItem(REF_PHOTO_KEY);
    } catch (e) { /* storage full — the photo still works this session */ }
    updateRefPhotoUI();
    // Say it out loud: uploading gave no feedback before, so it looked
    // like nothing happened. Now he always knows it worked — or not.
    if (dataUrl) showToast("Reference photo set — every photo will keep this face");
    else showToast("Reference photo removed");
  }
  function downscalePhoto(dataUrl, done) {
    var img = new Image();
    img.onload = function () {
      var max = 768;
      var w = img.width, h = img.height;
      if (w > max || h > max) {
        var s = Math.min(max / w, max / h);
        w = Math.round(w * s); h = Math.round(h * s);
      }
      var c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      done(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = function () {
      // The browser could not read this file (wrong format, e.g. HEIC, or
      // a broken file) — say so plainly instead of saving a photo the
      // edit model can never use and failing later with a confusing error.
      showToast("That photo could not be read — please pick a JPG or PNG photo");
      done(null);
    };
    img.src = dataUrl;
  }
  function updateRefPhotoUI() {
    // The reference / edit-source chips live in Photo AND Poster — both
    // modes can use a base photo. The model picker is Photo-only.
    var showSource = currentGroup() === "normal" && (composerMode === "photo" || composerMode === "poster");
    if (refPhotoChip) refPhotoChip.style.display = (refPhoto && showSource) ? "" : "none";
    if (refPhotoThumb && refPhoto) refPhotoThumb.src = refPhoto;
    if (editPhotoChip) editPhotoChip.style.display = (editPhoto && showSource) ? "" : "none";
    if (editPhotoThumb && editPhoto) editPhotoThumb.src = editPhoto;
    if (imageModelSelect) {
      var sourceSet = !!refPhoto || !!editPhoto;
      imageModelSelect.disabled = sourceSet;
      imageModelSelect.title = editPhoto
        ? "Editing a photo — the photo keeps its face"
        : (refPhoto ? "Reference photo is set — the photo keeps that face" : "Photo model");
    }
    if (refPhotoBtn) refPhotoBtn.classList.toggle("has-ref", !!refPhoto);
  }

  // Toast: a small message that appears briefly (paste / copy feedback).
  var toastTimer = null;
  function showToast(text) {
    if (!toast) return;
    toast.textContent = text;
    toast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2500);
  }

  // Copy a generated photo to the clipboard — then it can be pasted
  // anywhere, including back into this chat as a reference photo.
  async function copyPhoto(dataUrl) {
    try {
      var res = await fetch(dataUrl);
      var blob = await res.blob();
      var item = {};
      item[blob.type] = blob;
      await navigator.clipboard.write([new ClipboardItem(item)]);
      showToast("Photo copied — now paste it anywhere");
    } catch (e) {
      showToast("Copy did not work in this browser — use Download instead");
    }
  }

  // Paste a copied photo straight into the chat — it becomes the
  // reference photo, the same as uploading one. Works on a computer with
  // Ctrl+V; on a phone the browser does not deliver image pastes, so use
  // the Reference photo button there instead.
  function handlePaste(e) {
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (item && item.type && item.type.indexOf("image/") === 0) {
        var file = item.getAsFile && item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        var reader = new FileReader();
        reader.onload = function () {
          downscalePhoto(reader.result, function (small) {
            if (small) {
              saveRefPhoto(small);
              showToast("Reference photo pasted");
            }
          });
        };
        reader.readAsDataURL(file);
        return;
      }
    }
    // No image in the paste — let a text paste behave normally.
  }

  // Editing a generated photo: tap "Edit this photo" under any photo and
  // type what to change (dress, background, smile...). The photo being
  // changed wins over the reference face while it is set. After an edit,
  // the new photo becomes the edit source, so changes build on each other.
  // A poster goes back to Poster mode (its text is poster text); any other
  // photo goes back to Photo mode.
  var editPhoto = null;
  var editPhotoKind = "photo";
  function setEditPhoto(dataUrl, kind) {
    editPhoto = dataUrl;
    editPhotoKind = kind === "poster" ? "poster" : "photo";
    updateRefPhotoUI();
    if (dataUrl) {
      // Editing belongs to the Normal group — Photo for a photo, Poster
      // for a poster.
      switchGroup("normal");
      setComposerMode(editPhotoKind);
      inputBox.placeholder = editPhotoKind === "poster"
        ? "What should change? Write it in Bangla or English... (Enter adds a line)"
        : "What to change in this photo? e.g. change the dress to blue";
      inputBox.focus();
    } else if (composerMode === "photo") {
      inputBox.placeholder = "Write your photo prompt...";
    } else if (composerMode === "poster") {
      inputBox.placeholder = "Tell me what you want — in Bangla or English — e.g. 'ei photo diye poster banaw' (Enter adds a line)";
    }
  }

  var chatBox = document.getElementById("chatBox");
  var inputBox = document.getElementById("inputBox");
  var sendBtn = document.getElementById("sendBtn");
  var improveBtn = document.getElementById("improveBtn");
  var langSelect = document.getElementById("langSelect");
  var inputLangSelect = document.getElementById("inputLangSelect");
  var inputLangWrap = document.getElementById("inputLangWrap");
  var subtitle = document.getElementById("modeSubtitle");
  var clearBtn = document.getElementById("clearBtn");
  var quickActions = document.getElementById("quickActions");
  var scamChip = document.getElementById("scamChip");
  var imageModelSelect = document.getElementById("imageModelSelect");
  var chatModelSelect = document.getElementById("chatModelSelect");
  var chatModelRow = document.getElementById("chatModelRow");
  var answerToggle = document.getElementById("answerToggle");
  var voiceSelect = document.getElementById("voiceSelect");
  var recordVoiceBtn = document.getElementById("recordVoiceBtn");
  var recordVoiceLabel = document.getElementById("recordVoiceLabel");
  var uploadVoiceBtn = document.getElementById("uploadVoiceBtn");
  var myVoiceChip = document.getElementById("myVoiceChip");
  var myVoiceRemove = document.getElementById("myVoiceRemove");
  var myVoiceInput = document.getElementById("myVoiceInput");
  var imageBtn = document.getElementById("imageBtn");
  var refPhotoBtn = document.getElementById("refPhotoBtn");
  var refPhotoInput = document.getElementById("refPhotoInput");
  var refPhotoChip = document.getElementById("refPhotoChip");
  var refPhotoThumb = document.getElementById("refPhotoThumb");
  var refPhotoRemove = document.getElementById("refPhotoRemove");
  var editPhotoChip = document.getElementById("editPhotoChip");
  var editPhotoThumb = document.getElementById("editPhotoThumb");
  var editPhotoRemove = document.getElementById("editPhotoRemove");
  var toast = document.getElementById("toast");
  var chatModeBtn = document.getElementById("chatModeBtn");
  var photoModeBtn = document.getElementById("photoModeBtn");
  var posterModeBtn = document.getElementById("posterModeBtn");
  var proSubTabs = document.getElementById("proSubTabs");
  var composerTop = document.getElementById("composerTop");
  var answerLangWrap = document.getElementById("answerLangWrap");
  var translateRow = document.getElementById("translateRow");

  var currentMode = "lawyer";
  // Site-wide password gate: the whole website needs the password
  // first. Kept in sessionStorage only (this tab/session), never
  // localStorage; the server checks it on every /api/* call.
  var SITE_PASSWORD_KEY = "unchat-site-password";
  var sitePassword = "";
  try { sitePassword = sessionStorage.getItem(SITE_PASSWORD_KEY) || ""; } catch (e) { /* ignore */ }
  var hiddenPassword = sitePassword; // same password opens the hidden option
  function authHeaders() {
    return { "Content-Type": "application/json", "X-Site-Password": sitePassword };
  }
  var language = "en";
  var inputLanguage = "auto"; // Auto: detect the language of each message
  var busy = false;
  var histories = loadHistories();

  // Groups: Professional (lawyer/officer/care), Normal (chat/photo/poster),
  // Voice (speak). The group is derived from the persona — the persona
  // (currentMode) is the single source of truth, and it stays picked.
  var MODE_KEY = "unchat-mode";
  var LAST_PRO_KEY = "unchat-last-pro";
  var LAST_NORMAL_KEY = "unchat-last-normal-composer";
  function currentGroup() {
    if (currentMode === "voice") return "voice";
    if (currentMode === "trading") return "trading";
    if (currentMode === "hidden") return "hidden";
    if (PRO_MODES.indexOf(currentMode) !== -1) return "pro";
    return "normal";
  }
  function loadMode() {
    try {
      var s = localStorage.getItem(MODE_KEY);
      if (s && MODES[s]) return s;
    } catch (e) { /* ignore */ }
    return "lawyer";
  }
  function saveMode(mode) {
    try { localStorage.setItem(MODE_KEY, mode); } catch (e) { /* ignore */ }
  }
  function loadLastPro() {
    try {
      var s = localStorage.getItem(LAST_PRO_KEY);
      if (s && PRO_MODES.indexOf(s) !== -1) return s;
    } catch (e) { /* ignore */ }
    return "lawyer";
  }
  function saveLastPro(mode) {
    try { localStorage.setItem(LAST_PRO_KEY, mode); } catch (e) { /* ignore */ }
  }
  function loadLastNormalComposer() {
    try {
      var s = localStorage.getItem(LAST_NORMAL_KEY);
      if (s === "photo" || s === "chat" || s === "poster") return s;
    } catch (e) { /* ignore */ }
    return "chat";
  }
  function saveLastNormalComposer(mode) {
    try { localStorage.setItem(LAST_NORMAL_KEY, mode); } catch (e) { /* ignore */ }
  }

  // Chat / Photo / Poster answer mode — what Send does. In the Normal group
  // it is Chat, Photo, or Poster; in the Voice group it is always Voice;
  // in the Professional group it is always Chat.
  var COMPOSER_KEY = "unchat-composer-mode";
  var composerMode = "chat";
  function loadComposerMode() {
    try {
      var s = localStorage.getItem(COMPOSER_KEY);
      if (s === "photo" || s === "chat" || s === "voice" || s === "poster") return s;
    } catch (e) { /* ignore */ }
    return "chat";
  }
  function saveComposerMode(mode) {
    try { localStorage.setItem(COMPOSER_KEY, mode); } catch (e) { /* ignore */ }
  }
  function setComposerMode(mode) {
    composerMode = mode;
    if (mode === "chat" || mode === "photo" || mode === "poster") saveLastNormalComposer(mode);
    saveComposerMode(mode);
    refreshUI();
  }

  // One place that draws the whole footer from the state — every control
  // appears only in the group where it is needed, so no option ever mixes
  // with another.
  function refreshUI() {
    var group = currentGroup();
    document.querySelectorAll("[data-group]").forEach(function (b) {
      b.classList.toggle("active", b.dataset.group === group);
    });
    if (proSubTabs) proSubTabs.style.display = group === "pro" ? "" : "none";
    document.querySelectorAll(".sub-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.mode === currentMode);
    });
    subtitle.textContent = MODES[currentMode].subtitle;
    if (group === "voice") inputBox.placeholder = "Write the text to speak...";
    else if (group === "normal" && composerMode === "photo") inputBox.placeholder = "Write your photo prompt...";
    else if (group === "normal" && composerMode === "poster") inputBox.placeholder = "Tell me what you want — in Bangla or English — e.g. 'ei photo diye poster banaw' (Enter adds a line)";
    else inputBox.placeholder = MODES[currentMode].placeholder;
    // Chat model picker: Professional + Normal Chat only. It does not
    // affect photos (prompt expansion always uses the default), posters,
    // or voice, so it stays out of the Photo, Poster and Voice groups.
    if (chatModelRow) chatModelRow.style.display = (group === "pro" || (group === "normal" && composerMode === "chat")) ? "" : "none";
    // Chat/Photo/Poster toggle: only in the Normal group.
    if (answerToggle) answerToggle.style.display = group === "normal" ? "" : "none";
    if (chatModeBtn) chatModeBtn.classList.toggle("active", composerMode === "chat");
    if (photoModeBtn) photoModeBtn.classList.toggle("active", composerMode === "photo");
    if (posterModeBtn) posterModeBtn.classList.toggle("active", composerMode === "poster");
    // Quick actions: Normal (chat/photo/poster controls) + Voice (voice picker only).
    if (quickActions) quickActions.style.display = (group === "normal" || group === "voice") ? "" : "none";
    var micBtn = document.getElementById("micBtn");
    if (micBtn) micBtn.style.display = (group === "trading" || group === "hidden") ? "" : "none";
    var isPhoto = group === "normal" && composerMode === "photo";
    var isChat = group === "normal" && composerMode === "chat";
    var isPoster = group === "normal" && composerMode === "poster";
    if (scamChip) scamChip.style.display = isChat ? "" : "none";
    // Photo model picker + Generate photo: Photo mode only. Poster mode
    // uses FLUX (no base photo) or the edit model (base photo set), so
    // the picker does not apply there.
    if (imageModelSelect) imageModelSelect.style.display = isPhoto ? "" : "none";
    if (imageBtn) imageBtn.style.display = isPhoto ? "" : "none";
    // Reference photo: Photo AND Poster — both can use a base photo.
    if (refPhotoBtn) refPhotoBtn.style.display = (isPhoto || isPoster) ? "" : "none";
    if (refPhotoChip) refPhotoChip.style.display = ((isPhoto || isPoster) && refPhoto) ? "" : "none";
    if (editPhotoChip) editPhotoChip.style.display = ((isPhoto || isPoster) && editPhoto) ? "" : "none";
    if (voiceSelect) voiceSelect.style.display = group === "voice" ? "" : "none";
    // "My voice" controls: record / upload / saved chip — Voice group only.
    if (recordVoiceBtn) recordVoiceBtn.style.display = group === "voice" ? "" : "none";
    if (uploadVoiceBtn) uploadVoiceBtn.style.display = group === "voice" ? "" : "none";
    if (myVoiceChip) myVoiceChip.style.display = (group === "voice" && loadMyVoice()) ? "" : "none";
    if (recordVoiceBtn) recordVoiceBtn.classList.toggle("has-ref", !!loadMyVoice());
    // Draft controls: Pro gets all three (I wrote in / Answer in / Improve);
    // Normal gets only "Answer in"; Voice gets none.
    if (composerTop) composerTop.style.display = (group === "voice" || group === "trading" || group === "hidden") ? "none" : "";
    if (inputLangWrap) inputLangWrap.style.display = group === "pro" ? "" : "none";
    if (answerLangWrap) answerLangWrap.style.display = group === "voice" ? "none" : "";
    if (improveBtn) improveBtn.style.display = group === "pro" ? "" : "none";
    // Translate row: everywhere except Voice (there is no text to translate).
    if (translateRow) translateRow.style.display = (group === "voice" || group === "hidden") ? "none" : "";
  }

  // Switch to a group: Professional remembers the last pro persona,
  // Normal remembers Chat or Photo, Voice is always Voice.
  async function switchGroup(group) {
    if (group === "hidden" && !sitePassword) { showSiteGate(); return; }
    if (group === "pro") {
      currentMode = loadLastPro();
      composerMode = "chat";
    } else if (group === "voice") {
      currentMode = "voice";
      composerMode = "voice";
    } else if (group === "trading") {
      currentMode = "trading";
      composerMode = "chat";
    } else if (group === "hidden") {
      currentMode = "hidden";
      composerMode = "chat";
    } else {
      currentMode = "normal";
      composerMode = loadLastNormalComposer();
    }
    saveMode(currentMode);
    saveComposerMode(composerMode);
    refreshUI();
    render();
  }

  function loadHistories() {
    var out = {};
    Object.keys(MODES).forEach(function (mode) {
      try {
        out[mode] = JSON.parse(localStorage.getItem("unchat-history-" + mode) || "[]");
        if (!Array.isArray(out[mode])) out[mode] = [];
      } catch (e) {
        out[mode] = [];
      }
    });
    return out;
  }

  function saveHistory(mode) {
    try {
      // Photos are NOT saved to localStorage (a photo is ~200 KB of data) —
      // only a text note is kept, so the chat history stays small.
      var clean = histories[mode].slice(-40).map(function (m) {
        if (m.poster) return { role: m.role, content: "[Poster: " + (m.prompt || "") + "]", tag: m.tag || null };
        if (m.image) return { role: m.role, content: "[" + (m.kind === "poster" ? "Poster" : "Photo") + ": " + (m.prompt || "") + "]", tag: m.tag || null };
        if (m.audio) return { role: m.role, content: "[Voice: " + (m.prompt || "") + "]", tag: m.tag || null };
        return m;
      });
      localStorage.setItem("unchat-history-" + mode, JSON.stringify(clean));
    } catch (e) { /* storage full or unavailable — chat still works in memory */ }
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function render() {
    var msgs = histories[currentMode];
    chatBox.innerHTML = "";
    if (!msgs.length) {
      var hint = document.createElement("div");
      hint.className = "empty-hint";
      hint.textContent = MODES[currentMode].hint;
      chatBox.appendChild(hint);
      restorePendingIndicator();
      return;
    }
    msgs.forEach(function (m) {
      var div = document.createElement("div");
      div.className = "msg " + (m.role === "user" ? "user" : "ai");
      try {
      if (m.poster) {
        renderPosterMessage(m, div);
        chatBox.appendChild(div);
        return;
      }
      if (m.image) {
        var img = document.createElement("img");
        img.src = m.image;
        img.alt = m.prompt || "Generated photo";
        div.appendChild(img);
        var cap = document.createElement("span");
        cap.className = "img-model";
        cap.textContent = "Made with " + (IMAGE_MODELS[m.model] || "Unreal Fast");
        div.appendChild(cap);
        var dl = document.createElement("a");
        dl.className = "img-download";
        dl.href = m.image;
        dl.download = m.kind === "poster" ? "un-chat-poster.jpg" : "un-chat-photo-" + (m.model || "flux") + ".jpg";
        dl.textContent = m.kind === "poster" ? "Download poster" : "Download photo";
        div.appendChild(dl);
        var eb = document.createElement("button");
        eb.className = "img-edit";
        eb.type = "button";
        eb.textContent = "Edit this photo";
        eb.addEventListener("click", function () { setEditPhoto(m.image, m.kind); });
        div.appendChild(eb);
        var cb = document.createElement("button");
        cb.className = "img-edit";
        cb.type = "button";
        cb.textContent = "Copy photo";
        cb.addEventListener("click", function () { copyPhoto(m.image); });
        div.appendChild(cb);
        // Title: ask the chat model for one short, catchy caption for
        // this photo — from the photo's prompt, never from the image
        // itself (the model is text-only). Works for Photo and Poster.
        var tb = document.createElement("button");
        tb.className = "img-edit";
        tb.type = "button";
        tb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg><span>Title</span>';
        tb.addEventListener("click", function () { generateTitle(m.prompt, m.kind); });
        div.appendChild(tb);
        chatBox.appendChild(div);
        return;
      }
      if (m.audio) {
        var audio = document.createElement("audio");
        audio.controls = true;
        audio.src = m.audio;
        div.appendChild(audio);
        var vcap = document.createElement("span");
        vcap.className = "img-model";
        vcap.textContent = "Voice: " + (VOICES[m.voice] || m.voice || "");
        div.appendChild(vcap);
        var vadl = document.createElement("a");
        vadl.className = "img-download";
        vadl.href = m.audio;
        vadl.download = "un-chat-voice-" + (m.voice || "voice") + ".wav";
        vadl.textContent = "Download voice";
        div.appendChild(vadl);
        var vrb = document.createElement("button");
        vrb.className = "img-edit";
        vrb.type = "button";
        vrb.textContent = "Refresh voice";
        vrb.addEventListener("click", function () { refreshVoice(m.prompt); });
        div.appendChild(vrb);
        chatBox.appendChild(div);
        return;
      }
      var html = "";
      if (m.tag) html += '<span class="tag">' + escapeHtml(m.tag) + "</span>";
      html += escapeHtml(m.content);
      div.innerHTML = html;
      if (m.role === "assistant" && currentMode === "hidden") {
        var listenBtn = document.createElement("button");
        listenBtn.className = "copy-btn voice-listen-btn";
        listenBtn.type = "button";
        listenBtn.textContent = "🔊 ভয়েসে শুনুন";
        listenBtn.addEventListener("click", function () { speakBanglaText(m.content, listenBtn); });
        div.appendChild(listenBtn);
      }
      if (m.role === "assistant") {
        var copyBtn = document.createElement("button");
        copyBtn.className = "copy-btn";
        copyBtn.type = "button";
        copyBtn.textContent = "Copy";
        copyBtn.addEventListener("click", function () {
          copyText(m.content, copyBtn);
        });
        div.appendChild(copyBtn);
      }
      chatBox.appendChild(div);
      } catch (err) {
        // One broken message must never wipe the chat or swallow the
        // error bubble that explains it (v4.7.2: a throwing poster
        // render hid its own "Poster failed" message, leaving the user
        // staring at silence). Show a fallback for that message only
        // and keep rendering the rest.
        try { div.innerHTML = ""; } catch (e) {}
        div.className = "msg ai";
        div.textContent = "Couldn't show this message: " + (err && err.message ? err.message : "unknown error") + " Your other messages are unaffected.";
        if (!div.parentNode) chatBox.appendChild(div);
      }
    });
    chatBox.scrollTop = chatBox.scrollHeight;
    restorePendingIndicator();
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }

  function copyText(text, btn) {
    function done() {
      btn.textContent = "Copied";
      setTimeout(function () { btn.textContent = "Copy"; }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text);
        done();
      });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function addMessageTo(mode, role, content, tag) {
    if (!histories[mode]) mode = currentMode;
    histories[mode].push({ role: role, content: content, tag: tag || null });
    saveHistory(mode);
    if (mode === currentMode) render();
  }
  function addMessage(role, content, tag) { addMessageTo(currentMode, role, content, tag); }

  function addImageMessageTo(mode, dataUrl, prompt, model, kind) {
    if (!histories[mode]) mode = currentMode;
    histories[mode].push({ role: "assistant", content: "[Photo]", image: dataUrl, prompt: prompt || "", model: model || "flux", kind: kind || "photo" });
    saveHistory(mode);
    if (mode === currentMode) render();
  }
  function addImageMessage(dataUrl, prompt, model, kind) {
    addImageMessageTo(currentMode, dataUrl, prompt, model, kind);
  }
  function friendlyClientError(err) {
    var msg = (err && err.message) || "Something went wrong";
    if (/fetch is aborted|aborterror|operation was aborted/i.test(msg)) {
      return "Model onek slow chilo, answer ase nai — abar pathao";
    }
    return msg;
  }

  function setBusy(on) {
    busy = on;
    sendBtn.disabled = on;
    improveBtn.disabled = on;
    if (imageBtn) imageBtn.disabled = on;
    translateRow.querySelectorAll("button").forEach(function (b) { b.disabled = on; });
  }

  // --- Live working status: step-by-step + elapsed seconds, so the user
  // can SEE the model is working instead of staring at a frozen bubble.
  var typingState = null;
  function statusLabel(step) {
    var bn = currentMode === "hidden";
    var labels = bn ? {
      start: "অনুরোধ পাঠানো হচ্ছে",
      "live-data": "লাইভ ডেটা নিচ্ছে",
      thinking: "মডেল ভাবছে",
      writing: "উত্তর লিখছে",
      retry: "মডেল ধীর/ব্যর্থ — আবার চেষ্টা করছে",
      "photo-upload": "ছবি পাঠানো হচ্ছে",
      "photo-edit": "রেফারেন্স ছবি এডিট হচ্ছে",
      "photo-generate": "ছবি তৈরি হচ্ছে",
      "photo-wait": "মডেলের জন্য অপেক্ষা করছে",
      "photo-slow": "মডেল ধীর — অন্য মডেলেও চেষ্টা হচ্ছে",
      fallback: "অন্য মডেল দিয়ে আবার চেষ্টা করছে",
    } : {
      start: "Request pathano hocche",
      "live-data": "Live data nicche",
      thinking: "Model bhabche",
      writing: "Answer likhche",
      retry: "Model slow/fail — abar try kortace",
      "photo-upload": "Photo pathano hocche",
      "photo-edit": "Reference photo edit hocche",
      "photo-generate": "Photo banano hocche",
      "photo-wait": "Model er jonno wait kortace",
      "photo-slow": "Model slow — onno model a o try hocche",
      fallback: "Onno model diya abar try kortace",
    };
    return labels[step] || step;
  }
  function renderTyping() {
    if (!typingState) return;
    var t = document.getElementById("typingBubble");
    if (!t) return;
    var secs = Math.floor((Date.now() - typingState.startedAt) / 1000);
    var html = '<span class="live-dot"></span><span class="live-current">' +
      escapeHtml(typingState.current) + "… " + secs + "s</span>";
    if (typingState.steps.length) {
      html += '<span class="live-steps">' + typingState.steps.map(function (step) {
        return "✓ " + escapeHtml(step);
      }).join("<br>") + "</span>";
    }
    t.innerHTML = html;
  }
  function setTypingStatus(step) {
    if (!typingState) return;
    var label = statusLabel(step);
    if (typingState.current && typingState.current !== label &&
        typingState.steps.indexOf(typingState.current) === -1) {
      typingState.steps.push(typingState.current);
    }
    typingState.current = label;
    renderTyping();
    chatBox.scrollTop = chatBox.scrollHeight;
  }
  function showTyping(text, startedAt) {
    hideTyping();
    var div = document.createElement("div");
    div.className = "msg ai typing";
    div.id = "typingBubble";
    chatBox.appendChild(div);
    typingState = {
      startedAt: startedAt || Date.now(),
      current: text || statusLabel("thinking"),
      steps: [],
      timer: setInterval(renderTyping, 1000),
    };
    renderTyping();
    chatBox.scrollTop = chatBox.scrollHeight;
  }
  function hideTyping() {
    if (typingState) { clearInterval(typingState.timer); typingState = null; }
    var t = document.getElementById("typingBubble");
    if (t) t.remove();
  }

  // --- Streaming answer bubble: tokens appear live as they arrive.
  function ensureStreamBubble() {
    var div = document.getElementById("streamBubble");
    if (div) return div;
    div = document.createElement("div");
    div.className = "msg ai streaming";
    div.id = "streamBubble";
    var t = document.getElementById("typingBubble");
    if (t) chatBox.insertBefore(div, t); else chatBox.appendChild(div);
    return div;
  }
  function appendStreamToken(text) {
    var div = ensureStreamBubble();
    div.textContent += text;
    chatBox.scrollTop = chatBox.scrollHeight;
  }
  function resetStreamBubble() {
    var div = document.getElementById("streamBubble");
    if (div) div.textContent = "";
  }
  function removeStreamBubble() {
    var div = document.getElementById("streamBubble");
    if (div) div.remove();
  }

  // --- Background jobs (v4.17): the server keeps working even if the
  // browser closes. Pending job id + mode + user text (+ payload) are
  // saved in localStorage BEFORE waiting; on reopen we resume polling
  // and insert the reply into the correct chat. Reliability first:
  // polling with live status steps + partial text, no fragile stream.
  var PENDING_JOBS_KEY = "unchat-pending-jobs";
  var activeJobPolls = {};
  function loadPendingJobs() {
    try {
      var arr = JSON.parse(localStorage.getItem(PENDING_JOBS_KEY) || "[]");
      return Array.isArray(arr) ? arr.filter(function (r) { return r && r.id; }) : [];
    } catch (e) { return []; }
  }
  function savePendingJobs(list) {
    try { localStorage.setItem(PENDING_JOBS_KEY, JSON.stringify(list)); }
    catch (e) {
      // Quota (e.g. a big reference photo in the payload): keep the
      // record without the payload so the job id still survives.
      try {
        localStorage.setItem(PENDING_JOBS_KEY, JSON.stringify(list.map(function (r) {
          var c = Object.assign({}, r); delete c.payload; return c;
        })));
      } catch (e2) { /* ignore */ }
    }
  }
  function upsertPendingJob(record) {
    var list = loadPendingJobs().filter(function (r) { return r.id !== record.id; });
    list.push(record);
    savePendingJobs(list);
  }
  function removePendingJob(id) {
    savePendingJobs(loadPendingJobs().filter(function (r) { return r.id !== id; }));
  }
  function newJobId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "job-" + Date.now() + "-" + Math.random().toString(36).slice(2, 12);
  }
  function jobSleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function submitJob(record) {
    var endpoint = record.kind === "image" ? "/api/image" : "/api/chat";
    var body = Object.assign({}, record.payload || {}, { job: true, clientJobId: record.id });
    if (record.mode === "hidden") body.password = hiddenPassword;
    var res = await fetch(endpoint, {
      method: "POST", headers: authHeaders(), body: JSON.stringify(body),
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      var err = new Error(friendlyClientError(new Error(data.error || ("Request failed (" + res.status + ")"))));
      if (res.status === 401) err.isAuth = true;
      throw err;
    }
    record.submitted = true;
    upsertPendingJob(record);
    return data;
  }

  async function waitForJob(record, hooks) {
    hooks = hooks || {};
    if (activeJobPolls[record.id]) return activeJobPolls[record.id];
    var promise = (async function () {
      var lastStep = "";
      var lastPartial = "";
      var resubmitted = false;
      // Submit first if this record was saved but never reached the
      // server (browser closed during the POST). Retry briefly while
      // the page is open; the record stays saved either way.
      if (!record.submitted) {
        var submitErr = null;
        for (var i = 0; i < 10; i++) {
          try { await submitJob(record); submitErr = null; break; }
          catch (e) {
            submitErr = e;
            if (e.isAuth) throw e; // keep record; resume after gate opens
            await jobSleep(2000);
          }
        }
        if (submitErr) throw submitErr;
      }
      for (;;) {
        if (Date.now() - record.createdAt > 25 * 60 * 1000) {
          removePendingJob(record.id);
          var tErr = new Error("timeout"); tErr.isTimeout = true; tErr.partial = lastPartial;
          throw tErr;
        }
        var res;
        try {
          res = await fetch("/api/job/" + encodeURIComponent(record.id), { headers: authHeaders() });
        } catch (netErr) {
          await jobSleep(2000); // offline/backgrounded — keep polling
          continue;
        }
        if (res.status === 401) {
          var aErr = new Error("Wrong password."); aErr.isAuth = true;
          throw aErr; // record kept; resume after the gate opens
        }
        if (res.status === 404) {
          // Server restarted / job expired. Resubmit the saved payload
          // once under the same id; without a payload it is lost.
          if (record.payload && !resubmitted) {
            resubmitted = true;
            record.createdAt = Date.now();
            record.submitted = false;
            upsertPendingJob(record);
            try { await submitJob(record); } catch (e) { if (e.isAuth) throw e; }
            continue;
          }
          removePendingJob(record.id);
          throw new Error("Server restart hoyeche, ager kaj ta hariye gaca — abar pathao.");
        }
        var data = await res.json().catch(function () { return {}; });
        if (data.step && data.step !== lastStep) {
          lastStep = data.step;
          record.step = data.step;
          if (hooks.onStatus) hooks.onStatus(data.step);
        }
        if (typeof data.partial === "string" && data.partial !== lastPartial) {
          if (data.partial.indexOf(lastPartial) === 0) {
            if (hooks.onToken) hooks.onToken(data.partial.slice(lastPartial.length));
          } else {
            if (hooks.onReset) hooks.onReset();
            if (data.partial && hooks.onToken) hooks.onToken(data.partial);
          }
          lastPartial = data.partial;
          record.partial = data.partial;
        }
        if (data.status === "done") {
          removePendingJob(record.id);
          return data.result;
        }
        if (data.status === "error") {
          removePendingJob(record.id);
          var err = new Error(friendlyClientError(new Error(data.error || "Model failed")));
          err.partial = (data.result && data.result.reply) || lastPartial;
          throw err;
        }
        await jobSleep(1500);
      }
    })();
    activeJobPolls[record.id] = promise;
    try { return await promise; }
    finally { delete activeJobPolls[record.id]; }
  }

  async function runJob(kind, payload, meta, hooks) {
    meta = meta || {};
    var record = {
      id: newJobId(), kind: kind,
      mode: meta.mode || payload.mode || currentMode,
      action: meta.action || payload.action || (kind === "image" ? "photo" : "chat"),
      userText: meta.userText || "",
      prompt: meta.prompt || payload.prompt || "",
      model: meta.model || payload.model || "",
      isEdit: !!meta.isEdit,
      tag: meta.tag || null,
      payload: (function () { var c = Object.assign({}, payload); delete c.password; return c; })(),
      submitted: false,
      createdAt: Date.now(),
    };
    upsertPendingJob(record); // saved BEFORE waiting — survives close
    return waitForJob(record, hooks);
  }

  function restorePendingIndicator() {
    try {
      if (document.getElementById("typingBubble")) return;
      var rec = loadPendingJobs().filter(function (r) { return r.mode === currentMode; })[0];
      if (!rec) return;
      showTyping(statusLabel(rec.step || (rec.kind === "image" ? "photo-generate" : "thinking")), rec.createdAt);
      if (rec.partial) appendStreamToken(rec.partial);
    } catch (e) { /* indicator only — never break render */ }
  }

  // On reopen/reload (and when the tab becomes visible again): resume
  // every pending job and insert its reply into the correct chat.
  function resumePendingJobs() {
    if (!sitePassword) return; // gate first; called again after unlock
    loadPendingJobs().forEach(function (record) {
      if (activeJobPolls[record.id]) return;
      var isCurrent = record.mode === currentMode;
      if (isCurrent) { setBusy(true); restorePendingIndicator(); }
      var hooks = isCurrent ? {
        onStatus: setTypingStatus, onToken: appendStreamToken, onReset: resetStreamBubble,
      } : {};
      waitForJob(record, hooks).then(function (result) {
        if (record.mode === currentMode) { hideTyping(); removeStreamBubble(); }
        if (record.kind === "image") {
          addImageMessageTo(record.mode, result.image, result.prompt || record.prompt, record.model);
          if (record.isEdit) setEditPhoto(result.image);
        } else if (record.action === "improve" && record.mode === currentMode) {
          inputBox.value = result.reply; autoResize();
        } else {
          addMessageTo(record.mode, "assistant", result.reply, record.tag);
        }
      }).catch(function (err) {
        if (err.isAuth) { showSiteGate(); return; } // record kept for after unlock
        if (record.mode === currentMode) { hideTyping(); removeStreamBubble(); }
        var partialText = (err.partial || "").trim();
        if (partialText && record.kind !== "image") {
          addMessageTo(record.mode, "assistant", partialText);
        } else {
          addMessageTo(record.mode, "assistant", record.mode === "hidden"
            ? "দুঃখিত, মডেল ব্যর্থ হয়েছে (" + friendlyClientError(err) + ")। আবার পাঠান।"
            : (record.kind === "image" ? "Photo failed: " : "Sorry, something went wrong: ") +
              friendlyClientError(err) + " Abar pathao.");
        }
        if (record.mode === currentMode && (record.userText || record.prompt)) {
          inputBox.value = record.kind === "image" ? record.prompt : record.userText;
          autoResize();
        }
      }).finally(function () {
        if (!loadPendingJobs().some(function (r) { return r.mode === currentMode; })) setBusy(false);
      });
    });
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) resumePendingJobs();
  });

  async function postChat(payload, retried, hooks, meta) {
    if (!payload.model) payload.model = loadChatModel();
    if (payload.mode === "hidden") payload.password = hiddenPassword;
    delete payload.stream;
    meta = meta || {};
    if (!meta.mode) meta.mode = payload.mode || currentMode;
    if (!meta.action) meta.action = payload.action || "chat";
    if (!meta.userText) {
      var msgs = payload.messages || [];
      meta.userText = payload.text || (msgs.length ? msgs[msgs.length - 1].content : "");
    }
    var result = await runJob("chat", payload, meta, hooks);
    return result.reply;
  }

  function switchMode(mode) {
    if (!MODES[mode]) return;
    currentMode = mode;
    if (PRO_MODES.indexOf(mode) !== -1) {
      saveLastPro(mode);
      composerMode = "chat";
    }
    saveMode(mode);
    saveComposerMode(composerMode);
    refreshUI();
    render();
  }

  async function sendMessage() {
    var text = inputBox.value.trim();
    if (!text || busy) return;
    // PHOTO mode: every prompt becomes a photo — from any tab, no guessing.
    // POSTER mode: every message becomes a Facebook ad poster.
    // VOICE mode: every message is spoken out loud — from any tab.
    // CHAT mode: Send always answers with text, never a photo or voice.
    if (composerMode === "photo") {
      generateImage(text);
      return;
    }
    if (composerMode === "poster") {
      generatePoster(text);
      return;
    }
    if (composerMode === "voice") {
      generateVoice(text);
      return;
    }
    inputBox.value = "";
    autoResize();
    addMessage("user", text);
    setBusy(true);
    showTyping();
    setTypingStatus("start");
    try {
      // "I wrote in" is Auto — detect the language of THIS message.
      var wroteIn = inputLanguage === "auto" ? detectInputLanguage(text) : inputLanguage;
      var reply = await postChat({
        mode: currentMode,
        language: language,
        inputLanguage: wroteIn,
        action: "chat",
        messages: histories[currentMode].map(function (m) {
          return { role: m.role, content: m.content };
        }),
      }, false, {
        onStatus: setTypingStatus,
        onToken: appendStreamToken,
        onReset: resetStreamBubble,
      }, { mode: currentMode, action: "chat", userText: text });
      hideTyping();
      removeStreamBubble();
      addMessage("assistant", reply);
      if (currentMode === "trading" && tradingVoiceReply) { tradingVoiceReply = false; speakTradingReply(reply); }
    } catch (err) {
      hideTyping();
      removeStreamBubble();
      // Keep the message in the box so it is not lost — tap Send again.
      inputBox.value = text;
      autoResize();
      var partialText = (err.partial || "").trim();
      if (partialText) {
        // Never lose a partial answer.
        addMessage("assistant", partialText + (currentMode === "hidden"
          ? "\n\n[উত্তর মাঝখানে থেমে গেছে — আবার পাঠালে পুরোটা আসবে]"
          : "\n\n[Answer majhkhane theme gaca — abar pathale purata asba]"));
      } else if (err.isTimeout) {
        addMessage("assistant", currentMode === "hidden"
          ? "সময় শেষ — মডেল অনেক ধীর ছিল, উত্তর আসেনি। আপনার লেখা আবার বাক্সে দেওয়া হয়েছে — আবার পাঠান।"
          : "Time sesh — model onek slow chilo, answer ase nai. Your message is back in the box — tap Send again.");
      } else {
        addMessage("assistant", currentMode === "hidden" ? "দুঃখিত, মডেল ব্যর্থ হয়েছে (" + friendlyClientError(err) + ")। আপনার লেখা আবার বাক্সে দেওয়া হয়েছে — আবার পাঠান।" : "Sorry, something went wrong: " + friendlyClientError(err) + " Your message is back in the box — tap Send again.");
      }
    }
    setBusy(false);
    inputBox.focus();
  }

  var tradingVoiceReply = false;
  function speakBanglaText(text, btn) {
    try {
      if (!window.speechSynthesis) { showToast("এই ব্রাউজারে ভয়েস চলবে না — Chrome ব্যবহার করুন"); return; }
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        if (btn) btn.textContent = "🔊 ভয়েসে শুনুন";
        return;
      }
      var clean = String(text).replace(/[#*_`>]/g, " ").replace(/\s+/g, " ").trim();
      var chunks = clean.match(/[^।.!?]+[।.!?]?/g) || [clean];
      var vs = window.speechSynthesis.getVoices() || [];
      var bn = vs.filter(function (v) { return /^bn/i.test(v.lang || ""); })[0];
      if (btn) btn.textContent = "⏹ থামান";
      chunks.forEach(function (chunk, i) {
        var u = new SpeechSynthesisUtterance(chunk.trim().slice(0, 900));
        u.lang = "bn-BD";
        if (bn) u.voice = bn;
        if (i === chunks.length - 1) u.onend = function () { if (btn) btn.textContent = "🔊 ভয়েসে শুনুন"; };
        window.speechSynthesis.speak(u);
      });
    } catch (e) { /* ignore */ }
  }
  function speakTradingReply(text) { speakBanglaText(text); }
  (function setupMic() {
    var micBtn = document.getElementById("micBtn");
    if (!micBtn) return;
    var listening = false;
    micBtn.addEventListener("click", async function () {
      if (listening) return;
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { addMessage("assistant", "Ei browser a voice kotha bola support kore na. Phone er Chrome browser a site ta khulo, tarpor mic button a tap koro. Likhleo hobe."); return; }
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach(function (t) { t.stop(); });
        }
      } catch (e) {
        addMessage("assistant", "Mic permission dao nai. Browser er address bar er lock icon a tap kore Microphone Allow koro, tarpor abar mic button a tap koro.");
        return;
      }
      var rec = new SR();
      rec.lang = "bn-BD";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      var finalText = "";
      rec.onstart = function () {
        listening = true;
        micBtn.classList.add("active");
        inputBox.placeholder = "Sunchi... Bangla bolo";
        inputBox.value = "";
      };
      rec.onresult = function (ev) {
        var interim = "";
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript;
          else interim += ev.results[i][0].transcript;
        }
        inputBox.value = finalText || interim;
        autoResize();
      };
      rec.onerror = function (ev) {
        listening = false;
        micBtn.classList.remove("active");
        var msg = "Voice sune nai. Abar mic button a tap kore bolo.";
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") msg = "Mic permission bondho aca. Browser settings a Microphone Allow koro, tarpor abar try koro.";
        else if (ev.error === "no-speech") msg = "Kono kotha sune nai. Mic button a tap kore jore Bangla bolo.";
        else if (ev.error === "network") msg = "Voice er jonno internet lagbe. Internet check kore abar try koro.";
        addMessage("assistant", msg);
      };
      rec.onend = function () {
        listening = false;
        micBtn.classList.remove("active");
        inputBox.placeholder = MODES[currentMode].placeholder;
        var t = (finalText || inputBox.value || "").trim();
        if (t) { inputBox.value = t; tradingVoiceReply = true; sendMessage(); }
      };
      try { rec.start(); } catch (e) { listening = false; micBtn.classList.remove("active"); addMessage("assistant", "Voice start hoi nai. Abar mic button a tap koro."); }
    });
  })();

  async function generateImage(prompt, model) {
    prompt = (prompt || inputBox.value.trim());
    if (!prompt) {
      addMessage("assistant", "Write your photo prompt in the box first, then tap Generate photo.");
      inputBox.focus();
      return;
    }
    if (busy) return;
    // A photo being edited wins over the reference face — the edit model
    // changes that photo and keeps its face. The Unreal model choice does
    // not apply while a source photo is set.
    var editImage = editPhoto || refPhoto;
    var isEdit = !!editPhoto;
    var useRef = !!editImage;
    model = useRef ? "reference" : (model || (imageModelSelect ? imageModelSelect.value : "auto"));
    // Auto resolves to the best model for this prompt before generating.
    // The dropdown is NOT overwritten with the resolved model — it keeps
    // showing the user's own choice ("Auto"). The photo's caption below
    // it says which model actually ran ("Made with Unreal Photo").
    // (Overwriting the dropdown was the old bug: after one Auto photo the
    // dropdown showed Unreal Photo, and every photo after that ran Unreal Photo
    // instead of Auto, until the page was reloaded.)
    if (!useRef && model === "auto") model = pickModelForPrompt(prompt);
    // Keep the saved preference: Auto stays Auto; a manual pick stays picked.
    if (!useRef && loadImageModel() !== "auto") saveImageModel(model);
    inputBox.value = "";
    autoResize();
    addMessage("user", "Photo: " + prompt);
    setBusy(true);
    // Live photo status + seconds (same bubble as chat): uploading ->
    // editing/generating -> waiting -> slow/fallback, so it never looks stuck.
    showTyping(statusLabel("photo-upload"));
    try {
      var data = await runJob("image",
        { prompt: prompt, model: model, image: editImage || undefined, edit: isEdit || undefined },
        { mode: currentMode, prompt: prompt, model: model, isEdit: isEdit, userText: prompt },
        { onStatus: setTypingStatus });
      hideTyping();
      addImageMessage(data.image, data.prompt || prompt, model);
      if (isEdit) setEditPhoto(data.image);
    } catch (err) {
      hideTyping();
      inputBox.value = prompt;
      autoResize();
      addMessage("assistant", "Photo failed: " + friendlyClientError(err) + " Your prompt is back in the box — tap Generate photo again.");
    }
    setBusy(false);
    inputBox.focus();
  }

  // fetch() with a hard timeout — the UI must never wait forever on a
  // stalled request (v4.7.1: a live Poster call hung with no error
  // because the client fetch had no timeout of its own). On timeout it
  // throws a plain-language error the caller shows in chat.
  async function fetchWithTimeout(url, options, timeoutMs, timeoutMessage) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs);
    try {
      var opts = options || {};
      opts.signal = controller.signal;
      return await fetch(url, opts);
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error(timeoutMessage || "The request took too long to respond.");
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  // Poster Agent (v4.8): free-form — the user talks to an agent in
  // Bangla, Hindi or English, and the agent plans the poster. The user
  // gives a photo/post and writes what they want; the agent understands
  // it, builds the poster, and follow-ups change only what is asked.
  // No structured fields to fill — the agent does the work. The canvas
  // drawing is unchanged (v4.7 — exact text).
  async function generatePoster(text) {
    text = (text || inputBox.value.trim());
    if (!text) {
      addMessage("assistant", "Tell me what you want on the poster — in Bangla or English. You can attach a photo first and I'll use it as the background.");
      inputBox.focus();
      return;
    }
    if (busy) return;
    // A photo being edited wins over the reference face — it becomes
    // the poster background, used as-is.
    var baseImage = editPhoto || refPhoto;
    var isEdit = !!editPhoto;
    // Follow-up: the latest poster (if any) goes along so the agent
    // changes only what this message asks for.
    var lastPoster = null;
    for (var i = histories[currentMode].length - 1; i >= 0; i--) {
      if (histories[currentMode][i].poster) { lastPoster = histories[currentMode][i]; break; }
    }
    var prev = lastPoster ? {
      headline: lastPoster.poster.fields.headline,
      list: lastPoster.poster.fields.list,
      cta: lastPoster.poster.fields.cta,
      bottom: lastPoster.poster.fields.bottom,
      style: lastPoster.poster.style
    } : null;
    inputBox.value = "";
    autoResize();
    addMessage("user", "Poster: " + text);
    setBusy(true);
    showTyping("Working on your poster...");
    try {
      // v4.7.1: 200s client cap — above the server's worst case
      // (~180s: 60s agent + 120s image), so a stalled connection can
      // never leave the UI stuck busy with no message.
      var res = await fetchWithTimeout("/api/poster-agent", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ text: text, image: baseImage || undefined, prev: prev || undefined }),
      }, 200000, "The poster service took too long to respond.");
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
      // A 200 with no usable fields (bad JSON, truncated body) must fail
      // LOUDLY here — passing it on would throw inside the render and
      // the error bubble would swallow itself (v4.7.2).
      if (!data.fields || typeof data.fields !== "object" || Array.isArray(data.fields)) {
        throw new Error("The poster service returned an unexpected reply. Your text is safe — tap Send again.");
      }
      hideTyping();
      // The agent replies in the user's own language — show it, then
      // the poster. A follow-up updates the latest poster in place so
      // the chat does not fill with duplicate posters.
      if (data.reply) addMessage("assistant", data.reply);
      if (data.needText) {
        // Nothing to draw yet — the agent asked the user a question.
      } else if (prev && lastPoster) {
        updatePosterMessage(lastPoster, data.fields, data.background, data.backgroundSource, data.style || "alert");
      } else {
        addPosterMessage(data.fields, data.background, text, data.backgroundSource, data.style || "alert");
      }
      // The poster now has its own editor — the edit source is done.
      if (isEdit) setEditPhoto(null);
    } catch (err) {
      // Every step guarded: showing the error must never itself throw
      // and strand the UI busy — that is the v4.7.1 live bug.
      try { hideTyping(); } catch (e) {}
      try {
        inputBox.value = text;
        autoResize();
      } catch (e) {}
      var shown = false;
      try {
        addMessage("assistant", "Poster failed: " + err.message + " Your text is back in the box — tap Send again.");
        shown = true;
      } catch (e) {}
      if (!shown) {
        // Last resort: if even the error bubble cannot render, put the
        // error straight into the chat — there is no path that silently
        // restores the text with no message (v4.7.2).
        try {
          var ed = document.createElement("div");
          ed.className = "msg ai";
          ed.textContent = "Poster failed: " + err.message + " Your text is back in the box — tap Send again.";
          chatBox.appendChild(ed);
          chatBox.scrollTop = chatBox.scrollHeight;
        } catch (e2) {}
      }
    } finally {
      // The UI ALWAYS recovers: Send re-enabled, input focused.
      setBusy(false);
      try { inputBox.focus(); } catch (e) {}
    }
  }

  function addPosterMessage(fields, background, prompt, backgroundSource, style) {
    // Coerce the fields into the exact shape the editor and the canvas
    // expect — a malformed reply must never reach the render and throw
    // there (v4.7.2).
    fields = (fields && typeof fields === "object" && !Array.isArray(fields)) ? fields : {};
    var safeFields = {
      headline: typeof fields.headline === "string" ? fields.headline : "",
      list: Array.isArray(fields.list) ? fields.list.filter(function (s) { return typeof s === "string"; }) : [],
      cta: typeof fields.cta === "string" ? fields.cta : "",
      bottom: typeof fields.bottom === "string" ? fields.bottom : "",
    };
    histories[currentMode].push({
      role: "assistant",
      content: "[Poster]",
      poster: { fields: safeFields, background: background || null, backgroundSource: backgroundSource || "flux", style: style || "alert" },
      prompt: prompt || "",
      kind: "poster",
    });
    saveHistory(currentMode);
    render();
  }

  // A follow-up in Poster mode updates the latest poster in place —
  // the agent changes only what was asked for, and the chat does not
  // fill with duplicate posters (v4.8).
  function updatePosterMessage(m, fields, background, backgroundSource, style) {
    fields = (fields && typeof fields === "object" && !Array.isArray(fields)) ? fields : {};
    m.poster.fields = {
      headline: typeof fields.headline === "string" ? fields.headline : "",
      list: Array.isArray(fields.list) ? fields.list.filter(function (s) { return typeof s === "string"; }) : [],
      cta: typeof fields.cta === "string" ? fields.cta : "",
      bottom: typeof fields.bottom === "string" ? fields.bottom : "",
    };
    if (background !== undefined) m.poster.background = background;
    m.poster.backgroundSource = backgroundSource || m.poster.backgroundSource || "gradient";
    if (style) m.poster.style = style;
    m._bgImg = null; // the background may have changed — reload it
    saveHistory(currentMode);
    render();
    // The poster is not the last message anymore (the follow-up and the
    // agent's reply are) — bring it into view so the user sees the
    // change instead of only the editor below.
    try {
      if (chatBox.querySelectorAll) {
        var canvases = chatBox.querySelectorAll(".poster-canvas");
        var last = canvases[canvases.length - 1];
        if (last && last.scrollIntoView) last.scrollIntoView({ block: "center" });
      }
    } catch (e) {}
  }

  // Copy a canvas poster (PNG) to the clipboard.
  async function copyCanvasPhoto(canvas) {
    try {
      var blob = await new Promise(function (res) {
        canvas.toBlob(function (b) { res(b); }, "image/png");
      });
      if (!blob) throw new Error("no image");
      var item = {};
      item["image/png"] = blob;
      await navigator.clipboard.write([new ClipboardItem(item)]);
      showToast("Poster copied — now paste it anywhere");
    } catch (e) {
      showToast("Copy did not work in this browser — use Download instead");
    }
  }

  // Poster fields joined back into plain text — for the Title button,
  // which writes a caption from what the poster says.
  function posterTextForTitle(p) {
    var parts = [];
    if (p.fields.headline) parts.push(p.fields.headline);
    (p.fields.list || []).forEach(function (s) { parts.push(s); });
    if (p.fields.cta) parts.push(p.fields.cta);
    if (p.fields.bottom) parts.push(p.fields.bottom);
    return parts.join("\n");
  }

  // Translate a poster's text to Hindi (Devanagari) or English, via the
  // server — the chat model translates text exactly, and the Canvas
  // draws the result exactly.
  async function translatePoster(m, target, btn) {
    if (busy) return;
    var oldText = btn.textContent;
    btn.textContent = "Translating...";
    btn.disabled = true;
    try {
      var res = await fetch("/api/translate-poster", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ fields: m.poster.fields, target: target }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
      m.poster.fields = data.fields;
      render();
      showToast(target === "hi" ? "Translated to Hindi" : "Translated to English");
    } catch (err) {
      btn.textContent = oldText;
      btn.disabled = false;
      addMessage("assistant", "Translation failed: " + err.message + " Tap again to retry.");
    }
  }

  // New background for a poster — same text, fresh FLUX background.
  // The edited text fields are kept; only the photo changes.
  async function regeneratePosterBackground(m) {
    if (busy) return;
    setBusy(true);
    showTyping("Making a new background...");
    try {
      var res = await fetchWithTimeout("/api/poster", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ text: m.prompt }),
      }, 200000, "The poster service took too long to respond.");
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
      photoTimers.forEach(clearTimeout);
      hideTyping();
      m.poster.background = data.background;
      m.poster.backgroundSource = data.backgroundSource || "flux";
      m._bgImg = null;
      render();
      showToast(data.backgroundSource === "gradient" ? "Photo service was slow — gradient background used" : "New background ready");
    } catch (err) {
      try { hideTyping(); } catch (e) {}
      try {
        addMessage("assistant", "Background failed: " + err.message + " Tap New background again to retry.");
      } catch (e) {}
    } finally {
      setBusy(false);
    }
  }

  // Render one Ultra poster message: a live canvas preview + an editor
  // (headline / list / CTA / bottom line, style presets, Hindi/English
  // translate) + Download / Copy / New background / Title. Every field
  // edit redraws the canvas instantly — free, no API calls.
  function renderPosterMessage(m, div) {
    var p = m.poster;
    var canvas = document.createElement("canvas");
    canvas.className = "poster-canvas";
    canvas.width = 1080;
    canvas.height = 1080;
    div.appendChild(canvas);
    var cap = document.createElement("span");
    cap.className = "img-model";
    // v4.7.1: say so when the background is a gradient fallback, so the
    // user knows why there is no photo — and that New background retries it.
    cap.textContent = "Made with Poster (Ultra) — text is exact. Tell me what to change, or edit it below" +
      (p.backgroundSource === "gradient" ? " (gradient background — the photo service was slow; tap New background to retry)" : "");
    div.appendChild(cap);

    // Draw status: the canvas must never sit blank white with no word
    // (v4.8 — on the user's laptop the preview came up empty while the
    // editor below it rendered fine). The status shows until the first
    // successful draw, then disappears.
    var drawStatus = document.createElement("div");
    drawStatus.className = "poster-draw-status";
    drawStatus.textContent = "Drawing poster...";
    div.appendChild(drawStatus);

    var bgImg = m._bgImg || null;
    var drawn = false;
    var retryBtn = null;
    function showDrawError(msg) {
      drawStatus.textContent = msg;
      if (!drawStatus.parentNode) { try { div.insertBefore(drawStatus, cap); } catch (e) {} }
      if (retryBtn) retryBtn.style.display = "";
    }
    function draw() {
      if (!window.PosterUltra) return false;
      try {
        window.PosterUltra.drawPoster(canvas, bgImg, p.fields, p.style);
        drawn = true;
        if (drawStatus.parentNode) drawStatus.parentNode.removeChild(drawStatus);
        if (retryBtn) retryBtn.style.display = "none";
        return true;
      } catch (e) {
        // A canvas failure must never kill the poster editor — the text
        // fields below are the point, and the canvas retries on the
        // next edit (v4.7.2).
        if (window.console && window.console.error) window.console.error("Poster draw failed:", e);
        showDrawError("Preview could not draw — the editor below still works, and Download will retry.");
        return false;
      }
    }
    function ensurePosterLib() {
      if (window.PosterUltra) return true;
      // poster.js failed to load (stale cache / hiccup) — load it now
      // and retry the draw instead of leaving a blank canvas (v4.8).
      try {
        var s = document.createElement("script");
        s.src = "poster.js?v=4.8.0";
        s.onload = function () { draw(); };
        s.onerror = function () {
          showDrawError("Poster preview could not load — tap Retry preview. The editor below still works.");
        };
        document.head.appendChild(s);
      } catch (e) {
        showDrawError("Poster preview could not load — tap Retry preview. The editor below still works.");
      }
      return false;
    }
    function loadBg() {
      // Draw immediately (gradient + text) so the canvas is never
      // blank white while the photo loads — then redraw with the photo.
      draw();
      if (!p.background) return;
      if (bgImg && bgImg.src === p.background) { draw(); return; }
      var img = new Image();
      img.onload = function () { m._bgImg = img; bgImg = img; draw(); };
      img.onerror = function () { bgImg = null; draw(); };
      img.src = p.background;
    }
    if (window.PosterUltra) {
      window.PosterUltra.ensurePosterFonts().then(function () { draw(); });
    } else {
      ensurePosterLib();
      // If the library still has not arrived, say so instead of
      // leaving "Drawing poster..." up forever.
      setTimeout(function () {
        if (!drawn && !window.PosterUltra) {
          showDrawError("Poster preview could not load — tap Retry preview. The editor below still works.");
        }
      }, 3000);
    }
    loadBg();

    var ed = document.createElement("div");
    ed.className = "poster-editor";
    function field(labelText, value, multiline, onInput) {
      var lab = document.createElement("label");
      lab.textContent = labelText;
      ed.appendChild(lab);
      var input = multiline ? document.createElement("textarea") : document.createElement("input");
      // Never set .type on a textarea: HTMLTextAreaElement.type is
      // getter-only, and assigning it throws in strict mode — that one
      // line silently killed every poster render (v4.7.2). Single-line
      // fields are <input> and take a type; textareas never need one.
      if (!multiline) input.type = "text";
      input.value = value || "";
      if (multiline) input.rows = 4;
      input.addEventListener("input", function () { onInput(input.value); draw(); });
      ed.appendChild(input);
      return input;
    }
    field("Headline", p.fields.headline, false, function (v) { p.fields.headline = v; });
    field("List — one point per line", (p.fields.list || []).join("\n"), true, function (v) {
      p.fields.list = v.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    });
    field("Call to action", p.fields.cta, false, function (v) { p.fields.cta = v; });
    field("Bottom line", p.fields.bottom, false, function (v) { p.fields.bottom = v; });

    var styleRow = document.createElement("div");
    styleRow.className = "poster-row";
    [["alert", "Alert"], ["sale", "Sale"], ["clean", "Clean"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.className = "poster-mini-btn" + (p.style === pair[0] ? " active" : "");
      b.type = "button";
      b.textContent = pair[1];
      b.addEventListener("click", function () {
        p.style = pair[0];
        styleRow.querySelectorAll(".poster-mini-btn").forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active");
        draw();
      });
      styleRow.appendChild(b);
    });
    ed.appendChild(styleRow);

    var langRow = document.createElement("div");
    langRow.className = "poster-row";
    [["hi", "हिन्दी में — Translate to Hindi"], ["en", "English — Translate to English"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.className = "poster-mini-btn";
      b.type = "button";
      b.textContent = pair[1];
      b.addEventListener("click", function () { translatePoster(m, pair[0], b); });
      langRow.appendChild(b);
    });
    ed.appendChild(langRow);
    // v4.8: the agent is the main way to change a poster — the manual
    // fields are a fallback, hidden until asked for. The user does not
    // want to fill a form.
    var editToggle = document.createElement("button");
    editToggle.className = "img-edit poster-edit-toggle";
    editToggle.type = "button";
    editToggle.textContent = "Edit text manually";
    editToggle.addEventListener("click", function () {
      var hidden = ed.classList.toggle("hidden");
      editToggle.textContent = hidden ? "Edit text manually" : "Hide editor";
    });
    ed.classList.add("hidden");
    div.appendChild(editToggle);
    div.appendChild(ed);

    var dl = document.createElement("a");
    dl.className = "img-download";
    dl.href = "#";
    dl.textContent = "Download poster";
    dl.addEventListener("click", function (e) {
      e.preventDefault();
      canvas.toBlob(function (blob) {
        if (!blob) { showToast("Download did not work — try again"); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "un-chat-poster.png";
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      }, "image/png");
    });
    div.appendChild(dl);
    var cb = document.createElement("button");
    cb.className = "img-edit";
    cb.type = "button";
    cb.textContent = "Copy photo";
    cb.addEventListener("click", function () { copyCanvasPhoto(canvas); });
    div.appendChild(cb);
    var nb = document.createElement("button");
    nb.className = "img-edit";
    nb.type = "button";
    nb.textContent = "New background";
    nb.addEventListener("click", function () { regeneratePosterBackground(m); });
    div.appendChild(nb);
    var tb = document.createElement("button");
    tb.className = "img-edit";
    tb.type = "button";
    tb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg><span>Title</span>';
    tb.addEventListener("click", function () { generateTitle(posterTextForTitle(p), "poster"); });
    div.appendChild(tb);
    var rb = document.createElement("button");
    rb.className = "img-edit";
    rb.type = "button";
    rb.textContent = "Retry preview";
    rb.style.display = "none";
    rb.addEventListener("click", function () {
      rb.style.display = "none";
      drawStatus.textContent = "Drawing poster...";
      if (!drawStatus.parentNode) { try { div.insertBefore(drawStatus, cap); } catch (e) {} }
      drawn = false;
      ensurePosterLib();
      loadBg();
    });
    retryBtn = rb;
    div.appendChild(rb);
  }

  // Title (v4.6): one short, catchy caption for a generated photo or
  // poster, written for a Facebook post/ad. The model is text-only, so
  // it works from the photo's generation prompt (and the poster text) —
  // the image itself is never sent. The caption comes back as a normal
  // assistant message, with the usual Copy button.
  async function generateTitle(prompt, kind) {
    prompt = (prompt || "").trim();
    if (!prompt || busy) return;
    setBusy(true);
    showTyping("Writing a title...");
    try {
      var res = await fetch("/api/title", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ prompt: prompt, kind: kind || "photo", model: loadChatModel() }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
      photoTimers.forEach(clearTimeout);
      hideTyping();
      addMessage("assistant", data.title);
    } catch (err) {
      hideTyping();
      addMessage("assistant", "Title failed: " + err.message + " Tap Title again to retry.");
    }
    setBusy(false);
    inputBox.focus();
  }

  function addAudioMessage(audioUrl, text, voice) {
    histories[currentMode].push({
      role: "assistant",
      content: "[Voice: " + text + "]",
      audio: audioUrl,
      prompt: text,
      voice: voice,
    });
    saveHistory(currentMode);
    render();
  }

  // Refresh a voice: speak the same text again, in the voice picked right
  // now — change the voice picker first, then hit Refresh on the message
  // to hear the same text in the new voice.
  function refreshVoice(text) {
    generateVoice(text);
  }

  // Real voice: type the text, tap Send in the Voice tab — the AudioDojo TTS
  // chute (Kokoro-82M) speaks it in the picked voice. The audio is NOT
  // saved to localStorage (a WAV is ~1 MB) — only a text note is kept.
  async function generateVoice(textArg) {
    var text = textArg ? textArg.trim() : inputBox.value.trim();
    if (!text) {
      inputBox.focus();
      return;
    }
    if (busy) return;
    var voice = loadVoice();
    var refAudio = null;
    if (voice === "myvoice") {
      // Clone from his own recorded voice — without a sample there is
      // nothing to clone from, so ask him to record first.
      refAudio = loadMyVoice();
      if (!refAudio) {
        showToast("Record your voice first — tap 'Record my voice'");
        inputBox.focus();
        return;
      }
    }
    inputBox.value = "";
    autoResize();
    addMessage("user", "Voice: " + text);
    setBusy(true);
    showTyping("Generating voice with " + (VOICES[voice] || voice) + "...");
    try {
      var res = await fetch("/api/voice", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ text: text, voice: voice, refAudio: refAudio || undefined }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
      photoTimers.forEach(clearTimeout);
      hideTyping();
      addAudioMessage(data.audio, text, data.voice || voice);
    } catch (err) {
      hideTyping();
      inputBox.value = text;
      autoResize();
      addMessage("assistant", "Voice failed: " + err.message + " Your text is back in the box — tap Send again.");
    }
    setBusy(false);
    inputBox.focus();
  }

  async function improveDraft() {
    var text = inputBox.value.trim();
    if (!text || busy) {
      inputBox.focus();
      return;
    }
    setBusy(true);
    improveBtn.textContent = "Improving...";
    showTyping();
    setTypingStatus("start");
    try {
      var wroteIn = inputLanguage === "auto" ? detectInputLanguage(text) : inputLanguage;
      var improved = await postChat({
        mode: currentMode,
        language: language,
        inputLanguage: wroteIn,
        action: "improve",
        text: text,
      }, false, { onStatus: setTypingStatus }, { mode: currentMode, action: "improve", userText: text });
      hideTyping();
      inputBox.value = improved;
      autoResize();
      inputBox.focus();
    } catch (err) {
      hideTyping();
      alert("Improve failed: " + err.message);
    }
    improveBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2L12 3z"/><path d="M19 15l.9 2.6L22.5 18l-2.6.9L19 21.5l-.9-2.6-2.6-.9 2.6-.9L19 15z"/></svg><span>Improve</span>';
    setBusy(false);
  }

  async function translateLast(targetLang) {
    if (busy) return;
    var msgs = histories[currentMode];
    var last = null;
    for (var i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === "assistant") { last = msgs[i]; break; }
    }
    if (!last) return;
    setBusy(true);
    showTyping();
    try {
      var translated = await postChat({
        mode: currentMode,
        language: language,
        action: "translate",
        text: last.content,
        targetLanguage: targetLang,
      }, false, { onStatus: setTypingStatus }, { mode: currentMode, action: "translate", tag: "Translated to " + LANG_NAMES[targetLang] });
      hideTyping();
      addMessage("assistant", translated, "Translated to " + LANG_NAMES[targetLang]);
    } catch (err) {
      hideTyping();
      addMessage("assistant", "Translation failed: " + err.message);
    }
    setBusy(false);
  }

  function autoResize() {
    inputBox.style.height = "auto";
    inputBox.style.height = Math.min(inputBox.scrollHeight, 140) + "px";
  }

  // Events — groups first, then the persona inside Professional, then the
  // Chat/Photo choice inside Normal. Each control lives in one group only.
  document.querySelectorAll("[data-group]").forEach(function (b) {
    b.addEventListener("click", function () { switchGroup(b.dataset.group); inputBox.focus(); });
  });
  document.querySelectorAll(".sub-btn").forEach(function (b) {
    b.addEventListener("click", function () { switchMode(b.dataset.mode); inputBox.focus(); });
  });
  if (chatModeBtn) chatModeBtn.addEventListener("click", function () { setComposerMode("chat"); inputBox.focus(); });
  if (photoModeBtn) photoModeBtn.addEventListener("click", function () { setComposerMode("photo"); inputBox.focus(); });
  if (posterModeBtn) posterModeBtn.addEventListener("click", function () { setComposerMode("poster"); inputBox.focus(); });
  // Normal mode shortcut: tap "Scam Analysis" and a ready case form opens
  // right here in Normal mode — fill in the blanks and send.
  if (scamChip) {
    scamChip.addEventListener("click", function () {
      inputBox.value = "Scam case:\nNumber: \nUPI ID: \nWebsite/link: \nAmount lost: \nDate: \nWhat happened: ";
      autoResize();
      inputBox.focus();
    });
  }
  // Normal mode: tap "Generate photo" to turn the typed prompt into a photo.
  if (imageBtn) {
    imageBtn.addEventListener("click", function () { generateImage(); });
  }
  // Reference photo: upload one photo (your face) — every photo after that
  // keeps the same face. Tap the thumbnail's × to remove it.
  if (refPhotoBtn && refPhotoInput) {
    refPhotoBtn.addEventListener("click", function () { refPhotoInput.click(); });
    refPhotoInput.addEventListener("change", function () {
      var file = refPhotoInput.files && refPhotoInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        downscalePhoto(reader.result, function (small) { if (small) saveRefPhoto(small); });
      };
      reader.readAsDataURL(file);
      refPhotoInput.value = "";
    });
  }
  if (refPhotoRemove) {
    refPhotoRemove.addEventListener("click", function () { saveRefPhoto(null); });
  }
  // Stop editing the current photo — falls back to the reference face (if
  // one is set) or to a fresh photo.
  if (editPhotoRemove) {
    editPhotoRemove.addEventListener("click", function () { setEditPhoto(null); });
  }
  // Paste a copied photo anywhere on the page — it becomes the reference
  // photo. Text pastes are left alone.
  document.addEventListener("paste", handlePaste);
  // The photo model he picks stays picked — restore it on load, save on change.
  if (imageModelSelect) {
    imageModelSelect.value = loadImageModel();
    imageModelSelect.addEventListener("change", function () {
      saveImageModel(imageModelSelect.value);
    });
  }
  if (chatModelSelect) {
    chatModelSelect.value = loadChatModel();
    chatModelSelect.addEventListener("change", function () {
      saveChatModel(chatModelSelect.value);
    });
  }
  if (voiceSelect) {
    voiceSelect.value = loadVoice();
    voiceSelect.addEventListener("change", function () {
      saveVoice(voiceSelect.value);
    });
  }
  // "My voice": record it, or upload a short clip instead — either way it
  // becomes a voice in the picker, and everything works the same as the
  // built-in voices (Send, Download voice, Refresh voice).
  if (recordVoiceBtn) recordVoiceBtn.addEventListener("click", function () { startMyVoiceRecording(); });
  if (uploadVoiceBtn && myVoiceInput) {
    uploadVoiceBtn.addEventListener("click", function () { myVoiceInput.click(); });
    myVoiceInput.addEventListener("change", function () {
      var file = myVoiceInput.files && myVoiceInput.files[0];
      if (!file) return;
      processVoiceSample(file, function (dataUrl) {
        if (dataUrl) {
          saveMyVoice(dataUrl);
          voiceSelect.value = "myvoice";
          saveVoice("myvoice");
          showToast("My voice saved — type the text and Send to hear it in your voice");
        }
      });
      myVoiceInput.value = "";
    });
  }
  if (myVoiceRemove) {
    myVoiceRemove.addEventListener("click", function () {
      saveMyVoice(null);
      if (voiceSelect.value === "myvoice") { voiceSelect.value = "af_heart"; saveVoice("af_heart"); }
      showToast("My voice removed");
    });
  }
  sendBtn.addEventListener("click", sendMessage);
  improveBtn.addEventListener("click", improveDraft);
  // "I wrote in" is Auto by default — the app detects the language itself.
  if (inputLangSelect) {
    inputLangSelect.value = "auto";
    inputLangSelect.addEventListener("change", function () { inputLanguage = inputLangSelect.value; });
  }
  langSelect.addEventListener("change", function () { language = langSelect.value; });
  clearBtn.addEventListener("click", function () {
    if (confirm("Clear this chat?")) {
      histories[currentMode] = [];
      saveHistory(currentMode);
      render();
    }
  });
  translateRow.querySelectorAll("button[data-lang]").forEach(function (b) {
    b.addEventListener("click", function () { translateLast(b.dataset.lang); });
  });
  inputBox.addEventListener("input", autoResize);
  inputBox.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      // Poster text is multi-line by nature (headline, list, contact):
      // Enter adds a new line there and Send makes the poster. In every
      // other mode Enter sends, as before (v4.7.2).
      if (composerMode === "poster") return;
      e.preventDefault();
      sendMessage();
    }
  });

  // Restore where he was: group + persona + composer. Migration from the
  // old layout: a saved "voice" composer opens the Voice group, a saved
  // "photo" opens Normal + Photo, a saved "poster" opens Normal + Poster.
  var savedMode = loadMode();
  var savedComposer = loadComposerMode();
  if (savedMode === "voice" || savedComposer === "voice") {
    currentMode = "voice";
    composerMode = "voice";
  } else if (savedComposer === "photo" || savedComposer === "poster") {
    currentMode = "normal";
    composerMode = savedComposer;
  } else if (savedMode === "hidden") {
    currentMode = "hidden";
    composerMode = "chat";
  } else if (savedMode === "trading") {
    currentMode = "trading";
    composerMode = "chat";
  } else if (PRO_MODES.indexOf(savedMode) !== -1) {
    currentMode = savedMode;
    composerMode = "chat";
  } else {
    currentMode = "normal";
    composerMode = "chat";
  }
  saveMode(currentMode);
  saveComposerMode(composerMode);
  refreshUI();
  updateRefPhotoUI();
  render();

  // --- Site-wide password gate ---
  var siteGate = document.getElementById("siteGate");
  var siteGateInput = document.getElementById("siteGateInput");
  var siteGateBtn = document.getElementById("siteGateBtn");
  var siteGateError = document.getElementById("siteGateError");
  function showSiteGate() {
    if (siteGate) siteGate.classList.remove("hidden");
    if (siteGateInput) setTimeout(function () { siteGateInput.focus(); }, 50);
  }
  function hideSiteGate() {
    if (siteGate) siteGate.classList.add("hidden");
  }
  async function checkSitePassword(candidate) {
    var res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: candidate }),
    });
    return res.ok;
  }
  async function submitSiteGate() {
    var entered = siteGateInput ? siteGateInput.value : "";
    if (!entered) { if (siteGateError) siteGateError.textContent = "Password dow"; return; }
    if (siteGateBtn) siteGateBtn.disabled = true;
    if (siteGateError) siteGateError.textContent = "";
    try {
      if (await checkSitePassword(entered)) {
        sitePassword = entered;
        hiddenPassword = entered;
        try { sessionStorage.setItem(SITE_PASSWORD_KEY, entered); } catch (e) { /* ignore */ }
        if (siteGateInput) siteGateInput.value = "";
        hideSiteGate();
        refreshUI();
        render();
        resumePendingJobs();
        inputBox.focus();
      } else {
        if (siteGateError) siteGateError.textContent = "Vul password";
        if (siteGateInput) { siteGateInput.value = ""; siteGateInput.focus(); }
      }
    } catch (e) {
      if (siteGateError) siteGateError.textContent = "Server a problem, abr try koro";
    }
    if (siteGateBtn) siteGateBtn.disabled = false;
  }
  if (siteGateBtn) siteGateBtn.addEventListener("click", submitSiteGate);
  if (siteGateInput) siteGateInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); submitSiteGate(); }
  });
  // On load: a password saved for this session is re-checked with the
  // server; only then does the gate open. Otherwise it stays up.
  if (sitePassword) {
    checkSitePassword(sitePassword).then(function (ok) {
      if (ok) { hiddenPassword = sitePassword; hideSiteGate(); resumePendingJobs(); }
      else {
        sitePassword = ""; hiddenPassword = "";
        try { sessionStorage.removeItem(SITE_PASSWORD_KEY); } catch (e) { /* ignore */ }
        showSiteGate();
      }
    }).catch(function () { showSiteGate(); });
  } else {
    showSiteGate();
  }
})();
