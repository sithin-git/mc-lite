import { MAX_OXYGEN, BIOME_NAMES } from "../constants.js";
import { getDef, getAllCreativeEntries } from "../world/blocks.js";
import { RECIPES } from "../crafting/recipes.js";

const SPLASHES = [
  "100% Voxel!",
  "Punch trees!",
  "Now with Creepers!",
  "Dig straight down?",
  "Sleep to set spawn!",
  "Built in Three.js!",
  "Smooth Lighting!",
  "Craft a pickaxe!",
  "Watch out for lava!",
];

function heartSvg(state) {
  const half =
    state === "half"
      ? `<path d="M2 3h4v2h2v7H6v-2H4V8H2V3z" fill="#e22626"/><rect x="3" y="4" width="1" height="1" fill="#ff9090"/>`
      : state === "full"
        ? `<path d="M2 3h4v2h2V3h4v5h-2v2H8v2H6v-2H4V8H2V3z" fill="#e22626"/><rect x="3" y="4" width="1" height="1" fill="#ff9090"/>`
        : "";
  return `<svg class="status-icon" viewBox="0 0 14 14"><path d="M2 2h4v2h2V2h4v1h1v5h-2v2H9v2H8v1H6v-1H5v-2H3V8H1V3h1V2z" fill="#181818"/><path d="M2 3h4v2h2V3h4v5h-2v2H8v2H6v-2H4V8H2V3z" fill="#3a2828"/>${half}</svg>`;
}

function armorSvg(state) {
  const fill = state === "full" ? "#c8d0d8" : state === "half" ? "#c8d0d8" : "#3a3a3a";
  const inner =
    state === "half"
      ? `<path d="M2 2h3v2h2v7H3V7H2V2z" fill="#d8dee4"/>`
      : `<path d="M2 2h3v2h4V2h3v5h-1v4H3V7H2V2z" fill="${fill}"/>`;
  return `<svg class="status-icon" viewBox="0 0 14 14"><path d="M1 1h5v2h2V1h5v7h-1v4H2V8H1V1z" fill="#181818"/>${inner}</svg>`;
}

function foodSvg(state) {
  const inner =
    state === "half"
      ? `<path d="M6 2h4v4H6z" fill="#c27436"/>`
      : state === "full"
        ? `<path d="M4 2h6v5H5v2H3V6h1V2z" fill="#c27436"/><rect x="2" y="9" width="2" height="3" fill="#e8dcc0"/>`
        : `<rect x="2" y="9" width="2" height="3" fill="#555"/>`;
  return `<svg class="status-icon" viewBox="0 0 14 14"><path d="M3 1h8v6H6v3H4v3H1v-3h2V6h1V1z" fill="#1c140e"/>${inner}</svg>`;
}

function bubbleSvg(full) {
  return `<svg class="status-icon" viewBox="0 0 14 14">${
    full
      ? `<circle cx="7" cy="7" r="5" fill="#46a8ff" stroke="#183868" stroke-width="1.5"/><rect x="4" y="4" width="2" height="2" fill="#dff4ff"/>`
      : `<circle cx="7" cy="7" r="5" fill="none" stroke="#366298" stroke-width="1"/>`
  }</svg>`;
}

function buildPaperDollSvg(armorSlots) {
  const col = (slotIdx, fallback) => {
    const it = armorSlots?.[slotIdx];
    if (!it) return fallback;
    const hex = getDef(it.id).armor?.color;
    return hex ? `#${hex.toString(16).padStart(6, "0")}` : fallback;
  };
  const headCol = col(0, "#d8a882");
  const chestCol = col(1, "#169e9e");
  const legCol = col(2, "#2c3c8c");
  const bootCol = col(3, "#3c3c3c");
  return `
    <svg width="72" height="132" viewBox="0 0 24 44" style="image-rendering:pixelated">
      <!-- Head -->
      <rect x="8" y="2" width="8" height="8" fill="#d8a882"/>
      ${armorSlots?.[0] ? `<rect x="7.5" y="1.5" width="9" height="4" fill="${headCol}"/>` : `<rect x="8" y="2" width="8" height="2.5" fill="#3b2618"/>`}
      <rect x="9.5" y="5.5" width="1.5" height="1.5" fill="#26386e"/>
      <rect x="13" y="5.5" width="1.5" height="1.5" fill="#26386e"/>
      <!-- Torso & Arms -->
      <rect x="4" y="10" width="4" height="12" fill="#d8a882"/>
      <rect x="16" y="10" width="4" height="12" fill="#d8a882"/>
      <rect x="4" y="10" width="4" height="4" fill="${chestCol}"/>
      <rect x="16" y="10" width="4" height="4" fill="${chestCol}"/>
      <rect x="8" y="10" width="8" height="12" fill="${chestCol}"/>
      <!-- Legs & Boots -->
      <rect x="8" y="22" width="4" height="11" fill="${legCol}"/>
      <rect x="12" y="22" width="4" height="11" fill="${legCol}"/>
      <rect x="8" y="33" width="4" height="5" fill="${bootCol}"/>
      <rect x="12" y="33" width="4" height="5" fill="${bootCol}"/>
    </svg>
  `;
}

export class UIManager {
  constructor(appRoot, atlas, callbacks) {
    this.root = appRoot;
    this.atlas = atlas;
    this.cb = callbacks;
    this.debugOpen = false;
    this.chatOpen = false;
    this.pauseOpen = false;
    this.inTitle = true;
    this.menuRoute = "title"; // "title" | "select" | "create" | "options" | "controls"
    this.controlsBackRoute = "title";
    this.selectedWorldId = null;
    this.cachedWorlds = [];
    this.createDraft = { name: "New World", seed: "minecraft", mode: "survival", worldType: "default" };
    this.labelTimeout = null;
    this.invTab = "craft"; // "craft" | "creative"
    this.recipeBookOpen = false;
    this.minimapOpen = false;
    this.unlockedAdv = new Set();
    this.chatHistory = [];
    this.chatHistIdx = -1;
    this.chatMessages = [];
    this._hudCache = {};
    this._minimapTime = 0;
    this.splash = SPLASHES[Math.floor(Math.random() * SPLASHES.length)];

    this.applyThemeVars();
    this.buildDOM();
    this.bindEvents();
  }

  applyThemeVars() {
    const uiTex = this.atlas.uiTextures || {};
    const rootStyle = document.documentElement.style;
    if (uiTex.dirtBgUrl) rootStyle.setProperty("--mc-dirt-url", `url("${uiTex.dirtBgUrl}")`);
    if (uiTex.btnNormalUrl) rootStyle.setProperty("--mc-btn-url", `url("${uiTex.btnNormalUrl}")`);
    if (uiTex.btnHoverUrl) rootStyle.setProperty("--mc-btn-hover-url", `url("${uiTex.btnHoverUrl}")`);
  }

  buildDOM() {
    this.root.innerHTML = `
      <div id="hurt-vignette"></div>
      <div id="water-vignette"></div>
      <div id="fire-vignette"></div>
      <div id="sleep-vignette"></div>
      <div id="portal-vignette"></div>
      <div id="crosshair"></div>
      <div id="action-progress"><div id="action-progress-fill"></div></div>

      <div id="adv-toast">
        <img id="adv-icon" alt="" />
        <div>
          <div id="adv-title">Advancement Made!</div>
          <div id="adv-sub"></div>
        </div>
      </div>

      <div id="hud">
        <div id="debug-panel"></div>
        <div id="minimap-box"><canvas id="minimap-canvas" width="56" height="56"></canvas></div>
        <div id="chat-box">
          <div id="chat-log"></div>
          <div id="chat-input-wrap">
            <input id="chat-input" type="text" placeholder="" maxlength="140" />
          </div>
        </div>
        <div id="hud-bottom">
          <div id="item-label"></div>
          <div id="status-bars">
            <div class="bar-col-left">
              <div id="armor-bar" class="bar-row"></div>
              <div id="health-bar" class="bar-row"></div>
            </div>
            <div class="bar-col-right">
              <div id="oxygen-bar" class="bar-row"></div>
              <div id="hunger-bar" class="bar-row"></div>
            </div>
          </div>
          <div id="xp-wrap">
            <div id="xp-level"></div>
            <div id="xp-bar"><div id="xp-fill"></div></div>
          </div>
          <div id="hotbar"></div>
        </div>
      </div>

      <div id="toast"></div>

      <!-- Container Modal -->
      <div id="container-modal" class="modal-backdrop">
        <div class="mc-gui" id="container-window"></div>
      </div>

      <!-- Pause Modal -->
      <div id="pause-modal" class="modal-backdrop">
        <div class="pause-stack" id="pause-body"></div>
      </div>

      <!-- Death Screen -->
      <div id="death-screen">
        <h1 style="font-size:40px;margin:0;text-shadow:3px 3px 0 #3f0000">You Died!</h1>
        <div id="death-stats" style="font-size:15px;text-shadow:2px 2px 0 #181818"></div>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
          <button class="mc-btn mc-btn-full" id="btn-respawn">Respawn</button>
          <button class="mc-btn mc-btn-full" id="btn-death-title">Title Screen</button>
        </div>
      </div>

      <!-- Authentic Menu Screen (Title Panorama / Dirt Sub-screens) -->
      <div id="menu-screen" class="panorama-bg"></div>

      <div id="cursor-item"><img alt="" /><span id="cursor-count"></span></div>
      <div id="item-tooltip"></div>
    `;

    this.el = {
      hurtVig: document.getElementById("hurt-vignette"),
      waterVig: document.getElementById("water-vignette"),
      fireVig: document.getElementById("fire-vignette"),
      sleepVig: document.getElementById("sleep-vignette"),
      portalVig: document.getElementById("portal-vignette"),
      advToast: document.getElementById("adv-toast"),
      advIcon: document.getElementById("adv-icon"),
      advSub: document.getElementById("adv-sub"),
      minimapBox: document.getElementById("minimap-box"),
      minimapCanvas: document.getElementById("minimap-canvas"),
      crosshair: document.getElementById("crosshair"),
      actionProg: document.getElementById("action-progress"),
      actionFill: document.getElementById("action-progress-fill"),
      hud: document.getElementById("hud"),
      debug: document.getElementById("debug-panel"),
      chatLog: document.getElementById("chat-log"),
      chatInputWrap: document.getElementById("chat-input-wrap"),
      chatInput: document.getElementById("chat-input"),
      itemLabel: document.getElementById("item-label"),
      armorBar: document.getElementById("armor-bar"),
      healthBar: document.getElementById("health-bar"),
      hungerBar: document.getElementById("hunger-bar"),
      oxygenBar: document.getElementById("oxygen-bar"),
      xpWrap: document.getElementById("xp-wrap"),
      xpFill: document.getElementById("xp-fill"),
      xpLevel: document.getElementById("xp-level"),
      hotbar: document.getElementById("hotbar"),
      statusBars: document.getElementById("status-bars"),
      toast: document.getElementById("toast"),
      containerModal: document.getElementById("container-modal"),
      containerWindow: document.getElementById("container-window"),
      pauseModal: document.getElementById("pause-modal"),
      pauseBody: document.getElementById("pause-body"),
      deathScreen: document.getElementById("death-screen"),
      deathStats: document.getElementById("death-stats"),
      menuScreen: document.getElementById("menu-screen"),
      cursorItem: document.getElementById("cursor-item"),
      cursorImg: document.querySelector("#cursor-item img"),
      cursorCount: document.getElementById("cursor-count"),
      tooltip: document.getElementById("item-tooltip"),
    };
  }

  bindEvents() {
    document.getElementById("btn-respawn").onclick = () => {
      this.cb.onPlaySound("click");
      this.cb.onRespawn();
    };
    document.getElementById("btn-death-title").onclick = () => {
      this.cb.onPlaySound("click");
      this.cb.onQuitToTitle();
    };

    this.el.chatInput.addEventListener("keydown", (e) => {
      if (e.code === "Enter") {
        const text = this.el.chatInput.value.trim();
        this.closeChat();
        if (text) {
          this.chatHistory.unshift(text);
          if (this.chatHistory.length > 24) this.chatHistory.pop();
          this.cb.onSubmitChat(text);
        }
      } else if (e.code === "Escape") {
        this.closeChat();
      } else if (e.code === "ArrowUp") {
        e.preventDefault();
        if (this.chatHistory.length > 0) {
          this.chatHistIdx = Math.min(this.chatHistory.length - 1, this.chatHistIdx + 1);
          this.el.chatInput.value = this.chatHistory[this.chatHistIdx];
        }
      } else if (e.code === "ArrowDown") {
        e.preventDefault();
        this.chatHistIdx = Math.max(-1, this.chatHistIdx - 1);
        this.el.chatInput.value = this.chatHistIdx >= 0 ? this.chatHistory[this.chatHistIdx] : "";
      } else if (e.code === "Tab") {
        e.preventDefault();
        const v = this.el.chatInput.value;
        if (v.startsWith("/")) {
          const cmds = ["/gamemode", "/time set", "/weather", "/give", "/spawn", "/tp", "/xp", "/heal", "/clear", "/seed", "/nether", "/help"];
          const hit = cmds.find((c) => c.startsWith(v.toLowerCase()));
          if (hit) this.el.chatInput.value = hit + " ";
        }
      }
      e.stopPropagation();
    });

    window.addEventListener("mousemove", (e) => {
      if (this.el.cursorItem.style.display === "block") {
        this.el.cursorItem.style.left = `${e.clientX}px`;
        this.el.cursorItem.style.top = `${e.clientY}px`;
      }
      if (this.el.tooltip.style.display === "block") {
        this.el.tooltip.style.left = `${e.clientX + 14}px`;
        this.el.tooltip.style.top = `${e.clientY - 12}px`;
      }
    });

    this.el.containerModal.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  async refreshSavedWorlds(worlds) {
    this.cachedWorlds = worlds || [];
    if (!this.selectedWorldId && this.cachedWorlds.length > 0) {
      this.selectedWorldId = this.cachedWorlds[0].id;
    } else if (this.selectedWorldId && !this.cachedWorlds.some((w) => w.id === this.selectedWorldId)) {
      this.selectedWorldId = this.cachedWorlds[0]?.id || null;
    }
    if (this.inTitle && this.menuRoute === "select") {
      this.renderMenuScreen();
    }
  }

  escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  showTitle(show, route = "title") {
    this.inTitle = show;
    if (show) this.menuRoute = route;
    this.el.menuScreen.style.display = show ? "flex" : "none";
    this.el.hud.style.display = show ? "none" : "block";
    this.el.crosshair.style.display = show ? "none" : "block";
    this.el.deathScreen.classList.remove("open");
    this.el.containerModal.classList.remove("open");
    this.el.pauseModal.classList.remove("open");
    if (show) this.renderMenuScreen();
  }

  renderMenuScreen(settings = null) {
    const m = this.el.menuScreen;
    const isTitle = this.menuRoute === "title";
    m.className = isTitle ? "panorama-bg" : "dirt-bg";
    m.innerHTML = "";

    if (this.menuRoute === "title") {
      m.innerHTML = `
        <div class="title-header">
          <img class="mc-logo-img" src="${this.atlas.uiTextures?.logoUrl || ""}" alt="MINECRAFT" />
          <div class="mc-splash">${this.escape(this.splash)}</div>
        </div>
        <div class="title-buttons">
          <button class="mc-btn mc-btn-full" id="m-single">Singleplayer</button>
          <div class="btn-row">
            <button class="mc-btn mc-btn-half" id="m-quick-surv">Quick Survival</button>
            <button class="mc-btn mc-btn-half" id="m-quick-crea">Quick Creative</button>
          </div>
          <div class="btn-row" style="margin-top:6px">
            <button class="mc-btn mc-btn-half" id="m-options">Options...</button>
            <button class="mc-btn mc-btn-half" id="m-controls">Controls...</button>
          </div>
        </div>
        <div class="title-footer">
          <span>Minecraft Clone 1.20 (WebGL)</span>
          <span>Three.js Voxel Engine</span>
        </div>
      `;
      document.getElementById("m-single").onclick = () => {
        this.cb.onPlaySound("click");
        this.menuRoute = "select";
        this.renderMenuScreen();
      };
      document.getElementById("m-quick-surv").onclick = () => {
        this.cb.onPlaySound("click");
        this.cb.onStartNewWorld({
          name: "Survival World",
          seed: String(Math.floor(Math.random() * 999999)),
          mode: "survival",
          worldType: "default",
        });
      };
      document.getElementById("m-quick-crea").onclick = () => {
        this.cb.onPlaySound("click");
        this.cb.onStartNewWorld({
          name: "Creative Sandbox",
          seed: String(Math.floor(Math.random() * 999999)),
          mode: "creative",
          worldType: "default",
        });
      };
      document.getElementById("m-options").onclick = () => {
        this.cb.onPlaySound("click");
        this.menuRoute = "options";
        this.renderMenuScreen();
      };
      document.getElementById("m-controls").onclick = () => {
        this.cb.onPlaySound("click");
        this.controlsBackRoute = "title";
        this.menuRoute = "controls";
        this.renderMenuScreen();
      };
    } else if (this.menuRoute === "select") {
      const worlds = this.cachedWorlds;
      m.innerHTML = `
        <div class="screen-header">Select World</div>
        <div class="screen-scroll-area" id="world-scroll"></div>
        <div class="screen-footer">
          <div class="btn-row">
            <button class="mc-btn mc-btn-half" id="sw-play" ${this.selectedWorldId ? "" : "disabled"}>Play Selected World</button>
            <button class="mc-btn mc-btn-half" id="sw-create">Create New World</button>
          </div>
          <div class="btn-row">
            <button class="mc-btn small" id="sw-export" ${this.selectedWorldId ? "" : "disabled"}>Export</button>
            <label class="mc-btn small" style="cursor:pointer">Import JSON<input id="sw-import" type="file" accept=".json" hidden /></label>
            <button class="mc-btn small" id="sw-delete" ${this.selectedWorldId ? "" : "disabled"}>Delete</button>
            <button class="mc-btn small" id="sw-cancel">Cancel</button>
          </div>
        </div>
      `;
      const scroll = document.getElementById("world-scroll");
      if (!worlds.length) {
        scroll.innerHTML = `<div style="color:#a0a0a0;margin-top:40px;font-size:14px">No worlds found. Click "Create New World" to begin!</div>`;
      } else {
        for (const w of worlds) {
          const row = document.createElement("div");
          row.className = "world-row" + (w.id === this.selectedWorldId ? " selected" : "");
          const dt = new Date(w.updatedAt || Date.now()).toLocaleString();
          row.innerHTML = `
            <div class="world-thumb"><img src="${this.atlas.uiTextures?.worldIconUrl || ""}" alt="" /></div>
            <div>
              <div class="world-info-title">${this.escape(w.name)}</div>
              <div class="world-info-sub">${dt}</div>
              <div class="world-info-sub">${w.mode === "creative" ? "Creative Mode" : "Survival Mode"}, ${w.worldType || "Default"}, Day ${w.dayCount || 1}</div>
            </div>
          `;
          row.onclick = () => {
            this.cb.onPlaySound("click");
            this.selectedWorldId = w.id;
            this.renderMenuScreen();
          };
          row.ondblclick = () => {
            this.cb.onPlaySound("click");
            this.cb.onLoadWorld(w.id);
          };
          scroll.appendChild(row);
        }
      }

      document.getElementById("sw-play").onclick = () => {
        if (!this.selectedWorldId) return;
        this.cb.onPlaySound("click");
        this.cb.onLoadWorld(this.selectedWorldId);
      };
      document.getElementById("sw-create").onclick = () => {
        this.cb.onPlaySound("click");
        this.createDraft = {
          name: "New World",
          seed: String(Math.floor(Math.random() * 9999999)),
          mode: "survival",
          worldType: "default",
        };
        this.menuRoute = "create";
        this.renderMenuScreen();
      };
      document.getElementById("sw-export").onclick = () => {
        if (this.selectedWorldId) this.cb.onExportWorld(this.selectedWorldId);
      };
      document.getElementById("sw-delete").onclick = () => {
        if (this.selectedWorldId) {
          this.cb.onPlaySound("click");
          this.cb.onDeleteWorld(this.selectedWorldId);
        }
      };
      document.getElementById("sw-cancel").onclick = () => {
        this.cb.onPlaySound("click");
        this.menuRoute = "title";
        this.renderMenuScreen();
      };
      document.getElementById("sw-import").onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            this.cb.onImportWorld(JSON.parse(String(reader.result)));
          } catch {
            this.showToast("Invalid world save JSON!");
          }
        };
        reader.readAsText(file);
      };
    } else if (this.menuRoute === "create") {
      const d = this.createDraft;
      const modeLabel = d.mode === "survival" ? "Game Mode: Survival" : "Game Mode: Creative";
      const typeLabel =
        d.worldType === "flat"
          ? "World Type: Superflat"
          : d.worldType === "amplified"
            ? "World Type: Amplified"
            : "World Type: Default";
      m.innerHTML = `
        <div class="screen-header">Create New World</div>
        <div class="screen-scroll-area">
          <div class="create-form">
            <div class="form-field">
              <label>World Name</label>
              <input class="mc-input" id="cw-name" value="${this.escape(d.name)}" maxlength="28" />
            </div>
            <div class="form-field">
              <label>Seed for the World Generator</label>
              <input class="mc-input" id="cw-seed" value="${this.escape(d.seed)}" maxlength="40" />
            </div>
            <button class="mc-btn" id="cw-mode">${modeLabel}</button>
            <button class="mc-btn" id="cw-type">${typeLabel}</button>
          </div>
        </div>
        <div class="screen-footer">
          <div class="btn-row">
            <button class="mc-btn mc-btn-half" id="cw-go">Create New World</button>
            <button class="mc-btn mc-btn-half" id="cw-cancel">Cancel</button>
          </div>
        </div>
      `;
      document.getElementById("cw-name").oninput = (e) => { d.name = e.target.value; };
      document.getElementById("cw-seed").oninput = (e) => { d.seed = e.target.value; };
      document.getElementById("cw-mode").onclick = () => {
        this.cb.onPlaySound("click");
        d.mode = d.mode === "survival" ? "creative" : "survival";
        this.renderMenuScreen();
      };
      document.getElementById("cw-type").onclick = () => {
        this.cb.onPlaySound("click");
        const order = ["default", "amplified", "flat"];
        d.worldType = order[(order.indexOf(d.worldType) + 1) % order.length];
        this.renderMenuScreen();
      };
      document.getElementById("cw-go").onclick = () => {
        this.cb.onPlaySound("click");
        this.cb.onStartNewWorld({
          name: d.name.trim() || "New World",
          seed: d.seed.trim() || "minecraft",
          mode: d.mode,
          worldType: d.worldType,
        });
      };
      document.getElementById("cw-cancel").onclick = () => {
        this.cb.onPlaySound("click");
        this.menuRoute = "select";
        this.renderMenuScreen();
      };
    } else if (this.menuRoute === "options") {
      const s = settings || this.cb.getSettings();
      const makeSlider = (id, label, min, max, step, val, fmt) => {
        const pct = ((val - min) / (max - min)) * 100;
        return `
          <div class="mc-slider-btn">
            <div class="mc-slider-fill" style="width:${pct}%"></div>
            <span class="mc-slider-label" id="${id}-lbl">${label}: ${fmt(val)}</span>
            <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" />
          </div>
        `;
      };
      m.innerHTML = `
        <div class="screen-header">Options</div>
        <div class="screen-scroll-area">
          <div class="options-grid">
            ${makeSlider("opt-fov", "FOV", 55, 105, 1, s.fov, (v) => v)}
            ${makeSlider("opt-rd", "Render Distance", 3, 9, 1, s.renderDistance, (v) => `${v} chunks`)}
            ${makeSlider("opt-sens", "Sensitivity", 0.3, 2.5, 0.1, s.sensitivity, (v) => `${Math.round(v * 100)}%`)}
            ${makeSlider("opt-sfx", "Sound", 0, 1, 0.05, s.sfxVolume, (v) => `${Math.round(v * 100)}%`)}
            ${makeSlider("opt-mus", "Music", 0, 1, 0.05, s.musicVolume, (v) => `${Math.round(v * 100)}%`)}
            <button class="mc-btn" id="opt-ao">Smooth Lighting: ${s.smoothLighting ? "ON" : "OFF"}</button>
            <button class="mc-btn" id="opt-ctrl-mode">Controls: ${s.legacyShiftSprint ? "Shift=Sprint" : "MC Standard"}</button>
            <button class="mc-btn" id="opt-controls">Controls Guide...</button>
          </div>
        </div>
        <div class="screen-footer">
          <button class="mc-btn mc-btn-full" id="opt-done">Done</button>
        </div>
      `;
      const bindRange = (id, key, label, fmt, min, max, rebuild = false) => {
        const inp = document.getElementById(id);
        inp.oninput = () => {
          s[key] = Number(inp.value);
          document.getElementById(`${id}-lbl`).textContent = `${label}: ${fmt(s[key])}`;
          inp.parentElement.querySelector(".mc-slider-fill").style.width = `${((s[key] - min) / (max - min)) * 100}%`;
          this.cb.onSettingsChanged(rebuild);
        };
      };
      bindRange("opt-fov", "fov", "FOV", (v) => v, 55, 105);
      bindRange("opt-rd", "renderDistance", "Render Distance", (v) => `${v} chunks`, 3, 9);
      bindRange("opt-sens", "sensitivity", "Sensitivity", (v) => `${Math.round(v * 100)}%`, 0.3, 2.5);
      bindRange("opt-sfx", "sfxVolume", "Sound", (v) => `${Math.round(v * 100)}%`, 0, 1);
      bindRange("opt-mus", "musicVolume", "Music", (v) => `${Math.round(v * 100)}%`, 0, 1);
      document.getElementById("opt-ao").onclick = () => {
        this.cb.onPlaySound("click");
        s.smoothLighting = !s.smoothLighting;
        this.cb.onSettingsChanged(true);
        this.renderMenuScreen(s);
      };
      document.getElementById("opt-ctrl-mode").onclick = () => {
        this.cb.onPlaySound("click");
        s.legacyShiftSprint = !s.legacyShiftSprint;
        this.cb.onSettingsChanged(false);
        this.renderMenuScreen(s);
      };
      document.getElementById("opt-controls").onclick = () => {
        this.cb.onPlaySound("click");
        this.controlsBackRoute = "options";
        this.menuRoute = "controls";
        this.renderMenuScreen();
      };
      document.getElementById("opt-done").onclick = () => {
        this.cb.onPlaySound("click");
        if (this.inTitle) {
          this.menuRoute = "title";
          this.renderMenuScreen();
        } else {
          this.el.menuScreen.style.display = "none";
          this.openPauseMenu(s, this.cb.getPlayer());
        }
      };
    } else if (this.menuRoute === "controls") {
      const rows = [
        ["Move", "W A S D"],
        ["Jump / Swim Up", "Space (Double-tap Fly in Creative)"],
        ["Sneak / Edge Guard", "Shift"],
        ["Sprint", "Ctrl or Double-tap W"],
        ["Break / Attack", "Left Click (Hold to Mine)"],
        ["Use / Place / Eat / Sleep", "Right Click"],
        ["Pick Block", "Middle Click"],
        ["Inventory & Armor", "E"],
        ["Drop Item / Stack", "Q / Ctrl+Q"],
        ["Chat & Commands", "T or /"],
        ["Debug Overlay", "F3"],
        ["Perspective (1st/3rd)", "F5"],
        ["Toggle Minimap", "M"],
        ["Pause Menu", "Esc or P"],
      ];
      m.innerHTML = `
        <div class="screen-header">Controls</div>
        <div class="screen-scroll-area">
          <div style="width:520px;max-width:92vw;display:flex;flex-direction:column;gap:8px;padding:8px 0">
            ${rows
              .map(
                ([k, v]) =>
                  `<div style="display:flex;justify-content:space-between;border-bottom:1px solid #333;padding-bottom:6px;font-size:13.5px"><span style="color:#ccc">${k}</span><span style="color:#ffffa0;font-weight:bold">${v}</span></div>`
              )
              .join("")}
          </div>
        </div>
        <div class="screen-footer">
          <button class="mc-btn mc-btn-full" id="ctrl-done">Done</button>
        </div>
      `;
      document.getElementById("ctrl-done").onclick = () => {
        this.cb.onPlaySound("click");
        this.menuRoute = this.controlsBackRoute || "options";
        this.renderMenuScreen();
      };
    }
  }

  showToast(msg) {
    this.el.toast.textContent = msg;
    this.el.toast.style.display = "block";
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.el.toast.style.display = "none";
    }, 2400);
  }

  flashSleepOverlay(active) {
    this.el.sleepVig.style.opacity = active ? "1" : "0";
  }

  unlockAdvancement(id, title, iconId) {
    if (this.unlockedAdv.has(id)) return;
    this.unlockedAdv.add(id);
    this.el.advIcon.src = this.atlas.icons[iconId] || "";
    this.el.advSub.textContent = title;
    this.el.advToast.style.display = "flex";
    this.cb.onPlaySound("xp");
    clearTimeout(this._advTimer);
    this._advTimer = setTimeout(() => {
      this.el.advToast.style.display = "none";
    }, 3400);
  }

  pushChat(msg, color = "#ffffff") {
    this.chatMessages.push({ msg, color, time: Date.now() });
    if (this.chatMessages.length > 9) this.chatMessages.shift();
    this.renderChatLog();
  }

  renderChatLog() {
    this.el.chatLog.innerHTML = "";
    const now = Date.now();
    for (const item of this.chatMessages) {
      if (!this.chatOpen && now - item.time > 8500) continue;
      const d = document.createElement("div");
      d.className = "chat-line";
      d.style.color = item.color;
      d.textContent = item.msg;
      this.el.chatLog.appendChild(d);
    }
  }

  openChat(prefill = "") {
    this.chatOpen = true;
    this.chatHistIdx = -1;
    this.el.chatInputWrap.style.display = "block";
    this.el.chatInput.value = prefill;
    this.renderChatLog();
    setTimeout(() => {
      this.el.chatInput.focus();
      this.el.chatInput.setSelectionRange(prefill.length, prefill.length);
    }, 0);
  }

  closeChat() {
    this.chatOpen = false;
    this.el.chatInputWrap.style.display = "none";
    this.el.chatInput.value = "";
    this.renderChatLog();
  }

  showItemLabel(name) {
    this.el.itemLabel.textContent = name || "";
    this.el.itemLabel.style.opacity = name ? "1" : "0";
    clearTimeout(this.labelTimeout);
    this.labelTimeout = setTimeout(() => {
      this.el.itemLabel.style.opacity = "0";
    }, 1800);
  }

  makeSlotEl(item, onClick, isSelected = false, hint = "") {
    const div = document.createElement("div");
    div.className = "mc-slot" + (isSelected ? " selected" : "");
    if (!item && hint) {
      const h = document.createElement("span");
      h.className = "slot-hint";
      h.textContent = hint;
      div.appendChild(h);
    }
    if (item && item.id) {
      const def = getDef(item.id);
      const img = document.createElement("img");
      img.src = this.atlas.icons[item.id] || "";
      div.appendChild(img);
      if (item.count > 1) {
        const cnt = document.createElement("span");
        cnt.className = "slot-count";
        cnt.textContent = item.count;
        div.appendChild(cnt);
      }
      const maxDur = def.tool?.durability || def.armor?.durability;
      if (maxDur && item.damage > 0) {
        const pct = Math.max(0, 1 - item.damage / maxDur);
        const bar = document.createElement("div");
        bar.className = "slot-durability";
        const fill = document.createElement("div");
        fill.className = "slot-durability-fill";
        fill.style.width = `${Math.round(pct * 100)}%`;
        fill.style.background = pct > 0.5 ? "#4ce638" : pct > 0.25 ? "#e6c838" : "#e63838";
        bar.appendChild(fill);
        div.appendChild(bar);
      }

      div.addEventListener("mouseenter", () => {
        let info = def.name || "Item";
        if (def.tool) {
          info += `\nDurability: ${def.tool.durability - (item.damage || 0)}/${def.tool.durability}\nAttack: ${def.tool.damage}`;
        } else if (def.armor) {
          info += `\nArmor: +${def.armor.defense}\nDurability: ${def.armor.durability - (item.damage || 0)}/${def.armor.durability}`;
        } else if (def.food) {
          info += `\nRestores +${def.food.hunger} Hunger`;
        }
        this.el.tooltip.textContent = info;
        this.el.tooltip.style.display = "block";
      });
      div.addEventListener("mouseleave", () => {
        this.el.tooltip.style.display = "none";
      });
    }
    if (onClick) {
      div.addEventListener("mousedown", (e) => {
        e.preventDefault();
        onClick(e.button, e.shiftKey);
      });
    }
    return div;
  }

  updateHUD(player, inventory, world, sky, fps, targetHit) {
    if (this.inTitle) return;

    this.el.hurtVig.style.opacity = player.hurtTimer > 0 ? "1" : "0";
    this.el.waterVig.style.opacity = player.headUnderwater ? "1" : "0";
    this.el.fireVig.style.opacity = player.onFireTimer > 0 ? "1" : "0";
    this.el.portalVig.style.opacity = player.portalTimer > 0 ? String(Math.min(0.95, player.portalTimer / 2.2)) : "0";

    this.el.minimapBox.style.display = this.minimapOpen ? "block" : "none";
    if (this.minimapOpen && this.el.minimapCanvas) {
      const px = Math.floor(player.pos.x), pz = Math.floor(player.pos.z);
      const nowMs = performance.now();
      const mapKey = `${px},${pz},${world.dimension}`;
      if (this._hudCache.mapKey !== mapKey || nowMs - this._minimapTime > 180) {
        this._hudCache.mapKey = mapKey;
        this._minimapTime = nowMs;
        const ctx = this.el.minimapCanvas.getContext("2d");
        const img = ctx.createImageData(56, 56);
        const data = img.data;
        const isNether = world.dimension === "nether";
        for (let dz = -28; dz < 28; dz++) {
          const wz = pz + dz;
          const cz = Math.floor(wz / 16);
          const lz = ((wz % 16) + 16) % 16;
          for (let dx = -28; dx < 28; dx++) {
            const wx = px + dx;
            const cx = Math.floor(wx / 16);
            const lx = ((wx % 16) + 16) % 16;
            const ch = world.getChunk(cx, cz);
            let col = 0x181818;
            if (ch) {
              const startY = isNether ? 110 : Math.min(120, (ch.heightMap[lx * 16 + lz] || 40) + 14);
              for (let y = startY; y >= 1; y--) {
                const bid = ch.getBlock(lx, y, lz);
                if (bid !== 0) {
                  col = getDef(bid).color || 0x808080;
                  break;
                }
              }
            }
            const o = ((dz + 28) * 56 + (dx + 28)) * 4;
            data[o] = (col >> 16) & 255;
            data[o + 1] = (col >> 8) & 255;
            data[o + 2] = col & 255;
            data[o + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
        ctx.fillStyle = "#ff2222";
        ctx.fillRect(27, 27, 3, 3);
      }
    }

    const progKey =
      player.eatTimer > 0
        ? `e:${Math.round((player.eatTimer / player.eatMax) * 100)}`
        : player.miningProgress > 0
          ? `m:${Math.round(player.miningProgress * 100)}`
          : "";
    if (this._hudCache.progKey !== progKey) {
      this._hudCache.progKey = progKey;
      if (player.eatTimer > 0) {
        this.el.actionProg.style.display = "block";
        this.el.actionFill.style.width = `${Math.min(100, (player.eatTimer / player.eatMax) * 100)}%`;
        this.el.actionFill.style.background = "#f4b43a";
      } else if (player.miningProgress > 0) {
        this.el.actionProg.style.display = "block";
        this.el.actionFill.style.width = `${Math.min(100, player.miningProgress * 100)}%`;
        this.el.actionFill.style.background = "#80ff20";
      } else {
        this.el.actionProg.style.display = "none";
      }
    }

    const isSurvival = player.mode === "survival";
    if (this._hudCache.isSurvival !== isSurvival) {
      this._hudCache.isSurvival = isSurvival;
      this.el.statusBars.style.display = isSurvival ? "flex" : "none";
      this.el.xpWrap.style.display = isSurvival ? "block" : "none";
    }

    if (isSurvival) {
      const def = inventory.getArmorDefense();
      if (this._hudCache.armorDef !== def) {
        this._hudCache.armorDef = def;
        if (def > 0) {
          let aHtml = "";
          for (let i = 0; i < 10; i++) {
            const v = def - i * 2;
            aHtml += armorSvg(v >= 2 ? "full" : v === 1 ? "half" : "empty");
          }
          this.el.armorBar.innerHTML = aHtml;
        } else {
          this.el.armorBar.innerHTML = "";
        }
      }

      if (this._hudCache.health !== player.health) {
        this._hudCache.health = player.health;
        let hHtml = "";
        for (let i = 0; i < 10; i++) {
          const val = player.health - i * 2;
          hHtml += heartSvg(val >= 2 ? "full" : val === 1 ? "half" : "empty");
        }
        this.el.healthBar.innerHTML = hHtml;
        this.el.healthBar.className = player.health <= 5 ? "bar-row shake" : "bar-row";
      }

      if (this._hudCache.hunger !== player.hunger) {
        this._hudCache.hunger = player.hunger;
        let fHtml = "";
        for (let i = 0; i < 10; i++) {
          const val = player.hunger - (9 - i) * 2;
          fHtml += foodSvg(val >= 2 ? "full" : val === 1 ? "half" : "empty");
        }
        this.el.hungerBar.innerHTML = fHtml;
      }

      const oxyBubbles = player.headUnderwater || player.oxygen < MAX_OXYGEN ? Math.ceil((player.oxygen / MAX_OXYGEN) * 10) : -1;
      if (this._hudCache.oxyBubbles !== oxyBubbles) {
        this._hudCache.oxyBubbles = oxyBubbles;
        if (oxyBubbles >= 0) {
          let oHtml = "";
          for (let i = 0; i < 10; i++) oHtml += bubbleSvg(i >= 10 - oxyBubbles);
          this.el.oxygenBar.innerHTML = oHtml;
        } else {
          this.el.oxygenBar.innerHTML = "";
        }
      }

      const xpPct = Math.round(player.getXpProgress() * 100);
      if (this._hudCache.xpPct !== xpPct || this._hudCache.xpLevel !== player.xpLevel) {
        this._hudCache.xpPct = xpPct;
        this._hudCache.xpLevel = player.xpLevel;
        this.el.xpFill.style.width = `${xpPct}%`;
        this.el.xpLevel.textContent = player.xpLevel > 0 ? String(player.xpLevel) : "";
      }
    }

    // Hotbar (only rebuild DOM when slot contents or selection changes)
    let hbKey = `${inventory.selectedSlot}|`;
    for (let i = 0; i < 9; i++) {
      const s = inventory.slots[i];
      hbKey += s ? `${s.id}:${s.count}:${s.damage || 0},` : ",";
    }
    if (this._hudCache.hbKey !== hbKey) {
      this._hudCache.hbKey = hbKey;
      this.el.hotbar.innerHTML = "";
      for (let i = 0; i < 9; i++) {
        this.el.hotbar.appendChild(
          this.makeSlotEl(inventory.slots[i], null, i === inventory.selectedSlot)
        );
      }
    }

    if (inventory.cursor && inventory.activeContainer) {
      this.el.cursorItem.style.display = "block";
      this.el.cursorImg.src = this.atlas.icons[inventory.cursor.id] || "";
      this.el.cursorCount.textContent = inventory.cursor.count > 1 ? inventory.cursor.count : "";
    } else {
      this.el.cursorItem.style.display = "none";
      this.el.tooltip.style.display = "none";
    }

    if (this.debugOpen) {
      this.el.debug.style.display = "block";
      const bx = Math.floor(player.pos.x), by = Math.floor(player.pos.y), bz = Math.floor(player.pos.z);
      const cx = Math.floor(bx / 16), cz = Math.floor(bz / 16);
      const biome = BIOME_NAMES[world.getBiomeAt(bx, bz)] || "Unknown";
      const skyL = world.getSkyLight(bx, by + 1, bz);
      const blkL = world.getBlockLight(bx, by + 1, bz);
      const deg = (((-player.yaw * 180) / Math.PI) % 360 + 360) % 360;
      const facing = deg < 45 || deg >= 315 ? "North (-Z)" : deg < 135 ? "East (+X)" : deg < 225 ? "South (+Z)" : "West (-X)";
      const targetStr = targetHit ? `${getDef(targetHit.blockId).name} (${targetHit.x}, ${targetHit.y}, ${targetHit.z})` : "None";
      const hrs = Math.floor(sky.timeOfDay * 24);
      const mins = Math.floor((sky.timeOfDay * 24 - hrs) * 60);
      this.el.debug.textContent =
        `Minecraft Clone (${fps} fps) | Dim: ${world.dimension} | Mode: ${player.mode}${player.flying ? " (Flying)" : ""} | Weather: ${sky.weather}\n` +
        `XYZ: ${player.pos.x.toFixed(3)} / ${player.pos.y.toFixed(3)} / ${player.pos.z.toFixed(3)}\n` +
        `Chunk: ${cx} ${Math.floor(by / 16)} ${cz} | Biome: ${biome}\n` +
        `Facing: ${facing} | Light: ${Math.max(skyL, blkL)} (${skyL} sky, ${blkL} block)\n` +
        `Day ${sky.dayCount} (${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}) | Target: ${targetStr}`;
    } else {
      this.el.debug.style.display = "none";
    }

    if (inventory.activeContainer?.type === "furnace") {
      const fState = world.furnaces.get(inventory.activeContainer.key);
      if (fState) {
        const flame = document.getElementById("furnace-flame-fill");
        const prog = document.getElementById("furnace-prog-fill");
        if (flame) flame.style.height = `${fState.burnMax > 0 ? Math.min(100, (fState.burnTime / fState.burnMax) * 100) : 0}%`;
        if (prog) prog.style.width = `${Math.min(100, (fState.cookTime / 4.5) * 100)}%`;
      }
    }
  }

  renderContainer(inventory, world, player) {
    const c = inventory.activeContainer;
    if (!c) {
      this.el.containerModal.classList.remove("open");
      this.el.tooltip.style.display = "none";
      return;
    }
    this.el.containerModal.classList.add("open");
    const win = this.el.containerWindow;
    win.innerHTML = "";

    const shiftMoveWithinInventory = (index) => {
      const slot = inventory.slots[index];
      if (!slot) return;
      const def = getDef(slot.id);
      if (def.armor && !inventory.armor[def.armor.slot]) {
        inventory.armor[def.armor.slot] = slot;
        inventory.slots[index] = null;
        player.updateArmorVisuals(inventory.armor);
        return;
      }
      const start = index < 9 ? 9 : 0;
      const end = index < 9 ? 36 : 9;
      const maxS = def.stackSize || 64;
      if (maxS > 1) {
        for (let k = start; k < end && slot.count > 0; k++) {
          const ts = inventory.slots[k];
          if (ts && ts.id === slot.id && ts.count < maxS) {
            const take = Math.min(slot.count, maxS - ts.count);
            ts.count += take;
            slot.count -= take;
          }
        }
      }
      for (let k = start; k < end && slot.count > 0; k++) {
        if (!inventory.slots[k]) {
          const take = Math.min(slot.count, maxS);
          inventory.slots[k] = { id: slot.id, count: take, damage: slot.damage || 0 };
          slot.count -= take;
        }
      }
      if (slot.count <= 0) inventory.slots[index] = null;
    };

    const renderPlayerGrid = (parentEl, shiftFallbackArray = null) => {
      const mainGrid = document.createElement("div");
      mainGrid.className = "grid-9";
      for (let i = 9; i < 36; i++) {
        mainGrid.appendChild(
          this.makeSlotEl(inventory.slots[i], (btn, shift) => {
            if (shift && !shiftFallbackArray) shiftMoveWithinInventory(i);
            else inventory.handleSlotClick(inventory.slots, i, btn, shift, shiftFallbackArray);
            this.renderContainer(inventory, world, player);
          })
        );
      }
      parentEl.appendChild(mainGrid);

      const hbGrid = document.createElement("div");
      hbGrid.className = "grid-9 hotbar-gap";
      for (let i = 0; i < 9; i++) {
        hbGrid.appendChild(
          this.makeSlotEl(inventory.slots[i], (btn, shift) => {
            if (shift && !shiftFallbackArray) shiftMoveWithinInventory(i);
            else inventory.handleSlotClick(inventory.slots, i, btn, shift, shiftFallbackArray);
            this.renderContainer(inventory, world, player);
          })
        );
      }
      parentEl.appendChild(hbGrid);
    };

    if (c.type === "inventory" || c.type === "crafting") {
      const isTable = c.type === "crafting";
      const wrap = document.createElement("div");
      wrap.style.cssText = "display:flex;align-items:flex-start";

      if (this.recipeBookOpen) {
        const drawer = document.createElement("div");
        drawer.className = "recipe-drawer";
        drawer.innerHTML = `<div class="gui-label">Recipe Book</div>`;
        const rGrid = document.createElement("div");
        rGrid.className = "recipe-grid";
        const gridSize = inventory.craftSize;
        for (const rec of RECIPES) {
          const fits =
            rec.type === "shapeless"
              ? rec.ingredients.length <= gridSize * gridSize
              : rec.pattern.length <= gridSize && rec.pattern[0].length <= gridSize;
          if (!fits) continue;
          const canCraft = this.canCraftRecipe(rec, inventory);
          const def = getDef(rec.result.id);
          const cell = document.createElement("div");
          cell.className = "recipe-cell" + (canCraft ? " craftable" : "");
          cell.title = `${def.name}${rec.result.count > 1 ? " ×" + rec.result.count : ""}`;
          cell.innerHTML = `<img src="${this.atlas.icons[rec.result.id] || ""}" alt="" />`;
          cell.onclick = () => {
            if (inventory.tryAutoFillRecipe(rec)) this.cb.onPlaySound("click");
            else this.showToast("Missing ingredients");
            this.renderContainer(inventory, world, player);
          };
          rGrid.appendChild(cell);
        }
        drawer.appendChild(rGrid);
        wrap.appendChild(drawer);
      }

      const mainCol = document.createElement("div");
      if (player.mode === "creative" && !isTable) {
        const header = document.createElement("div");
        header.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:6px";
        header.innerHTML = `<div class="gui-label" style="margin:0">${this.invTab === "creative" ? "Creative Blocks & Items" : "Survival Inventory"}</div>`;
        const btn = document.createElement("button");
        btn.className = "mc-btn small";
        btn.textContent = this.invTab === "creative" ? "Crafting View" : "Creative Catalog";
        btn.onclick = () => {
          this.cb.onPlaySound("click");
          this.invTab = this.invTab === "creative" ? "craft" : "creative";
          this.renderContainer(inventory, world, player);
        };
        header.appendChild(btn);
        mainCol.appendChild(header);
      }

      if (player.mode === "creative" && !isTable && this.invTab === "creative") {
        const cGrid = document.createElement("div");
        cGrid.className = "creative-grid";
        for (const id of getAllCreativeEntries()) {
          cGrid.appendChild(
            this.makeSlotEl({ id, count: 1, damage: 0 }, (btn, shift) => {
              const def = getDef(id);
              const amt = shift || btn === 2 ? (def.stackSize || 64) : 1;
              if (shift) inventory.addItem(id, amt, 0);
              else inventory.cursor = { id, count: amt, damage: 0 };
              this.cb.onPlaySound("click");
              this.renderContainer(inventory, world, player);
            })
          );
        }
        mainCol.appendChild(cGrid);
        renderPlayerGrid(mainCol);
        wrap.appendChild(mainCol);
        win.appendChild(wrap);
        return;
      }

      const topRow = document.createElement("div");
      topRow.className = "inv-top-row";

      if (!isTable) {
        const armorCol = document.createElement("div");
        armorCol.className = "armor-col";
        const hints = ["Head", "Chest", "Legs", "Feet"];
        for (let a = 0; a < 4; a++) {
          armorCol.appendChild(
            this.makeSlotEl(inventory.armor[a], (btn, shift) => {
              if (shift && inventory.armor[a]) {
                if (inventory.addItem(inventory.armor[a].id, 1, inventory.armor[a].damage || 0) > 0) {
                  inventory.armor[a] = null;
                }
              } else if (!inventory.cursor && inventory.armor[a]) {
                inventory.cursor = inventory.armor[a];
                inventory.armor[a] = null;
              } else if (inventory.cursor) {
                const cDef = getDef(inventory.cursor.id);
                if (cDef.armor && cDef.armor.slot === a) {
                  const prev = inventory.armor[a];
                  inventory.armor[a] = inventory.cursor;
                  inventory.cursor = prev;
                }
              }
              player.updateArmorVisuals(inventory.armor);
              this.renderContainer(inventory, world, player);
            }, false, hints[a])
          );
        }
        const doll = document.createElement("div");
        doll.className = "doll-box";
        doll.innerHTML = buildPaperDollSvg(inventory.armor);
        topRow.append(armorCol, doll);
      }

      const craftCol = document.createElement("div");
      const titleRow = document.createElement("div");
      titleRow.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:12px";
      titleRow.innerHTML = `<div class="gui-label" style="margin:0">Crafting</div>`;
      const bookBtn = document.createElement("button");
      bookBtn.className = "mc-btn small";
      bookBtn.textContent = this.recipeBookOpen ? "Hide Recipes" : "Recipes";
      bookBtn.onclick = () => {
        this.cb.onPlaySound("click");
        this.recipeBookOpen = !this.recipeBookOpen;
        this.renderContainer(inventory, world, player);
      };
      titleRow.appendChild(bookBtn);
      craftCol.appendChild(titleRow);

      const craftRow = document.createElement("div");
      craftRow.className = "craft-row";
      const gridSize = inventory.craftSize;
      const craftEl = document.createElement("div");
      craftEl.className = gridSize === 3 ? "grid-3" : "grid-2";
      for (let r = 0; r < gridSize; r++) {
        for (let col = 0; col < gridSize; col++) {
          const idx = r * 3 + col;
          craftEl.appendChild(
            this.makeSlotEl(inventory.craftGrid[idx], (btn, shift) => {
              inventory.handleSlotClick(inventory.craftGrid, idx, btn, shift, inventory.slots);
              this.renderContainer(inventory, world, player);
            })
          );
        }
      }
      const arrow = document.createElement("div");
      arrow.className = "gui-arrow";
      arrow.textContent = "→";
      const outEl = this.makeSlotEl(inventory.getCraftOutput(), (btn, shift) => {
        if (inventory.takeCraftOutput(shift)) {
          this.cb.onPlaySound("click");
          this.renderContainer(inventory, world, player);
        }
      });
      craftRow.append(craftEl, arrow, outEl);
      craftCol.appendChild(craftRow);
      topRow.appendChild(craftCol);

      mainCol.appendChild(topRow);
      renderPlayerGrid(mainCol);
      wrap.appendChild(mainCol);
      win.appendChild(wrap);
    } else if (c.type === "chest") {
      const chestSlots = world.chests.get(c.key) || new Array(27).fill(null);
      win.innerHTML = `<div class="gui-label">Chest</div>`;
      const chestGrid = document.createElement("div");
      chestGrid.className = "grid-9";
      chestGrid.style.marginBottom = "10px";
      for (let i = 0; i < 27; i++) {
        chestGrid.appendChild(
          this.makeSlotEl(chestSlots[i], (btn, shift) => {
            inventory.handleSlotClick(chestSlots, i, btn, shift, inventory.slots);
            this.renderContainer(inventory, world, player);
          })
        );
      }
      win.appendChild(chestGrid);
      const invLabel = document.createElement("div");
      invLabel.className = "gui-label";
      invLabel.textContent = "Inventory";
      win.appendChild(invLabel);
      renderPlayerGrid(win, chestSlots);
    } else if (c.type === "furnace") {
      const fState = world.furnaces.get(c.key);
      win.innerHTML = `<div class="gui-label">Furnace</div>`;
      const fArr = [fState.input, fState.fuel, fState.output];

      const fLayout = document.createElement("div");
      fLayout.className = "furnace-layout";

      const left = document.createElement("div");
      left.className = "furnace-col";
      const inSlot = this.makeSlotEl(fState.input, (btn, shift) => {
        inventory.handleSlotClick(fArr, 0, btn, shift, inventory.slots);
        fState.input = fArr[0];
        this.renderContainer(inventory, world, player);
      }, false, "Ore");
      const flame = document.createElement("div");
      flame.className = "flame-box";
      flame.innerHTML = `<div class="flame-fill" id="furnace-flame-fill"></div>`;
      const fuelSlot = this.makeSlotEl(fState.fuel, (btn, shift) => {
        inventory.handleSlotClick(fArr, 1, btn, shift, inventory.slots);
        fState.fuel = fArr[1];
        this.renderContainer(inventory, world, player);
      }, false, "Fuel");
      left.append(inSlot, flame, fuelSlot);

      const prog = document.createElement("div");
      prog.className = "progress-bar";
      prog.innerHTML = `<div class="progress-fill" id="furnace-prog-fill"></div>`;

      const outSlot = this.makeSlotEl(fState.output, (btn, shift) => {
        if (!inventory.cursor && fState.output) {
          const xpPending = fState.pendingXp || 0;
          if (xpPending > 0) {
            player.addXp(xpPending);
            fState.pendingXp = 0;
            this.cb.onPlaySound("xp");
          }
          if (shift) {
            const added = inventory.addItem(fState.output.id, fState.output.count, 0);
            fState.output.count -= added;
            if (fState.output.count <= 0) fState.output = null;
          } else {
            inventory.cursor = fState.output;
            fState.output = null;
          }
          this.cb.onPlaySound("click");
          this.renderContainer(inventory, world, player);
        }
      });

      fLayout.append(left, prog, outSlot);
      win.appendChild(fLayout);
      const invLabel = document.createElement("div");
      invLabel.className = "gui-label";
      invLabel.textContent = "Inventory";
      win.appendChild(invLabel);
      renderPlayerGrid(win, null);
    }
  }

  canCraftRecipe(recipe, inventory) {
    const counts = new Map();
    for (const s of inventory.slots) {
      if (s) counts.set(s.id, (counts.get(s.id) || 0) + s.count);
    }
    const list =
      recipe.type === "shapeless"
        ? recipe.ingredients
        : recipe.pattern.flat().filter((x) => x !== 0 && x !== null);
    const temp = new Map(counts);
    for (const ing of list) {
      const opts = Array.isArray(ing) ? ing : [ing];
      const match = opts.find((id) => (temp.get(id) || 0) > 0);
      if (!match) return false;
      temp.set(match, temp.get(match) - 1);
    }
    return true;
  }

  openPauseMenu(settings, player) {
    this.pauseOpen = true;
    this.el.pauseModal.classList.add("open");
    const body = this.el.pauseBody;
    body.innerHTML = `
      <div class="pause-heading">Game Menu</div>
      <button class="mc-btn mc-btn-full" id="p-resume">Back to Game</button>
      <div class="btn-row">
        <button class="mc-btn mc-btn-half" id="p-options">Options...</button>
        <button class="mc-btn mc-btn-half" id="p-gamemode">Mode: ${player.mode === "survival" ? "Survival" : "Creative"}</button>
      </div>
      <button class="mc-btn mc-btn-full" id="p-save">Save World</button>
      <button class="mc-btn mc-btn-full" id="p-quit">Save and Quit to Title</button>
    `;

    document.getElementById("p-resume").onclick = () => {
      this.cb.onPlaySound("click");
      this.cb.onResume();
    };
    document.getElementById("p-options").onclick = () => {
      this.cb.onPlaySound("click");
      this.el.pauseModal.classList.remove("open");
      this.menuRoute = "options";
      this.el.menuScreen.style.display = "flex";
      this.renderMenuScreen(settings);
    };
    document.getElementById("p-gamemode").onclick = () => {
      this.cb.onPlaySound("click");
      this.cb.onToggleGamemode();
      this.openPauseMenu(settings, player);
    };
    document.getElementById("p-save").onclick = () => {
      this.cb.onPlaySound("click");
      this.cb.onSaveWorld(true);
    };
    document.getElementById("p-quit").onclick = () => {
      this.cb.onPlaySound("click");
      this.cb.onQuitToTitle();
    };
  }

  closePauseMenu() {
    this.pauseOpen = false;
    this.el.pauseModal.classList.remove("open");
    if (!this.inTitle) this.el.menuScreen.style.display = "none";
  }

  showDeathScreen(xpLevel) {
    this.el.deathStats.textContent = `Score: ${xpLevel * 7}`;
    this.el.deathScreen.classList.add("open");
  }

  hideDeathScreen() {
    this.el.deathScreen.classList.remove("open");
  }
}
