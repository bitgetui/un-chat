// PosterUltra (v4.7) — the poster text is drawn HERE, by code, with the
// HTML Canvas 2D API. The image model never draws text anymore: it only
// makes the background photo (or the user's own photo is used as-is).
// Canvas text is pixel-perfect — exact spelling, Hindi (Devanagari) and
// English, any size — because it renders the user's own typed words,
// letter for letter. Fixing a typo is free: edit a field, the canvas
// redraws instantly, zero API calls.
//
// The pure layout helpers (wrapText, fitLines, layoutPoster) take only a
// ctx-like object, so they are unit-testable in Node with a mock ctx.

(function () {
  "use strict";

  var SIZE = 1080; // square poster, 1080x1080 — good for Facebook posts
  var MARGIN = 48;

  // Font stack: Noto Sans Devanagari (loaded from Google Fonts, see
  // index.html) first so Hindi renders everywhere; Nirmala UI / Mangal
  // are the Devanagari fonts that ship with Windows; Plus Jakarta Sans
  // is the app font. The browser picks the first font that has a glyph.
  var FONT_STACK = "\"Noto Sans Devanagari\",\"Nirmala UI\",\"Mangal\",\"Plus Jakarta Sans\",sans-serif";

  var STYLES = {
    // His scam-awareness poster: yellow headline, white list, yellow CTA,
    // blue bottom strip, Messenger bubble icon.
    alert: {
      headlineBg: "#FFD400", headlineColor: "#111111",
      listBg: "#FFFFFF", listColor: "#111111",
      ctaBg: "#FFD400", ctaColor: "#111111",
      bottomBg: "#29ABE2", bottomColor: "#111111",
      bgFallback: ["#1D3557", "#274C77"],
      messenger: true
    },
    // Bold sale poster: red + dark navy.
    sale: {
      headlineBg: "#E63946", headlineColor: "#FFFFFF",
      listBg: "#FFFFFF", listColor: "#111111",
      ctaBg: "#E63946", ctaColor: "#FFFFFF",
      bottomBg: "#1D3557", bottomColor: "#FFFFFF",
      bgFallback: ["#6D071A", "#1D3557"],
      messenger: false
    },
    // Clean poster: dark navy headline, light bottom strip.
    clean: {
      headlineBg: "#14213D", headlineColor: "#FFFFFF",
      listBg: "#FFFFFF", listColor: "#111111",
      ctaBg: "#FCA311", ctaColor: "#111111",
      bottomBg: "#E5E5E5", bottomColor: "#111111",
      bgFallback: ["#14213D", "#3A5A80"],
      messenger: false
    }
  };

  function fontFor(size, weight) {
    return weight + " " + size + "px " + FONT_STACK;
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Word-wrap one string to lines that fit maxWidth. Splits on spaces
  // (Hindi words are space-separated too). A single word longer than
  // the box is hard-split by characters so nothing ever overflows.
  function wrapText(ctx, text, maxWidth) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [];
    var line = "";
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      var test = line ? line + " " + word : word;
      if (ctx.measureText(test).width <= maxWidth || !line) {
        if (ctx.measureText(test).width <= maxWidth) {
          line = test;
          continue;
        }
        // One word wider than the box — hard-split it.
        var chunk = "";
        for (var c = 0; c < word.length; c++) {
          var t2 = chunk + word[c];
          if (ctx.measureText(t2).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = word[c];
          } else {
            chunk = t2;
          }
        }
        if (chunk) line = chunk;
        continue;
      }
      lines.push(line);
      line = word;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  // Shrink the font until the wrapped text fits in maxLines lines.
  // Returns { size, lines }. Never goes below minSize.
  function fitLines(ctx, text, maxWidth, startSize, minSize, weight, maxLines) {
    var size = startSize;
    var lines = [];
    while (size >= minSize) {
      ctx.font = fontFor(size, weight);
      lines = wrapText(ctx, text, maxWidth);
      if (lines.length <= maxLines) return { size: size, lines: lines };
      size -= 2;
    }
    ctx.font = fontFor(minSize, weight);
    return { size: minSize, lines: wrapText(ctx, text, maxWidth) };
  }

  // Layout the whole poster for a ctx: returns the exact boxes, so the
  // draw step and the tests share one source of truth. Nothing is drawn
  // here — this only measures.
  function layoutPoster(ctx, fields, styleName) {
    var style = STYLES[styleName] || STYLES.alert;
    var out = { style: style, headline: null, list: null, cta: null, bottom: null };
    var y = 0;

    // Headline banner — full width across the top, max 3 lines.
    if (fields.headline) {
      var h = fitLines(ctx, fields.headline, SIZE - MARGIN * 2, 76, 36, 800, 3);
      var lh = h.size * 1.15;
      out.headline = { size: h.size, lines: h.lines, x: 0, y: y, w: SIZE, h: h.lines.length * lh + 44, lineHeight: lh };
      y += out.headline.h;
    }

    // Bottom strip height first — the list box must not run into it.
    var stripH = 0;
    if (fields.bottom) {
      var b = fitLines(ctx, fields.bottom, SIZE - 80, 54, 30, 800, 2);
      var blh = b.size * 1.2;
      stripH = b.lines.length * blh + 36;
      out.bottom = { size: b.size, lines: b.lines, h: stripH, lineHeight: blh };
    }
    var bottomTop = SIZE - stripH;

    // CTA pill — reserve its zone above the strip so the list box
    // never collides with it.
    var ctaZone = 0;
    if (fields.cta) {
      ctaZone = 96 + 28; // pill height + gap
    }
    var listTop = y + 40;
    var listAvailH = bottomTop - ctaZone - listTop - 24;
    if (listAvailH < 120) listAvailH = 120;

    // List box — white rounded box on the left, max 12 items.
    if (fields.list && fields.list.length) {
      var items = fields.list.slice(0, 12);
      var boxW = 620;
      var size = 44;
      var laid = null;
      while (size >= 26) {
        ctx.font = fontFor(size, 700);
        // The bullet prefix is drawn with the text, so the wrap width
        // must leave room for it — otherwise a wrapped line plus its
        // bullet overflows the box (the v4.7 layout-test catch).
        var bulletW = ctx.measureText("•  ").width;
        var innerW = boxW - 56 - bulletW;
        var totalLines = 0;
        var perItem = [];
        for (var i = 0; i < items.length; i++) {
          var ls = wrapText(ctx, items[i], innerW);
          perItem.push(ls);
          totalLines += ls.length;
        }
        var lh2 = size * 1.45;
        var boxH = totalLines * lh2 + 56;
        if (boxH <= listAvailH || size === 26) {
          laid = { size: size, perItem: perItem, lineHeight: lh2, h: boxH };
          break;
        }
        size -= 2;
      }
      out.list = { size: laid.size, perItem: laid.perItem, lineHeight: laid.lineHeight, x: MARGIN, y: listTop, w: boxW, h: laid.h };
    }

    // CTA pill — bottom-right, with the Messenger bubble beside it.
    // The icon gets its own reserved space at the right edge; the pill
    // ends before it, so nothing ever overlaps or runs off the poster.
    if (fields.cta) {
      var pillH = 96;
      var pillY = bottomTop - 24 - pillH;
      if (stripH === 0) pillY = SIZE - MARGIN - pillH;
      var listBottom = out.list ? out.list.y + out.list.h : listTop;
      if (pillY < listBottom + 16) pillY = listBottom + 16;
      var iconSpace = style.messenger ? 96 : 0; // 76px circle + 20px gap
      var maxPillW = SIZE - MARGIN * 2 - iconSpace;
      var ctaSize = 46;
      ctx.font = fontFor(ctaSize, 800);
      var textW = ctx.measureText(fields.cta).width;
      while (ctaSize > 28 && textW + 80 > maxPillW) {
        ctaSize -= 2;
        ctx.font = fontFor(ctaSize, 800);
        textW = ctx.measureText(fields.cta).width;
      }
      var pillW = Math.min(textW + 80, maxPillW);
      var pillX = SIZE - MARGIN - iconSpace - pillW;
      out.cta = { size: ctaSize, text: fields.cta, x: pillX, y: pillY, w: pillW, h: pillH, icon: style.messenger };
    }

    if (out.bottom) out.bottom.y = bottomTop;
    return out;
  }

  // Messenger-style bubble: blue circle + white lightning bolt.
  function drawMessengerIcon(ctx, cx, cy, r) {
    ctx.save();
    ctx.fillStyle = "#0084FF";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy - r * 0.62);
    ctx.lineTo(cx - r * 0.42, cy + r * 0.08);
    ctx.lineTo(cx - r * 0.05, cy + r * 0.08);
    ctx.lineTo(cx - r * 0.28, cy + r * 0.62);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.12);
    ctx.lineTo(cx + r * 0.05, cy - r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Draw the full poster onto a 1080x1080 canvas. bgImage is a loaded
  // HTMLImageElement or null (gradient fallback). fields = { headline,
  // list[], cta, bottom }. styleName = "alert" | "sale" | "clean".
  function drawPoster(canvas, bgImage, fields, styleName) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    // Never trust the caller: a missing fields object must draw an empty
    // poster, not throw (v4.7.2 — an undefined fields object crashed the
    // async draw and left the editor unusable).
    if (!fields || typeof fields !== "object") fields = {};
    if (canvas.height !== SIZE) canvas.height = SIZE;
    var f = {
      headline: (fields.headline || "").trim(),
      list: (fields.list || []).map(function (s) { return String(s).trim(); }).filter(Boolean),
      cta: (fields.cta || "").trim(),
      bottom: (fields.bottom || "").trim()
    };
    var layout = layoutPoster(ctx, f, styleName);
    var style = layout.style;

    // Background: photo cover-fit (centre crop), or a gradient.
    if (bgImage && bgImage.naturalWidth) {
      var scale = Math.max(SIZE / bgImage.naturalWidth, SIZE / bgImage.naturalHeight);
      var dw = bgImage.naturalWidth * scale;
      var dh = bgImage.naturalHeight * scale;
      ctx.drawImage(bgImage, (SIZE - dw) / 2, (SIZE - dh) / 2, dw, dh);
    } else {
      var grad = ctx.createLinearGradient(0, 0, 0, SIZE);
      grad.addColorStop(0, style.bgFallback[0]);
      grad.addColorStop(1, style.bgFallback[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, SIZE, SIZE);
    }

    // Headline banner.
    if (layout.headline) {
      var hb = layout.headline;
      ctx.fillStyle = style.headlineBg;
      ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
      ctx.fillStyle = style.headlineColor;
      ctx.font = fontFor(hb.size, 800);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var hy = hb.y + 22 + hb.lineHeight / 2;
      for (var i = 0; i < hb.lines.length; i++) {
        ctx.fillText(hb.lines[i], SIZE / 2, hy + i * hb.lineHeight, SIZE - MARGIN * 2);
      }
    }

    // List box.
    if (layout.list) {
      var lb = layout.list;
      ctx.fillStyle = style.listBg;
      roundRect(ctx, lb.x, lb.y, lb.w, lb.h, 28);
      ctx.fill();
      ctx.fillStyle = style.listColor;
      ctx.font = fontFor(lb.size, 700);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      var ly = lb.y + 28 + lb.lineHeight / 2;
      for (var j = 0; j < lb.perItem.length; j++) {
        var itemLines = lb.perItem[j];
        for (var k = 0; k < itemLines.length; k++) {
          var textX = lb.x + 28;
          if (k === 0) {
            // Bullet as a DRAWN circle, never a "•" text glyph:
            // Noto Sans Devanagari has no bullet glyph, so the glyph
            // would render as an empty box in Hindi posters.
            ctx.fillStyle = style.listColor;
            ctx.beginPath();
            ctx.arc(textX + lb.size * 0.14, ly, lb.size * 0.11, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = style.listColor;
          ctx.fillText(itemLines[k], textX + lb.size * 0.52, ly, lb.w - 56 - lb.size * 0.52);
          ly += lb.lineHeight;
        }
      }
    }

    // CTA pill + Messenger bubble (in its reserved space at the right).
    if (layout.cta) {
      var cb = layout.cta;
      ctx.fillStyle = style.ctaBg;
      roundRect(ctx, cb.x, cb.y, cb.w, cb.h, cb.h / 2);
      ctx.fill();
      ctx.fillStyle = style.ctaColor;
      ctx.font = fontFor(cb.size, 800);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(cb.text, cb.x + cb.w / 2, cb.y + cb.h / 2 + 2, cb.w - 40);
      if (cb.icon) {
        drawMessengerIcon(ctx, SIZE - MARGIN - 38, cb.y + cb.h / 2, 38);
      }
    }

    // Bottom strip.
    if (layout.bottom) {
      var bb = layout.bottom;
      ctx.fillStyle = style.bottomBg;
      ctx.fillRect(0, bb.y, SIZE, bb.h);
      ctx.fillStyle = style.bottomColor;
      ctx.font = fontFor(bb.size, 800);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var by = bb.y + 18 + bb.lineHeight / 2;
      for (var n = 0; n < bb.lines.length; n++) {
        ctx.fillText(bb.lines[n], SIZE / 2, by + n * bb.lineHeight, SIZE - 80);
      }
    }
    return layout;
  }

  // Load the poster fonts (Devanagari + app font) before the first
  // draw, so Hindi never falls back to a missing-glyph box. Never
  // throws — if the webfont is offline, the device's own fonts
  // (Nirmala UI on Windows) are used instead.
  function ensurePosterFonts() {
    if (typeof document === "undefined" || !document.fonts || !document.fonts.load) {
      return Promise.resolve(false);
    }
    var loads = [
      document.fonts.load('800 76px "Noto Sans Devanagari"'),
      document.fonts.load('700 44px "Noto Sans Devanagari"'),
      document.fonts.load('800 54px "Noto Sans Devanagari"'),
      document.fonts.load('800 76px "Plus Jakarta Sans"')
    ];
    var timeout = new Promise(function (res) { setTimeout(function () { res(false); }, 1500); });
    return Promise.race([
      Promise.all(loads).then(function () { return true; }).catch(function () { return false; }),
      timeout
    ]);
  }

  var api = {
    SIZE: SIZE,
    STYLES: STYLES,
    FONT_STACK: FONT_STACK,
    wrapText: wrapText,
    fitLines: fitLines,
    layoutPoster: layoutPoster,
    drawPoster: drawPoster,
    ensurePosterFonts: ensurePosterFonts
  };
  if (typeof window !== "undefined") window.PosterUltra = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
