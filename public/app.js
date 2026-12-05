// UN Chat — frontend. No login. API key stays on the server; the browser
// only talks to this app's own /api/chat endpoint.
//
// Professional modes (Lawyer / IT Officer / Wedom Care): the user IS the
// professional. They write a draft in their own language ("I wrote in") and
// get a professional reply in the language they choose ("Answer in") — only
// a light professional touch (about 5%), 95% their own words same-to-same,
// every point kept, reply always finished. Normal mode is free chat on any
// topic, plus scam analysis and photo generation.
(function () {
  "use strict";

  var MODES = {
    lawyer: { name: "Cyber Lawyer", subtitle: "Write your draft — get a short professional reply", placeholder: "Write your message in your language...", hint: "Write your draft in your language. You will get a short professional reply in the language you choose — only as much as needed, nothing extra." },
    officer: { name: "IT Officer", subtitle: "Write your draft — get a short professional reply", placeholder: "Write your message in your language...", hint: "Write your draft in your language. You will get a short professional reply in the language you choose — only as much as needed, nothing extra." },
    care: { name: "Wedom Care", subtitle: "Write your draft — get a short professional reply", placeholder: "Write your message in your language...", hint: "Write your draft in your language. You will get a short professional reply in the language you choose — only as much as needed, nothing extra." },
    normal: { name: "Normal", subtitle: "Ask anything — or generate a photo", placeholder: "Ask anything, or write a photo prompt...", hint: "You are chatting with the Normal expert. Type a message below to start — or type a photo prompt and tap Generate photo." },
  };
  var PRO_MODES = ["lawyer", "officer", "care"];
  var LANG_NAMES = { en: "English", hi: "Hindi", bn: "Bangla" };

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
  var imageBtn = document.getElementById("imageBtn");
  var translateRow = document.getElementById("translateRow");

  var currentMode = "lawyer";
  var language = "en";
  var inputLanguage = "bn";
  var busy = false;
  var histories = loadHistories();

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
        if (m.image) return { role: m.role, content: "[Photo: " + (m.prompt || "") + "]", tag: m.tag || null };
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
      return;
    }
    msgs.forEach(function (m) {
      var div = document.createElement("div");
      div.className = "msg " + (m.role === "user" ? "user" : "ai");
      if (m.image) {
        var img = document.createElement("img");
        img.src = m.image;
        img.alt = m.prompt || "Generated photo";
        div.appendChild(img);
        var dl = document.createElement("a");
        dl.className = "img-download";
        dl.href = m.image;
        dl.download = "un-chat-photo.jpg";
        dl.textContent = "Download photo";
        div.appendChild(dl);
        chatBox.appendChild(div);
        return;
      }
      var html = "";
      if (m.tag) html += '<span class="tag">' + escapeHtml(m.tag) + "</span>";
      html += escapeHtml(m.content);
      div.innerHTML = html;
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
    });
    chatBox.scrollTop = chatBox.scrollHeight;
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

  function addMessage(role, content, tag) {
    histories[currentMode].push({ role: role, content: content, tag: tag || null });
    saveHistory(currentMode);
    render();
  }

  function addImageMessage(dataUrl, prompt) {
    histories[currentMode].push({ role: "assistant", content: "[Photo]", image: dataUrl, prompt: prompt || "" });
    saveHistory(currentMode);
    render();
  }

  function setBusy(on) {
    busy = on;
    sendBtn.disabled = on;
    improveBtn.disabled = on;
    if (imageBtn) imageBtn.disabled = on;
    translateRow.querySelectorAll("button").forEach(function (b) { b.disabled = on; });
  }

  function showTyping(text) {
    var div = document.createElement("div");
    div.className = "msg ai typing";
    div.id = "typingBubble";
    div.textContent = text || "Thinking...";
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  function hideTyping() {
    var t = document.getElementById("typingBubble");
    if (t) t.remove();
  }

  async function postChat(payload, retried) {
    try {
      var res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
      return data.reply;
    } catch (err) {
      // One automatic retry: a single failed request (sleepy server, brief
      // API hiccup) should not look like the chat stopped working.
      if (!retried) {
        await new Promise(function (resolve) { setTimeout(resolve, 1500); });
        return postChat(payload, true);
      }
      throw err;
    }
  }

  function switchMode(mode) {
    if (!MODES[mode]) return;
    currentMode = mode;
    document.querySelectorAll(".mode-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.mode === mode);
    });
    subtitle.textContent = MODES[mode].subtitle;
    inputBox.placeholder = MODES[mode].placeholder;
    inputLangWrap.style.display = PRO_MODES.indexOf(mode) !== -1 ? "" : "none";
    if (quickActions) quickActions.style.display = mode === "normal" ? "" : "none";
    render();
  }

  async function sendMessage() {
    var text = inputBox.value.trim();
    if (!text || busy) return;
    inputBox.value = "";
    autoResize();
    addMessage("user", text);
    setBusy(true);
    showTyping();
    try {
      var reply = await postChat({
        mode: currentMode,
        language: language,
        inputLanguage: inputLanguage,
        action: "chat",
        messages: histories[currentMode].map(function (m) {
          return { role: m.role, content: m.content };
        }),
      });
      hideTyping();
      addMessage("assistant", reply);
    } catch (err) {
      hideTyping();
      // Keep the message in the box so it is not lost — tap Send again.
      inputBox.value = text;
      autoResize();
      addMessage("assistant", "Sorry, something went wrong: " + err.message + " Your message is back in the box — tap Send again.");
    }
    setBusy(false);
    inputBox.focus();
  }

  async function generateImage() {
    var prompt = inputBox.value.trim();
    if (!prompt) {
      addMessage("assistant", "Write your photo prompt in the box first, then tap Generate photo.");
      inputBox.focus();
      return;
    }
    if (busy) return;
    var model = imageModelSelect ? imageModelSelect.value : "flux";
    inputBox.value = "";
    autoResize();
    addMessage("user", "Photo: " + prompt);
    setBusy(true);
    showTyping("Generating photo...");
    try {
      var res = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt, model: model }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || ("Request failed (" + res.status + ")"));
      hideTyping();
      addImageMessage(data.image, prompt);
    } catch (err) {
      hideTyping();
      inputBox.value = prompt;
      autoResize();
      addMessage("assistant", "Photo failed: " + err.message + " Your prompt is back in the box — tap Generate photo again.");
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
    try {
      var improved = await postChat({
        mode: currentMode,
        language: language,
        action: "improve",
        text: text,
      });
      inputBox.value = improved;
      autoResize();
      inputBox.focus();
    } catch (err) {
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
      });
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

  // Events
  document.querySelectorAll(".mode-btn").forEach(function (b) {
    b.addEventListener("click", function () { switchMode(b.dataset.mode); });
  });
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
    imageBtn.addEventListener("click", generateImage);
  }
  sendBtn.addEventListener("click", sendMessage);
  improveBtn.addEventListener("click", improveDraft);
  langSelect.addEventListener("change", function () { language = langSelect.value; });
  inputLangSelect.addEventListener("change", function () { inputLanguage = inputLangSelect.value; });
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
      e.preventDefault();
      sendMessage();
    }
  });

  switchMode(currentMode);
})();
