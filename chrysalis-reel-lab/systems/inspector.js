/**
 * Registry-driven inspector. Reads the active scene's parameter registry.
 * Desktop: ~292 px panel, label left, ~150 px control column.
 * Phone: collapsed non-modal bottom sheet with snap points.
 *
 * Scrub/Edited pattern adapted from 21st.dev Fine-tune Card (MIT) with
 * fractional steps and 44 px touch targets. Bottom-sheet snaps adapted from
 * 21st.dev Magnetic Drawer / drawer listings (MIT). See NOTICE.
 */

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  for (const child of [].concat(children)) {
    if (child) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

export function createInspector({
  registry,
  presets,
  sources,
  catalog = [],
  baseline,
  onAddLayer,
  audio,
  history,
  onPreset,
  onResetPreset,
  onSavePreset,
  onSource,
  onExportPng,
  onExportWebm,
  onShare,
  onUndo,
  onRedo,
  onRouteChange,
  renderThumb,
}) {
  const root = el("div", { id: "inspector-root" });
  const style = el("style", {
    text: `
#inspector-root{position:fixed;inset:0;pointer-events:none;z-index:40;font-family:system-ui,sans-serif;color:#f4eefc}
#inspector-root *{box-sizing:border-box}
.ins-panel,.ins-sheet,.ins-dock,.ins-chip{pointer-events:auto}
.ins-chip{position:fixed;left:12px;top:12px;display:flex;gap:8px;align-items:baseline;background:#0d0a18cc;border:1px solid #ffffff2e;border-radius:999px;padding:10px 14px;min-height:44px}
.ins-chip b{font:400 17px Georgia,serif}
.ins-chip span{font:700 11px system-ui;color:#f0b7d8;text-transform:uppercase;letter-spacing:.08em}
.ins-panel{position:fixed;top:0;right:0;bottom:0;width:292px;max-width:100vw;background:#0d0a18f2;border-left:1px solid #ffffff22;padding:12px;overflow:auto;overflow-x:hidden;transition:transform 220ms ${EASE}}
.ins-panel.collapsed{transform:translateX(105%)}
.ins-open{position:fixed;right:12px;top:12px;z-index:45}
.ins-row{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;margin:4px 0}
.ins-row .lab{flex:1;font:600 13px system-ui;color:#f7f7f7;cursor:ew-resize;user-select:none;min-height:44px;display:flex;align-items:center}
.ins-ctrl{width:150px;display:flex;align-items:center;gap:6px}
.ins-ctrl input[type=range]{flex:1;min-width:44px;height:44px;accent-color:#e879c6}
.ins-ctrl input[type=number]{width:56px;min-width:44px;min-height:44px;background:#1c1430;color:#fff;border:1px solid #ffffff44;border-radius:10px;padding:6px;font:600 13px system-ui}
.ins-ctrl select,.ins-ctrl input[type=text],.ins-ctrl input[type=file]{width:100%;min-height:44px;background:#1c1430;color:#fff;border:1px solid #ffffff44;border-radius:10px;padding:8px;font:600 13px system-ui}
.ins-btn{min-width:44px;min-height:44px;border-radius:12px;border:1px solid #ffffff44;background:#ffffff14;color:#fff;font:700 12px system-ui;padding:8px 10px;cursor:pointer}
.ins-btn.on{background:#e879c6;color:#160a1c;border-color:#e879c6}
.ins-btn:focus-visible,.ins-row input:focus-visible,.ins-ctrl select:focus-visible{outline:2px solid #e8c87a;outline-offset:2px}
.ins-layers{display:flex;flex-direction:column;gap:6px;margin:8px 0}
.ins-layer{display:flex;align-items:center;gap:6px;min-height:44px}
.ins-layer{flex-wrap:wrap}
.ins-layer button{flex:1 1 88px;text-align:left;white-space:normal}
.ins-presets,.ins-sources{display:flex;flex-wrap:wrap;gap:8px;overflow:visible;padding:4px 0 8px;max-width:100%}
.ins-thumb{flex:0 0 auto;width:64px;min-height:64px;border-radius:12px;border:2px solid transparent;padding:0;background:#050310;cursor:pointer}
.ins-thumb.on{border-color:#e879c6}
.ins-thumb canvas{width:64px;height:64px;border-radius:10px;display:block}
.ins-thumb figcaption,.ins-thumb span{display:block;font:700 10px system-ui;text-align:center;margin-top:4px;color:#d9cdee}
.ins-edited{color:#e8c87a;font:700 12px system-ui}
.ins-sheet{display:none}
.ins-dock{display:none}
.ins-handle{width:100%;min-height:44px;touch-action:none}
body.ins-sheet-mode .ins-panel,body.ins-sheet-mode .ins-open{display:none}
body.ins-sheet-mode .ins-sheet{display:block;position:fixed;left:0;right:0;bottom:0;background:#0d0a18f5;border-top:1px solid #e879c655;border-radius:20px 20px 0 0;padding:8px 12px calc(12px + env(safe-area-inset-bottom));overflow:auto;overflow-x:hidden}
body.ins-sheet-mode .ins-sheet[data-snap="collapsed"]{height:56px;overflow:hidden}
body:not(.ins-sheet-mode) .ins-sheet{display:none}
`,
  });

  let selectedLayerId = registry.state.layers.find((l) => l.enabled)?.id || registry.state.layers[0]?.id || null;
  let snap = "collapsed";
  let panelCollapsed = true;
  let pickerQuery = "";
  let presetId = registry.state.scene.presetId;
  let edited = false;

  const chip = el("div", { class: "ins-chip" }, [
    el("b", { text: "Shader Stack" }),
    el("span", { id: "chipPreset", text: presetId || "" }),
  ]);

  const undoBtn = el("button", { class: "ins-btn", type: "button", "aria-label": "Undo", text: "Undo" });
  const redoBtn = el("button", { class: "ins-btn", type: "button", "aria-label": "Redo", text: "Redo" });
  undoBtn.addEventListener("click", () => onUndo?.());
  redoBtn.addEventListener("click", () => onRedo?.());

  const panel = el("aside", { class: "ins-panel", "aria-label": "Shader Stack inspector" });
  const sheet = el("section", { class: "ins-sheet", "data-snap": "collapsed", "aria-label": "Shader Stack controls" });
  const dock = el("div", { class: "ins-dock" });
  const openBtn = el("button", { class: "ins-btn", type: "button", text: "Studio", "aria-label": "Open Shader Stack controls" });
  openBtn.style.minWidth = "88px";
  dock.appendChild(openBtn);

  function setSnap(next) {
    snap = next;
    sheet.dataset.snap = next;
    const h = next === "collapsed" ? 56 : next === "quick" ? Math.min(132, Math.round(window.innerHeight * 0.16)) : Math.min(620, Math.round(window.innerHeight * 0.72));
    sheet.style.setProperty("height", `${h}px`, "important");
    render();
  }
  openBtn.addEventListener("click", () => setSnap(snap === "collapsed" ? "quick" : "collapsed"));

  let dragY = null;
  sheet.addEventListener("pointerdown", (e) => {
    const handle = e.target.closest(".ins-handle");
    if (!handle && e.target.closest("input,button,select,label")) return;
    dragY = e.clientY;
    sheet.setPointerCapture(e.pointerId);
  });
  sheet.addEventListener("pointerup", (e) => {
    if (dragY == null) return;
    const dy = e.clientY - dragY;
    dragY = null;
    if (dy < -40) setSnap(snap === "collapsed" ? "quick" : "full");
    else if (dy > 40) setSnap(snap === "full" ? "quick" : "collapsed");
  });

  function currentPreset() {
    return presets.find((p) => p.id === presetId) || presets[0];
  }

  function snapshotKey() {
    const snap = registry.snapshot();
    return JSON.stringify({
      exposureEv: snap.scene.exposureEv,
      tonemapOp: snap.scene.tonemapOp,
      sourceKind: snap.scene.sourceKind,
      layers: snap.layers.map((l) => ({ id: l.id, enabled: l.enabled, params: l.params })),
    });
  }

  function baselineKey() {
    const preset = baseline?.() || currentPreset();
    if (!preset) return "";
    return JSON.stringify({
      exposureEv: preset.exposureEv,
      tonemapOp: preset.tonemapOp,
      sourceKind: preset.sourceKind,
      layers: (preset.layers || []).map((l) => ({ id: l.id, enabled: l.enabled, params: l.params })),
    });
  }

  function markEdited() {
    edited = snapshotKey() !== baselineKey();
    const badge = root.querySelector("[data-edited]");
    if (badge) badge.hidden = !edited;
    const chipPreset = chip.querySelector("#chipPreset");
    if (chipPreset) chipPreset.textContent = (currentPreset()?.name || "") + (edited ? " · Edited" : "");
  }

  function sheetMode() {
    const coarse = matchMedia("(pointer: coarse)").matches || matchMedia("(hover: none)").matches;
    const panelShare = 292 / Math.max(1, window.innerWidth);
    return coarse || window.innerWidth < 640 || panelShare > 0.25;
  }

  function syncChrome() {
    document.body.classList.toggle("ins-sheet-mode", sheetMode());
    panel.classList.toggle("collapsed", panelCollapsed);
  }

  function bindScrub(label, spec, get, set, commit) {
    let startX = 0;
    let startV = 0;
    let dragging = false;
    label.addEventListener("pointerdown", (e) => {
      if (spec.type !== "float" && spec.type !== "int") return;
      dragging = true;
      startX = e.clientX;
      startV = Number(get());
      label.setPointerCapture(e.pointerId);
      history.begin(spec.label);
    });
    label.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const step = spec.step || (spec.type === "int" ? 1 : 0.01);
      const next = startV + ((e.clientX - startX) / 2) * step * (e.shiftKey ? 10 : 1);
      set(next);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      history.commit();
      commit?.();
    };
    label.addEventListener("pointerup", end);
    label.addEventListener("pointercancel", end);
  }

  function paramRow(layer, spec) {
    const row = el("div", { class: "ins-row" });
    const lab = el("label", { class: "lab", text: spec.label, title: spec.description || spec.label });
    const ctrl = el("div", { class: "ins-ctrl" });
    const value = layer ? layer.params[spec.id] : registry.state.scene[spec.id];
    const apply = (v) => {
      if (layer) registry.setLayerParam(layer.id, spec.id, v);
      else registry.setSceneParams({ [spec.id]: spec.type === "float" || spec.type === "int" ? Number(v) : v });
      markEdited();
    };
    if (spec.type === "float" || spec.type === "int") {
      const range = el("input", {
        type: "range",
        min: spec.min,
        max: spec.max,
        step: spec.step || (spec.type === "int" ? 1 : 0.01),
        value,
        "aria-label": spec.label,
      });
      const num = el("input", {
        type: "number",
        min: spec.min,
        max: spec.max,
        step: spec.step || (spec.type === "int" ? 1 : 0.01),
        value,
        "aria-label": `${spec.label} value`,
      });
      range.addEventListener("pointerdown", () => history.begin(spec.label));
      range.addEventListener("input", () => {
        apply(range.value);
        num.value = layer ? layer.params[spec.id] : registry.state.scene[spec.id];
      });
      range.addEventListener("change", () => history.commit());
      num.addEventListener("change", () => {
        history.begin(spec.label);
        apply(num.value);
        range.value = num.value;
        history.commit();
      });
      bindScrub(lab, spec, () => (layer ? layer.params[spec.id] : registry.state.scene[spec.id]), (v) => {
        apply(v);
        range.value = layer ? layer.params[spec.id] : registry.state.scene[spec.id];
        num.value = range.value;
      });
      ctrl.append(range, num);
    } else if (spec.type === "enum") {
      const sel = el("select", { "aria-label": spec.label });
      for (const opt of spec.options || []) {
        const o = el("option", { value: opt.value, text: opt.label });
        if (opt.value === value) o.selected = true;
        sel.appendChild(o);
      }
      sel.addEventListener("change", () => {
        history.begin(spec.label);
        apply(sel.value);
        history.commit();
      });
      ctrl.appendChild(sel);
    } else if (spec.type === "bool") {
      const btn = el("button", { class: "ins-btn" + (value ? " on" : ""), type: "button", text: value ? "On" : "Off" });
      btn.addEventListener("click", () => {
        history.begin(spec.label);
        apply(!((layer ? layer.params[spec.id] : registry.state.scene[spec.id])));
        history.commit();
        render();
      });
      ctrl.appendChild(btn);
    }
    row.append(lab, ctrl);
    return row;
  }

  function renderInto(host, { compact } = {}) {
    host.replaceChildren();
    if (compact) {
      const row = el("div", { class: "ins-sources" });
      for (const preset of presets.slice(0, 4)) {
        const b = el("button", { class: "ins-btn" + (preset.id === presetId ? " on" : ""), type: "button", text: preset.name });
        b.addEventListener("click", () => { presetId = preset.id; onPreset?.(preset); edited = false; render(); });
        row.appendChild(b);
      }
      host.appendChild(row);
      const sceneDesc = registry.descriptor("scene.shader-stack");
      const exposure = sceneDesc.parameters.find((p) => p.id === "exposureEv");
      if (exposure) host.appendChild(paramRow(null, exposure));
      return;
    }
    const head = el("div", { class: "ins-row" }, [
      el("strong", { text: currentPreset()?.name || "Preset" }),
      el("span", { class: "ins-edited", "data-edited": "1", text: "Edited" }),
    ]);
    head.querySelector("[data-edited]").hidden = !edited;
    host.append(
      head,
      el("div", { class: "ins-row" }, [undoBtn.cloneNode(true), redoBtn.cloneNode(true)]),
    );
    host.lastChild.childNodes[0].addEventListener("click", () => onUndo?.());
    host.lastChild.childNodes[1].addEventListener("click", () => onRedo?.());

    const thumbs = el("div", { class: "ins-presets", "aria-label": "Presets" });
    for (const preset of presets) {
      const btn = el("button", { class: "ins-thumb" + (preset.id === presetId ? " on" : ""), type: "button", "aria-label": preset.name });
      const canvas = el("canvas", { width: "64", height: "64" });
      renderThumb?.(canvas, preset);
      btn.append(canvas, el("span", { text: preset.name }));
      btn.addEventListener("click", () => {
        history.begin("Preset");
        presetId = preset.id;
        onPreset?.(preset);
        edited = false;
        history.commit();
        render();
      });
      thumbs.appendChild(btn);
    }
    host.appendChild(thumbs);

    const srcRow = el("div", { class: "ins-presets", "aria-label": "Sources" });
    for (const src of sources) {
      const b = el("button", {
        class: "ins-btn" + (registry.state.scene.sourceKind === src.id ? " on" : ""),
        type: "button",
        text: src.label,
      });
      b.addEventListener("click", () => onSource?.(src.id));
      srcRow.appendChild(b);
    }
    host.appendChild(srcRow);

    const sceneDesc = registry.descriptor("scene.shader-stack");
    for (const spec of sceneDesc.parameters.filter((p) => p.tier === "essential")) {
      if (spec.id === "presetId" || spec.id === "sourceKind" || spec.id === "audioPlay") continue;
      host.appendChild(paramRow(null, spec));
    }

    host.appendChild(el("div", { class: "ins-row" }, [el("strong", { text: "Layers" })]));
    const layers = el("div", { class: "ins-layers" });
    for (const layer of registry.state.layers.filter((l) => l.enabled || l.id === "src")) {
      const row = el("div", { class: "ins-layer" });
      const en = el("button", {
        class: "ins-btn" + (layer.enabled ? " on" : ""),
        type: "button",
        "aria-label": `${layer.enabled ? "Disable" : "Enable"} ${layer.name}`,
        text: layer.enabled ? "On" : "Off",
      });
      en.addEventListener("click", () => {
        history.begin("Layer enable");
        registry.setLayerField(layer.id, "enabled", !layer.enabled);
        history.commit();
        render();
      });
      const sel = el("button", {
        class: "ins-btn" + (layer.id === selectedLayerId ? " on" : ""),
        type: "button",
        text: layer.name,
      });
      sel.addEventListener("click", () => {
        selectedLayerId = layer.id;
        render();
      });
      const up = el("button", { class: "ins-btn", type: "button", "aria-label": `Move ${layer.name} up`, text: "↑" });
      const dn = el("button", { class: "ins-btn", type: "button", "aria-label": `Move ${layer.name} down`, text: "↓" });
      up.addEventListener("click", () => {
        history.begin("Reorder");
        registry.moveLayer(layer.id, -1);
        history.commit();
        render();
      });
      dn.addEventListener("click", () => {
        history.begin("Reorder");
        registry.moveLayer(layer.id, 1);
        history.commit();
        render();
      });
      row.append(en, sel, up, dn);
      layers.appendChild(row);
    }
    host.appendChild(layers);

    if (!compact) {
      const search = el("input", { type: "text", placeholder: "Add layer", "aria-label": "Search modifiers", value: pickerQuery });
      search.addEventListener("input", () => { pickerQuery = search.value; render(); });
      host.appendChild(el("div", { class: "ins-row" }, [search]));
      const groups = {};
      for (const [key, label, group] of catalog) {
        if (pickerQuery && !`${label} ${group}`.toLowerCase().includes(pickerQuery.toLowerCase())) continue;
        if (registry.getLayer(key)?.enabled) continue;
        (groups[group] ||= []).push([key, label]);
      }
      for (const [group, items] of Object.entries(groups)) {
        host.appendChild(el("div", { class: "ins-row" }, [el("strong", { text: group })]));
        const row = el("div", { class: "ins-sources" });
        for (const [key, label] of items) {
          const b = el("button", { class: "ins-btn", type: "button", text: label });
          b.addEventListener("click", () => onAddLayer?.(key));
          row.appendChild(b);
        }
        host.appendChild(row);
      }
    }

    const selected = registry.getLayer(selectedLayerId);
    if (selected) {
      host.appendChild(el("div", { class: "ins-row" }, [el("strong", { text: selected.name })]));
      const desc = registry.descriptor(selected.effectId);
      const specs = desc.parameters.filter((p) => p.tier !== "internal" && (compact ? p.tier === "essential" : true));
      for (const spec of specs) host.appendChild(paramRow(selected, spec));
    }

    if (!compact) {
      host.appendChild(el("div", { class: "ins-row" }, [el("strong", { text: "Audio" })]));
      const play = el("button", { class: "ins-btn", type: "button", text: audio.frame.playing ? "Pause" : "Play" });
      play.addEventListener("click", async () => {
        if (audio.frame.playing) audio.pause();
        else await audio.play();
        render();
      });
      const file = el("input", { type: "file", accept: "audio/*", "aria-label": "Load audio file" });
      file.style.minHeight = "44px";
      file.addEventListener("change", async () => {
        if (file.files[0]) await audio.loadFile(file.files[0]);
        render();
      });
      const seek = el("input", {
        type: "range",
        min: "0",
        max: String(Math.max(1, audio.frame.durationSec || 1)),
        step: "0.01",
        value: String(audio.frame.currentTimeSec || 0),
        "aria-label": "Seek audio",
      });
      seek.style.minHeight = "44px";
      seek.addEventListener("input", () => audio.seek(Number(seek.value)));
      host.append(
        el("div", { class: "ins-row" }, [play, file]),
        el("div", { class: "ins-row" }, [seek]),
        el("div", {
          class: "ins-row",
          text: `${(audio.frame.currentTimeSec || 0).toFixed(1)} / ${(audio.frame.durationSec || 0).toFixed(1)} s`,
        }),
      );

      host.appendChild(el("div", { class: "ins-row" }, [el("strong", { text: "Modulation" })]));
      for (const route of registry.state.routes) {
        const row = el("div", { class: "ins-row" });
        row.append(
          el("span", { class: "lab", text: `${route.feature} → ${route.targetParamId}` }),
          el("span", { text: route.enabled ? `depth ${route.depth}` : "bypassed" }),
        );
        const tog = el("button", { class: "ins-btn" + (route.enabled ? " on" : ""), type: "button", text: route.enabled ? "On" : "Off" });
        tog.addEventListener("click", () => {
          route.enabled = !route.enabled;
          onRouteChange?.(route);
          render();
        });
        row.appendChild(tog);
        host.appendChild(row);
      }

      const tools = el("div", { class: "ins-row" });
      const reset = el("button", { class: "ins-btn", type: "button", text: "Reset" });
      const save = el("button", { class: "ins-btn", type: "button", text: "Save as" });
      const png = el("button", { class: "ins-btn", type: "button", text: "PNG" });
      const webm = el("button", { class: "ins-btn", type: "button", text: "WebM" });
      const share = el("button", { class: "ins-btn", type: "button", text: "Share" });
      reset.addEventListener("click", () => onResetPreset?.());
      save.addEventListener("click", () => onSavePreset?.());
      png.addEventListener("click", () => onExportPng?.());
      webm.addEventListener("click", () => onExportWebm?.());
      share.addEventListener("click", () => onShare?.());
      tools.append(reset, save, png, webm, share);
      host.appendChild(tools);
    }
  }

  function render() {
    const chipPreset = chip.querySelector("#chipPreset");
    if (chipPreset) chipPreset.textContent = (currentPreset()?.name || "") + (edited ? " · Edited" : "");
    renderInto(panel, { compact: false });
    const grab = el("div", { class: "ins-row" });
    const handle = el("button", { class: "ins-btn ins-handle", type: "button", text: snap === "collapsed" ? "Studio" : snap === "quick" ? "More" : "Close" });
    handle.addEventListener("click", () => setSnap(snap === "collapsed" ? "quick" : snap === "quick" ? "full" : "collapsed"));
    grab.appendChild(handle);
    renderInto(sheet, { compact: snap !== "full" });
    syncChrome();
    sheet.insertBefore(grab, sheet.firstChild);
    if (snap === "collapsed") {
      [...sheet.children].forEach((child, i) => {
        if (i > 0) child.hidden = true;
      });
    }
  }

  const openPanel = el("button", { class: "ins-btn ins-open", type: "button", text: "Studio", "aria-label": "Open inspector" });
  openPanel.addEventListener("click", () => { panelCollapsed = !panelCollapsed; syncChrome(); });
  root.append(style, chip, panel, sheet, dock, openPanel);
  window.addEventListener("resize", syncChrome);
  document.body.appendChild(root);
  registry.subscribe(() => {
    markEdited();
  });
  setSnap("collapsed");

  return {
    root,
    render,
    setPresetId(id) {
      presetId = id;
      edited = false;
      render();
    },
    setSnap,
    get snap() {
      return snap;
    },
    get selectedLayerId() {
      return selectedLayerId;
    },
    selectLayer(id) {
      selectedLayerId = id;
      render();
    },
    uiShare() {
      const vv = window.innerWidth * window.innerHeight;
      const area = (node) => {
        if (!node || getComputedStyle(node).display === "none") return 0;
        const r = node.getBoundingClientRect();
        const visH = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
        const visW = Math.max(0, Math.min(r.right, window.innerWidth) - Math.max(r.left, 0));
        return visW * visH;
      };
      return (area(chip) + area(panel) + area(sheet) + area(openPanel)) / vv;
    },
  };
}

export function createHistory(registry) {
  const undo = [];
  const redo = [];
  let pending = null;
  const limit = 64;
  return {
    begin(label) {
      if (!pending) pending = { label, snap: registry.snapshot() };
    },
    commit() {
      if (!pending) return;
      undo.push(pending);
      if (undo.length > limit) undo.shift();
      redo.length = 0;
      pending = null;
    },
    undo() {
      if (!undo.length) return;
      redo.push({ label: "redo", snap: registry.snapshot() });
      registry.restore(undo.pop().snap);
    },
    redo() {
      if (!redo.length) return;
      undo.push({ label: "undo", snap: registry.snapshot() });
      registry.restore(redo.pop().snap);
    },
    get canUndo() {
      return undo.length > 0;
    },
    get canRedo() {
      return redo.length > 0;
    },
  };
}
