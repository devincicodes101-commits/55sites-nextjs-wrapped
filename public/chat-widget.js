/*
 * Asbestos UK Teams chat assistant, embeddable on any website.
 *
 *   <script src="https://55sites-nextjs-wrapped.vercel.app/chat-widget.js"
 *           data-city="Leeds" data-phone="0113 000 0000" defer></script>
 *
 * Plain JavaScript port of the Base44 ChatWidget (src/components/chatbot), drawn in
 * a shadow root so the host site's CSS and this widget's CSS cannot affect each other.
 *
 * Optional attributes: data-name, data-city, data-phone, data-bottom, data-right.
 * The page's domain is sent with every request so leads show the right website.
 */
(function () {
  "use strict";
  if (window.__asbestosChatLoaded) return;
  window.__asbestosChatLoaded = true;

  var script = document.currentScript || document.querySelector('script[src*="chat-widget.js"]');
  var attr = function (name, fallback) {
    var v = script && script.getAttribute("data-" + name);
    return v && v.trim() ? v.trim() : fallback;
  };

  var HOME = script && script.src ? new URL(script.src).origin : "https://55sites-nextjs-wrapped.vercel.app";
  var API = attr("api", HOME);
  // Sent on every call. Without it the API answers unknown domains as its default
  // city site, with that site's name and phone number.
  var BRAND = {
    brandName: attr("name", "Asbestos UK Teams"),
    brandCity: attr("city", "the UK"),
    brandPhone: attr("phone", "0800 041 8212"),
    brandDomain: location.hostname.replace(/^www\./, ""),
  };
  var px = function (v, d) { return /^\d+$/.test(v) ? v + "px" : d; };
  var BOTTOM = px(attr("bottom", ""), "24px");
  var RIGHT = px(attr("right", ""), "20px");

  var IMG = "https://media.base44.com/images/public/6a415178ffbe97709b68ac5c/";
  var GREETING = "Hi! I'm the " + BRAND.brandName + " assistant. I can give you an instant quote. How can I help?";
  var QUICK_REPLIES = ["Get a quote", "Survey", "Testing", "Removal"];
  var SERVICES = [
    "Asbestos Surveys", "Asbestos Testing", "Non-Licensed Removal", "Garage Roof Removal & Dismantle",
    "Re-Roofing Services", "Reboard & Plastering", "Air Testing & Monitoring", "Soil Remediation & Testing",
    "Demolition Services", "Muck Away", "Asbestos Disposal",
  ];
  var FILE_TYPES = ["pdf", "jpg", "jpeg", "png", "webp"];
  var INLINE_MAX = 4 * 1024 * 1024; // the API host rejects larger request bodies
  var FILE_MAX = 15 * 1024 * 1024;
  var STORE = "asbestos-chat";

  var CSS =
    "*{box-sizing:border-box;margin:0;font-family:Inter,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}" +
    "button{cursor:pointer;background:none;border:0;color:inherit;font-size:inherit;padding:0}" +
    "button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible,.file:focus-within{outline:2px solid #fff;outline-offset:2px}" +
    "svg{display:block;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    "[hidden]{display:none!important}" +
    ".launch{position:fixed;right:" + RIGHT + ";bottom:" + BOTTOM + ";z-index:2147483000;display:flex;flex-direction:column;align-items:center;gap:4px;transition:transform .15s}" +
    ".launch:hover{transform:scale(1.05)}" +
    ".ring{width:112px;height:112px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#fff;background:#121416;box-shadow:0 0 0 4px #FF4D00,0 8px 30px rgba(255,77,0,.4)}" +
    ".ring img{width:100%;height:100%;object-fit:cover;transform:scale(1.1)}" +
    ".tag{background:#FF4D00;color:#fff;font:700 15px 'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;padding:4px 16px;border-radius:99px}" +
    ".open .ring{width:64px;height:64px}" +
    ".panel{position:fixed;right:" + RIGHT + ";bottom:calc(" + BOTTOM + " + 80px);z-index:2147483001;width:480px;max-width:calc(100vw - 40px);height:min(640px,calc(100vh - " + BOTTOM + " - 100px));background:#121416;border:1px solid rgba(255,255,255,.15);color:#fff;display:flex;flex-direction:column;box-shadow:0 25px 50px -12px rgba(0,0,0,.5)}" +
    ".head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.1)}" +
    ".who{display:flex;align-items:center;gap:12px}.who img{width:40px;height:40px;border-radius:50%;object-fit:cover;border:1px solid #FF4D00}" +
    ".name{font-size:14px;font-weight:800;text-transform:uppercase;letter-spacing:.02em}" +
    ".mono{font:500 11px 'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace;letter-spacing:.15em;text-transform:uppercase}" +
    ".status{display:flex;align-items:center;gap:6px;margin-top:3px;color:rgba(255,255,255,.6)}.status i{width:6px;height:6px;border-radius:50%;background:#42B049}" +
    ".x{color:rgba(255,255,255,.6);padding:6px}.x:hover{color:#fff}" +
    ".log{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px}" +
    ".msg{max-width:85%;padding:10px 14px;font-size:14px;line-height:1.625;align-self:flex-start;background:rgba(255,255,255,.1);color:rgba(255,255,255,.92);overflow-wrap:anywhere}" +
    ".msg.user{align-self:flex-end;background:#FF4D00;color:#fff}.msg p{white-space:pre-wrap}" +
    ".typing{font-size:12px;font-style:italic;color:rgba(255,255,255,.6)}" +
    ".chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}" +
    ".chips button{border:1px solid rgba(255,77,0,.6);color:#FF4D00;padding:6px 12px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.025em}.chips button:hover{background:#FF4D00;color:#fff}" +
    ".quote{margin-top:12px;border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.3);padding:12px;font-size:12px}.quote .mono,.up .mono{color:#FF4D00}" +
    ".line,.total{display:flex;justify-content:space-between;gap:12px;margin-top:8px}.line b{flex:none}" +
    ".total{border-top:1px solid rgba(255,255,255,.15);padding-top:10px;font-weight:700}.total b{font-size:14px;color:#FF4D00}" +
    ".note{margin-top:8px;font-size:11px;color:rgba(255,255,255,.6)}.note a{color:#FF4D00;font-weight:700}" +
    ".bar{display:flex;align-items:center;gap:8px;padding:12px;border-top:1px solid rgba(255,255,255,.1)}" +
    ".clip{color:rgba(255,255,255,.6);padding:4px}.clip:hover{color:#FF4D00}" +
    ".field{width:100%;min-width:0;background:#1d1f21;border:1px solid rgba(255,255,255,.15);border-radius:0;color:#fff;padding:10px 12px;font-size:16px}.field::placeholder{color:rgba(255,255,255,.5)}" +
    ".go{flex:none;width:42px;height:42px;background:#FF4D00;color:#fff;display:flex;align-items:center;justify-content:center}.go:hover{background:#e04400}button:disabled{opacity:.4;cursor:default}" +
    ".up{border-top:1px solid rgba(255,255,255,.1);padding:16px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;max-height:80%}.up .top{display:flex;justify-content:space-between;align-items:center}" +
    ".file{display:block;position:relative;border:1px dashed rgba(255,255,255,.3);padding:10px 12px;font-size:12px;color:rgba(255,255,255,.75);cursor:pointer;overflow-wrap:anywhere}.file input{position:absolute;opacity:0;width:1px;height:1px}" +
    ".err{color:#ff9a73;font-size:12px}.send{background:#FF4D00;color:#fff;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;padding:12px}" +
    "@media(max-width:639px){.ring{width:80px;height:80px}.tag{font-size:12px;padding:3px 12px}.panel{left:0;right:0;width:100%;max-width:none}}" +
    "@media(prefers-reduced-motion:reduce){.launch{transition:none}}";

  var ICON = {
    x: "M18 6 6 18M6 6l12 12",
    clip: "m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l8.6-8.6a4 4 0 1 1 5.7 5.7l-8.6 8.5a2 2 0 0 1-2.8-2.8l7.9-7.8",
    send: "m22 2-7 20-4-9-9-4ZM22 2 11 13",
  };

  // Builds an element. All text goes in as textContent, never as HTML.
  function el(tag, props, children) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "class") n.className = props[k];
      else if (k === "text") n.textContent = props[k];
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), props[k]);
      else if (props[k] === true) n.setAttribute(k, "");
      else n.setAttribute(k, props[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function icon(name, size) {
    var ns = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("width", size);
    s.setAttribute("height", size);
    s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(ns, "path");
    p.setAttribute("d", ICON[name]);
    s.appendChild(p);
    return s;
  }
  var gbp = function (v) {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(Number(v || 0));
  };

  // ---- State ---------------------------------------------------------------
  // Kept for the browser tab so the chat survives moving between pages. The flags
  // come from the API and go back on each call: they stop it sending the same lead
  // or quote twice in one conversation.
  var state = { open: false, messages: [], flags: {} };
  var busy = false;
  try {
    var saved = JSON.parse(sessionStorage.getItem(STORE) || "null");
    if (saved && Array.isArray(saved.messages)) state = saved;
  } catch (e) { /* storage blocked: the chat still works on this page */ }
  function save() {
    try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* as above */ }
  }

  // ---- View ----------------------------------------------------------------
  var log, input, sendBtn, bar, upForm, panel, launch;

  function quoteCard(q) {
    // The chat and survey endpoints name the same fields differently.
    var items = q.lineItems || q.line_items || [];
    var days = q.validityDays || q.validity_days;
    var total = q.total != null ? q.total : q.total_gbp;
    return el("div", { class: "quote" }, [
      el("div", { class: "mono", text: "Instant quote" + (q.ref ? " / Ref " + q.ref : "") }),
    ].concat(items.map(function (it) {
      var qty = it.quantity ? " ×" + it.quantity + (it.unit ? " (" + it.unit + ")" : "") : "";
      return el("div", { class: "line" }, [el("span", { text: it.description + qty }), el("b", { text: gbp(it.total_gbp) })]);
    })).concat([
      el("div", { class: "total" }, [el("span", { text: "Total inc. VAT" }), el("b", { text: gbp(total) })]),
      days ? el("p", { class: "note", text: "Quote valid for " + days + " days" }) : null,
      el("p", { class: "note", text: "To book this work call " }, [
        el("a", { href: "tel:" + BRAND.brandPhone.replace(/[^\d+]/g, ""), text: BRAND.brandPhone }),
      ]),
    ]));
  }

  function render() {
    log.textContent = "";
    state.messages.forEach(function (m, i) {
      log.appendChild(el("div", { class: "msg " + m.role }, [
        m.content ? el("p", { text: m.content }) : null,
        m.quote ? quoteCard(m.quote) : null,
        i === 0 ? el("div", { class: "chips" }, QUICK_REPLIES.map(function (q) {
          return el("button", { type: "button", text: q, onclick: function () { send(q); } });
        })) : null,
      ]));
    });
    if (busy) log.appendChild(el("div", { class: "typing", text: "Assistant is typing…" }));
    log.scrollTop = log.scrollHeight;
    sendBtn.disabled = busy || !input.value.trim();
    save();
  }

  function add(role, content, quote) {
    state.messages.push({ role: role, content: content || "", quote: quote || undefined });
  }

  function setOpen(open) {
    state.open = open;
    if (open && !state.messages.length) add("assistant", GREETING);
    panel.hidden = !open;
    launch.className = open ? "launch open" : "launch";
    launch.setAttribute("aria-label", open ? "Close chat" : "Open chat");
    launch.setAttribute("aria-expanded", String(open));
    launch.textContent = "";
    launch.appendChild(el("span", { class: "ring" }, [open ? icon("x", 32) : el("img", { src: IMG + "627ba392c_image.png", alt: "" })]));
    if (!open) launch.appendChild(el("span", { class: "tag", text: "Chat now" }));
    render();
  }

  function showUpload(show) {
    upForm.hidden = !show;
    bar.hidden = show;
    if (show) upForm.querySelector("input").focus();
  }

  // ---- API -----------------------------------------------------------------
  function post(path, body) {
    var isForm = body instanceof FormData;
    return fetch(API + path, {
      method: "POST",
      headers: isForm ? {} : { "Content-Type": "application/json" },
      body: isForm ? body : JSON.stringify(body),
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }

  function send(text) {
    text = (text || "").trim();
    if (!text || busy) return;
    add("user", text);
    input.value = "";
    busy = true;
    render();
    post("/api/chat", Object.assign({
      messages: state.messages.map(function (m) { return { role: m.role, content: m.content }; }),
    }, state.flags, BRAND)).then(function (data) {
      ["surveyLeadSent", "surveyLeadStage", "removalQuoteIssued"].forEach(function (k) {
        if (data[k]) state.flags[k] = data[k];
      });
      if (data.reply || data.quote) add("assistant", data.reply, data.quote);
    }).catch(function (err) {
      console.error("[chat-widget]", err);
      add("assistant", "Sorry, the assistant is unavailable right now. Please try again in a moment or call " + BRAND.brandPhone + ".");
    }).then(function () {
      busy = false;
      render();
    });
  }

  function loadUploader() {
    if (window.AsbestosChatUpload) return Promise.resolve(window.AsbestosChatUpload);
    return new Promise(function (resolve, reject) {
      document.head.appendChild(el("script", {
        src: HOME + "/chat-widget-upload.js",
        onload: function () { resolve(window.AsbestosChatUpload); },
        onerror: function () { reject(new Error("uploader failed to load")); },
      }));
    });
  }

  function sendSurvey(fields, file) {
    if (file.size <= INLINE_MAX) {
      var fd = new FormData();
      Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
      fd.append("surveyReport", file);
      return post("/api/survey-quote", fd);
    }
    return loadUploader().then(function (u) {
      return u.upload(file.name, file, { access: "public", handleUploadUrl: API + "/api/survey-upload", contentType: file.type });
    }).then(function (blob) {
      return post("/api/survey-quote", Object.assign({}, fields, { surveyUrl: blob.url, fileName: file.name }));
    });
  }

  function surveyForm() {
    var error = el("p", { class: "err", role: "alert" });
    var label = el("span", { text: "Attach survey report (PDF/JPG/PNG/WEBP, max 15MB)" });
    var file = el("input", { type: "file", accept: ".pdf,.jpg,.jpeg,.png,.webp", onchange: function () {
      var f = file.files[0];
      error.textContent = "";
      if (!f) return;
      if (FILE_TYPES.indexOf(f.name.split(".").pop().toLowerCase()) < 0) error.textContent = "Only PDF, JPG, PNG or WEBP files are allowed.";
      else if (f.size > FILE_MAX) error.textContent = "Maximum file size is 15MB.";
      if (error.textContent) file.value = "";
      label.textContent = file.files[0] ? f.name : "Attach survey report (PDF/JPG/PNG/WEBP, max 15MB)";
    } });
    var field = function (name, text, type, auto) {
      return el("input", { class: "field", name: name, type: type, placeholder: text, "aria-label": text, autocomplete: auto, required: true });
    };
    var submit = el("button", { class: "send", type: "submit", text: "Get my quote" });
    var form = el("form", { class: "up", hidden: true, onsubmit: function (e) {
      e.preventDefault();
      if (submit.disabled) return;
      if (!file.files[0]) { error.textContent = "Please attach your report."; return; }
      var fields = Object.assign({}, BRAND);
      ["firstName", "lastName", "phone", "email", "service"].forEach(function (k) { fields[k] = form.elements[k].value.trim(); });
      error.textContent = "";
      submit.disabled = true;
      submit.textContent = "Reading your survey…";
      sendSurvey(fields, file.files[0]).then(function (data) {
        if (data.noAsbestos) {
          add("assistant", "Good news: your survey didn't identify any asbestos requiring removal, so there's nothing to quote.");
        } else if (data.needsHumanReview || !data.quote) {
          add("assistant", "Thanks, we've received your survey. One of our team will check it and send your quote.");
        } else {
          add("assistant", "Here's your instant survey quote. To book this work call " + BRAND.brandPhone + ":",
            Object.assign({}, data.quote, { ref: data.quoteRef }));
        }
        form.reset();
        label.textContent = "Attach survey report (PDF/JPG/PNG/WEBP, max 15MB)";
        showUpload(false);
        render();
      }).catch(function (err) {
        console.error("[chat-widget]", err);
        error.textContent = "Upload failed. Please try again or call " + BRAND.brandPhone + ".";
      }).then(function () {
        submit.disabled = false;
        submit.textContent = "Get my quote";
      });
    } }, [
      el("div", { class: "top" }, [
        el("span", { class: "mono", text: "Survey quote / Upload" }),
        el("button", { class: "x", type: "button", "aria-label": "Cancel upload", onclick: function () { showUpload(false); } }, [icon("x", 16)]),
      ]),
      field("firstName", "First name", "text", "given-name"),
      field("lastName", "Last name", "text", "family-name"),
      field("phone", "Phone", "tel", "tel"),
      field("email", "Email", "email", "email"),
      el("select", { class: "field", name: "service", "aria-label": "Service", required: true },
        [el("option", { value: "", text: "Select a service…" })].concat(SERVICES.map(function (s) { return el("option", { value: s, text: s }); }))),
      el("label", { class: "file" }, [label, file]),
      error,
      submit,
    ]);
    return form;
  }

  // ---- Mount ---------------------------------------------------------------
  function mount() {
    // Inline !important, so no host-page rule can restyle or hide the container.
    var host = el("div", { id: "asbestos-chat-widget", style: "all:initial!important;display:block!important" });
    var root = host.attachShadow({ mode: "open" });

    log = el("div", { class: "log", role: "log", "aria-live": "polite" });
    input = el("input", { class: "field", type: "text", placeholder: "Type your message…", "aria-label": "Type your message", autocomplete: "off",
      oninput: function () { sendBtn.disabled = busy || !input.value.trim(); } });
    sendBtn = el("button", { class: "go", type: "submit", "aria-label": "Send", disabled: true }, [icon("send", 16)]);
    bar = el("form", { class: "bar", onsubmit: function (e) { e.preventDefault(); send(input.value); } }, [
      el("button", { class: "clip", type: "button", "aria-label": "Upload survey report", onclick: function () { showUpload(true); } }, [icon("clip", 20)]),
      input, sendBtn,
    ]);
    upForm = surveyForm();
    panel = el("div", { class: "panel", role: "dialog", "aria-label": BRAND.brandName + " chat", hidden: true,
      onkeydown: function (e) { if (e.key === "Escape") { setOpen(false); launch.focus(); } } }, [
      el("div", { class: "head" }, [
        el("div", { class: "who" }, [
          el("img", { src: IMG + "1020622aa_image.png", alt: "" }),
          el("div", {}, [
            el("div", { class: "name", text: BRAND.brandName }),
            el("div", { class: "status mono" }, [el("i"), el("span", { text: "Online · instant quote" })]),
          ]),
        ]),
        el("button", { class: "x", type: "button", "aria-label": "Close chat", onclick: function () { setOpen(false); launch.focus(); } }, [icon("x", 16)]),
      ]),
      log, upForm, bar,
    ]);
    launch = el("button", { class: "launch", type: "button", onclick: function () {
      setOpen(!state.open);
      if (state.open) input.focus();
    } });

    root.appendChild(el("style", { text: CSS }));
    root.appendChild(panel);
    root.appendChild(launch);
    document.body.appendChild(host);
    setOpen(state.open);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
