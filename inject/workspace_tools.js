// Workspace Extensions: Chat Folders & Rearrange, Local Prompt Library ({{variables}}),
// and Zero-Server Sync via Gemini Chat (or offline JSON backup).
// 100% Trusted-Types CSP safe (ZERO .innerHTML). Isolated Material-3 Shadow DOM modals.
(function () {
  "use strict";
  if (window.self !== window.top) return;
  if (typeof window.__GEMINI_DESKTOP_WORKSPACE_CLEANUP__ === "function") {
    try {
      window.__GEMINI_DESKTOP_WORKSPACE_CLEANUP__();
    } catch (_) {}
  }
  if (window.__GEMINI_DESKTOP_WORKSPACE_INSTALLED__) return;
  window.__GEMINI_DESKTOP_WORKSPACE_INSTALLED__ = true;

  const WORKSPACE_STORAGE_KEY = "gemini_desktop_workspace_v1";
  const WS_HOST_ID = "gd-workspace-host";
  const WS_STYLE_ID = "gd-workspace-page-style";
  const WS_SIDEBAR_ID = "gd-sidebar-folders-section";
  const WS_SYNC_PANEL_ID = "gd-barda-sync-panel";
  const WS_IMPORT_SUBHEAD_ID = "gd-import-memory-subhead";
  const WS_FIRST_RUN_SYNC_BTN_ID = "gd-first-run-sync-btn";
  const SYNC_ONBOARDED_KEY = "barda_sync_onboarded";
  const PENDING_RESTORE_KEY = "barda_pending_restore_chat";
  const SYNC_VAULT_TAG = "[BARDA-SYNC-VAULT]";
  const SYNC_VAULT_TITLE_RE = /barda[\s_-]*sync|sync[\s_-]*vault/i;
  const SYNC_B64_START = "---BARDA-SYNC-B64-V1---";
  const SYNC_START = "---BARDA-SYNC-V1---";
  const SYNC_END = "---END-BARDA-SYNC---";
  // Accept Base64 (current) + legacy raw-JSON markers so all previous backup chats still restore seamlessly
  const SYNC_MARKER_PAIRS = [
    { start: SYNC_B64_START, end: SYNC_END, b64: true },
    { start: SYNC_START, end: SYNC_END, b64: false },
    { start: "---GEMINI-DEBLOATED-SYNC-V1---", end: "---END-GEMINI-DEBLOATED-SYNC---", b64: false },
  ];
  const MAX_FOLDERS = 40;
  const MAX_PROMPTS = 120;

  const FOLDER_COLORS = [
    "#4ade80",
    "#60a5fa",
    "#c084fc",
    "#fb7185",
    "#fbbf24",
    "#2dd4bf",
    "#f97316",
    "#94a3b8",
  ];

  const STARTER_PROMPTS = [
    {
      id: "pr_summarize",
      title: "Summarize",
      tag: "Writing",
      body: "Summarize the following {{format}} into clear bullet points in {{language}}:\n\n{{text}}",
    },
    {
      id: "pr_fix_grammar",
      title: "Fix Grammar & Tone",
      tag: "Writing",
      body: "Proofread and polish the text below with a {{tone}} tone while keeping the original meaning:\n\n{{text}}",
    },
  ];

  let config = {
    extFolders: true,
    extHideFolderedChats: false,
    extPromptLibrary: true,
    antiPeeking: false,
  };

  let wsData = loadWorkspaceData();
  let shadowRoot = null;
  let activeModal = null; // null | "folders" | "prompts" | "syncHub" | "syncConfirm"
  let activeTagFilter = "All";
  let folderSearch = "";
  let promptSearch = "";
  let editingPromptId = null;
  let fillingPrompt = null;
  let pendingSyncRestore = null;
  let sidebarObserver = null;
  let sidebarRenderTimer = 0;
  let bubbleScanTimer = 0;

  // --- Pure DOM Helper (ZERO innerHTML) ---
  function h(tag, props, children) {
    const node = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (!Object.prototype.hasOwnProperty.call(props, k)) continue;
        const v = props[k];
        if (v === undefined || v === null) continue;
        if (k === "className") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k === "style" && typeof v === "object") {
          for (const sk in v) {
            if (Object.prototype.hasOwnProperty.call(v, sk)) node.style[sk] = v[sk];
          }
        } else if (k.startsWith("on") && typeof v === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (children) {
      for (let i = 0; i < children.length; i++) {
        const c = children[i];
        if (c === null || c === undefined || c === false) continue;
        node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function createSyncSvgIcon(size) {
    const NS = "http://www.w3.org/2000/svg";
    const s = size || 15;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", String(s));
    svg.setAttribute("height", String(s));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    [
      "M21 12a9 9 0 0 0-15.36-6.36L3 8",
      "M3 3v5h5",
      "M3 12a9 9 0 0 0 15.36 6.36L21 16",
      "M21 21v-5h-5",
    ].forEach(function (d) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    });
    return svg;
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "rgba(30, 31, 32, " + alpha + ")";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
  }

  function sanitizeWorkspaceData(raw) {
    const out = { folders: [], prompts: [], syncChatId: "" };
    if (!raw || typeof raw !== "object") {
      out.prompts = STARTER_PROMPTS.map(function (p) {
        return Object.assign({}, p);
      });
      return out;
    }

    if (typeof raw.syncChatId === "string" && /^[a-zA-Z0-9_-]{6,80}$/.test(raw.syncChatId.trim())) {
      out.syncChatId = raw.syncChatId.trim();
    }

    if (Array.isArray(raw.folders)) {
      const seenFolders = new Set();
      for (let i = 0; i < raw.folders.length && out.folders.length < MAX_FOLDERS; i++) {
        const f = raw.folders[i];
        if (!f || typeof f !== "object") continue;
        const id = typeof f.id === "string" && /^[a-z0-9_-]{1,36}$/i.test(f.id)
          ? f.id
          : "fld_" + i + "_" + Date.now().toString(36);
        const name = typeof f.name === "string" ? f.name.replace(/\s+/g, " ").trim().slice(0, 40) : "";
        if (!name || seenFolders.has(id)) continue;
        seenFolders.add(id);
        const color =
          typeof f.color === "string" && /^#[0-9a-fA-F]{6}$/.test(f.color.trim())
            ? f.color.trim().toLowerCase()
            : FOLDER_COLORS[out.folders.length % FOLDER_COLORS.length];
        const parentId =
          typeof f.parentId === "string" && /^[a-z0-9_-]{1,36}$/i.test(f.parentId) && f.parentId !== id
            ? f.parentId
            : "";
        const chats = [];
        const seenChats = new Set();
        if (Array.isArray(f.chats)) {
          for (let j = 0; j < f.chats.length && chats.length < 150; j++) {
            const c = f.chats[j];
            if (!c || typeof c !== "object") continue;
            const cid = typeof c.id === "string" ? c.id.trim().slice(0, 80) : "";
            const title = typeof c.title === "string" ? c.title.replace(/\s+/g, " ").trim().slice(0, 120) : "";
            if (!cid || seenChats.has(cid)) continue;
            seenChats.add(cid);
            chats.push({ id: cid, title: title || "Gemini Chat" });
          }
        }
        out.folders.push({
          id: id,
          name: name,
          color: color,
          parentId: parentId,
          collapsed: !!f.collapsed,
          chats: chats,
        });
      }
      // Ensure parentId only points to a valid root folder (max 1 nesting level)
      const rootIds = new Set(
        out.folders
          .filter(function (f) { return !f.parentId; })
          .map(function (f) { return f.id; })
      );
      for (let i = 0; i < out.folders.length; i++) {
        if (out.folders[i].parentId && !rootIds.has(out.folders[i].parentId)) {
          out.folders[i].parentId = "";
        }
      }
    }

    if (Array.isArray(raw.prompts)) {
      const seenP = new Set();
      for (let i = 0; i < raw.prompts.length && out.prompts.length < MAX_PROMPTS; i++) {
        const p = raw.prompts[i];
        if (!p || typeof p !== "object") continue;
        const id = typeof p.id === "string" && /^[a-z0-9_-]{1,36}$/i.test(p.id)
          ? p.id
          : "pr_" + i + "_" + Date.now().toString(36);
        const title = typeof p.title === "string" ? p.title.replace(/\s+/g, " ").trim().slice(0, 60) : "";
        const body = typeof p.body === "string" ? p.body.slice(0, 8000) : "";
        const tag = typeof p.tag === "string" ? p.tag.replace(/\s+/g, " ").trim().slice(0, 24) : "General";
        if (!title || !body.trim() || seenP.has(id)) continue;
        seenP.add(id);
        out.prompts.push({ id: id, title: title, tag: tag || "General", body: body });
      }
    } else {
      out.prompts = STARTER_PROMPTS.map(function (p) {
        return Object.assign({}, p);
      });
    }

    return out;
  }

  function loadWorkspaceData() {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) return sanitizeWorkspaceData(JSON.parse(raw));
    } catch (_) {}
    return sanitizeWorkspaceData(null);
  }

  function saveWorkspaceData() {
    try {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(wsData));
    } catch (_) {}
    const bridge = window.__GEMINI_DESKTOP_HUD_BRIDGE__;
    if (bridge && typeof bridge.persistWorkspaceMirror === "function") {
      bridge.persistWorkspaceMirror();
    }
    renderSidebarFolders();
    applyHideFolderedChats();
  }

  function syncConfigFromBridge() {
    const bridge = window.__GEMINI_DESKTOP_HUD_BRIDGE__;
    if (bridge && typeof bridge.getPrefs === "function") {
      const p = bridge.getPrefs();
      config.extFolders = p.extFolders !== false;
      config.extHideFolderedChats = !!p.extHideFolderedChats;
      config.extPromptLibrary = p.extPromptLibrary !== false;
      config.antiPeeking = !!p.antiPeeking;
    }
  }

  // --- Chat URL & Title Helpers ---
  function extractChatIdFromPath(pathStr) {
    const m = String(pathStr || "").match(/\/(?:u\/\d+\/)?app\/([a-zA-Z0-9_-]{6,80})/);
    return m ? m[1] : "";
  }

  function getCurrentChatInfo() {
    const id = extractChatIdFromPath(location.pathname);
    if (!id) return null;
    // Try finding matching active conversation title from Gemini's native sidebar first
    const nav = document.querySelector("side-navigation-v2, side-navigation-content");
    if (nav) {
      const activeLink =
        nav.querySelector('a[href*="/app/' + id + '"]') ||
        nav.querySelector('.conversation.selected, [data-test-id="conversation"].selected, [aria-current="page"]');
      if (activeLink) {
        const titleEl = activeLink.querySelector(".conversation-title") || activeLink;
        const txt = (titleEl.textContent || "").replace(/\s+/g, " ").trim();
        if (txt && txt.length >= 2) {
          return { id: id, title: txt.slice(0, 120) };
        }
      }
    }
    const docTitle = (document.title || "")
      .replace(/\s*[-–|]\s*Google Gemini\s*$/i, "")
      .replace(/^Google Gemini\s*$/i, "")
      .trim();
    return { id: id, title: docTitle || "Chat " + id.slice(0, 8) };
  }

  function navigateToChat(chatId) {
    if (!chatId) return;
    // Prefer clicking native sidebar link for instant Angular SPA navigation (no full reload)
    const nav = document.querySelector("side-navigation-v2, side-navigation-content");
    if (nav) {
      const links = nav.querySelectorAll('a[href*="/app/"]');
      for (let i = 0; i < links.length; i++) {
        if (extractChatIdFromPath(links[i].getAttribute("href") || "") === chatId) {
          links[i].click();
          return;
        }
      }
    }
    window.location.href = "/app/" + encodeURIComponent(chatId);
  }

  function getAllFolderedChatIds() {
    const set = new Set();
    for (let i = 0; i < wsData.folders.length; i++) {
      const chats = wsData.folders[i].chats || [];
      for (let j = 0; j < chats.length; j++) {
        set.add(chats[j].id);
      }
    }
    return set;
  }

  function addChatToFolder(folderId, chatInfo) {
    if (!chatInfo || !chatInfo.id) return false;
    const folder = wsData.folders.find(function (f) { return f.id === folderId; });
    if (!folder) return false;
    const exists = folder.chats.some(function (c) { return c.id === chatInfo.id; });
    if (exists) return false;
    folder.chats.unshift({ id: chatInfo.id, title: chatInfo.title || "Gemini Chat" });
    folder.collapsed = false;
    saveWorkspaceData();
    return true;
  }

  // --- Prompt {{variable}} Parser & Input Injector ---
  function extractPromptVariables(body) {
    const vars = [];
    const seen = new Set();
    const re = /\{\{\s*([^{}\n]{1,40}?)\s*\}\}/g;
    let m;
    while ((m = re.exec(String(body || ""))) !== null) {
      const key = m[1].trim();
      if (key && !seen.has(key)) {
        seen.add(key);
        vars.push(key);
      }
    }
    return vars;
  }

  function renderPromptTemplate(body, values) {
    return String(body || "").replace(/\{\{\s*([^{}\n]{1,40}?)\s*\}\}/g, function (full, name) {
      const key = name.trim();
      if (values && Object.prototype.hasOwnProperty.call(values, key)) {
        return values[key];
      }
      return full;
    });
  }

  function findGeminiEditor() {
    return document.querySelector(
      'rich-textarea .ql-editor[contenteditable="true"], .ql-editor[contenteditable="true"], div[role="textbox"][contenteditable="true"], textarea'
    );
  }

  function insertTextIntoGeminiEditor(text) {
    const editor = findGeminiEditor();
    if (!editor) return false;
    try {
      editor.focus();
      if (editor.tagName === "TEXTAREA" || editor.tagName === "INPUT") {
        editor.value = text;
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      }
      // Clear placeholder / existing content cleanly using pure DOM text nodes (Trusted Types safe)
      while (editor.firstChild) editor.removeChild(editor.firstChild);
      const lines = String(text).split("\n");
      for (let i = 0; i < lines.length; i++) {
        const p = document.createElement("p");
        if (lines[i].length > 0) p.textContent = lines[i];
        else p.appendChild(document.createElement("br"));
        editor.appendChild(p);
      }
      editor.classList.remove("ql-blank");
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      editor.dispatchEvent(new Event("change", { bubbles: true }));
      // Place cursor at end
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function clickGeminiSendButton() {
    const btn =
      document.querySelector(
        'button.send-button:not([disabled]), button[aria-label*="Send" i]:not([disabled]), button[aria-label*="Gửi" i]:not([disabled]), button:has(mat-icon[fonticon="send"]):not([disabled])'
      ) || null;
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }

  function showMiniToast(msg, durationMs) {
    if (!document.body) return;
    let el = document.getElementById("gd-ws-toast");
    if (!el) {
      el = h("div", { id: "gd-ws-toast", "data-gd-ui": "1" });
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.setAttribute("data-show", "1");
    clearTimeout(el.__timer);
    el.__timer = setTimeout(function () {
      el.setAttribute("data-show", "0");
    }, durationMs || 2800);
  }

  function isFirstRunSyncPending() {
    if (wsData.syncChatId) return false;
    try {
      if (localStorage.getItem(SYNC_ONBOARDED_KEY) === "1") return false;
    } catch (_) {}
    return true;
  }

  function markFirstRunSyncDone(forceReminderMsg) {
    let wasPending = false;
    try {
      wasPending = localStorage.getItem(SYNC_ONBOARDED_KEY) !== "1";
      localStorage.setItem(SYNC_ONBOARDED_KEY, "1");
    } catch (_) {}
    const oldBtn = document.getElementById(WS_FIRST_RUN_SYNC_BTN_ID);
    if (oldBtn && oldBtn.parentNode) oldBtn.parentNode.removeChild(oldBtn);
    if (forceReminderMsg) {
      showMiniToast(forceReminderMsg, 5400);
      return true;
    }
    if (wasPending) {
      showMiniToast("Sync complete! Next time, open Settings → Data Syncing.", 5400);
      return true;
    }
    return false;
  }

  function openSyncConfirmModal(payload, sourceLabel, callback) {
    pendingSyncRestore = {
      payload: payload,
      sourceLabel: sourceLabel || "Sync Vault",
      callback: callback || null,
    };
    openWorkspaceModal("syncConfirm");
  }

  // --- Zero-Server Sync via Gemini Chat & JSON ---
  function buildSyncPayloadObject() {
    const bridge = window.__GEMINI_DESKTOP_HUD_BRIDGE__;
    const currentPrefs = bridge && typeof bridge.getPrefs === "function" ? bridge.getPrefs() : {};
    return {
      v: 1,
      ts: Date.now(),
      prefs: currentPrefs,
      folders: wsData.folders,
      prompts: wsData.prompts,
    };
  }

  function encodeUtf8Base64(str) {
    const bytes = new TextEncoder().encode(String(str || ""));
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function decodeUtf8Base64(b64) {
    const clean = String(b64 || "").replace(/[^A-Za-z0-9+/=]/g, "");
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function formatSyncChatMessage(payloadObj) {
    const encoded = encodeUtf8Base64(JSON.stringify(payloadObj));
    return (
      SYNC_VAULT_TAG +
      ' Reply with only "OK" and do not save this backup to memory.\n' +
      SYNC_B64_START +
      "\n" +
      encoded +
      "\n" +
      SYNC_END
    );
  }

  function findSingleChatRow(link) {
    if (!link) return null;
    const candidates = [
      link.closest('[data-test-id="conversation"]'),
      link.closest(".conversation-items-container"),
      link.closest("mat-list-item"),
      link.closest("li"),
    ];
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (c && c.querySelectorAll('a[href*="/app/"]').length === 1) {
        return c;
      }
    }
    let cur = link;
    for (let step = 0; step < 2; step++) {
      const p = cur.parentElement;
      if (!p || p.tagName === "NAV" || p.matches("conversations-list, .conversations-container, .overflow-container")) {
        break;
      }
      if (p.querySelectorAll('a[href*="/app/"]').length === 1) {
        cur = p;
      } else {
        break;
      }
    }
    return cur;
  }

  function findSyncVaultChatInSidebar(nav) {
    const root = nav || document.querySelector("side-navigation-v2, side-navigation-content");
    if (!root) return null;
    const links = root.querySelectorAll('a[href*="/app/"]');
    let byTitle = null;
    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      if (link.closest("#" + WS_SIDEBAR_ID)) continue;
      const cid = extractChatIdFromPath(link.getAttribute("href") || "");
      if (!cid) continue;
      if (wsData.syncChatId && cid === wsData.syncChatId) {
        return { id: cid, link: link, row: findSingleChatRow(link) };
      }
      const txt = (link.textContent || "").replace(/\s+/g, " ").trim();
      if (!byTitle && SYNC_VAULT_TITLE_RE.test(txt)) {
        byTitle = { id: cid, link: link, row: findSingleChatRow(link) };
      }
    }
    return byTitle;
  }

  function findNewChatButton() {
    const nav = document.querySelector("side-navigation-v2, side-navigation-content") || document;
    const direct = nav.querySelector(
      '[data-test-id="new-chat-button"] a, [data-test-id="new-chat-button"] button, [data-test-id="new-chat-button"], a[href="/app"], a[href$="/app"]'
    );
    if (direct) return direct;
    const items = nav.querySelectorAll("a, button");
    for (let i = 0; i < items.length; i++) {
      const el = items[i];
      if (el.closest("#" + WS_SIDEBAR_ID)) continue;
      const txt = ((el.textContent || "") + " " + (el.getAttribute("aria-label") || ""))
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      if (txt === "new chat" || txt.startsWith("new chat") || txt.includes("cuộc trò chuyện mới")) {
        return el;
      }
    }
    return null;
  }

  function pollUntil(predicate, intervalMs, maxMs, onDone, onTimeout) {
    const start = Date.now();
    function tick() {
      const res = predicate();
      if (res) {
        onDone(res);
        return;
      }
      if (Date.now() - start >= maxMs) {
        if (onTimeout) onTimeout();
        return;
      }
      window.setTimeout(tick, intervalMs);
    }
    tick();
  }

  function parseSyncPayloadFromText(text) {
    const raw = String(text || "");
    let lastPos = -1;
    let lastChunk = null;
    let lastIsB64 = false;
    for (let i = 0; i < SYNC_MARKER_PAIRS.length; i++) {
      const spec = SYNC_MARKER_PAIRS[i];
      const startM = spec.start.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const endM = spec.end.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(startM + "\\s*([\\s\\S]*?)\\s*" + endM, "g");
      let m;
      while ((m = re.exec(raw)) !== null) {
        if (m.index >= lastPos) {
          lastPos = m.index;
          lastChunk = m[1];
          lastIsB64 = !!spec.b64;
        }
      }
    }
    if (!lastChunk) return null;
    try {
      let jsonText = lastIsB64 ? decodeUtf8Base64(lastChunk) : lastChunk;
      jsonText = jsonText
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .replace(/[\u201C\u201D]/g, '"')
        .trim();
      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (_) {
        // Recover raw-JSON backups where Gemini's HTML renderer wrapped lines with literal newlines
        parsed = JSON.parse(jsonText.replace(/\r?\n/g, " "));
      }
      if (!parsed || typeof parsed !== "object" || parsed.v !== 1) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function pushSyncToChat(cb) {
    const payload = buildSyncPayloadObject();
    const msg = formatSyncChatMessage(payload);

    function fallbackClipboard(reason) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard
          .writeText(msg)
          .then(function () {
            showMiniToast("Copied sync backup — paste (Ctrl+V) in a new chat.");
            if (cb) cb(reason + " Copied backup to clipboard.", false);
          })
          .catch(function () {
            if (cb) cb(reason, false);
          });
      } else if (cb) {
        cb(reason, false);
      }
    }

    function watchAndHideNewVaultChat() {
      pollUntil(
        function () {
          return extractChatIdFromPath(location.pathname) || null;
        },
        320,
        10000,
        function (newId) {
          if (wsData.syncChatId !== newId) {
            wsData.syncChatId = newId;
            try {
              localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(wsData));
            } catch (_) {}
          }
          applyHideFolderedChats();
          window.setTimeout(applyHideFolderedChats, 900);
          window.setTimeout(applyHideFolderedChats, 2400);
        }
      );
    }

    function deliverAndSend(isBrandNewVault) {
      if (!insertTextIntoGeminiEditor(msg)) {
        fallbackClipboard("Could not focus Gemini input.");
        return;
      }
      let sent = false;
      [140, 380, 760].forEach(function (delay) {
        window.setTimeout(function () {
          if (sent) return;
          if (clickGeminiSendButton()) {
            sent = true;
            const showedReminder = markFirstRunSyncDone();
            if (!showedReminder) {
              showMiniToast("Sync backup sent to hidden [BARDA-SYNC-VAULT] chat!");
            }
            if (cb) {
              cb("Sync backup sent to hidden [BARDA-SYNC-VAULT] chat.", true);
            }
            watchAndHideNewVaultChat();
          }
        }, delay);
      });
      window.setTimeout(function () {
        if (!sent) {
          showMiniToast("Sync backup filled — press Enter to send.");
          if (cb) cb("Sync backup filled into Ask Gemini — press Enter to send.", true);
          if (isBrandNewVault) watchAndHideNewVaultChat();
        }
      }, 920);
    }

    const curId = extractChatIdFromPath(location.pathname);
    const alreadyInVault =
      !!curId &&
      ((wsData.syncChatId && curId === wsData.syncChatId) || !!scanLatestSyncFromCurrentChat());
    if (alreadyInVault) {
      if (wsData.syncChatId !== curId) {
        wsData.syncChatId = curId;
        try {
          localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(wsData));
        } catch (_) {}
        applyHideFolderedChats();
      }
      deliverAndSend(false);
      return;
    }

    // Reuse existing hidden Sync Vault chat if present in sidebar
    const existingVault = findSyncVaultChatInSidebar();
    if (existingVault) {
      showMiniToast("Opening hidden Sync Vault...");
      if (cb) cb("Opening hidden [BARDA-SYNC-VAULT] chat...", true);
      existingVault.link.click();
      pollUntil(
        function () {
          return extractChatIdFromPath(location.pathname) === existingVault.id && findGeminiEditor();
        },
        140,
        4200,
        function () {
          deliverAndSend(false);
        },
        function () {
          fallbackClipboard("Timed out opening hidden Sync Vault.");
        }
      );
      return;
    }

    // Otherwise start a fresh dedicated New Chat (never pollute the user's current conversation)
    const hasTurns = !!document.querySelector("user-query, .user-query-bubble-with-background");
    if (!curId && !hasTurns && findGeminiEditor()) {
      deliverAndSend(true);
      return;
    }

    const newChatBtn = findNewChatButton();
    if (!newChatBtn) {
      fallbackClipboard('Could not locate "New chat" button.');
      return;
    }
    showMiniToast("Creating dedicated Sync Vault chat...");
    if (cb) cb("Opening a new hidden [BARDA-SYNC-VAULT] chat...", true);
    newChatBtn.click();
    pollUntil(
      function () {
        return !extractChatIdFromPath(location.pathname) && findGeminiEditor();
      },
      140,
      4200,
      function () {
        deliverAndSend(true);
      },
      function () {
        fallbackClipboard("Timed out opening New chat.");
      }
    );
  }

  function scanLatestSyncFromCurrentChat() {
    // 1. Prefer dedicated user-query elements so AI replies can never spoof/corrupt the backup payload
    const queries = document.querySelectorAll(
      'user-query, user-query-content, .user-query-bubble-with-background, .query-text, [class*="user-query"], [class*="query-text"], [data-message-author-role="user"]'
    );
    for (let i = queries.length - 1; i >= 0; i--) {
      const el = queries[i];
      const p1 = parseSyncPayloadFromText(el.textContent || "");
      if (p1) return p1;
      if (el.innerText) {
        const p2 = parseSyncPayloadFromText(el.innerText);
        if (p2) return p2;
      }
    }

    // 2. Resilient fallback for newer Gemini UI skins: scan non-AI message containers inside the active chat
    const chatRoot = document.querySelector("chat-window, conversation-container, infinite-scroller, main");
    if (chatRoot) {
      const blocks = chatRoot.querySelectorAll("div, section, article");
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (
          b.closest(
            "model-response, message-content, .markdown, #" +
              WS_SYNC_PANEL_ID +
              ", #" +
              WS_HOST_ID +
              ", #gd-hud-host, side-navigation-v2, side-navigation-content"
          )
        ) {
          continue;
        }
        const t = b.textContent || "";
        if (!t.includes("SYNC-") || t.length > 120000) continue;
        // Skip wrapper containers that also include AI model responses
        if (b.querySelector("model-response, message-content")) continue;
        const parsed = parseSyncPayloadFromText(t);
        if (parsed) return parsed;
      }
    }
    return null;
  }

  function parseChatIdInput(rawInput) {
    const s = String(rawInput || "").trim();
    if (!s) return "";
    const fromPath = extractChatIdFromPath(s);
    if (fromPath) return fromPath;
    if (/^[a-zA-Z0-9_-]{6,80}$/.test(s)) return s;
    return "";
  }

  function setLinkedSyncChatId(chatId) {
    const clean = parseChatIdInput(chatId);
    if (!clean) return false;
    wsData.syncChatId = clean;
    try {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(wsData));
    } catch (_) {}
    applyHideFolderedChats();
    refreshSyncPagePanelStatus();
    return true;
  }

  function openSyncVaultChat(cb) {
    const vault = findSyncVaultChatInSidebar();
    const targetId = wsData.syncChatId || (vault && vault.id) || "";
    if (!targetId) {
      if (cb) cb("No Sync Chat linked yet — click Push Sync first or paste a chat URL.");
      return false;
    }
    if (cb) cb("Opening Sync Chat (/app/" + targetId.slice(0, 10) + "...)");
    navigateToChat(targetId);
    return true;
  }

  function openDataSyncingPage() {
    // Navigate via Gemini's native Settings -> Data Syncing item (falls back to /import route)
    const settingsBtn = document.querySelector(
      'side-navigation-v2 button[aria-label*="Setting" i], side-navigation-content button[aria-label*="Setting" i], side-navigation-v2 button[aria-label*="Cài đặt" i], side-navigation-content button[aria-label*="Cài đặt" i], side-navigation-content button:has(mat-icon[fonticon="settings"])'
    );
    if (settingsBtn) {
      settingsBtn.click();
      pollUntil(
        function () {
          return document.querySelector('[data-gd-data-sync-item="1"]');
        },
        80,
        1200,
        function (item) {
          item.click();
        },
        function () {
          window.location.href = "/import";
        }
      );
      return;
    }
    window.location.href = "/import";
  }

  function applySyncPayloadObject(parsed) {
    const prevSyncChatId = wsData.syncChatId || "";
    const cleanWs = sanitizeWorkspaceData({
      folders: parsed.folders,
      prompts: parsed.prompts,
      syncChatId: parsed.syncChatId || prevSyncChatId,
    });
    wsData = cleanWs;
    try {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(wsData));
    } catch (_) {}

    const bridge = window.__GEMINI_DESKTOP_HUD_BRIDGE__;
    if (bridge && typeof bridge.applyImportedPrefs === "function" && parsed.prefs && typeof parsed.prefs === "object") {
      bridge.applyImportedPrefs(parsed.prefs);
    } else if (bridge && typeof bridge.persistWorkspaceMirror === "function") {
      bridge.persistWorkspaceMirror();
    }
    syncConfigFromBridge();
    renderSidebarFolders();
    applyHideFolderedChats();
  }

  function restoreSyncFromChat(cb, explicitChatId) {
    const requestedId = explicitChatId ? parseChatIdInput(explicitChatId) : "";
    const curId = extractChatIdFromPath(location.pathname);

    if (!requestedId || curId === requestedId) {
      const parsed = scanLatestSyncFromCurrentChat();
      if (parsed) {
        if (curId && wsData.syncChatId !== curId) {
          setLinkedSyncChatId(curId);
        }
        if (cb) cb("Found sync backup — review preview & confirm.", true);
        openSyncConfirmModal(parsed, "Sync Vault Chat", cb);
        return;
      }
    }

    const vault = findSyncVaultChatInSidebar();
    const targetId = requestedId || wsData.syncChatId || (vault && vault.id) || "";
    if (!targetId) {
      if (cb) {
        cb("No Sync Chat linked yet. Paste your Sync Chat URL below or click Push Sync first.", false);
      }
      return;
    }

    if (requestedId) {
      setLinkedSyncChatId(requestedId);
    }

    const nav = document.querySelector("side-navigation-v2, side-navigation-content");
    let sidebarLink = vault && vault.id === targetId ? vault.link : null;
    if (!sidebarLink && nav) {
      const links = nav.querySelectorAll('a[href*="/app/"]');
      for (let i = 0; i < links.length; i++) {
        if (links[i].closest("#" + WS_SIDEBAR_ID)) continue;
        if (extractChatIdFromPath(links[i].getAttribute("href") || "") === targetId) {
          sidebarLink = links[i];
          break;
        }
      }
    }

    showMiniToast("Opening Sync Vault to load backup...");
    if (cb) cb("Opening Sync Chat (/app/" + targetId.slice(0, 10) + "...)...", true);

    if (sidebarLink) {
      sidebarLink.click();
      pollUntil(
        function () {
          return scanLatestSyncFromCurrentChat();
        },
        220,
        7000,
        function (found) {
          setLinkedSyncChatId(targetId);
          openSyncConfirmModal(found, "Sync Vault Chat", cb);
        },
        function () {
          showMiniToast("Sync Vault opened — scroll to latest backup message and click Restore again.");
        }
      );
      return;
    }

    // Not loaded in sidebar (e.g., pasted URL on a fresh PC): survive full page navigation cleanly
    try {
      sessionStorage.setItem(PENDING_RESTORE_KEY, targetId);
    } catch (_) {}
    window.location.href = "/app/" + encodeURIComponent(targetId);
  }

  function exportBackupFile() {
    const payload = buildSyncPayloadObject();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "barda-backup.json";
    document.body.appendChild(a);
    a.click();
    if (a.parentNode) a.parentNode.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 3000);
    return "Exported barda-backup.json";
  }

  function importBackupFile(file, cb) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const text = String(reader.result || "");
        const hasMarker = SYNC_MARKER_PAIRS.some(function (spec) {
          return text.includes(spec.start);
        });
        const parsed = hasMarker ? parseSyncPayloadFromText(text) : JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || parsed.v !== 1) {
          if (cb) cb("Invalid backup file format.");
          return;
        }
        if (cb) cb("Backup loaded — review preview & confirm.");
        openSyncConfirmModal(parsed, "JSON File (" + (file.name || "backup.json") + ")", cb);
      } catch (_) {
        if (cb) cb("Failed to parse JSON backup file.");
      }
    };
    reader.onerror = function () {
      if (cb) cb("Could not read selected file.");
    };
    reader.readAsText(file);
  }

  // --- Page CSS for Sidebar Folders, Hidden Foldered Chats & Toast ---
  function ensurePageStyle() {
    if (!document.documentElement) return;
    let style = document.getElementById(WS_STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = WS_STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = `
      [data-gd-folder-hidden="1"],
      [data-gd-sync-chat-hidden="1"] {
        display: none !important;
      }

      #${WS_SIDEBAR_ID} {
        margin: 6px 10px 8px 10px;
        padding: 4px 0 6px 0;
        border-bottom: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.1));
        font-family: "Google Sans", "Inter", system-ui, sans-serif;
        color: var(--gd-on-surface, #e3e3e3);
      }

      .gd-ws-bar-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 4px 8px 6px 8px;
      }

      .gd-ws-bar-title {
        font-size: 11.5px;
        font-weight: 500;
        color: var(--gd-on-surface-muted, #c4c7c5);
        letter-spacing: 0.02em;
      }

      .gd-ws-bar-actions {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .gd-ws-mini-btn {
        appearance: none;
        border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.12));
        background: transparent;
        color: var(--gd-on-surface-muted, #c4c7c5);
        border-radius: 999px;
        height: 22px;
        padding: 0 8px;
        font-size: 11px;
        font-family: inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
      }

      .gd-ws-mini-btn:hover {
        background: rgba(128, 128, 128, 0.16);
        color: var(--gd-on-surface, #e3e3e3);
        border-color: var(--gd-accent, #a8c7fa);
      }

      .gd-ws-folder-row {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 5px 8px;
        border-radius: 10px;
        cursor: pointer;
        font-size: 13px;
        color: var(--gd-on-surface, #e3e3e3);
        transition: background-color 110ms ease;
      }

      .gd-ws-folder-row.sub {
        padding-left: 22px;
      }

      .gd-ws-folder-row:hover {
        background: rgba(128, 128, 128, 0.14);
      }

      .gd-ws-chev {
        width: 12px;
        font-size: 10px;
        color: var(--gd-on-surface-muted, #c4c7c5);
        text-align: center;
        flex-shrink: 0;
      }

      .gd-ws-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
      }

      .gd-ws-fname {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 450;
      }

      .gd-ws-count {
        font-size: 11px;
        color: var(--gd-on-surface-muted, #c4c7c5);
        opacity: 0.78;
        flex-shrink: 0;
      }

      .gd-ws-add-here {
        appearance: none;
        border: none;
        background: transparent;
        color: var(--gd-on-surface-muted, #c4c7c5);
        width: 20px;
        height: 20px;
        border-radius: 999px;
        font-size: 14px;
        line-height: 20px;
        padding: 0;
        cursor: pointer;
        opacity: 0;
        flex-shrink: 0;
        transition: opacity 110ms ease, background-color 110ms ease, color 110ms ease;
      }

      .gd-ws-folder-row:hover .gd-ws-add-here {
        opacity: 0.9;
      }

      .gd-ws-add-here:hover {
        background: rgba(128, 128, 128, 0.22);
        color: var(--gd-accent, #a8c7fa);
      }

      .gd-ws-chat-row {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px 8px 4px 26px;
        border-radius: 8px;
        font-size: 12.5px;
        color: var(--gd-on-surface-muted, #c4c7c5);
        cursor: pointer;
        transition: background-color 110ms ease, color 110ms ease;
      }

      .gd-ws-chat-row.sub {
        padding-left: 38px;
      }

      .gd-ws-chat-row:hover {
        background: rgba(128, 128, 128, 0.14);
        color: var(--gd-on-surface, #e3e3e3);
      }

      .gd-ws-chat-row.active {
        background: color-mix(in srgb, var(--gd-accent, #a8c7fa) 16%, transparent);
        color: var(--gd-on-surface, #e3e3e3);
      }

      .gd-ws-chat-title {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      html[data-gd-anti-peeking="1"] .gd-ws-chat-title[data-gd-ws-peek="1"] {
        font-size: 0 !important;
        line-height: 16px !important;
        color: transparent !important;
      }

      html[data-gd-anti-peeking="1"] .gd-ws-chat-title[data-gd-ws-peek="1"]::after {
        content: "";
        display: inline-block;
        width: 90%;
        min-width: 110px;
        max-width: 170px;
        height: 2px;
        border-radius: 9999px;
        background: color-mix(in srgb, var(--gd-on-surface-muted, #c4c7c5) 42%, transparent);
        vertical-align: middle;
      }

      .gd-ws-empty {
        padding: 4px 10px 6px 10px;
        font-size: 11.5px;
        color: var(--gd-on-surface-muted, #c4c7c5);
        opacity: 0.72;
      }

      #gd-ws-toast {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%) translateY(10px);
        z-index: 2147483646;
        padding: 9px 16px;
        border-radius: 999px;
        background: var(--gd-surface-mid, var(--gd-surface-high, #282a2c));
        backdrop-filter: var(--gd-glass-blur, none);
        -webkit-backdrop-filter: var(--gd-glass-blur, none);
        color: var(--gd-on-surface, #e3e3e3);
        border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.14));
        box-shadow: var(--gd-glass-shadow, 0 8px 28px rgba(0, 0, 0, 0.45));
        font: 500 12.5px/1.3 "Google Sans", system-ui, sans-serif;
        opacity: 0;
        pointer-events: none;
        transition: opacity 150ms ease, transform 150ms ease;
      }

      #gd-ws-toast[data-show="1"] {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }

      /* First-run onboarding Sync pill next to top-right Secret/Temporary Chat */
      #${WS_FIRST_RUN_SYNC_BTN_ID} {
        position: fixed;
        z-index: 2147483640;
        height: 34px;
        padding: 0 13px;
        border-radius: 999px;
        border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.16));
        background: var(--gd-surface-mid, rgba(30, 31, 32, 0.78));
        backdrop-filter: var(--gd-glass-blur, none);
        -webkit-backdrop-filter: var(--gd-glass-blur, none);
        box-shadow: var(--gd-glass-shadow, 0 4px 16px rgba(0, 0, 0, 0.28));
        color: var(--gd-on-surface, #e3e3e3);
        font: 500 13px/1 "Google Sans", "Inter", system-ui, sans-serif;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: border-color 140ms ease, background-color 140ms ease, transform 120ms ease;
      }

      #${WS_FIRST_RUN_SYNC_BTN_ID}:hover {
        border-color: var(--gd-accent, #a8c7fa);
        background: var(--gd-accent-bg, rgba(168, 199, 250, 0.2));
        transform: translateY(-0.5px);
      }

      /* Per-bubble Sync action button styled natively alongside Copy & Edit */
      .gd-bubble-sync-btn {
        appearance: none;
        height: 36px;
        padding: 0 10px;
        margin-right: 2px;
        border-radius: 999px;
        border: none;
        background: transparent;
        color: var(--gd-on-surface-muted, #c4c7c5);
        font: 500 12.5px/1 "Google Sans", "Inter", system-ui, sans-serif;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        align-self: center;
        vertical-align: middle;
        flex-shrink: 0;
        transition: background-color 140ms ease, color 140ms ease;
      }

      .gd-bubble-sync-btn svg {
        stroke-width: 1.7;
      }

      .gd-bubble-sync-btn:hover {
        background: color-mix(in srgb, var(--gd-on-surface, #e3e3e3) 10%, transparent);
        color: var(--gd-on-surface, #e3e3e3);
      }

      #${WS_IMPORT_SUBHEAD_ID} {
        margin: 8px 0 16px 0;
        font-family: "Google Sans", "Inter", system-ui, -apple-system, sans-serif;
        font-size: 22px;
        font-weight: 400;
        line-height: 1.3;
        color: var(--gd-on-surface, #e3e3e3);
      }

      /* Theme & Glass-matched Barda Syncing section pinned at the TOP of Data Syncing */
      #${WS_SYNC_PANEL_ID} {
        margin: 18px 0 30px 0;
        padding: 22px 24px;
        border-radius: 20px;
        background: var(--gd-surface-mid, rgba(30, 31, 32, 0.72));
        backdrop-filter: var(--gd-glass-blur, none);
        -webkit-backdrop-filter: var(--gd-glass-blur, none);
        border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.14));
        box-shadow: var(--gd-glass-shadow, 0 8px 28px rgba(0, 0, 0, 0.28));
        color: var(--gd-on-surface, #e3e3e3);
        font-family: "Google Sans", "Inter", system-ui, -apple-system, sans-serif;
        max-width: 780px;
        width: 100%;
        box-sizing: border-box;
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-title {
        font-size: 22px;
        font-weight: 500;
        margin: 0 0 6px 0;
        color: var(--gd-on-surface, #e3e3e3);
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-desc {
        font-size: 13.5px;
        line-height: 1.5;
        color: var(--gd-on-surface-muted, #c4c7c5);
        margin: 0 0 16px 0;
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 12px;
        background: var(--gd-surface-low, rgba(0, 0, 0, 0.22));
        border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.1));
        font-size: 12.5px;
        color: var(--gd-on-surface-muted, #c4c7c5);
        margin-bottom: 14px;
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-input {
        flex: 1;
        min-width: 240px;
        height: 36px;
        padding: 0 12px;
        border-radius: 10px;
        border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.16));
        background: var(--gd-surface-low, rgba(0, 0, 0, 0.28));
        color: var(--gd-on-surface, #e3e3e3);
        font: 400 13px/1.2 inherit;
        outline: none;
        box-sizing: border-box;
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-input:focus {
        border-color: var(--gd-accent, #a8c7fa);
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-btn {
        appearance: none;
        height: 36px;
        padding: 0 16px;
        border-radius: 999px;
        border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.16));
        background: var(--gd-surface-low, transparent);
        color: var(--gd-on-surface, #e3e3e3);
        font: 500 13px/1 inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: background-color 120ms ease, border-color 120ms ease;
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-btn:hover {
        background: var(--gd-accent-bg, rgba(168, 199, 250, 0.16));
        border-color: var(--gd-accent, #a8c7fa);
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-btn.primary {
        background: var(--gd-accent, #a8c7fa);
        color: var(--gd-on-accent, #041e49);
        border-color: transparent;
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-btn.primary:hover {
        filter: brightness(1.06);
      }

      #${WS_SYNC_PANEL_ID} .gd-sync-status {
        font-size: 12.5px;
        color: var(--gd-on-surface-muted, #c4c7c5);
        margin-top: 4px;
        min-height: 18px;
      }
    `;
  }

  function applyHideFolderedChats() {
    const nav = document.querySelector("side-navigation-v2, side-navigation-content");
    if (!nav) return;

    const prevFolderHidden = nav.querySelectorAll('[data-gd-folder-hidden="1"]');
    for (let i = 0; i < prevFolderHidden.length; i++) {
      prevFolderHidden[i].removeAttribute("data-gd-folder-hidden");
    }
    const prevSyncHidden = nav.querySelectorAll('[data-gd-sync-chat-hidden="1"]');
    for (let i = 0; i < prevSyncHidden.length; i++) {
      prevSyncHidden[i].removeAttribute("data-gd-sync-chat-hidden");
    }

    const hideFoldered = !!(config.extFolders && config.extHideFolderedChats);
    const folderedIds = hideFoldered ? getAllFolderedChatIds() : null;
    const links = nav.querySelectorAll('a[href*="/app/"]');
    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      if (link.closest("#" + WS_SIDEBAR_ID)) continue;
      const cid = extractChatIdFromPath(link.getAttribute("href") || "");
      if (!cid) continue;
      const row = findSingleChatRow(link);
      if (!row) continue;

      const txt = (link.textContent || "").replace(/\s+/g, " ").trim();
      if ((wsData.syncChatId && cid === wsData.syncChatId) || SYNC_VAULT_TITLE_RE.test(txt)) {
        row.setAttribute("data-gd-sync-chat-hidden", "1");
        continue;
      }
      if (hideFoldered && folderedIds && folderedIds.has(cid)) {
        row.setAttribute("data-gd-folder-hidden", "1");
      }
    }
  }

  function refreshSyncPagePanelStatus(customStatus) {
    const panel = document.getElementById(WS_SYNC_PANEL_ID);
    if (!panel) return;
    const vault = findSyncVaultChatInSidebar();
    const linkedId = wsData.syncChatId || (vault && vault.id) || "";
    const metaLabel = panel.querySelector("[data-gd-sync-meta-label]");
    const openBtn = panel.querySelector("[data-gd-sync-open-btn]");
    const statusEl = panel.querySelector(".gd-sync-status");
    if (metaLabel) {
      metaLabel.textContent = linkedId
        ? "Linked Sync Chat: /app/" + linkedId
        : "No Sync Chat linked yet — click Push Sync or paste an existing Sync Chat URL below";
    }
    if (openBtn) {
      openBtn.disabled = !linkedId;
      openBtn.style.opacity = linkedId ? "1" : "0.48";
    }
    if (typeof customStatus === "string" && statusEl) {
      statusEl.textContent = customStatus;
    }
  }

  function findImportPageMount() {
    const main = document.querySelector("main, bard-sidenav-content, mat-sidenav-content");
    if (!main) return null;
    const headings = main.querySelectorAll("h1, h2, h3, [role='heading']");
    let importMemHeading = null;
    let importChatsHeading = null;
    for (let i = 0; i < headings.length; i++) {
      const el = headings[i];
      if (el.id === WS_IMPORT_SUBHEAD_ID || el.closest("#" + WS_SYNC_PANEL_ID)) continue;
      const t = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (
        el.getAttribute("data-gd-sync-page-heading") === "1" ||
        t === "import memory to gemini" ||
        t === "nhập bộ nhớ vào gemini"
      ) {
        importMemHeading = el;
      } else if (t === "import chats" || t === "nhập cuộc trò chuyện") {
        importChatsHeading = el;
      }
    }
    // Always pin Barda Syncing right below the top page title (never at the bottom)
    const topHeading = importMemHeading || importChatsHeading;
    if (!topHeading) return null;

    let headerNode = topHeading;
    const headTextLen = (topHeading.textContent || "").trim().length;
    while (headerNode.parentElement && headerNode.parentElement !== main) {
      const parent = headerNode.parentElement;
      if (parent.querySelector("textarea, input, button, #" + WS_SYNC_PANEL_ID)) break;
      if (importChatsHeading && topHeading !== importChatsHeading && parent.contains(importChatsHeading)) break;
      if ((parent.textContent || "").trim().length > headTextLen + 80) break;
      const cs = window.getComputedStyle(parent);
      const isRowFlex = cs.display.indexOf("flex") !== -1 && cs.flexDirection !== "column";
      const isHeaderTag = parent.tagName === "HEADER" || /header|title/i.test(parent.className || "");
      const isScrollCol = cs.overflowY === "auto" || cs.overflowY === "scroll";
      if (isScrollCol || (!isRowFlex && !isHeaderTag)) break;
      headerNode = parent;
    }

    if (!headerNode.parentElement) return null;
    return {
      parent: headerNode.parentElement,
      after: headerNode,
      topHeading: topHeading,
      isImportMemTitle: !!importMemHeading,
    };
  }

  function ensureDataSyncPageHeadings(mount, panel) {
    if (mount.isImportMemTitle && mount.topHeading) {
      if (mount.topHeading.getAttribute("data-gd-sync-page-heading") !== "1") {
        mount.topHeading.setAttribute("data-gd-orig-title", (mount.topHeading.textContent || "").trim());
        mount.topHeading.setAttribute("data-gd-sync-page-heading", "1");
      }
      if ((mount.topHeading.textContent || "").trim() !== "Data Syncing") {
        mount.topHeading.textContent = "Data Syncing";
      }
      let subhead = document.getElementById(WS_IMPORT_SUBHEAD_ID);
      if (!subhead) {
        subhead = h("h2", {
          id: WS_IMPORT_SUBHEAD_ID,
          "data-gd-ui": "1",
          text: "Import Data to Gemini",
        });
      }
      if (subhead.parentElement !== mount.parent || subhead.previousSibling !== panel) {
        mount.parent.insertBefore(subhead, panel.nextSibling);
      }
    }
  }

  function renderBardaSyncPageSection() {
    const existing = document.getElementById(WS_SYNC_PANEL_ID);
    const existingSub = document.getElementById(WS_IMPORT_SUBHEAD_ID);
    const mount = findImportPageMount();
    if (!mount) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      if (existingSub && existingSub.parentNode) existingSub.parentNode.removeChild(existingSub);
      return;
    }
    if (existing && existing.isConnected) {
      // Keep pinned right below the top heading even if Angular hydrates sections after us
      if (existing.parentElement !== mount.parent || existing.previousSibling !== mount.after) {
        mount.parent.insertBefore(existing, mount.after.nextSibling);
      }
      ensureDataSyncPageHeadings(mount, existing);
      refreshSyncPagePanelStatus();
      return;
    }

    const statusEl = h("div", {
      className: "gd-sync-status",
      text: "Backup stores themes, glassmorphism, folders, prompts & privacy preferences inside your private Gemini account.",
    });

    const urlInput = h("input", {
      type: "text",
      className: "gd-sync-input",
      placeholder: "Paste Sync Chat URL or ID (e.g. https://gemini.google.com/app/...) to link & restore",
      value: wsData.syncChatId ? "https://gemini.google.com/app/" + wsData.syncChatId : "",
    });

    const jsonInput = h("input", {
      type: "file",
      accept: "application/json,.json",
      style: { display: "none" },
      onChange: function () {
        const f = jsonInput.files && jsonInput.files[0];
        jsonInput.value = "";
        if (!f) return;
        importBackupFile(f, function (msg) {
          refreshSyncPagePanelStatus(msg);
        });
      },
    });

    const metaLabel = h("span", { "data-gd-sync-meta-label": "1", text: "" });
    const openChatBtn = h("button", {
      type: "button",
      className: "gd-sync-btn",
      "data-gd-sync-open-btn": "1",
      text: "Open Sync Chat",
      onClick: function () {
        openSyncVaultChat(function (msg) {
          refreshSyncPagePanelStatus(msg);
        });
      },
    });

    const panel = h("section", { id: WS_SYNC_PANEL_ID, "data-gd-ui": "1" }, [
      h("h2", { className: "gd-sync-title", text: "Barda Syncing" }),
      h("p", {
        className: "gd-sync-desc",
        text: "Zero-server sync for your Barda preferences, themes, folders, and Prompt Library using a dedicated hidden [BARDA-SYNC-VAULT] chat or an offline JSON file.",
      }),
      h("div", { className: "gd-sync-meta" }, [metaLabel, openChatBtn]),
      h("div", { className: "gd-sync-row" }, [
        h("button", {
          type: "button",
          className: "gd-sync-btn primary",
          text: "Push Sync",
          onClick: function () {
            pushSyncToChat(function (msg) {
              refreshSyncPagePanelStatus(msg);
            });
          },
        }),
        h("button", {
          type: "button",
          className: "gd-sync-btn",
          text: "Restore Sync",
          onClick: function () {
            const explicit = parseChatIdInput(urlInput.value);
            restoreSyncFromChat(function (msg) {
              refreshSyncPagePanelStatus(msg);
            }, explicit);
          },
        }),
        h("button", {
          type: "button",
          className: "gd-sync-btn",
          text: "Export JSON",
          onClick: function () {
            refreshSyncPagePanelStatus(exportBackupFile());
          },
        }),
        h("button", {
          type: "button",
          className: "gd-sync-btn",
          text: "Import JSON",
          onClick: function () {
            jsonInput.click();
          },
        }),
      ]),
      h("div", { className: "gd-sync-row" }, [
        urlInput,
        h("button", {
          type: "button",
          className: "gd-sync-btn",
          text: "Point & Restore",
          onClick: function () {
            const cid = parseChatIdInput(urlInput.value);
            if (!cid) {
              refreshSyncPagePanelStatus("Invalid chat URL or ID. Paste a link like https://gemini.google.com/app/...");
              urlInput.focus();
              return;
            }
            setLinkedSyncChatId(cid);
            restoreSyncFromChat(function (msg) {
              refreshSyncPagePanelStatus(msg);
            }, cid);
          },
        }),
      ]),
      jsonInput,
      statusEl,
    ]);

    mount.parent.insertBefore(panel, mount.after.nextSibling);
    ensureDataSyncPageHeadings(mount, panel);
    refreshSyncPagePanelStatus();
  }

  // --- First-Run Onboarding Sync Button next to Top-Right Secret / Temporary Chat ---
  function isGeminiLoggedIn() {
    if (location.hostname !== "gemini.google.com") return false;
    const nav = document.querySelector("side-navigation-v2, side-navigation-content");
    if (!nav) return false;
    if (
      document.querySelector(
        'top-bar-actions a[href*="accounts.google.com"], header a[href*="accounts.google.com"], top-bar-actions a[href*="ServiceLogin"]'
      )
    ) {
      return false;
    }
    return !!nav.querySelector(
      'conversations-list, .conversations-container, [data-test-id="new-chat-button"], mat-icon[fonticon="settings"], button[aria-label*="Setting" i], button[aria-label*="Cài đặt" i]'
    );
  }

  function findSecretChatButton() {
    if (window.__GEMINI_DESKTOP_SPLIT_PANE__ === "right" || window.innerWidth < 460) return null;
    const isNewChatRoute = /^\/(?:u\/\d+\/)?app\/?$/.test(location.pathname);
    const candidates = document.querySelectorAll(
      "top-bar-actions button, .top-bar-actions button, bard-header button, header button, bard-sidenav-content button, main button"
    );
    const rejectRe = /share|chia sẻ|more_vert|more options|tùy chọn|google account|tài khoản|sign in|đăng nhập|menu|close|settings|cài đặt/i;
    const secretRe = /temporary|incognito|secret|ephemeral|tạm thời|ẩn danh|temp_chat|chat_dashed|masked/i;
    let fallbackBtn = null;
    let fallbackRight = -1;

    for (let i = 0; i < candidates.length; i++) {
      const btn = candidates[i];
      if (
        btn.id === WS_FIRST_RUN_SYNC_BTN_ID ||
        btn.closest(
          "side-navigation-v2, side-navigation-content, input-container, rich-textarea, #" +
            WS_SYNC_PANEL_ID +
            ", #" +
            WS_HOST_ID
        )
      ) {
        continue;
      }
      const rect = btn.getBoundingClientRect();
      if (
        rect.width < 22 ||
        rect.width > 76 ||
        rect.height < 22 ||
        rect.height > 76 ||
        rect.top < 0 ||
        rect.top > 108 ||
        rect.right < window.innerWidth - 220
      ) {
        continue;
      }
      const iconEl = btn.querySelector("mat-icon, .google-symbols");
      const iconName = iconEl
        ? (iconEl.getAttribute("fonticon") || iconEl.getAttribute("data-mat-icon-name") || iconEl.textContent || "")
        : "";
      const meta = [
        btn.getAttribute("aria-label") || "",
        btn.getAttribute("mattooltip") || "",
        btn.getAttribute("title") || "",
        btn.getAttribute("data-test-id") || "",
        iconName,
        btn.textContent || "",
      ]
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      if (rejectRe.test(meta)) continue;
      if (btn.querySelector('img[src*="googleusercontent.com"], img[src*="ggpht.com"]')) continue;

      if (secretRe.test(meta)) return btn;

      // On /app new chat screen, the standalone top-right icon button is the Temporary/Secret chat button
      if (
        isNewChatRoute &&
        (iconEl || btn.querySelector("svg")) &&
        (btn.textContent || "").trim().length <= 24 &&
        rect.right > fallbackRight
      ) {
        fallbackBtn = btn;
        fallbackRight = rect.right;
      }
    }
    return fallbackBtn;
  }

  function renderFirstRunSyncButton() {
    const existing = document.getElementById(WS_FIRST_RUN_SYNC_BTN_ID);
    if (!isFirstRunSyncPending() || !isGeminiLoggedIn()) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }
    const secretBtn = findSecretChatButton();
    if (!secretBtn) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }

    let btn = existing;
    if (!btn) {
      btn = h(
        "button",
        {
          type: "button",
          id: WS_FIRST_RUN_SYNC_BTN_ID,
          "data-gd-ui": "1",
          title: "First-time Barda Sync — restore or back up themes, folders & prompts",
          onClick: function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            openWorkspaceModal("syncHub");
          },
        },
        [createSyncSvgIcon(15), h("span", { text: "Sync" })]
      );
      if (document.body) document.body.appendChild(btn);
    }

    const rect = secretBtn.getBoundingClientRect();
    btn.style.top = Math.max(6, Math.round(rect.top + (rect.height - 34) / 2)) + "px";
    btn.style.right = Math.max(12, Math.round(window.innerWidth - rect.left + 10)) + "px";
  }

  // --- Per-Bubble Sync Button next to Copy inside Sync Vault chats ---
  const BUBBLE_COPY_BTN_SELECTOR =
    'button[aria-label*="Copy" i], button[aria-label*="Sao chép" i], button[mattooltip*="Copy" i], button[data-test-id*="copy" i], button:has(mat-icon[fonticon="content_copy"]), button:has(mat-icon[data-mat-icon-name="content_copy"]), button:has(.google-symbols[data-mat-icon-name="content_copy"])';

  function findCopyButtonForBubble(queryEl) {
    if (!queryEl) return null;
    const direct = queryEl.querySelector(BUBBLE_COPY_BTN_SELECTOR);
    if (direct) return direct;
    const parent = queryEl.parentElement;
    if (
      parent &&
      !parent.querySelector("model-response") &&
      parent.querySelectorAll("user-query").length <= 1
    ) {
      const inParent = parent.querySelector(BUBBLE_COPY_BTN_SELECTOR);
      if (inParent) return inParent;
    }
    const nextSib = queryEl.nextElementSibling;
    if (nextSib && nextSib.tagName !== "MODEL-RESPONSE" && !nextSib.querySelector("model-response")) {
      const inSib = nextSib.querySelector(BUBBLE_COPY_BTN_SELECTOR);
      if (inSib) return inSib;
    }
    return null;
  }

  function syncBubbleButtons() {
    const queries = document.querySelectorAll('user-query, [data-message-author-role="user"]');
    if (!queries.length) return;
    const seen = new Set();
    for (let i = 0; i < queries.length; i++) {
      const q = queries[i];
      if (seen.has(q)) continue;
      seen.add(q);
      if (q.closest("#" + WS_SYNC_PANEL_ID + ", #" + WS_HOST_ID)) continue;

      const rawText = q.textContent || "";
      if (!rawText.includes("SYNC-")) continue;
      const parsed =
        parseSyncPayloadFromText(rawText) ||
        (q.innerText ? parseSyncPayloadFromText(q.innerText) : null);
      if (!parsed) continue;

      const copyBtn = findCopyButtonForBubble(q);
      if (!copyBtn) continue;

      let anchor = copyBtn;
      if (
        anchor.parentElement &&
        anchor.parentElement.children.length === 1 &&
        anchor.parentElement.tagName &&
        anchor.parentElement.tagName.indexOf("-") !== -1
      ) {
        anchor = anchor.parentElement;
      }
      const actionBar = anchor.parentElement;
      if (!actionBar) continue;

      const existing = actionBar.querySelector('[data-gd-bubble-sync-btn="1"]');
      if (existing) {
        existing.__gdSyncBubbleEl = q;
        continue;
      }

      const btn = h(
        "button",
        {
          type: "button",
          className: "gd-bubble-sync-btn",
          "data-gd-bubble-sync-btn": "1",
          "data-gd-ui": "1",
          title: "Preview & restore Barda theme, folders & settings from this bubble",
          onClick: function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            const targetEl = btn.__gdSyncBubbleEl || q;
            const fresh =
              parseSyncPayloadFromText(targetEl.textContent || "") ||
              (targetEl.innerText ? parseSyncPayloadFromText(targetEl.innerText) : null);
            if (!fresh) {
              showMiniToast("Could not read sync payload from this message.");
              return;
            }
            const curId = extractChatIdFromPath(location.pathname);
            if (curId && wsData.syncChatId !== curId) {
              setLinkedSyncChatId(curId);
            }
            openSyncConfirmModal(fresh, "Selected Backup Turn", null);
          },
        },
        [createSyncSvgIcon(16), h("span", { text: "Sync" })]
      );
      btn.__gdSyncBubbleEl = q;
      actionBar.insertBefore(btn, anchor);
    }
  }

  function scheduleBubbleSyncScan() {
    if (bubbleScanTimer) return;
    bubbleScanTimer = window.setTimeout(function () {
      bubbleScanTimer = 0;
      syncBubbleButtons();
    }, 220);
  }

  function findSidebarInsertionPoint(nav) {
    if (!nav) return null;
    // Wait for Gemini's conversations list so Folders mounts straight in place without jumping from the footer
    const convList = nav.querySelector("conversations-list, .conversations-container");
    if (convList && convList.parentElement) {
      return { parent: convList.parentElement, before: convList };
    }
    return null;
  }

  function renderSidebarFolders() {
    const existing = document.getElementById(WS_SIDEBAR_ID);
    if (!config.extFolders && !config.extPromptLibrary) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }

    const nav = document.querySelector("side-navigation-v2, side-navigation-content");
    if (!nav) return;
    // Skip when sidebar is collapsed narrow rail (< 140px)
    const nr = nav.getBoundingClientRect();
    if (nr.width > 0 && nr.width < 140) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }

    const mount = findSidebarInsertionPoint(nav);
    if (!mount) return;

    let box = existing;
    if (!box) {
      box = h("div", { id: WS_SIDEBAR_ID, "data-gd-ui": "1" });
    }
    if (box.parentElement !== mount.parent) {
      if (mount.before && mount.before.parentElement === mount.parent) {
        mount.parent.insertBefore(box, mount.before);
      } else {
        mount.parent.appendChild(box);
      }
    }

    while (box.firstChild) box.removeChild(box.firstChild);

    const actions = [];
    if (config.extPromptLibrary) {
      actions.push(
        h("button", {
          type: "button",
          className: "gd-ws-mini-btn",
          title: "Open Prompt Library (Ctrl+Shift+P)",
          text: "Prompts",
          onClick: function (ev) {
            ev.stopPropagation();
            openWorkspaceModal("prompts");
          },
        })
      );
    }
    if (config.extFolders) {
      actions.push(
        h("button", {
          type: "button",
          className: "gd-ws-mini-btn",
          title: "Manage Folders & Rearrange (Ctrl+Shift+F)",
          text: "Manage",
          onClick: function (ev) {
            ev.stopPropagation();
            openWorkspaceModal("folders");
          },
        })
      );
    }

    box.appendChild(
      h("div", { className: "gd-ws-bar-head" }, [
        h("span", {
          className: "gd-ws-bar-title",
          text: config.extFolders ? "Folders" : "Workspace",
        }),
        h("div", { className: "gd-ws-bar-actions" }, actions),
      ])
    );

    if (!config.extFolders) return;

    if (wsData.folders.length === 0) {
      box.appendChild(
        h("div", {
          className: "gd-ws-empty",
          text: 'Click "Manage" or Ctrl+Shift+F to create folders',
        })
      );
      return;
    }

    const activeChatId = extractChatIdFromPath(location.pathname);

    function renderFolderNode(folder, isSub) {
      const children = wsData.folders.filter(function (f) { return f.parentId === folder.id; });
      const totalCount =
        folder.chats.length +
        children.reduce(function (acc, ch) { return acc + ch.chats.length; }, 0);

      const addBtn = h("button", {
        type: "button",
        className: "gd-ws-add-here",
        title: "Add current open chat to " + folder.name,
        text: "+",
        onClick: function (ev) {
          ev.stopPropagation();
          const cur = getCurrentChatInfo();
          if (!cur) {
            showMiniToast("Open a chat first to save it into " + folder.name);
            return;
          }
          if (addChatToFolder(folder.id, cur)) {
            showMiniToast('Added to "' + folder.name + '"');
          } else {
            showMiniToast('Chat already in "' + folder.name + '"');
          }
        },
      });

      box.appendChild(
        h(
          "div",
          {
            className: "gd-ws-folder-row" + (isSub ? " sub" : ""),
            onClick: function () {
              folder.collapsed = !folder.collapsed;
              saveWorkspaceData();
            },
          },
          [
            h("span", { className: "gd-ws-chev", text: folder.collapsed ? "▸" : "▾" }),
            h("span", { className: "gd-ws-dot", style: { backgroundColor: folder.color } }),
            h("span", { className: "gd-ws-fname", text: folder.name }),
            h("span", { className: "gd-ws-count", text: String(totalCount) }),
            addBtn,
          ]
        )
      );

      if (!folder.collapsed) {
        for (let cIdx = 0; cIdx < folder.chats.length; cIdx++) {
          const ch = folder.chats[cIdx];
          const isCurrent = !!activeChatId && ch.id === activeChatId;
          const titleSpan = h("span", {
            className: "gd-ws-chat-title",
            text: ch.title,
          });
          if (config.antiPeeking && !isCurrent) {
            titleSpan.setAttribute("data-gd-ws-peek", "1");
          }
          box.appendChild(
            h(
              "div",
              {
                className: "gd-ws-chat-row" + (isSub ? " sub" : "") + (isCurrent ? " active" : ""),
                title: config.antiPeeking && !isCurrent ? "" : ch.title,
                onClick: function () {
                  navigateToChat(ch.id);
                },
              },
              [titleSpan]
            )
          );
        }
        for (let sIdx = 0; sIdx < children.length; sIdx++) {
          renderFolderNode(children[sIdx], true);
        }
      }
    }

    const roots = wsData.folders.filter(function (f) { return !f.parentId; });
    for (let i = 0; i < roots.length; i++) {
      renderFolderNode(roots[i], false);
    }
  }

  // --- Shadow DOM Modals (Material-3 + Glassmorphism, auto-synced to active theme!) ---
  function getWorkspaceModalCss() {
    return `
      :host {
        all: initial;
        --m-surface: #1e1f20;
        --m-card: #282a2c;
        --m-input: #131314;
        --m-text: #e3e3e3;
        --m-muted: #c4c7c5;
        --m-accent: #a8c7fa;
        --m-accent-bg: rgba(168, 199, 250, 0.2);
        --m-border: rgba(255, 255, 255, 0.12);
        --m-hover: rgba(255, 255, 255, 0.08);
        --m-blur: blur(16px) saturate(145%);
        --m-shadow: 0 24px 64px rgba(0, 0, 0, 0.54);
        font-family: "Google Sans", "Inter", "Segoe UI", Roboto, system-ui, sans-serif;
        color: var(--m-text);
      }

      * { box-sizing: border-box; }

      .ws-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483645;
        background: rgba(0, 0, 0, 0.56);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }

      .ws-backdrop.open { display: flex; }

      .ws-dialog {
        width: min(680px, 100%);
        max-height: min(86vh, 760px);
        background: var(--m-surface);
        backdrop-filter: var(--m-blur);
        -webkit-backdrop-filter: var(--m-blur);
        color: var(--m-text);
        border: 1px solid var(--m-border);
        border-radius: 24px;
        box-shadow: var(--m-shadow);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }

      .ws-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 18px 22px 14px 22px;
        border-bottom: 1px solid var(--m-border);
      }

      .ws-head-left {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .ws-title {
        margin: 0;
        font-size: 19px;
        font-weight: 500;
      }

      .ws-kbd {
        font-size: 11px;
        color: var(--m-muted);
        border: 1px solid var(--m-border);
        border-radius: 999px;
        padding: 3px 9px;
      }

      .ws-body {
        padding: 16px 22px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .ws-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 22px 16px 22px;
        border-top: 1px solid var(--m-border);
      }

      .ws-toolbar {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .ws-input,
      .ws-select,
      .ws-textarea {
        border-radius: 12px;
        border: 1px solid var(--m-border);
        background: var(--m-input);
        color: var(--m-text);
        font-family: inherit;
        font-size: 13.5px;
        outline: none;
      }

      .ws-select {
        appearance: none;
        -webkit-appearance: none;
        height: 36px;
        padding: 0 30px 0 12px;
        background-color: var(--m-input);
        color: var(--m-text);
        background-image: linear-gradient(45deg, transparent 50%, var(--m-muted) 50%),
          linear-gradient(135deg, var(--m-muted) 50%, transparent 50%);
        background-position: calc(100% - 15px) 50%, calc(100% - 10px) 50%;
        background-size: 5px 5px, 5px 5px;
        background-repeat: no-repeat;
        cursor: pointer;
      }

      .ws-select option {
        background-color: var(--m-input);
        color: var(--m-text);
      }

      .ws-input {
        height: 36px;
        padding: 0 12px;
      }

      .ws-textarea {
        width: 100%;
        min-height: 96px;
        padding: 10px 12px;
        resize: vertical;
        line-height: 1.45;
      }

      .ws-input:focus,
      .ws-select:focus,
      .ws-textarea:focus {
        border-color: var(--m-accent);
      }

      .ws-search {
        flex: 1;
        min-width: 180px;
      }

      .ws-btn {
        appearance: none;
        height: 34px;
        padding: 0 13px;
        border-radius: 999px;
        border: 1px solid var(--m-border);
        background: var(--m-card);
        color: var(--m-text);
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 500;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: border-color 120ms ease, background-color 120ms ease;
      }

      .ws-btn:hover {
        border-color: var(--m-accent);
        background: var(--m-hover);
      }

      .ws-btn.primary {
        border-color: var(--m-accent);
        background: var(--m-accent-bg);
        color: var(--m-text);
      }

      .ws-btn.danger:hover {
        border-color: #f87171;
        color: #fca5a5;
      }

      .ws-icon-btn {
        appearance: none;
        width: 26px;
        height: 26px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--m-muted);
        font-size: 12px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
      }

      .ws-icon-btn:hover {
        background: var(--m-hover);
        color: var(--m-text);
        border-color: var(--m-border);
      }

      .ws-icon-btn.danger:hover {
        color: #fca5a5;
        border-color: rgba(248, 113, 113, 0.4);
      }

      .ws-card {
        background: var(--m-card);
        border: 1px solid var(--m-border);
        border-radius: 16px;
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .ws-card.sub {
        margin-left: 22px;
      }

      .ws-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .ws-row-main {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1;
      }

      .ws-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        flex-shrink: 0;
      }

      .ws-name {
        font-size: 14px;
        font-weight: 500;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ws-sub {
        font-size: 12px;
        color: var(--m-muted);
      }

      .ws-chips {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }

      .ws-chip {
        appearance: none;
        padding: 4px 11px;
        border-radius: 999px;
        border: 1px solid var(--m-border);
        background: transparent;
        color: var(--m-muted);
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
      }

      .ws-chip.active {
        border-color: var(--m-accent);
        background: var(--m-accent-bg);
        color: var(--m-text);
      }

      .ws-color-dots {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .ws-color-dot {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: 1.5px solid rgba(255, 255, 255, 0.25);
        cursor: pointer;
        padding: 0;
      }

      .ws-color-dot.active {
        outline: 2px solid var(--m-accent);
        outline-offset: 2px;
      }

      .ws-chat-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 10px;
        border-radius: 10px;
        background: rgba(128, 128, 128, 0.08);
      }

      .ws-chat-item-name {
        flex: 1;
        min-width: 0;
        font-size: 13px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        cursor: pointer;
      }

      .ws-chat-item-name:hover {
        color: var(--m-accent);
      }

      .ws-preview {
        padding: 10px 12px;
        border-radius: 12px;
        background: var(--m-input);
        border: 1px solid var(--m-border);
        font-size: 12.5px;
        line-height: 1.45;
        white-space: pre-wrap;
        max-height: 160px;
        overflow-y: auto;
        color: var(--m-muted);
      }

      .ws-switch {
        position: relative;
        display: inline-block;
        width: 40px;
        height: 22px;
        flex-shrink: 0;
        cursor: pointer;
      }

      .ws-switch input {
        opacity: 0;
        width: 0;
        height: 0;
        position: absolute;
      }

      .ws-switch-track {
        position: absolute;
        inset: 0;
        border-radius: 999px;
        background: rgba(128, 128, 128, 0.28);
        border: 1px solid var(--m-border);
        transition: background-color 140ms ease, border-color 140ms ease;
      }

      .ws-switch-track::after {
        content: "";
        position: absolute;
        left: 2px;
        top: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: var(--m-muted);
        transition: transform 140ms ease, background-color 140ms ease;
      }

      .ws-switch input:checked + .ws-switch-track {
        background: var(--m-accent-bg);
        border-color: var(--m-accent);
      }

      .ws-switch input:checked + .ws-switch-track::after {
        transform: translateX(18px);
        background: var(--m-accent);
      }

      /* Mini CSS Theme & Workspace Sync Preview */
      .ws-sync-mock {
        display: flex;
        height: 122px;
        border-radius: 14px;
        overflow: hidden;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
        background-size: 100% 100%;
        background-repeat: no-repeat;
      }

      .ws-sync-mock-side {
        width: 31%;
        padding: 10px 9px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        overflow: hidden;
      }

      .ws-sync-mock-brand {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 10.5px;
        font-weight: 600;
        letter-spacing: 0.01em;
      }

      .ws-sync-mock-fitem {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 9.5px;
        opacity: 0.9;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .ws-sync-mock-line {
        height: 3px;
        border-radius: 999px;
        opacity: 0.42;
      }

      .ws-sync-mock-main {
        flex: 1;
        padding: 9px 12px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-width: 0;
      }

      .ws-sync-mock-top {
        display: flex;
        justify-content: flex-end;
      }

      .ws-sync-mock-badge {
        font-size: 9.5px;
        font-weight: 500;
        padding: 2px 8px;
        border-radius: 999px;
        white-space: nowrap;
      }

      .ws-sync-mock-bubble {
        align-self: flex-end;
        padding: 5px 10px;
        border-radius: 11px;
        max-width: 84%;
        line-height: 1.25;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .ws-sync-mock-ai {
        display: flex;
        flex-direction: column;
        gap: 4px;
        max-width: 72%;
      }

      .ws-sync-mock-pill {
        height: 20px;
        border-radius: 999px;
        padding: 0 7px 0 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 9px;
      }

      .ws-sync-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }

      .ws-sync-stat {
        padding: 9px 11px;
        border-radius: 12px;
        background: var(--m-input);
        border: 1px solid var(--m-border);
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }

      .ws-sync-stat-label {
        font-size: 10.5px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--m-muted);
      }

      .ws-sync-stat-val {
        font-size: 12.5px;
        font-weight: 500;
        color: var(--m-text);
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }

      .ws-swatch-row {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .ws-swatch {
        width: 13px;
        height: 13px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.25);
        display: inline-block;
        flex-shrink: 0;
      }

      .ws-tag-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11px;
        border: 1px solid var(--m-border);
        background: var(--m-card);
        color: var(--m-text);
      }
    `;
  }

  function syncModalThemeVars() {
    const host = document.getElementById(WS_HOST_ID);
    const bridge = window.__GEMINI_DESKTOP_HUD_BRIDGE__;
    if (!host || !bridge || typeof bridge.getPaletteInfo !== "function") return;
    const info = bridge.getPaletteInfo();
    const p = info.palette;
    const glassOn = !!info.glassOn;
    const blurCss = glassOn ? "blur(" + (info.blurPx || 16) + "px) saturate(145%)" : "none";
    const accent = p.accent || "#a8c7fa";
    if (p.isLight) {
      host.style.setProperty("--m-surface", glassOn ? hexToRgba(p.surface || "#ffffff", 0.86) : (p.surface || "#ffffff"));
      host.style.setProperty("--m-card", glassOn ? hexToRgba(p.surfaceLow || "#f0f4f9", 0.74) : (p.surfaceLow || "#f0f4f9"));
      host.style.setProperty("--m-input", p.bg || "#ffffff");
      host.style.setProperty("--m-text", p.text || "#1f1f1f");
      host.style.setProperty("--m-muted", p.muted || "#444746");
      host.style.setProperty("--m-accent", accent);
      host.style.setProperty("--m-accent-bg", hexToRgba(accent, 0.16));
      host.style.setProperty("--m-border", p.border || "rgba(31,31,31,0.12)");
      host.style.setProperty("--m-hover", "rgba(31,31,31,0.06)");
    } else {
      host.style.setProperty("--m-surface", glassOn ? hexToRgba(p.surfaceLow || "#1e1f20", 0.8) : (p.surfaceLow || "#1e1f20"));
      host.style.setProperty("--m-card", glassOn ? hexToRgba(p.surfaceMid || "#282a2c", 0.66) : (p.surfaceMid || "#282a2c"));
      host.style.setProperty("--m-input", p.bg || "#131314");
      host.style.setProperty("--m-text", p.text || "#e3e3e3");
      host.style.setProperty("--m-muted", p.muted || "#c4c7c5");
      host.style.setProperty("--m-accent", accent);
      host.style.setProperty("--m-accent-bg", hexToRgba(accent, 0.2));
      host.style.setProperty("--m-border", p.border || "rgba(255,255,255,0.12)");
      host.style.setProperty("--m-hover", "rgba(255,255,255,0.08)");
    }
    host.style.colorScheme = p.isLight ? "light" : "dark";
    host.style.setProperty("--m-blur", blurCss);
  }

  function ensureShadowHost() {
    let host = document.getElementById(WS_HOST_ID);
    if (!host && document.body) {
      host = h("div", { id: WS_HOST_ID, "data-gd-ui": "1" });
      document.body.appendChild(host);
    }
    if (!host) return null;
    if (!shadowRoot) {
      shadowRoot = host.shadowRoot || host.attachShadow({ mode: "open" });
    }
    syncModalThemeVars();
    return shadowRoot;
  }

  function closeWorkspaceModal() {
    activeModal = null;
    fillingPrompt = null;
    editingPromptId = null;
    pendingSyncRestore = null;
    if (shadowRoot) {
      const bd = shadowRoot.querySelector(".ws-backdrop");
      if (bd) bd.classList.remove("open");
    }
  }

  function moveArrayItem(arr, index, delta) {
    const next = index + delta;
    if (index < 0 || next < 0 || next >= arr.length) return false;
    const tmp = arr[index];
    arr[index] = arr[next];
    arr[next] = tmp;
    return true;
  }

  function renderFoldersModalBody(bodyEl) {
    let pickedColor = FOLDER_COLORS[wsData.folders.length % FOLDER_COLORS.length];

    // Quick add current open chat bar
    const curChat = getCurrentChatInfo();
    if (curChat && wsData.folders.length > 0) {
      const sel = h(
        "select",
        { className: "ws-select", style: { flex: "1", minWidth: "150px" } },
        wsData.folders.map(function (f) {
          return h("option", { value: f.id, text: (f.parentId ? "↳ " : "") + f.name });
        })
      );
      bodyEl.appendChild(
        h("div", { className: "ws-card" }, [
          h("div", { className: "ws-row" }, [
            h("div", { style: { minWidth: "0", flex: "1" } }, [
              h("div", { className: "ws-sub", text: "Current open chat" }),
              h("div", { className: "ws-name", text: curChat.title }),
            ]),
            sel,
            h("button", {
              type: "button",
              className: "ws-btn primary",
              text: "+ Save here",
              onClick: function () {
                if (addChatToFolder(sel.value, curChat)) {
                  showMiniToast("Saved chat to folder");
                  renderActiveModal();
                } else {
                  showMiniToast("Chat is already in that folder");
                }
              },
            }),
          ]),
        ])
      );
    }

    // Create new folder card
    const nameInput = h("input", {
      type: "text",
      className: "ws-input",
      placeholder: "New folder name...",
      maxlength: "40",
      style: { flex: "1", minWidth: "160px" },
    });

    const rootFolders = wsData.folders.filter(function (f) { return !f.parentId; });
    const parentSelect = h(
      "select",
      { className: "ws-select", title: "Optional parent folder" },
      [h("option", { value: "", text: "Top-level folder" })].concat(
        rootFolders.map(function (f) {
          return h("option", { value: f.id, text: "Inside: " + f.name });
        })
      )
    );

    const colorDots = FOLDER_COLORS.map(function (hex) {
      const dot = h("button", {
        type: "button",
        className: "ws-color-dot" + (hex === pickedColor ? " active" : ""),
        style: { backgroundColor: hex },
        title: hex,
        onClick: function () {
          pickedColor = hex;
          colorDots.forEach(function (d) {
            d.classList.toggle("active", d.title === hex);
          });
        },
      });
      return dot;
    });

    const addFolderBtn = h("button", {
      type: "button",
      className: "ws-btn primary",
      text: "+ Add Folder",
      onClick: function () {
        const name = (nameInput.value || "").replace(/\s+/g, " ").trim().slice(0, 40);
        if (!name) {
          nameInput.focus();
          return;
        }
        if (wsData.folders.length >= MAX_FOLDERS) {
          showMiniToast("Max " + MAX_FOLDERS + " folders reached");
          return;
        }
        wsData.folders.push({
          id: "fld_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
          name: name,
          color: pickedColor,
          parentId: parentSelect.value || "",
          collapsed: false,
          chats: [],
        });
        saveWorkspaceData();
        renderActiveModal();
      },
    });

    bodyEl.appendChild(
      h("div", { className: "ws-card" }, [
        h("div", { className: "ws-toolbar" }, [nameInput, parentSelect, addFolderBtn]),
        h("div", { className: "ws-row" }, [
          h("span", { className: "ws-sub", text: "Folder color" }),
          h("div", { className: "ws-color-dots" }, colorDots),
        ]),
      ])
    );

    // Hide foldered chats toggle right inside Manage Folders (stays 2-way synced with Extensions)
    const hideFolderedCheckbox = h("input", {
      type: "checkbox",
      onChange: function () {
        const checked = !!hideFolderedCheckbox.checked;
        config.extHideFolderedChats = checked;
        applyHideFolderedChats();
        const bridge = window.__GEMINI_DESKTOP_HUD_BRIDGE__;
        if (bridge && typeof bridge.updatePrefs === "function") {
          bridge.updatePrefs({ extHideFolderedChats: checked });
        }
      },
    });
    hideFolderedCheckbox.checked = !!config.extHideFolderedChats;
    bodyEl.appendChild(
      h("div", { className: "ws-card" }, [
        h("div", { className: "ws-row" }, [
          h("div", { style: { flex: "1", minWidth: "0" } }, [
            h("div", { className: "ws-name", text: 'Hide foldered chats from "All"' }),
            h("div", {
              className: "ws-sub",
              text: "Automatically hide chats in the bottom list once placed inside a folder",
            }),
          ]),
          h("label", { className: "ws-switch" }, [
            hideFolderedCheckbox,
            h("span", { className: "ws-switch-track" }),
          ]),
        ]),
      ])
    );

    // Search bar
    const searchInput = h("input", {
      type: "text",
      className: "ws-input ws-search",
      placeholder: "Search folders or saved chats...",
      value: folderSearch,
      onInput: function () {
        folderSearch = searchInput.value;
        renderFolderList();
      },
    });
    bodyEl.appendChild(h("div", { className: "ws-toolbar" }, [searchInput]));

    const listWrap = h("div", { style: { display: "flex", flexDirection: "column", gap: "10px" } });
    bodyEl.appendChild(listWrap);

    function renderFolderList() {
      while (listWrap.firstChild) listWrap.removeChild(listWrap.firstChild);
      const q = folderSearch.trim().toLowerCase();

      if (wsData.folders.length === 0) {
        listWrap.appendChild(
          h("div", {
            className: "ws-sub",
            style: { textAlign: "center", padding: "18px 0" },
            text: "No folders yet. Create one above to organize your Gemini chats!",
          })
        );
        return;
      }

      const ordered = [];
      const roots = wsData.folders.filter(function (f) { return !f.parentId; });
      roots.forEach(function (r) {
        ordered.push({ folder: r, isSub: false });
        wsData.folders
          .filter(function (c) { return c.parentId === r.id; })
          .forEach(function (sub) {
            ordered.push({ folder: sub, isSub: true });
          });
      });

      ordered.forEach(function (entry) {
        const folder = entry.folder;
        const idxInAll = wsData.folders.indexOf(folder);
        const matchingChats = q
          ? folder.chats.filter(function (c) { return c.title.toLowerCase().includes(q); })
          : folder.chats;
        if (q && !folder.name.toLowerCase().includes(q) && matchingChats.length === 0) {
          return;
        }

        const siblingGroup = wsData.folders.filter(function (f) {
          return f.parentId === folder.parentId;
        });
        const posInSiblings = siblingGroup.indexOf(folder);

        function moveFolderSibling(delta) {
          const targetIdx = posInSiblings + delta;
          if (targetIdx < 0 || targetIdx >= siblingGroup.length) return;
          const other = siblingGroup[targetIdx];
          const a = wsData.folders.indexOf(folder);
          const b = wsData.folders.indexOf(other);
          if (a >= 0 && b >= 0) {
            const tmp = wsData.folders[a];
            wsData.folders[a] = wsData.folders[b];
            wsData.folders[b] = tmp;
            saveWorkspaceData();
            renderFolderList();
          }
        }

        const headerControls = h("div", { style: { display: "inline-flex", alignItems: "center", gap: "4px" } }, [
          h("span", { className: "ws-sub", style: { marginRight: "6px" }, text: folder.chats.length + " chats" }),
          h("button", {
            type: "button",
            className: "ws-icon-btn",
            title: "Move folder up",
            text: "▲",
            onClick: function () { moveFolderSibling(-1); },
          }),
          h("button", {
            type: "button",
            className: "ws-icon-btn",
            title: "Move folder down",
            text: "▼",
            onClick: function () { moveFolderSibling(1); },
          }),
          h("button", {
            type: "button",
            className: "ws-icon-btn danger",
            title: "Delete folder (does not delete chats from Gemini)",
            text: "×",
            onClick: function () {
              // Promote any child folders to root rather than losing them
              wsData.folders.forEach(function (f) {
                if (f.parentId === folder.id) f.parentId = "";
              });
              if (idxInAll >= 0) wsData.folders.splice(idxInAll, 1);
              saveWorkspaceData();
              renderActiveModal();
            },
          }),
        ]);

        const cardChildren = [
          h("div", { className: "ws-row" }, [
            h("div", { className: "ws-row-main" }, [
              h("span", { className: "ws-dot", style: { backgroundColor: folder.color } }),
              h("span", { className: "ws-name", text: folder.name }),
            ]),
            headerControls,
          ]),
        ];

        matchingChats.forEach(function (ch) {
          const chIdx = folder.chats.indexOf(ch);
          cardChildren.push(
            h("div", { className: "ws-chat-item" }, [
              h("span", {
                className: "ws-chat-item-name",
                text: ch.title,
                title: "Open chat",
                onClick: function () {
                  closeWorkspaceModal();
                  navigateToChat(ch.id);
                },
              }),
              h("button", {
                type: "button",
                className: "ws-icon-btn",
                title: "Move chat up",
                text: "▲",
                onClick: function () {
                  if (moveArrayItem(folder.chats, chIdx, -1)) {
                    saveWorkspaceData();
                    renderFolderList();
                  }
                },
              }),
              h("button", {
                type: "button",
                className: "ws-icon-btn",
                title: "Move chat down",
                text: "▼",
                onClick: function () {
                  if (moveArrayItem(folder.chats, chIdx, 1)) {
                    saveWorkspaceData();
                    renderFolderList();
                  }
                },
              }),
              h("button", {
                type: "button",
                className: "ws-icon-btn danger",
                title: "Remove from folder",
                text: "×",
                onClick: function () {
                  if (chIdx >= 0) folder.chats.splice(chIdx, 1);
                  saveWorkspaceData();
                  renderFolderList();
                },
              }),
            ])
          );
        });

        listWrap.appendChild(h("div", { className: "ws-card" + (entry.isSub ? " sub" : "") }, cardChildren));
      });
    }

    renderFolderList();
  }

  function renderPromptsModalBody(bodyEl) {
    // Variable fill-in subview when a prompt contains {{var}} placeholders
    if (fillingPrompt) {
      const vars = extractPromptVariables(fillingPrompt.body);
      const values = {};
      vars.forEach(function (v) { values[v] = ""; });
      const previewEl = h("div", { className: "ws-preview", text: fillingPrompt.body });

      function updatePreview() {
        previewEl.textContent = renderPromptTemplate(fillingPrompt.body, values);
      }

      const fields = vars.map(function (v) {
        const inp = h("input", {
          type: "text",
          className: "ws-input",
          placeholder: "Enter " + v + "...",
          style: { width: "100%" },
          onInput: function () {
            values[v] = inp.value;
            updatePreview();
          },
        });
        return h("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } }, [
          h("span", { className: "ws-sub", text: v }),
          inp,
        ]);
      });

      bodyEl.appendChild(
        h("div", { className: "ws-card" }, [
          h("div", { className: "ws-row" }, [
            h("span", { className: "ws-name", text: fillingPrompt.title }),
            h("button", {
              type: "button",
              className: "ws-btn",
              text: "← Back",
              onClick: function () {
                fillingPrompt = null;
                renderActiveModal();
              },
            }),
          ]),
          h("div", { style: { display: "flex", flexDirection: "column", gap: "10px" } }, fields),
          h("span", { className: "ws-sub", text: "Preview" }),
          previewEl,
          h("div", { className: "ws-toolbar", style: { justifyContent: "flex-end" } }, [
            h("button", {
              type: "button",
              className: "ws-btn primary",
              text: "Insert into Ask Gemini",
              onClick: function () {
                const finalText = renderPromptTemplate(fillingPrompt.body, values);
                closeWorkspaceModal();
                if (insertTextIntoGeminiEditor(finalText)) {
                  showMiniToast("Inserted prompt into Ask Gemini");
                } else if (navigator.clipboard && navigator.clipboard.writeText) {
                  navigator.clipboard.writeText(finalText).catch(function () {});
                  showMiniToast("Copied prompt to clipboard (open a chat to paste)");
                }
              },
            }),
          ]),
        ])
      );
      return;
    }

    // Add / Edit Prompt Form
    const editingObj = editingPromptId
      ? wsData.prompts.find(function (p) { return p.id === editingPromptId; })
      : null;

    const titleInput = h("input", {
      type: "text",
      className: "ws-input",
      placeholder: "Prompt title (e.g. Code Review)",
      maxlength: "60",
      value: editingObj ? editingObj.title : "",
      style: { flex: "1", minWidth: "160px" },
    });

    const tagInput = h("input", {
      type: "text",
      className: "ws-input",
      placeholder: "Tag (e.g. Code, Writing)",
      maxlength: "24",
      value: editingObj ? editingObj.tag : "General",
      style: { width: "150px" },
    });

    const bodyInput = h("textarea", {
      className: "ws-textarea",
      placeholder: "Write your prompt here...\nTip: use {{variable}} for quick fill-in placeholders (e.g. Translate to {{language}}: {{text}})",
      value: editingObj ? editingObj.body : "",
    });
    if (editingObj) bodyInput.value = editingObj.body;

    const formButtons = [
      h("button", {
        type: "button",
        className: "ws-btn primary",
        text: editingObj ? "Update Prompt" : "+ Save Prompt",
        onClick: function () {
          const title = (titleInput.value || "").replace(/\s+/g, " ").trim().slice(0, 60);
          const tag = (tagInput.value || "").replace(/\s+/g, " ").trim().slice(0, 24) || "General";
          const body = (bodyInput.value || "").slice(0, 8000);
          if (!title || !body.trim()) {
            showMiniToast("Enter both a title and prompt text");
            return;
          }
          if (editingObj) {
            editingObj.title = title;
            editingObj.tag = tag;
            editingObj.body = body;
            editingPromptId = null;
          } else {
            if (wsData.prompts.length >= MAX_PROMPTS) {
              showMiniToast("Max " + MAX_PROMPTS + " prompts reached");
              return;
            }
            wsData.prompts.unshift({
              id: "pr_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
              title: title,
              tag: tag,
              body: body,
            });
          }
          saveWorkspaceData();
          renderActiveModal();
        },
      }),
    ];
    if (editingObj) {
      formButtons.push(
        h("button", {
          type: "button",
          className: "ws-btn",
          text: "Cancel edit",
          onClick: function () {
            editingPromptId = null;
            renderActiveModal();
          },
        })
      );
    }

    bodyEl.appendChild(
      h("div", { className: "ws-card" }, [
        h("div", { className: "ws-toolbar" }, [titleInput, tagInput]),
        bodyInput,
        h("div", { className: "ws-row" }, [
          h("span", { className: "ws-sub", text: "Supports {{variable}} fill-in fields" }),
          h("div", { className: "ws-toolbar" }, formButtons),
        ]),
      ])
    );

    // Search + Tag chips
    const searchInput = h("input", {
      type: "text",
      className: "ws-input ws-search",
      placeholder: "Search prompts...",
      value: promptSearch,
      onInput: function () {
        promptSearch = searchInput.value;
        renderPromptList();
      },
    });
    const tagSet = new Set(["All"]);
    wsData.prompts.forEach(function (p) { tagSet.add(p.tag || "General"); });
    if (!tagSet.has(activeTagFilter)) activeTagFilter = "All";

    const chipsRow = h(
      "div",
      { className: "ws-chips" },
      Array.from(tagSet).map(function (t) {
        return h("button", {
          type: "button",
          className: "ws-chip" + (activeTagFilter === t ? " active" : ""),
          text: t,
          onClick: function () {
            activeTagFilter = t;
            renderActiveModal();
          },
        });
      })
    );

    bodyEl.appendChild(h("div", { className: "ws-toolbar" }, [searchInput]));
    bodyEl.appendChild(chipsRow);

    const listWrap = h("div", { style: { display: "flex", flexDirection: "column", gap: "10px" } });
    bodyEl.appendChild(listWrap);

    function renderPromptList() {
      while (listWrap.firstChild) listWrap.removeChild(listWrap.firstChild);
      const q = promptSearch.trim().toLowerCase();
      const filtered = wsData.prompts.filter(function (p) {
        if (activeTagFilter !== "All" && (p.tag || "General") !== activeTagFilter) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          (p.tag || "").toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q)
        );
      });

      if (filtered.length === 0) {
        listWrap.appendChild(
          h("div", {
            className: "ws-sub",
            style: { textAlign: "center", padding: "18px 0" },
            text: "No matching prompts.",
          })
        );
        return;
      }

      filtered.forEach(function (p) {
        const idx = wsData.prompts.indexOf(p);
        const vars = extractPromptVariables(p.body);
        const varLabel = vars.length === 0 ? "No variables" : vars.length + (vars.length === 1 ? " variable" : " variables");

        listWrap.appendChild(
          h("div", { className: "ws-card" }, [
            h("div", { className: "ws-row" }, [
              h("div", { style: { minWidth: "0", flex: "1" } }, [
                h("div", { className: "ws-name", text: p.title }),
                h("div", { className: "ws-sub", text: (p.tag || "General") + " · " + varLabel }),
              ]),
              h("div", { style: { display: "inline-flex", alignItems: "center", gap: "4px" } }, [
                h("button", {
                  type: "button",
                  className: "ws-btn primary",
                  text: vars.length > 0 ? "Fill & Use" : "Insert",
                  onClick: function () {
                    if (vars.length > 0) {
                      fillingPrompt = p;
                      renderActiveModal();
                    } else {
                      closeWorkspaceModal();
                      if (insertTextIntoGeminiEditor(p.body)) {
                        showMiniToast("Inserted prompt into Ask Gemini");
                      } else if (navigator.clipboard && navigator.clipboard.writeText) {
                        navigator.clipboard.writeText(p.body).catch(function () {});
                        showMiniToast("Copied prompt to clipboard");
                      }
                    }
                  },
                }),
                h("button", {
                  type: "button",
                  className: "ws-icon-btn",
                  title: "Move up",
                  text: "▲",
                  onClick: function () {
                    if (moveArrayItem(wsData.prompts, idx, -1)) {
                      saveWorkspaceData();
                      renderPromptList();
                    }
                  },
                }),
                h("button", {
                  type: "button",
                  className: "ws-icon-btn",
                  title: "Move down",
                  text: "▼",
                  onClick: function () {
                    if (moveArrayItem(wsData.prompts, idx, 1)) {
                      saveWorkspaceData();
                      renderPromptList();
                    }
                  },
                }),
                h("button", {
                  type: "button",
                  className: "ws-icon-btn",
                  title: "Edit prompt",
                  text: "✎",
                  onClick: function () {
                    editingPromptId = p.id;
                    renderActiveModal();
                  },
                }),
                h("button", {
                  type: "button",
                  className: "ws-icon-btn danger",
                  title: "Delete prompt",
                  text: "×",
                  onClick: function () {
                    if (idx >= 0) wsData.prompts.splice(idx, 1);
                    if (editingPromptId === p.id) editingPromptId = null;
                    saveWorkspaceData();
                    renderPromptList();
                  },
                }),
              ]),
            ]),
            h("div", {
              className: "ws-sub",
              style: {
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                opacity: "0.82",
              },
              text: p.body.replace(/\s+/g, " "),
            }),
          ])
        );
      });
    }

    renderPromptList();
  }

  function formatFontDisplayName(ff) {
    const clean = String(ff || "").trim();
    if (!clean) return "Default";
    return clean.split(",")[0].replace(/['"]/g, "").trim() || "Default";
  }

  function renderSyncHubBody(bodyEl) {
    const vault = findSyncVaultChatInSidebar();
    const linkedId = wsData.syncChatId || (vault && vault.id) || "";
    const statusEl = h("div", {
      className: "ws-sub",
      text: "Sync themes, glassmorphism, folders, prompts & privacy settings via your private [BARDA-SYNC-VAULT] chat or JSON.",
    });

    const urlInput = h("input", {
      type: "text",
      className: "ws-input ws-search",
      placeholder: "Paste Sync Chat URL or ID to link & restore...",
      value: linkedId ? "https://gemini.google.com/app/" + linkedId : "",
    });

    const jsonInput = h("input", {
      type: "file",
      accept: "application/json,.json",
      style: { display: "none" },
      onChange: function () {
        const f = jsonInput.files && jsonInput.files[0];
        jsonInput.value = "";
        if (!f) return;
        importBackupFile(f, function (msg) {
          statusEl.textContent = msg;
        });
      },
    });

    bodyEl.appendChild(
      h("div", { className: "ws-card" }, [
        h("div", { className: "ws-row" }, [
          h("div", {
            className: "ws-sub",
            text: linkedId
              ? "Detected Sync Chat: /app/" + linkedId
              : "First-time setup — restore from an existing backup or push your current setup.",
          }),
          linkedId
            ? h("button", {
                type: "button",
                className: "ws-btn",
                text: "Open Chat",
                onClick: function () {
                  closeWorkspaceModal();
                  openSyncVaultChat();
                },
              })
            : null,
        ]),
        h("div", { className: "ws-toolbar" }, [
          h("button", {
            type: "button",
            className: "ws-btn primary",
            text: "Restore Sync",
            onClick: function () {
              const explicit = parseChatIdInput(urlInput.value);
              restoreSyncFromChat(function (msg) {
                statusEl.textContent = msg;
              }, explicit);
            },
          }),
          h("button", {
            type: "button",
            className: "ws-btn",
            text: "Push Sync",
            onClick: function () {
              closeWorkspaceModal();
              pushSyncToChat(function (msg) {
                refreshSyncPagePanelStatus(msg);
              });
            },
          }),
          h("button", {
            type: "button",
            className: "ws-btn",
            text: "Import JSON",
            onClick: function () {
              jsonInput.click();
            },
          }),
          h("button", {
            type: "button",
            className: "ws-btn",
            text: "Export JSON",
            onClick: function () {
              statusEl.textContent = exportBackupFile();
            },
          }),
        ]),
        h("div", { className: "ws-toolbar" }, [
          urlInput,
          h("button", {
            type: "button",
            className: "ws-btn",
            text: "Point & Restore",
            onClick: function () {
              const cid = parseChatIdInput(urlInput.value);
              if (!cid) {
                statusEl.textContent = "Paste a valid Gemini chat URL or ID first.";
                urlInput.focus();
                return;
              }
              setLinkedSyncChatId(cid);
              restoreSyncFromChat(function (msg) {
                statusEl.textContent = msg;
              }, cid);
            },
          }),
        ]),
        jsonInput,
        statusEl,
      ])
    );
  }

  function renderSyncConfirmBody(bodyEl) {
    if (!pendingSyncRestore || !pendingSyncRestore.payload) return;
    const pl = pendingSyncRestore.payload;
    const sourceLabel = pendingSyncRestore.sourceLabel || "Sync Vault";
    const when = pl.ts ? new Date(pl.ts).toLocaleString() : "unknown time";
    const folders = Array.isArray(pl.folders) ? pl.folders : [];
    const prompts = Array.isArray(pl.prompts) ? pl.prompts : [];
    const rawPrefs = pl.prefs && typeof pl.prefs === "object" ? pl.prefs : {};
    const hasPrefsSnapshot = Object.keys(rawPrefs).length > 0;
    const tCount = Array.isArray(rawPrefs.savedThemes) ? rawPrefs.savedThemes.length : 0;

    let totalFolderChats = 0;
    for (let i = 0; i < folders.length; i++) {
      if (folders[i] && Array.isArray(folders[i].chats)) {
        totalFolderChats += folders[i].chats.length;
      }
    }

    const bridge = window.__GEMINI_DESKTOP_HUD_BRIDGE__;
    const resolved =
      bridge && typeof bridge.resolvePaletteForPrefs === "function"
        ? bridge.resolvePaletteForPrefs(rawPrefs)
        : {
            palette: {
              isLight: false,
              bg: "#131314",
              surfaceLow: "#1e1f20",
              surfaceMid: "#282a2c",
              text: "#e3e3e3",
              muted: "#c4c7c5",
              accent: "#a8c7fa",
              accentText: "#062e6f",
              border: "rgba(255,255,255,0.12)",
              userBubble: "#282a2c",
            },
            themeName: rawPrefs.theme || "Default",
            meshBg: "",
            glassOn: rawPrefs.glassyEffect !== false,
            blurPx: rawPrefs.glassBlur || 16,
          };

    const pal = resolved.palette;
    const glassOn = !!resolved.glassOn;
    const blurPx = resolved.blurPx || 16;
    const fontSize = typeof rawPrefs.fontSize === "number" ? rawPrefs.fontSize : 16;
    const fontName = formatFontDisplayName(rawPrefs.fontFamily);
    const chatWidthNum = typeof rawPrefs.chatWidth === "number" ? rawPrefs.chatWidth : 760;
    const chatWidthLabel = chatWidthNum >= 1640 ? "Full (100%)" : chatWidthNum + "px";
    const antiPeeking = !!rawPrefs.antiPeeking;

    // 1. Mini CSS-drawn visual preview of the backup's theme, glass, font & folders
    const sideChildren = [
      h("div", { className: "ws-sync-mock-brand", style: { color: pal.text } }, [
        h("span", {
          style: {
            width: "7px",
            height: "7px",
            borderRadius: "50%",
            backgroundColor: pal.accent,
            display: "inline-block",
            flexShrink: "0",
          },
        }),
        h("span", { text: "Barda" }),
      ]),
    ];

    const previewFolders = folders.slice(0, 3);
    for (let i = 0; i < previewFolders.length; i++) {
      const f = previewFolders[i];
      if (!f || !f.name) continue;
      sideChildren.push(
        h("div", { className: "ws-sync-mock-fitem", style: { color: pal.text } }, [
          h("span", {
            style: {
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              backgroundColor: f.color || pal.accent,
              flexShrink: "0",
            },
          }),
          h("span", {
            style: { overflow: "hidden", textOverflow: "ellipsis" },
            text: f.name,
          }),
        ])
      );
    }

    const fillerLines = Math.max(2, 4 - previewFolders.length);
    for (let i = 0; i < fillerLines; i++) {
      sideChildren.push(
        h("div", {
          className: "ws-sync-mock-line",
          style: {
            width: (antiPeeking ? 88 : 62 + ((i * 19) % 30)) + "%",
            backgroundColor: pal.muted,
          },
        })
      );
    }

    const mockSideBg = glassOn
      ? hexToRgba(pal.surfaceLow, pal.isLight ? 0.78 : 0.7)
      : pal.surfaceLow;
    const mockBubbleBg = glassOn
      ? hexToRgba(pal.userBubble, pal.isLight ? 0.86 : 0.8)
      : pal.userBubble;
    const mockPillBg = glassOn
      ? hexToRgba(pal.surfaceMid, pal.isLight ? 0.82 : 0.72)
      : pal.surfaceMid;

    const previewSampleSize = Math.max(10, Math.min(15, Math.round(fontSize * 0.76))) + "px";

    const miniMockup = h(
      "div",
      {
        className: "ws-sync-mock",
        style: {
          backgroundColor: pal.bg,
          backgroundImage: resolved.meshBg || "none",
          border: "1px solid " + pal.border,
          color: pal.text,
        },
      },
      [
        h(
          "div",
          {
            className: "ws-sync-mock-side",
            style: {
              backgroundColor: mockSideBg,
              borderRight: "1px solid " + pal.border,
            },
          },
          sideChildren
        ),
        h("div", { className: "ws-sync-mock-main" }, [
          h("div", { className: "ws-sync-mock-top" }, [
            h("span", {
              className: "ws-sync-mock-badge",
              style: {
                backgroundColor: mockPillBg,
                border: "1px solid " + pal.border,
                color: pal.text,
              },
              text: resolved.themeName + (glassOn ? " · Glass" : ""),
            }),
          ]),
          h("div", {
            className: "ws-sync-mock-bubble",
            style: {
              backgroundColor: mockBubbleBg,
              border: "1px solid " + pal.border,
              color: pal.text,
              fontSize: previewSampleSize,
              fontFamily: rawPrefs.fontFamily || "inherit",
            },
            text: "Aa · " + fontSize + "px · " + fontName,
          }),
          h("div", { className: "ws-sync-mock-ai" }, [
            h("div", {
              className: "ws-sync-mock-line",
              style: { width: "92%", backgroundColor: pal.text, opacity: "0.52" },
            }),
            h("div", {
              className: "ws-sync-mock-line",
              style: { width: "68%", backgroundColor: pal.muted, opacity: "0.42" },
            }),
          ]),
          h(
            "div",
            {
              className: "ws-sync-mock-pill",
              style: {
                backgroundColor: mockPillBg,
                border: "1px solid " + pal.border,
                color: pal.muted,
              },
            },
            [
              h("span", { text: "Ask Gemini · " + chatWidthLabel }),
              h("span", {
                style: {
                  width: "9px",
                  height: "9px",
                  borderRadius: "50%",
                  backgroundColor: pal.accent,
                  display: "inline-block",
                },
              }),
            ]
          ),
        ]),
      ]
    );

    // 2. Folder pills & active feature tags
    const folderPills = folders.slice(0, 6).map(function (f) {
      const cnt = Array.isArray(f.chats) ? f.chats.length : 0;
      return h("span", { className: "ws-tag-pill" }, [
        h("span", {
          style: {
            width: "7px",
            height: "7px",
            borderRadius: "50%",
            backgroundColor: f.color || pal.accent,
            display: "inline-block",
          },
        }),
        h("span", { text: f.name + " (" + cnt + ")" }),
      ]);
    });
    if (folders.length > 6) {
      folderPills.push(h("span", { className: "ws-tag-pill", text: "+" + (folders.length - 6) + " more" }));
    }

    const modeTags = [];
    if (glassOn) modeTags.push("Glass " + blurPx + "px");
    if (rawPrefs.extHideFolderedChats) modeTags.push("Hide Foldered");
    if (antiPeeking) modeTags.push("Anti-Peeking");
    if (rawPrefs.extWatermarkRemover) modeTags.push("Watermark Remover");
    if (rawPrefs.focusMode) modeTags.push("Focus Mode");
    if (typeof rawPrefs.customCss === "string" && rawPrefs.customCss.trim()) modeTags.push("Custom CSS");

    bodyEl.appendChild(
      h("div", { className: "ws-card" }, [
        h("div", { className: "ws-row" }, [
          h("div", { className: "ws-name", text: sourceLabel }),
          h("span", { className: "ws-sub", text: when }),
        ]),
        hasPrefsSnapshot
          ? miniMockup
          : h("div", {
              className: "ws-sub",
              text: "Legacy backup without theme preferences — will restore folders & prompts only.",
            }),
        h("div", { className: "ws-sync-grid" }, [
          h("div", { className: "ws-sync-stat" }, [
            h("div", { className: "ws-sync-stat-label", text: "Theme & Colors" }),
            h("div", { className: "ws-sync-stat-val" }, [
              h("span", { text: resolved.themeName }),
              h("span", { className: "ws-swatch-row" }, [
                h("span", { className: "ws-swatch", title: "Background " + pal.bg, style: { backgroundColor: pal.bg } }),
                h("span", { className: "ws-swatch", title: "Surface " + pal.surfaceMid, style: { backgroundColor: pal.surfaceMid } }),
                h("span", { className: "ws-swatch", title: "Accent " + pal.accent, style: { backgroundColor: pal.accent } }),
              ]),
            ]),
          ]),
          h("div", { className: "ws-sync-stat" }, [
            h("div", { className: "ws-sync-stat-label", text: "Typography & Layout" }),
            h("div", {
              className: "ws-sync-stat-val",
              text: fontName + " · " + fontSize + "px · " + chatWidthLabel,
            }),
          ]),
          h("div", { className: "ws-sync-stat" }, [
            h("div", { className: "ws-sync-stat-label", text: "Folders" }),
            h("div", {
              className: "ws-sync-stat-val",
              text: folders.length + " folders · " + totalFolderChats + " chats",
            }),
          ]),
          h("div", { className: "ws-sync-stat" }, [
            h("div", { className: "ws-sync-stat-label", text: "Library & Themes" }),
            h("div", {
              className: "ws-sync-stat-val",
              text: prompts.length + " prompts · " + tCount + " saved themes",
            }),
          ]),
        ]),
        folderPills.length > 0
          ? h("div", { className: "ws-chips" }, folderPills)
          : null,
        modeTags.length > 0
          ? h(
              "div",
              { className: "ws-chips" },
              modeTags.map(function (tag) {
                return h("span", { className: "ws-tag-pill", text: tag });
              })
            )
          : null,
        h("div", { className: "ws-toolbar", style: { justifyContent: "flex-end", marginTop: "6px" } }, [
          h("button", {
            type: "button",
            className: "ws-btn",
            text: "Cancel",
            onClick: closeWorkspaceModal,
          }),
          h("button", {
            type: "button",
            className: "ws-btn primary",
            text: "Confirm & Apply Sync",
            onClick: function () {
              const cb = pendingSyncRestore.callback;
              applySyncPayloadObject(pl);
              closeWorkspaceModal();
              const showedReminder = markFirstRunSyncDone();
              const msg =
                "Restored " +
                resolved.themeName +
                " (" +
                folders.length +
                " folders, " +
                prompts.length +
                " prompts).";
              if (!showedReminder) {
                showMiniToast(msg);
              }
              refreshSyncPagePanelStatus(msg);
              if (cb) cb(msg);
            },
          }),
        ]),
      ])
    );
  }

  function renderActiveModal() {
    const root = ensureShadowHost();
    if (!root || !activeModal) return;
    while (root.firstChild) root.removeChild(root.firstChild);

    const titleText =
      activeModal === "folders"
        ? "Chat Folders"
        : activeModal === "prompts"
        ? "Prompt Library"
        : activeModal === "syncHub"
        ? "Barda Syncing"
        : "Sync Preview & Confirm";
    const kbdText =
      activeModal === "folders"
        ? "Ctrl + Shift + F"
        : activeModal === "prompts"
        ? "Ctrl + Shift + P"
        : activeModal === "syncHub"
        ? "First-Run Setup"
        : "Preview";

    const bodyEl = h("div", { className: "ws-body" });
    if (activeModal === "folders") renderFoldersModalBody(bodyEl);
    else if (activeModal === "prompts") renderPromptsModalBody(bodyEl);
    else if (activeModal === "syncHub") renderSyncHubBody(bodyEl);
    else if (activeModal === "syncConfirm") renderSyncConfirmBody(bodyEl);

    const footerLeft =
      activeModal === "syncHub"
        ? h("button", {
            type: "button",
            className: "ws-btn",
            text: "Later (Hide button)",
            onClick: function () {
              closeWorkspaceModal();
              markFirstRunSyncDone("Hidden! You can sync anytime in Settings → Data Syncing.");
            },
          })
        : h("span", {
            className: "ws-sub",
            text:
              activeModal === "folders"
                ? "Folders are synced via Settings → Data Syncing"
                : activeModal === "prompts"
                ? "Stored locally · 0 cloud dependencies"
                : "Local wallpaper files are kept untouched",
          });

    const dialog = h(
      "div",
      {
        className: "ws-dialog",
        onClick: function (ev) {
          ev.stopPropagation();
        },
      },
      [
        h("div", { className: "ws-header" }, [
          h("div", { className: "ws-head-left" }, [
            h("h2", { className: "ws-title", text: titleText }),
          ]),
          h("span", { className: "ws-kbd", text: kbdText }),
        ]),
        bodyEl,
        h("div", { className: "ws-footer" }, [
          footerLeft,
          h("button", {
            type: "button",
            className: "ws-btn",
            text: "Close",
            onClick: closeWorkspaceModal,
          }),
        ]),
      ]
    );

    const backdrop = h(
      "div",
      {
        className: "ws-backdrop open",
        onClick: function (ev) {
          if (ev.target === backdrop) closeWorkspaceModal();
        },
      },
      [dialog]
    );

    root.appendChild(h("style", { text: getWorkspaceModalCss() }));
    root.appendChild(backdrop);
  }

  function openWorkspaceModal(kind) {
    syncConfigFromBridge();
    activeModal = kind;
    if (kind !== "prompts") {
      fillingPrompt = null;
      editingPromptId = null;
    }
    renderActiveModal();
  }

  // --- Global Shortcuts & Live Sync ---
  function onKeyDown(ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && !ev.altKey) {
      const k = (ev.key || "").toLowerCase();
      if (k === "f" && config.extFolders) {
        ev.preventDefault();
        ev.stopPropagation();
        if (activeModal === "folders") closeWorkspaceModal();
        else openWorkspaceModal("folders");
        return;
      }
      if (k === "p" && config.extPromptLibrary) {
        ev.preventDefault();
        ev.stopPropagation();
        if (activeModal === "prompts") closeWorkspaceModal();
        else openWorkspaceModal("prompts");
        return;
      }
    }
    if (ev.key === "Escape" && activeModal) {
      ev.preventDefault();
      ev.stopPropagation();
      closeWorkspaceModal();
    }
  }
  window.addEventListener("keydown", onKeyDown, true);

  function onStorageSync(ev) {
    if (!ev || ev.key !== WORKSPACE_STORAGE_KEY || !ev.newValue) return;
    try {
      wsData = sanitizeWorkspaceData(JSON.parse(ev.newValue));
      renderSidebarFolders();
      applyHideFolderedChats();
      if (activeModal) renderActiveModal();
    } catch (_) {}
  }
  window.addEventListener("storage", onStorageSync);

  function scheduleSidebarSync() {
    if (sidebarRenderTimer) return;
    sidebarRenderTimer = window.setTimeout(function () {
      sidebarRenderTimer = 0;
      renderSidebarFolders();
      applyHideFolderedChats();
      renderBardaSyncPageSection();
      renderFirstRunSyncButton();
      syncBubbleButtons();
    }, 100);
  }

  function startObserver() {
    if (sidebarObserver) sidebarObserver.disconnect();
    sidebarObserver = new MutationObserver(function (mutations) {
      let needSidebar = false;
      let needBubbles = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        const t = m.target;
        if (!t || t.nodeType !== 1) continue;
        if (
          t.id === WS_SIDEBAR_ID ||
          t.id === WS_HOST_ID ||
          t.id === WS_SYNC_PANEL_ID ||
          t.id === WS_FIRST_RUN_SYNC_BTN_ID ||
          (t.closest &&
            t.closest(
              "#" +
                WS_SIDEBAR_ID +
                ", #" +
                WS_HOST_ID +
                ", #" +
                WS_SYNC_PANEL_ID +
                ", #" +
                WS_FIRST_RUN_SYNC_BTN_ID
            ))
        ) {
          continue;
        }
        // Keep zero overhead during AI streaming: ignore model-response, only catch user-query sync turns
        if (t.closest && t.closest("model-response, message-content")) {
          continue;
        }
        if (t.closest && t.closest("conversation-container, infinite-scroller")) {
          if (t.closest("user-query") || (m.addedNodes && m.addedNodes.length > 0 && t.querySelector && t.querySelector("user-query"))) {
            needBubbles = true;
          }
          continue;
        }
        if (
          t.closest &&
          t.closest(
            "side-navigation-v2, side-navigation-content, bard-sidenav, top-bar-actions, bard-header, main, bard-sidenav-content, mat-sidenav-content"
          )
        ) {
          needSidebar = true;
          break;
        }
      }
      if (needSidebar) scheduleSidebarSync();
      else if (needBubbles) scheduleBubbleSyncScan();
    });
    sidebarObserver.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function onNavClick() {
    scheduleSidebarSync();
  }
  function onWindowResize() {
    renderFirstRunSyncButton();
  }
  window.addEventListener("popstate", onNavClick);
  window.addEventListener("resize", onWindowResize);
  document.addEventListener("click", onNavClick, true);

  window.__GEMINI_DESKTOP_WORKSPACE__ = {
    updateConfig: function (nextCfg) {
      if (nextCfg && typeof nextCfg === "object") {
        if (typeof nextCfg.extFolders === "boolean") config.extFolders = nextCfg.extFolders;
        if (typeof nextCfg.extHideFolderedChats === "boolean") {
          config.extHideFolderedChats = nextCfg.extHideFolderedChats;
        }
        if (typeof nextCfg.extPromptLibrary === "boolean") {
          config.extPromptLibrary = nextCfg.extPromptLibrary;
        }
        if (typeof nextCfg.antiPeeking === "boolean") config.antiPeeking = nextCfg.antiPeeking;
      }
      renderSidebarFolders();
      applyHideFolderedChats();
    },
    syncTheme: syncModalThemeVars,
    reloadFromStorage: function () {
      wsData = loadWorkspaceData();
      renderSidebarFolders();
      applyHideFolderedChats();
    },
    openFoldersModal: function () {
      openWorkspaceModal("folders");
    },
    openPromptsModal: function () {
      openWorkspaceModal("prompts");
    },
    openSyncHubModal: function () {
      openWorkspaceModal("syncHub");
    },
    pushSyncToChat: pushSyncToChat,
    restoreSyncFromChat: restoreSyncFromChat,
    openSyncVaultChat: openSyncVaultChat,
    openDataSyncingPage: openDataSyncingPage,
    exportBackupFile: exportBackupFile,
    importBackupFile: importBackupFile,
  };

  window.__GEMINI_DESKTOP_WORKSPACE_CLEANUP__ = function () {
    closeWorkspaceModal();
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("storage", onStorageSync);
    window.removeEventListener("popstate", onNavClick);
    window.removeEventListener("resize", onWindowResize);
    document.removeEventListener("click", onNavClick, true);
    if (sidebarRenderTimer) {
      window.clearTimeout(sidebarRenderTimer);
      sidebarRenderTimer = 0;
    }
    if (bubbleScanTimer) {
      window.clearTimeout(bubbleScanTimer);
      bubbleScanTimer = 0;
    }
    if (sidebarObserver) {
      sidebarObserver.disconnect();
      sidebarObserver = null;
    }
    const oldBar = document.getElementById(WS_SIDEBAR_ID);
    if (oldBar && oldBar.parentNode) oldBar.parentNode.removeChild(oldBar);
    const oldSyncPanel = document.getElementById(WS_SYNC_PANEL_ID);
    if (oldSyncPanel && oldSyncPanel.parentNode) oldSyncPanel.parentNode.removeChild(oldSyncPanel);
    const oldSubhead = document.getElementById(WS_IMPORT_SUBHEAD_ID);
    if (oldSubhead && oldSubhead.parentNode) oldSubhead.parentNode.removeChild(oldSubhead);
    const renamedHeads = document.querySelectorAll('[data-gd-sync-page-heading="1"]');
    for (let i = 0; i < renamedHeads.length; i++) {
      const orig = renamedHeads[i].getAttribute("data-gd-orig-title");
      if (orig) renamedHeads[i].textContent = orig;
      renamedHeads[i].removeAttribute("data-gd-sync-page-heading");
      renamedHeads[i].removeAttribute("data-gd-orig-title");
    }
    const oldFirstSync = document.getElementById(WS_FIRST_RUN_SYNC_BTN_ID);
    if (oldFirstSync && oldFirstSync.parentNode) oldFirstSync.parentNode.removeChild(oldFirstSync);
    const oldBubbleBtns = document.querySelectorAll('[data-gd-bubble-sync-btn="1"]');
    for (let i = 0; i < oldBubbleBtns.length; i++) {
      if (oldBubbleBtns[i].parentNode) oldBubbleBtns[i].parentNode.removeChild(oldBubbleBtns[i]);
    }
    const oldHost = document.getElementById(WS_HOST_ID);
    if (oldHost && oldHost.parentNode) oldHost.parentNode.removeChild(oldHost);
    const oldStyle = document.getElementById(WS_STYLE_ID);
    if (oldStyle && oldStyle.parentNode) oldStyle.parentNode.removeChild(oldStyle);
    const oldToast = document.getElementById("gd-ws-toast");
    if (oldToast && oldToast.parentNode) oldToast.parentNode.removeChild(oldToast);
    const hidden = document.querySelectorAll('[data-gd-folder-hidden="1"], [data-gd-sync-chat-hidden="1"]');
    for (let i = 0; i < hidden.length; i++) {
      hidden[i].removeAttribute("data-gd-folder-hidden");
      hidden[i].removeAttribute("data-gd-sync-chat-hidden");
    }
    window.__GEMINI_DESKTOP_WORKSPACE_INSTALLED__ = false;
  };

  function checkPendingRestoreAfterNavigation() {
    let pendingId = "";
    try {
      pendingId = sessionStorage.getItem(PENDING_RESTORE_KEY) || "";
    } catch (_) {}
    if (!pendingId) return;
    const curId = extractChatIdFromPath(location.pathname);
    if (curId !== pendingId) return;
    try {
      sessionStorage.removeItem(PENDING_RESTORE_KEY);
    } catch (_) {}
    showMiniToast("Reading Barda Sync backup...");
    pollUntil(
      function () {
        return scanLatestSyncFromCurrentChat();
      },
      250,
      8000,
      function (found) {
        setLinkedSyncChatId(curId);
        openSyncConfirmModal(found, "Sync Vault Chat", null);
      },
      function () {
        showMiniToast("Could not detect backup automatically — scroll to latest turn & click Restore Sync.");
      }
    );
  }

  function init() {
    syncConfigFromBridge();
    ensurePageStyle();
    // Defer initial sidebar DOM hydration off the critical cold-start paint frame
    const hydrate = function () {
      if (!window.__GEMINI_DESKTOP_WORKSPACE_INSTALLED__) return;
      renderSidebarFolders();
      applyHideFolderedChats();
      renderBardaSyncPageSection();
      renderFirstRunSyncButton();
      syncBubbleButtons();
      startObserver();
      checkPendingRestoreAfterNavigation();
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(hydrate, { timeout: 300 });
    } else {
      window.setTimeout(hydrate, 160);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
