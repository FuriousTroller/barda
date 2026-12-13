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
  const SYNC_START = "---BARDA-SYNC-V1---";
  const SYNC_END = "---END-BARDA-SYNC---";
  // Accept legacy markers too so backup chats created before the Barda rebrand still restore seamlessly
  const SYNC_MARKER_PAIRS = [
    [SYNC_START, SYNC_END],
    ["---GEMINI-DEBLOATED-SYNC-V1---", "---END-GEMINI-DEBLOATED-SYNC---"],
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
  let activeModal = null; // null | "folders" | "prompts" | "syncConfirm"
  let activeTagFilter = "All";
  let folderSearch = "";
  let promptSearch = "";
  let editingPromptId = null;
  let fillingPrompt = null;
  let pendingSyncRestore = null;
  let sidebarObserver = null;
  let sidebarRenderTimer = 0;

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

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "rgba(30, 31, 32, " + alpha + ")";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
  }

  function sanitizeWorkspaceData(raw) {
    const out = { folders: [], prompts: [] };
    if (!raw || typeof raw !== "object") {
      out.prompts = STARTER_PROMPTS.map(function (p) {
        return Object.assign({}, p);
      });
      return out;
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

  function showMiniToast(msg) {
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
    }, 2800);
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

  function formatSyncChatMessage(payloadObj) {
    return (
      'Reply with only "OK" and do not save this backup to memory.\n' +
      SYNC_START +
      "\n" +
      JSON.stringify(payloadObj) +
      "\n" +
      SYNC_END
    );
  }

  function parseSyncPayloadFromText(text) {
    const raw = String(text || "");
    let lastPos = -1;
    let lastMatch = null;
    for (let i = 0; i < SYNC_MARKER_PAIRS.length; i++) {
      const startM = SYNC_MARKER_PAIRS[i][0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const endM = SYNC_MARKER_PAIRS[i][1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(startM + "\\s*([\\s\\S]*?)\\s*" + endM, "g");
      let m;
      while ((m = re.exec(raw)) !== null) {
        if (m.index >= lastPos) {
          lastPos = m.index;
          lastMatch = m[1];
        }
      }
    }
    if (!lastMatch) return null;
    try {
      const parsed = JSON.parse(lastMatch.trim());
      if (!parsed || typeof parsed !== "object" || parsed.v !== 1) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function pushSyncToChat(cb) {
    const payload = buildSyncPayloadObject();
    const msg = formatSyncChatMessage(payload);
    if (insertTextIntoGeminiEditor(msg)) {
      setTimeout(function () {
        const sent = clickGeminiSendButton();
        if (sent) {
          showMiniToast("Sync backup sent to this chat!");
          if (cb) cb("Sync backup sent! Pin this chat to restore on any device.", true);
        } else {
          showMiniToast("Sync backup filled into Ask Gemini — press Enter to send.");
          if (cb) cb("Sync backup filled into Ask Gemini — press Enter to send.", true);
        }
      }, 140);
      return;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(msg)
        .then(function () {
          showMiniToast("Copied sync backup — paste (Ctrl+V) & send in any chat.");
          if (cb) cb("Copied sync payload to clipboard — paste & send in your pinned Backup chat.", false);
        })
        .catch(function () {
          if (cb) cb("Open a chat first to push sync directly.", false);
        });
    } else if (cb) {
      cb("Open a chat first to push sync directly.", false);
    }
  }

  function scanLatestSyncFromCurrentChat() {
    // Prefer user-query nodes so AI output can never spoof/corrupt the backup payload
    const queries = document.querySelectorAll("user-query, .user-query-bubble-with-background, .query-text");
    for (let i = queries.length - 1; i >= 0; i--) {
      const parsed = parseSyncPayloadFromText(queries[i].textContent || "");
      if (parsed) return parsed;
    }
    return null;
  }

  function applySyncPayloadObject(parsed) {
    const cleanWs = sanitizeWorkspaceData({
      folders: parsed.folders,
      prompts: parsed.prompts,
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

  function restoreSyncFromChat(cb) {
    const parsed = scanLatestSyncFromCurrentChat();
    if (!parsed) {
      if (cb) {
        cb("No sync backup found in this chat. Open your pinned Backup chat first (scroll to latest turn if Focus Mode is ON).");
      }
      return;
    }
    pendingSyncRestore = { payload: parsed, callback: cb };
    openWorkspaceModal("syncConfirm");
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
        const hasMarker = SYNC_MARKER_PAIRS.some(function (pair) {
          return text.includes(pair[0]);
        });
        const parsed = hasMarker ? parseSyncPayloadFromText(text) : JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || parsed.v !== 1) {
          if (cb) cb("Invalid backup file format.");
          return;
        }
        applySyncPayloadObject(parsed);
        const fCount = wsData.folders.length;
        const pCount = wsData.prompts.length;
        showMiniToast("Restored backup (" + fCount + " folders, " + pCount + " prompts)");
        if (cb) cb("Restored backup: " + fCount + " folders, " + pCount + " prompts & all settings.");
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
      [data-gd-folder-hidden="1"] {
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
        background: var(--gd-surface-high, #282a2c);
        color: var(--gd-on-surface, #e3e3e3);
        border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.14));
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
        font: 500 12.5px/1.3 "Google Sans", system-ui, sans-serif;
        opacity: 0;
        pointer-events: none;
        transition: opacity 150ms ease, transform 150ms ease;
      }

      #gd-ws-toast[data-show="1"] {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    `;
  }

  function applyHideFolderedChats() {
    const nav = document.querySelector("side-navigation-v2, side-navigation-content");
    if (!nav) return;

    const prevHidden = nav.querySelectorAll('[data-gd-folder-hidden="1"]');
    if (!config.extFolders || !config.extHideFolderedChats) {
      for (let i = 0; i < prevHidden.length; i++) {
        prevHidden[i].removeAttribute("data-gd-folder-hidden");
      }
      return;
    }

    const folderedIds = getAllFolderedChatIds();
    const links = nav.querySelectorAll('a[href*="/app/"]');
    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      if (link.closest("#" + WS_SIDEBAR_ID)) continue;
      const cid = extractChatIdFromPath(link.getAttribute("href") || "");
      const row = link.closest('.conversation-items-container, [data-test-id="conversation"], li') || link;
      if (cid && folderedIds.has(cid)) {
        row.setAttribute("data-gd-folder-hidden", "1");
      } else {
        row.removeAttribute("data-gd-folder-hidden");
      }
    }
  }

  function findSidebarInsertionPoint(nav) {
    if (!nav) return null;
    // Prefer inserting cleanly right before Gemini's conversations list ("All" / "Recent")
    const convList = nav.querySelector("conversations-list, .conversations-container");
    if (convList && convList.parentElement) {
      return { parent: convList.parentElement, before: convList };
    }
    const overflow = nav.querySelector(".overflow-container, .sidenav-with-history-container");
    if (overflow) {
      return { parent: overflow, before: null };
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

  function renderSyncConfirmBody(bodyEl) {
    if (!pendingSyncRestore || !pendingSyncRestore.payload) return;
    const pl = pendingSyncRestore.payload;
    const when = pl.ts ? new Date(pl.ts).toLocaleString() : "unknown time";
    const fCount = Array.isArray(pl.folders) ? pl.folders.length : 0;
    const pCount = Array.isArray(pl.prompts) ? pl.prompts.length : 0;
    const tCount =
      pl.prefs && Array.isArray(pl.prefs.savedThemes) ? pl.prefs.savedThemes.length : 0;

    bodyEl.appendChild(
      h("div", { className: "ws-card" }, [
        h("div", { className: "ws-name", text: "Sync Backup Found in Current Chat" }),
        h("div", { className: "ws-sub", text: "Saved at: " + when }),
        h("div", {
          className: "ws-sub",
          style: { color: "var(--m-text)", marginTop: "4px" },
          text:
            "Contains " +
            fCount +
            " folders, " +
            pCount +
            " prompts, " +
            tCount +
            " custom saved themes, plus your Theme, Layout & Privacy settings.",
        }),
        h("div", { className: "ws-toolbar", style: { justifyContent: "flex-end", marginTop: "8px" } }, [
          h("button", {
            type: "button",
            className: "ws-btn",
            text: "Cancel",
            onClick: closeWorkspaceModal,
          }),
          h("button", {
            type: "button",
            className: "ws-btn primary",
            text: "Apply Restore",
            onClick: function () {
              const cb = pendingSyncRestore.callback;
              applySyncPayloadObject(pl);
              closeWorkspaceModal();
              const msg =
                "Restored from chat (" + fCount + " folders, " + pCount + " prompts, " + tCount + " themes).";
              showMiniToast(msg);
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
        : "Restore Sync Backup";
    const kbdText =
      activeModal === "folders"
        ? "Ctrl + Shift + F"
        : activeModal === "prompts"
        ? "Ctrl + Shift + P"
        : "Chat Sync";

    const bodyEl = h("div", { className: "ws-body" });
    if (activeModal === "folders") renderFoldersModalBody(bodyEl);
    else if (activeModal === "prompts") renderPromptsModalBody(bodyEl);
    else if (activeModal === "syncConfirm") renderSyncConfirmBody(bodyEl);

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
          h("span", {
            className: "ws-sub",
            text:
              activeModal === "folders"
                ? "Folders are stored locally & synced via Extensions → Chat Sync"
                : activeModal === "prompts"
                ? "Stored locally · 0 cloud dependencies"
                : "Local wallpapers are kept untouched",
          }),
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
    }, 100);
  }

  function startObserver() {
    if (sidebarObserver) sidebarObserver.disconnect();
    sidebarObserver = new MutationObserver(function (mutations) {
      if (!config.extFolders && !config.extPromptLibrary) return;
      for (let i = 0; i < mutations.length; i++) {
        const t = mutations[i].target;
        if (!t || t.nodeType !== 1) continue;
        if (
          t.id === WS_SIDEBAR_ID ||
          t.id === WS_HOST_ID ||
          (t.closest && t.closest("#" + WS_SIDEBAR_ID + ", #" + WS_HOST_ID + ", conversation-container, infinite-scroller"))
        ) {
          continue;
        }
        if (t.closest && t.closest("side-navigation-v2, side-navigation-content, bard-sidenav")) {
          scheduleSidebarSync();
          return;
        }
      }
    });
    sidebarObserver.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function onNavClick() {
    if (config.extFolders) scheduleSidebarSync();
  }
  window.addEventListener("popstate", onNavClick);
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
    pushSyncToChat: pushSyncToChat,
    restoreSyncFromChat: restoreSyncFromChat,
    exportBackupFile: exportBackupFile,
    importBackupFile: importBackupFile,
  };

  window.__GEMINI_DESKTOP_WORKSPACE_CLEANUP__ = function () {
    closeWorkspaceModal();
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("storage", onStorageSync);
    window.removeEventListener("popstate", onNavClick);
    document.removeEventListener("click", onNavClick, true);
    if (sidebarRenderTimer) {
      window.clearTimeout(sidebarRenderTimer);
      sidebarRenderTimer = 0;
    }
    if (sidebarObserver) {
      sidebarObserver.disconnect();
      sidebarObserver = null;
    }
    const oldBar = document.getElementById(WS_SIDEBAR_ID);
    if (oldBar && oldBar.parentNode) oldBar.parentNode.removeChild(oldBar);
    const oldHost = document.getElementById(WS_HOST_ID);
    if (oldHost && oldHost.parentNode) oldHost.parentNode.removeChild(oldHost);
    const oldStyle = document.getElementById(WS_STYLE_ID);
    if (oldStyle && oldStyle.parentNode) oldStyle.parentNode.removeChild(oldStyle);
    const oldToast = document.getElementById("gd-ws-toast");
    if (oldToast && oldToast.parentNode) oldToast.parentNode.removeChild(oldToast);
    const hidden = document.querySelectorAll('[data-gd-folder-hidden="1"]');
    for (let i = 0; i < hidden.length; i++) hidden[i].removeAttribute("data-gd-folder-hidden");
    window.__GEMINI_DESKTOP_WORKSPACE_INSTALLED__ = false;
  };

  function init() {
    syncConfigFromBridge();
    ensurePageStyle();
    renderSidebarFolders();
    applyHideFolderedChats();
    startObserver();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
