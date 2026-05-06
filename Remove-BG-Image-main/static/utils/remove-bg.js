document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);
  const el = {
    workspaceStage: $("workspaceStage"),
    resultImage: $("resultImage"),
    originalImage: $("originalImage"),
    backgroundImage: $("backgroundImage"),
    compositionStage: $("compositionStage"),
    foregroundLayerStage: $("foregroundLayerStage"),
    selectionOverlay: $("selectionOverlay"),
    emptyState: $("emptyState"),
    statusText: $("statusText"),
    removeBgBtn: $("removeBgBtn"),
    addSubjectBtn: $("addSubjectBtn"),
    cutModeBtn: $("cutModeBtn"),
    addSubjectInput: $("addSubjectInput"),
    downloadBtn: $("downloadBtn"),
    detectBtn: $("detectRegionsBtn"),
    keepBtn: $("applySelectionBtn"),
    clearBtn: $("clearSelectionBtn"),
    targetModeSelect: $("targetModeSelect"),
    selectionCount: $("selectionCount"),
    candidateList: $("candidateList"),
    detectProgressCard: $("detectProgressCard"),
    detectProgressBar: $("detectProgressBar"),
    detectProgressPercent: $("detectProgressPercent"),
    detectElapsedTime: $("detectElapsedTime"),
    detectEtaTime: $("detectEtaTime"),
    promptInput: $("promptInput"),
    generateBgBtn: $("generateBgBtn"),
    generateBtnLabel: $("generateBtnLabel"),
    generateProgressCard: $("generateProgressCard"),
    generateProgressBar: $("generateProgressBar"),
    generateProgressPercent: $("generateProgressPercent"),
    generateElapsedTime: $("generateElapsedTime"),
    generateEtaTime: $("generateEtaTime"),
    removeProgressCard: $("removeProgressCard"),
    removeProgressBar: $("removeProgressBar"),
    removeProgressPercent: $("removeProgressPercent"),
    removeElapsedTime: $("removeElapsedTime"),
    removeEtaTime: $("removeEtaTime"),
    newProjectBtnTop: $("newProjectBtnTop"),
    newProjectCard: $("newProjectCard"),
    newProjectInput: $("newProjectInput"),
    backgroundUploadCard: $("backgroundUploadCard"),
    backgroundUploadInput: $("backgroundUploadInput"),
    layerSidebar: $("layerSidebar"),
    layerList: $("layerList"),
    layerCount: $("layerCount"),
    resultTab: $("resultTab"),
    originalTab: $("originalTab"),
    scaleValue: $("scaleValue"),
    offsetXValue: $("offsetXValue"),
    offsetYValue: $("offsetYValue"),
    rotateValue: $("rotateValue"),
    rotateAngleInput: $("rotateAngleInput"),
    rotateApplyBtn: $("rotateApplyBtn"),
    flipHBtn: $("flipHBtn"),
    flipVBtn: $("flipVBtn"),
    rotateLeftBtn: $("rotateLeftBtn"),
    rotateRightBtn: $("rotateRightBtn"),
    deleteLayerBtn: $("deleteLayerBtn"),
    resetTransformBtn: $("resetTransformBtn"),
    layoutPresetSelect: $("layoutPresetSelect")
  };

  const state = {
    sourceImage: localStorage.getItem("uploadedImage"),
    currentView: "result",
    customBackground: null,
    generatedBackground: null,
    selectionMode: false,
    selection: [],
    foregrounds: [],
    activeForegroundId: null,
    foregroundSeq: 1,
    selectedLayout: "free",
    cutMode: false,
    drag: null,
    layerListDragId: null,
    boxSelect: null,
    boxSelectElement: null,
    metrics: { w: 1, h: 1, pw: 1, ph: 1, pl: 0, pt: 0, sx: 1, sy: 1 },
    generationProgress: { running: false, start: 0, value: 0, timerId: null },
    removeProgress: { running: false, start: 0, value: 0, timerId: null },
    detectProgress: { running: false, start: 0, value: 0, timerId: null }
  };

  const toneButtons = document.querySelectorAll(".tone-btn");
  const presetItems = document.querySelectorAll(".preset-item");

  function setStatus(text) {
    if (el.statusText) el.statusText.textContent = text;
  }

  function formatSeconds(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const mm = String(Math.floor(total / 60)).padStart(2, "0");
    const ss = String(total % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function renderGenerationProgress(value) {
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    const displayValue = Math.round(clamped);
    const progress = state.generationProgress;
    progress.value = clamped;

    if (el.generateProgressBar) {
      el.generateProgressBar.style.width = `${clamped}%`;
    }
    if (el.generateProgressPercent) {
      el.generateProgressPercent.textContent = `${displayValue}%`;
    }

    const elapsedSeconds = progress.start ? (Date.now() - progress.start) / 1000 : 0;
    if (el.generateElapsedTime) {
      el.generateElapsedTime.textContent = formatSeconds(elapsedSeconds);
    }

    if (el.generateEtaTime) {
      if (clamped < 8) {
        el.generateEtaTime.textContent = "--:--";
      } else {
        const etaSeconds = Math.max(0, (elapsedSeconds * (100 - clamped)) / clamped);
        el.generateEtaTime.textContent = formatSeconds(etaSeconds);
      }
    }
  }

  function tickGenerationProgress() {
    if (!state.generationProgress.running) return;
    const current = state.generationProgress.value;
    const step = current < 25 ? 2.2 : current < 55 ? 1.2 : current < 80 ? 0.7 : 0.35;
    const next = Math.min(95, current + step);
    renderGenerationProgress(next);
  }

  function setGenerateUiRunning(running) {
    if (el.generateBgBtn) {
      el.generateBgBtn.disabled = running;
    }
    if (el.generateBtnLabel) {
      el.generateBtnLabel.textContent = running ? "Generating..." : "Generate Background";
    }
  }

  function startGenerationProgress() {
    if (state.generationProgress.timerId) {
      clearInterval(state.generationProgress.timerId);
    }
    state.generationProgress.running = true;
    state.generationProgress.start = Date.now();
    state.generationProgress.value = 4;
    el.generateProgressCard?.classList.remove("hidden");
    setGenerateUiRunning(true);
    renderGenerationProgress(4);
    state.generationProgress.timerId = window.setInterval(tickGenerationProgress, 350);
  }

  function stopGenerationProgress({ success }) {
    state.generationProgress.running = false;
    if (state.generationProgress.timerId) {
      clearInterval(state.generationProgress.timerId);
      state.generationProgress.timerId = null;
    }
    renderGenerationProgress(success ? 100 : state.generationProgress.value);
    setGenerateUiRunning(false);
  }

  function renderRemoveProgress(value) {
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    const displayValue = Math.round(clamped);
    const progress = state.removeProgress;
    progress.value = clamped;

    if (el.removeProgressBar) {
      el.removeProgressBar.style.width = `${clamped}%`;
    }
    if (el.removeProgressPercent) {
      el.removeProgressPercent.textContent = `${displayValue}%`;
    }

    const elapsedSeconds = progress.start ? (Date.now() - progress.start) / 1000 : 0;
    if (el.removeElapsedTime) {
      el.removeElapsedTime.textContent = formatSeconds(elapsedSeconds);
    }

    if (el.removeEtaTime) {
      if (clamped < 8) {
        el.removeEtaTime.textContent = "--:--";
      } else {
        const etaSeconds = Math.max(0, (elapsedSeconds * (100 - clamped)) / clamped);
        el.removeEtaTime.textContent = formatSeconds(etaSeconds);
      }
    }
  }

  function tickRemoveProgress() {
    if (!state.removeProgress.running) return;
    const current = state.removeProgress.value;
    const step = current < 30 ? 1.6 : current < 60 ? 1.1 : current < 84 ? 0.7 : 0.3;
    const next = Math.min(95, current + step);
    renderRemoveProgress(next);
  }

  function setRemoveUiRunning(running) {
    if (el.removeBgBtn) {
      el.removeBgBtn.disabled = running;
    }
    if (el.addSubjectBtn) {
      el.addSubjectBtn.disabled = running;
    }
    if (el.cutModeBtn) {
      el.cutModeBtn.disabled = running;
    }
  }

  function startRemoveProgress() {
    if (state.removeProgress.timerId) {
      clearInterval(state.removeProgress.timerId);
    }
    state.removeProgress.running = true;
    state.removeProgress.start = Date.now();
    state.removeProgress.value = 3;
    el.removeProgressCard?.classList.remove("hidden");
    setRemoveUiRunning(true);
    renderRemoveProgress(3);
    state.removeProgress.timerId = window.setInterval(tickRemoveProgress, 350);
  }

  function stopRemoveProgress({ success }) {
    state.removeProgress.running = false;
    if (state.removeProgress.timerId) {
      clearInterval(state.removeProgress.timerId);
      state.removeProgress.timerId = null;
    }
    renderRemoveProgress(success ? 100 : state.removeProgress.value);
    setRemoveUiRunning(false);
  }

  function renderDetectProgress(value) {
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    const displayValue = Math.round(clamped);
    const progress = state.detectProgress;
    progress.value = clamped;

    if (el.detectProgressBar) {
      el.detectProgressBar.style.width = `${clamped}%`;
    }
    if (el.detectProgressPercent) {
      el.detectProgressPercent.textContent = `${displayValue}%`;
    }

    const elapsedSeconds = progress.start ? (Date.now() - progress.start) / 1000 : 0;
    if (el.detectElapsedTime) {
      el.detectElapsedTime.textContent = formatSeconds(elapsedSeconds);
    }

    if (el.detectEtaTime) {
      if (clamped < 8) {
        el.detectEtaTime.textContent = "--:--";
      } else {
        const etaSeconds = Math.max(0, (elapsedSeconds * (100 - clamped)) / clamped);
        el.detectEtaTime.textContent = formatSeconds(etaSeconds);
      }
    }
  }

  function tickDetectProgress() {
    if (!state.detectProgress.running) return;
    const current = state.detectProgress.value;
    const step = current < 35 ? 1.7 : current < 65 ? 1.1 : current < 88 ? 0.7 : 0.3;
    const next = Math.min(95, current + step);
    renderDetectProgress(next);
  }

  function setDetectUiRunning(running) {
    if (el.detectBtn) {
      el.detectBtn.disabled = running;
    }
    if (el.targetModeSelect) {
      el.targetModeSelect.disabled = running;
    }
  }

  function startDetectProgress() {
    if (state.detectProgress.timerId) {
      clearInterval(state.detectProgress.timerId);
    }
    state.detectProgress.running = true;
    state.detectProgress.start = Date.now();
    state.detectProgress.value = 3;
    el.detectProgressCard?.classList.remove("hidden");
    setDetectUiRunning(true);
    renderDetectProgress(3);
    state.detectProgress.timerId = window.setInterval(tickDetectProgress, 350);
  }

  function stopDetectProgress() {
    state.detectProgress.running = false;
    if (state.detectProgress.timerId) {
      clearInterval(state.detectProgress.timerId);
      state.detectProgress.timerId = null;
    }
    renderDetectProgress(100);
    setDetectUiRunning(false);
  }

  function detectorDisplayName(value) {
    return "Smart";
  }

  function targetModeDisplayName(value) {
    if (value === "person") return "Person only";
    if (value === "object") return "Object only";
    return "All";
  }

  function setSrc(node, src) {
    if (!node) return;
    if (src) {
      node.src = src;
      node.classList.remove("hidden");
    } else {
      node.removeAttribute("src");
      node.classList.add("hidden");
    }
  }

  function showEmpty(show) {
    el.emptyState?.classList.toggle("hidden", !show);
  }

  function updateTabUI() {
    if (state.currentView === "result") {
      el.resultTab.className = "px-6 py-2 rounded-full font-label text-xs font-bold bg-[#dac769] text-[#393000] shadow-sm transition-all duration-300";
      el.originalTab.className = "px-6 py-2 rounded-full font-label text-xs font-semibold text-on-surface/80 bg-surface-container-low/50 hover:bg-surface-container-low hover:text-on-surface transition-all duration-300";
      return;
    }

    el.originalTab.className = "px-6 py-2 rounded-full font-label text-xs font-bold bg-[#dac769] text-[#393000] shadow-sm transition-all duration-300";
    el.resultTab.className = "px-6 py-2 rounded-full font-label text-xs font-semibold text-on-surface/80 bg-surface-container-low/50 hover:bg-surface-container-low hover:text-on-surface transition-all duration-300";
  }

  function updateCutModeUi() {
    if (el.cutModeBtn) {
      const active = Boolean(state.cutMode);
      el.cutModeBtn.textContent = active ? "Cut On" : "Cut";
      el.cutModeBtn.setAttribute("aria-pressed", active ? "true" : "false");
      el.cutModeBtn.classList.toggle("bg-primary", active);
      el.cutModeBtn.classList.toggle("text-[#393000]", active);
      el.cutModeBtn.classList.toggle("bg-surface-container-high", !active);
      el.cutModeBtn.classList.toggle("text-on-surface", !active);
    }

    if (el.foregroundLayerStage) {
      el.foregroundLayerStage.style.cursor = state.cutMode ? "crosshair" : "default";
    }
  }

  function setCutMode(enabled, options = {}) {
    const next = Boolean(enabled);
    const changed = state.cutMode !== next;
    state.cutMode = next;

    if (!next && state.boxSelect) {
      state.boxSelect = null;
      clearBoxSelectionVisual();
    }

    updateCutModeUi();
    renderForeground();

    if (!changed || options.silent) return;
    setStatus(next
      ? "Cut mode enabled. Draw a closed lasso to cut inside it, or double-click a layer."
      : "Cut mode disabled. Drag layers to move.");
  }

  async function ensureSourceLayerForEditing() {
    if (hasForegrounds() || !state.sourceImage) return false;
    const sourceLayer = await buildLayerFromDataUrl(state.sourceImage, {
      sourceSrc: state.sourceImage,
      isCutoutReady: false,
      x: 0,
      y: 0,
      scale: 1
    });
    createForegroundLayer(sourceLayer);
    return true;
  }

  async function toggleCutMode() {
    const next = !state.cutMode;
    if (!next) {
      setCutMode(false);
      return;
    }

    if (!state.sourceImage) {
      setStatus("Please upload a source image first");
      return;
    }

    const addedSourceLayer = await ensureSourceLayerForEditing();
    if (addedSourceLayer) {
      await render();
    }
    setCutMode(true);
  }

  function updateSelectionCount() {
    if (!el.selectionCount) return;
    el.selectionCount.textContent = `${state.selection.filter((item) => item.selected).length} selected`;
  }

  function updateControlLabels() {
    const fg = getActiveForeground();
    el.scaleValue.textContent = fg ? `${Math.round(fg.scale * 100)}%` : "0%";
    el.offsetXValue.textContent = fg ? `${fg.x} px` : "0 px";
    el.offsetYValue.textContent = fg ? `${fg.y} px` : "0 px";
    const rotation = fg ? normalizeRotation(fg.rotation || 0) : 0;
    const roundedRotation = Math.round(rotation);
    el.rotateValue.textContent = `${roundedRotation}deg`;
    if (el.rotateAngleInput && document.activeElement !== el.rotateAngleInput) {
      el.rotateAngleInput.value = String(roundedRotation);
    }
  }

  function normalizeLayer(layer) {
    return {
      ...layer,
      rotation: Number(layer.rotation || 0),
      flipX: layer.flipX === -1 ? -1 : 1,
      flipY: layer.flipY === -1 ? -1 : 1,
      sourceSrc: layer.sourceSrc || layer.src,
      isCutoutReady: layer.isCutoutReady !== false
    };
  }

  function normalizeRotation(deg) {
    const value = Number(deg || 0) % 360;
    return value < 0 ? value + 360 : value;
  }

  function getLayerTransform(layer) {
    const rotation = normalizeRotation(layer.rotation || 0);
    const scale = Number(layer.scale || 1);
    const sx = scale * (layer.flipX === -1 ? -1 : 1);
    const sy = scale * (layer.flipY === -1 ? -1 : 1);
    return `translate(-50%, -50%) translate(${layer.x}px, ${layer.y}px) rotate(${rotation}deg) scale(${sx}, ${sy})`;
  }

  function hasForegrounds() {
    return state.foregrounds.length > 0;
  }

  function getForegroundById(id) {
    if (!id) return null;
    return state.foregrounds.find((layer) => layer.id === id) || null;
  }

  function getActiveForeground() {
    const active = getForegroundById(state.activeForegroundId);
    if (active) return active;
    if (!state.foregrounds.length) return null;
    state.activeForegroundId = state.foregrounds[state.foregrounds.length - 1].id;
    return state.foregrounds[state.foregrounds.length - 1];
  }

  function setActiveForeground(id) {
    if (getForegroundById(id)) state.activeForegroundId = id;
  }

  function bringForegroundToFront(id) {
    const index = state.foregrounds.findIndex((item) => item.id === id);
    if (index < 0 || index === state.foregrounds.length - 1) return;
    const [item] = state.foregrounds.splice(index, 1);
    state.foregrounds.push(item);
    state.activeForegroundId = id;
  }

  function setSingleForeground(layer) {
    const id = `fg-${state.foregroundSeq}`;
    state.foregroundSeq += 1;
    state.foregrounds = [{ id, ...normalizeLayer(layer) }];
    state.activeForegroundId = id;
    return state.foregrounds[0];
  }

  function createForegroundLayer(layer) {
    const id = `fg-${state.foregroundSeq}`;
    state.foregroundSeq += 1;
    const next = { id, ...normalizeLayer(layer) };
    state.foregrounds.push(next);
    state.activeForegroundId = id;
    return next;
  }

  function clearForegroundLayers() {
    state.foregrounds = [];
    state.activeForegroundId = null;
    state.layerListDragId = null;
  }

  function moveForegroundLayer(fromIndex, toIndex) {
    if (
      fromIndex < 0
      || toIndex < 0
      || fromIndex >= state.foregrounds.length
      || toIndex >= state.foregrounds.length
      || fromIndex === toIndex
    ) {
      return false;
    }

    const [moved] = state.foregrounds.splice(fromIndex, 1);
    state.foregrounds.splice(toIndex, 0, moved);
    state.activeForegroundId = moved.id;
    return true;
  }

  function renderLayerSidebar() {
    if (!el.layerList) return;

    const count = state.foregrounds.length;
    if (el.layerCount) {
      el.layerCount.textContent = String(count);
    }

    if (!count) {
      el.layerList.innerHTML = '<div class="px-1 py-2 text-xs text-on-surface-variant">Chưa có layer nào.</div>';
      return;
    }

    const activeId = getActiveForeground()?.id || null;
    const rows = [...state.foregrounds]
      .reverse()
      .map((layer, reversedIndex) => {
        const stackPosition = count - reversedIndex;
        const isActive = layer.id === activeId;
        const escapedId = String(layer.id).replace(/"/g, "&quot;");
        return `
          <div class="rounded-xl border ${isActive ? "border-primary/70 bg-primary/10" : "border-outline-variant/30 bg-surface-container-low"} px-2 py-2 transition-all" draggable="true" data-layer-id="${escapedId}">
            <button type="button" class="w-full flex items-center gap-2 text-left" data-action="select" data-layer-id="${escapedId}">
              <img src="${layer.src}" alt="Layer ${stackPosition}" class="w-11 h-11 rounded-lg object-contain bg-surface-container-high shrink-0"/>
              <div class="min-w-0 flex-1">
                <div class="text-xs font-semibold text-on-surface truncate">Layer ${stackPosition}${layer.isCutoutReady ? "" : ' <span class="text-[9px] text-amber-300 uppercase tracking-widest">pending cutout</span>'}</div>
                <div class="text-[10px] text-on-surface-variant truncate">${layer.isCutoutReady ? (isActive ? "Đang chọn" : "Nhấn để chọn") : "Chưa remove nền"}</div>
              </div>
            </button>
            <div class="mt-2 flex items-center gap-1">
              <button type="button" class="px-2 py-1 rounded-full border border-outline-variant/30 text-[10px] text-on-surface-variant hover:text-primary hover:border-primary/40 transition-all" data-action="up" data-layer-id="${escapedId}">Bring +</button>
              <button type="button" class="px-2 py-1 rounded-full border border-outline-variant/30 text-[10px] text-on-surface-variant hover:text-primary hover:border-primary/40 transition-all" data-action="down" data-layer-id="${escapedId}">Send -</button>
            </div>
          </div>
        `;
      })
      .join("");

    el.layerList.innerHTML = rows;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  async function cropImageToVisible(src, alphaThreshold = 12, padding = 2) {
    const img = await loadImg(src);
    const width = img.naturalWidth;
    const height = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = data[((y * width) + x) * 4 + 3];
        if (alpha < alphaThreshold) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }

    if (maxX < minX || maxY < minY) {
      return null;
    }

    minX = clamp(minX - padding, 0, width - 1);
    minY = clamp(minY - padding, 0, height - 1);
    maxX = clamp(maxX + padding, 0, width - 1);
    maxY = clamp(maxY + padding, 0, height - 1);

    const nextWidth = (maxX - minX) + 1;
    const nextHeight = (maxY - minY) + 1;
    const offsetX = minX + (nextWidth / 2) - (width / 2);
    const offsetY = minY + (nextHeight / 2) - (height / 2);

    if (nextWidth === width && nextHeight === height) {
      return { src, w: width, h: height, offsetX, offsetY };
    }

    const out = document.createElement("canvas");
    out.width = nextWidth;
    out.height = nextHeight;
    const outCtx = out.getContext("2d");
    outCtx.drawImage(canvas, minX, minY, nextWidth, nextHeight, 0, 0, nextWidth, nextHeight);

    return {
      src: out.toDataURL("image/png"),
      w: nextWidth,
      h: nextHeight,
      offsetX,
      offsetY
    };
  }

  function applyCropToLayer(layer, crop) {
    if (!layer || !crop) return;
    const ratioX = state.metrics.pw / state.metrics.w;
    const ratioY = state.metrics.ph / state.metrics.h;
    const rotation = (normalizeRotation(layer.rotation || 0) * Math.PI) / 180;
    const scale = Number(layer.scale || 1);
    const flipX = layer.flipX === -1 ? -1 : 1;
    const flipY = layer.flipY === -1 ? -1 : 1;

    const vx = crop.offsetX * ratioX * scale * flipX;
    const vy = crop.offsetY * ratioY * scale * flipY;
    layer.x += (vx * Math.cos(rotation)) - (vy * Math.sin(rotation));
    layer.y += (vx * Math.sin(rotation)) + (vy * Math.cos(rotation));

    layer.src = crop.src;
    layer.w = crop.w;
    layer.h = crop.h;
  }

  function markLayerNeedsCutout(layer) {
    if (!layer) return;
    layer.sourceSrc = layer.src;
    layer.isCutoutReady = false;
  }

  function trimCanvasToVisible(canvas, alphaThreshold = 4, padding = 8) {
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    const data = ctx.getImageData(0, 0, width, height).data;

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = data[((y * width) + x) * 4 + 3];
        if (alpha < alphaThreshold) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }

    if (maxX < minX || maxY < minY) return canvas;

    minX = clamp(minX - padding, 0, width - 1);
    minY = clamp(minY - padding, 0, height - 1);
    maxX = clamp(maxX + padding, 0, width - 1);
    maxY = clamp(maxY + padding, 0, height - 1);

    const out = document.createElement("canvas");
    out.width = (maxX - minX) + 1;
    out.height = (maxY - minY) + 1;
    out.getContext("2d").drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  function getLayerPreviewBox(layer) {
    const scaleX = state.metrics.pw / state.metrics.w;
    const scaleY = state.metrics.ph / state.metrics.h;
    const renderedWidth = layer.w * scaleX * layer.scale;
    const renderedHeight = layer.h * scaleY * layer.scale;
    const centerX = (state.metrics.pw / 2) + layer.x;
    const centerY = (state.metrics.ph / 2) + layer.y;
    return {
      left: centerX - (renderedWidth / 2),
      top: centerY - (renderedHeight / 2),
      right: centerX + (renderedWidth / 2),
      bottom: centerY + (renderedHeight / 2),
      renderedWidth,
      renderedHeight
    };
  }

  function distanceBetweenPoints(a, b) {
    if (!a || !b) return Number.POSITIVE_INFINITY;
    return Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0));
  }

  function ensureBoxSelectElement() {
    if (state.boxSelectElement) return state.boxSelectElement;
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "absolute inset-0 w-full h-full pointer-events-none hidden");
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("fill", "rgba(59, 130, 246, 0.22)");
    path.setAttribute("stroke", "rgba(96, 165, 250, 0.95)");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    el.foregroundLayerStage?.appendChild(svg);
    state.boxSelectElement = { svg, path };
    return state.boxSelectElement;
  }

  function clearBoxSelectionVisual() {
    const marker = ensureBoxSelectElement();
    marker.path.setAttribute("d", "");
    marker.svg.classList.add("hidden");
  }

  function updateBoxSelectionVisual(points, closed = false) {
    if (!Array.isArray(points) || points.length < 2) return;
    const marker = ensureBoxSelectElement();
    const segments = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`);
    if (closed) segments.push("Z");
    marker.path.setAttribute("d", segments.join(" "));
    marker.svg.classList.remove("hidden");
  }

  function toStagePoint(clientX, clientY) {
    const rect = el.foregroundLayerStage?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return null;
    return {
      x: clamp(clientX - rect.left, 0, rect.width),
      y: clamp(clientY - rect.top, 0, rect.height)
    };
  }

  function getBg() {
    return state.customBackground || state.generatedBackground || null;
  }

  function triggerNewProjectPicker() {
    el.newProjectInput?.click();
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function urlToDataUrl(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Could not load preset image: ${response.status}`);
    }
    const blob = await response.blob();
    return fileToDataUrl(new File([blob], "preset-image", { type: blob.type || "image/jpeg" }));
  }

  function blobFromDataUrl(dataUrl) {
    const [meta, body] = dataUrl.split(",");
    const mime = (meta.match(/:(.*?);/) || [])[1] || "image/png";
    const raw = atob(body);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) arr[i] = raw.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function loadImg(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load image"));
      img.src = src;
    });
  }

  async function postForm(url, formData) {
    const response = await fetch(url, { method: "POST", body: formData });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.data || `Request failed: ${response.status}`);
    return data;
  }

  async function postJson(url, payload) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.data || `Request failed: ${response.status}`);
    return data;
  }

  function normalizeImageData(value) {
    if (!value || typeof value !== "string") return null;
    return value.startsWith("data:image") ? value : `data:image/png;base64,${value}`;
  }

  function pickResponseImage(data) {
    return normalizeImageData(data?.data || data?.image || data?.result || data?.output || data?.background || null);
  }

  async function calcMetrics(referenceSrc) {
    const ref = await loadImg(referenceSrc);
    const stageWidth = el.workspaceStage.clientWidth || 1;
    const stageHeight = el.workspaceStage.clientHeight || 1;
    const fit = Math.min(stageWidth / ref.naturalWidth, stageHeight / ref.naturalHeight);
    const previewWidth = ref.naturalWidth * fit;
    const previewHeight = ref.naturalHeight * fit;

    state.metrics = {
      w: ref.naturalWidth,
      h: ref.naturalHeight,
      pw: previewWidth,
      ph: previewHeight,
      pl: (stageWidth - previewWidth) / 2,
      pt: (stageHeight - previewHeight) / 2,
      sx: ref.naturalWidth / (previewWidth || 1),
      sy: ref.naturalHeight / (previewHeight || 1)
    };
  }

  function layoutCompositionStage() {
    const { pl, pt, pw, ph } = state.metrics;
    Object.assign(el.compositionStage.style, {
      inset: "auto",
      left: `${pl}px`,
      top: `${pt}px`,
      width: `${pw}px`,
      height: `${ph}px`
    });
    Object.assign(el.backgroundImage.style, {
      left: "0",
      top: "0",
      width: "100%",
      height: "100%",
      objectFit: "fill"
    });
  }

  function clearSelectionUI() {
    el.selectionOverlay.innerHTML = "";
    el.selectionOverlay.classList.add("hidden");
    el.candidateList.innerHTML = "";
  }

  function renderForeground() {
    el.foregroundLayerStage.innerHTML = "";
    state.boxSelectElement = null;
    updateCutModeUi();
    if (!state.foregrounds.length) return;

    const scaleX = state.metrics.pw / state.metrics.w;
    const scaleY = state.metrics.ph / state.metrics.h;
    state.foregrounds.forEach((fg) => {
      const img = document.createElement("img");
      img.src = fg.src;
      img.dataset.layerId = fg.id;
      img.className = `absolute top-1/2 left-1/2 max-w-none drop-shadow-2xl ${state.cutMode ? "cursor-crosshair" : "cursor-grab"}`;
      img.style.width = `${fg.w * scaleX}px`;
      img.style.height = `${fg.h * scaleY}px`;
      img.style.transform = getLayerTransform(fg);
      img.style.transformOrigin = "center";
      img.style.touchAction = "none";
      if (fg.id === state.activeForegroundId) {
        img.style.outline = "2px solid rgba(218, 199, 105, 0.85)";
        img.style.outlineOffset = "2px";
      } else {
        img.style.outline = "none";
      }
      img.addEventListener("pointerdown", beginDrag);
      el.foregroundLayerStage.appendChild(img);
    });
  }

  function toggleSelection(id) {
    state.selection = state.selection.map((item) => (
      item.id === id ? { ...item, selected: !item.selected } : item
    ));
    updateSelectionCount();
    renderSelection();
  }

  function renderSelection() {
    clearSelectionUI();
    if (!state.selectionMode || !state.selection.length) return;

    el.selectionOverlay.classList.remove("hidden");

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${state.metrics.w} ${state.metrics.h}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "absolute inset-0 w-full h-full");

    state.selection.forEach((obj) => {
      (obj.paths || []).forEach((pathData) => {
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", pathData);
        path.setAttribute("class", `selection-shape${obj.selected ? " selected" : ""}`);
        path.addEventListener("click", () => toggleSelection(obj.id));
        svg.appendChild(path);
      });

      const card = document.createElement("button");
      card.type = "button";
      card.className = `candidate-card rounded-lg p-3 flex items-center gap-3 text-left ${obj.selected ? "selected" : ""}`;
      card.innerHTML = `<img src="${obj.thumbnail}" class="w-16 h-16 rounded-md object-cover shrink-0"/><div class="min-w-0"><div class="flex items-center gap-2"><div class="text-sm font-semibold text-on-surface">${obj.label}</div>${obj.source ? `<span class="px-2 py-0.5 rounded-full text-[10px] uppercase tracking-widest bg-surface-container-high text-on-surface-variant">${obj.source}</span>` : ""}</div><div class="text-xs text-on-surface-variant mt-1">${obj.selected ? "Selected to keep" : "Click to include this object"}${typeof obj.confidence === "number" ? ` (${Math.round(obj.confidence * 100)}%)` : ""}</div></div>`;
      card.addEventListener("click", () => toggleSelection(obj.id));
      el.candidateList.appendChild(card);
    });

    el.selectionOverlay.appendChild(svg);
  }

  async function render() {
    updateTabUI();
    updateCutModeUi();
    updateSelectionCount();
    updateControlLabels();
    renderLayerSidebar();

    const bg = getBg();
    const activeForeground = getActiveForeground();
    const ref = state.selectionMode ? state.sourceImage : (bg || activeForeground?.src || state.sourceImage);

    if (!ref) {
      setSrc(el.originalImage, "");
      setSrc(el.resultImage, "");
      setSrc(el.backgroundImage, "");
      el.foregroundLayerStage.innerHTML = "";
      el.compositionStage.classList.add("hidden");
      clearSelectionUI();
      showEmpty(true);
      return;
    }

    showEmpty(false);

    if (state.currentView === "original") {
      setSrc(el.originalImage, state.sourceImage);
      setSrc(el.resultImage, "");
      setSrc(el.backgroundImage, "");
      el.foregroundLayerStage.innerHTML = "";
      el.compositionStage.classList.add("hidden");
      clearSelectionUI();
      return;
    }

    await calcMetrics(ref);
    layoutCompositionStage();
    el.compositionStage.classList.remove("hidden");
    setSrc(el.originalImage, "");
    setSrc(el.resultImage, "");

    if (state.selectionMode) {
      setSrc(el.backgroundImage, state.sourceImage);
      el.foregroundLayerStage.innerHTML = "";
      renderSelection();
      return;
    }

    clearSelectionUI();
    setSrc(el.backgroundImage, bg || "");

    if (hasForegrounds()) {
      renderForeground();
      return;
    }

    el.foregroundLayerStage.innerHTML = "";
    if (!bg) {
      el.compositionStage.classList.add("hidden");
      setSrc(el.resultImage, state.sourceImage);
    }
  }

  async function detectObjects() {
    if (!state.sourceImage) {
      setStatus("Please upload a source image first");
      return;
    }

    try {
      const detector = "smart";
      const targetMode = el.targetModeSelect?.value || "object";
      startDetectProgress();
      setStatus(`Detecting (${targetModeDisplayName(targetMode)}) with ${detectorDisplayName(detector)}...`);
      const formData = new FormData();
      formData.append("image", blobFromDataUrl(state.sourceImage), "source.png");
      formData.append("detector", detector);
      formData.append("target_mode", targetMode);
      const data = await postForm("/detect-subjects", formData);
      const objects = Array.isArray(data.objects) ? data.objects : [];

      if (!objects.length) {
        throw new Error("No objects detected");
      }

      state.selectionMode = true;
      setCutMode(false, { silent: true });
      state.selection = objects.map((item) => ({ ...item, selected: false }));
      state.currentView = "result";
      const modelSuffix = data.model ? ` [${data.model}]` : "";
      const modeSuffix = ` (${targetModeDisplayName(data.target_mode || targetMode)})`;
      stopDetectProgress();
      setStatus(`Detected ${objects.length} objects${modeSuffix} with ${detectorDisplayName(detector)}${modelSuffix}. Choose what to keep.`);
      await render();
    } catch (error) {
      console.error(error);
      stopDetectProgress();
      setStatus(error?.message || "Detect Objects failed");
      alert(error.message || "Could not detect objects.");
    }
  }

  async function buildForegroundFromSelection() {
    const selected = state.selection.filter((item) => item.selected);
    if (!selected.length) {
      setStatus("Please select at least one object");
      return;
    }

    const source = await loadImg(state.sourceImage);
    const output = document.createElement("canvas");
    output.width = source.naturalWidth;
    output.height = source.naturalHeight;
    const outputCtx = output.getContext("2d");
    outputCtx.drawImage(source, 0, 0);
    const imageData = outputCtx.getImageData(0, 0, output.width, output.height);

    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = output.width;
    maskCanvas.height = output.height;
    const maskCtx = maskCanvas.getContext("2d");
    maskCtx.globalCompositeOperation = "lighter";

    for (const item of selected) {
      const maskImage = await loadImg(item.mask);
      maskCtx.drawImage(maskImage, 0, 0, output.width, output.height);
    }

    maskCtx.globalCompositeOperation = "source-over";

    const featherCanvas = document.createElement("canvas");
    featherCanvas.width = output.width;
    featherCanvas.height = output.height;
    const featherCtx = featherCanvas.getContext("2d");
    featherCtx.filter = "blur(1.5px)";
    featherCtx.drawImage(maskCanvas, 0, 0);

    const maskData = featherCtx.getImageData(0, 0, output.width, output.height).data;
    const px = imageData.data;

    for (let i = 0; i < px.length; i += 4) {
      const alpha = Math.max(maskData[i], maskData[i + 1], maskData[i + 2]);
      px[i + 3] = Math.min(px[i + 3], alpha);
    }

    outputCtx.clearRect(0, 0, output.width, output.height);
    outputCtx.putImageData(imageData, 0, 0);

    setSingleForeground({
      src: output.toDataURL("image/png"),
      w: output.width,
      h: output.height,
      x: 0,
      y: 0,
      scale: 1
    });
    state.selection = [];
    state.selectionMode = false;
    state.currentView = "result";
    setStatus("Foreground ready. You can drag and zoom the subject now.");
    await render();
  }

  async function removeBackground() {
    if (!state.sourceImage) {
      setStatus("Please upload a source image first");
      return;
    }

    try {
      startRemoveProgress();
      setStatus("Removing background...");
      await ensureForegroundFromSource();
      state.selection = [];
      state.selectionMode = false;
      state.currentView = "result";
      stopRemoveProgress({ success: true });
      setStatus("Background removed. You can drag and zoom the subject now.");
      await render();
    } catch (error) {
      console.error(error);
      stopRemoveProgress({ success: false });
      setStatus(error?.message || "Remove background failed");
      alert(error.message || "Could not remove background.");
    }
  }

  async function removeBackgroundFromDataUrl(imageDataUrl) {
    const formData = new FormData();
    formData.append("image", blobFromDataUrl(imageDataUrl), "source.png");
    const data = await postForm("/remove-background", formData);
    const image = pickResponseImage(data);

    if (!image) {
      throw new Error("No image returned from remove-background");
    }

    const cropped = await cropImageToVisible(image);
    const output = cropped || { src: image };
    const loaded = await loadImg(output.src);
    return {
      src: output.src,
      sourceSrc: imageDataUrl,
      isCutoutReady: true,
      w: loaded.naturalWidth,
      h: loaded.naturalHeight,
      x: 0,
      y: 0,
      scale: 1
    };
  }

  async function buildLayerFromDataUrl(imageDataUrl, options = {}) {
    const loaded = await loadImg(imageDataUrl);
    return {
      src: imageDataUrl,
      sourceSrc: options.sourceSrc || imageDataUrl,
      isCutoutReady: options.isCutoutReady !== false,
      w: loaded.naturalWidth,
      h: loaded.naturalHeight,
      x: Number(options.x || 0),
      y: Number(options.y || 0),
      scale: Number(options.scale || 1),
      rotation: Number(options.rotation || 0),
      flipX: options.flipX === -1 ? -1 : 1,
      flipY: options.flipY === -1 ? -1 : 1
    };
  }

  async function ensureCutoutForLayer(layer) {
    if (!layer) return null;
    if (layer.isCutoutReady) return layer;

    const baseSource = layer.sourceSrc || layer.src;
    const cutout = await removeBackgroundFromDataUrl(baseSource);
    layer.src = cutout.src;
    layer.sourceSrc = baseSource;
    layer.isCutoutReady = true;
    layer.w = cutout.w;
    layer.h = cutout.h;
    return layer;
  }

  async function ensureLayersReadyForLayout(layers) {
    const targets = (Array.isArray(layers) ? layers : []).filter((layer) => layer && !layer.isCutoutReady);
    if (!targets.length) return;

    startRemoveProgress();
    setStatus(`Removing background for ${targets.length} subject(s)...`);
    try {
      for (let index = 0; index < targets.length; index += 1) {
        await ensureCutoutForLayer(targets[index]);
        const progress = 8 + (((index + 1) / targets.length) * 92);
        renderRemoveProgress(progress);
      }
      stopRemoveProgress({ success: true });
    } catch (error) {
      stopRemoveProgress({ success: false });
      throw error;
    }
  }

  function layoutDisplayName(layout) {
    if (layout === "center-stack") return "Center Stack";
    if (layout === "lineup") return "Lineup";
    if (layout === "grid") return "Grid";
    return "Free Move";
  }

  function arrangeForegroundLayout(layout) {
    if (!hasForegrounds() || layout === "free") return false;
    const { pw, ph, w, h } = state.metrics;
    if (!pw || !ph || !w || !h) return false;

    const scaleX = pw / w;
    const scaleY = ph / h;
    const count = state.foregrounds.length;
    const layers = state.foregrounds;

    if (layout === "center-stack") {
      const spreadX = Math.min(40, pw * 0.07);
      const spreadY = Math.min(22, ph * 0.05);
      layers.forEach((layer, index) => {
        const fit = Math.min((pw * 0.48) / Math.max(1, layer.w * scaleX), (ph * 0.72) / Math.max(1, layer.h * scaleY));
        layer.scale = clamp(Number.isFinite(fit) ? fit : layer.scale, 0.2, 2.5);
        layer.x = Math.round((index - ((count - 1) / 2)) * spreadX);
        layer.y = Math.round((index % 2 === 0 ? -1 : 1) * spreadY);
      });
      return true;
    }

    if (layout === "lineup") {
      const cellWidth = pw / Math.max(1, count);
      const baselineY = Math.round(ph * 0.16);
      layers.forEach((layer, index) => {
        const fit = Math.min((cellWidth * 0.8) / Math.max(1, layer.w * scaleX), (ph * 0.62) / Math.max(1, layer.h * scaleY));
        layer.scale = clamp(Number.isFinite(fit) ? fit : layer.scale, 0.2, 2.5);
        layer.x = Math.round((-pw / 2) + (cellWidth * index) + (cellWidth / 2));
        layer.y = baselineY;
      });
      return true;
    }

    if (layout === "grid") {
      const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
      const rows = Math.max(1, Math.ceil(count / cols));
      const cellWidth = pw / cols;
      const cellHeight = ph / rows;
      layers.forEach((layer, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const fit = Math.min((cellWidth * 0.78) / Math.max(1, layer.w * scaleX), (cellHeight * 0.78) / Math.max(1, layer.h * scaleY));
        layer.scale = clamp(Number.isFinite(fit) ? fit : layer.scale, 0.2, 2.5);
        layer.x = Math.round((-pw / 2) + (cellWidth * col) + (cellWidth / 2));
        layer.y = Math.round((-ph / 2) + (cellHeight * row) + (cellHeight / 2));
      });
      return true;
    }

    return false;
  }

  async function applyLayoutPreset(layout) {
    const selectedLayout = layout || el.layoutPresetSelect?.value || "free";
    state.selectedLayout = selectedLayout;

    if (!hasForegrounds()) {
      setStatus("No subject layers yet");
      return;
    }

    try {
      await render();
      const applied = arrangeForegroundLayout(selectedLayout);
      await render();
      if (applied) {
        setStatus(`Layout ${layoutDisplayName(selectedLayout)} applied.`);
      } else {
        setStatus("Free move enabled. Drag layers manually.");
      }
    } catch (error) {
      console.error(error);
      setStatus(error?.message || "Apply layout failed");
      alert(error?.message || "Could not apply layout.");
    }
  }

  async function ensureForegroundFromSource() {
    if (!state.sourceImage) {
      throw new Error("Please upload a source image first");
    }

    if (hasForegrounds()) {
      const active = getActiveForeground();
      await ensureCutoutForLayer(active);
      return active?.src;
    }

    const layer = await removeBackgroundFromDataUrl(state.sourceImage);
    const created = setSingleForeground(layer);
    return created.src;
  }

  async function addSubjectsFromFiles(files) {
    const list = Array.from(files || []).filter((file) => file && typeof file.type === "string" && file.type.startsWith("image/"));
    if (!list.length) {
      setStatus("Invalid subject image file");
      return;
    }

    try {
      await ensureSourceLayerForEditing();

      for (const file of list) {
        const imageData = await fileToDataUrl(file);
        const currentCount = state.foregrounds.length;
        const xOffset = (currentCount % 5) * 24;
        const yOffset = (Math.floor(currentCount / 5) % 2 === 0) ? -18 : 18;
        const layer = await buildLayerFromDataUrl(imageData, {
          sourceSrc: imageData,
          isCutoutReady: false,
          x: xOffset,
          y: yOffset,
          scale: currentCount ? 0.95 : 1
        });
        createForegroundLayer(layer);
      }

      state.currentView = "result";
      await render();
      setStatus(`${list.length} subject image(s) added. Select a layer, then click Remove BG when needed.`);
    } catch (error) {
      console.error(error);
      setStatus(error?.message || "Add subject failed");
      alert(error?.message || "Could not add subject.");
    }
  }

  async function addSubjectFromFile(file) {
    await addSubjectsFromFiles([file]);
  }

  async function generateBackground() {
    const prompt = el.promptInput.value.trim();
    if (!prompt) {
      setStatus("Please enter a prompt");
      return;
    }

    try {
      startGenerationProgress();
      if (!hasForegrounds()) {
        setStatus("Preparing subject layer...");
        await ensureForegroundFromSource();
      } else {
        setStatus("Optimizing subject layers...");
        await ensureLayersReadyForLayout(state.foregrounds);
      }
      setStatus("Generating background...");
      const data = await postJson("/generate", { prompt });
      const bg = pickResponseImage(data);

      if (!bg) {
        throw new Error("No image returned from generate");
      }

      state.generatedBackground = bg;
      state.customBackground = null;
      state.currentView = "result";
      stopGenerationProgress({ success: true });
      setStatus("Background generated behind the main subject.");
      await render();
    } catch (error) {
      console.error(error);
      stopGenerationProgress({ success: false });
      setStatus(error?.message || "Generate background failed");
      alert(error?.message || "Could not generate background.");
    }
  }

  async function setMainSource(file) {
    if (!file || !file.type.startsWith("image/")) {
      setStatus("Invalid image file");
      return;
    }

    state.sourceImage = await fileToDataUrl(file);
    localStorage.setItem("uploadedImage", state.sourceImage);
    state.currentView = "result";
    state.customBackground = null;
    state.generatedBackground = null;
    state.selectionMode = false;
    setCutMode(false, { silent: true });
    state.selection = [];
    state.selectedLayout = "free";
    if (el.layoutPresetSelect) {
      el.layoutPresetSelect.value = "free";
    }
    clearForegroundLayers();
    setStatus("Source image loaded");
    await render();
  }

  async function setBackground(file) {
    if (!file || !file.type.startsWith("image/")) {
      setStatus("Invalid background file");
      return;
    }

    state.customBackground = await fileToDataUrl(file);
    state.generatedBackground = null;
    state.currentView = "result";
    setStatus("Background ready.");
    await render();
  }

  async function splitForegroundByBox(layer, box) {
    const previewBox = getLayerPreviewBox(layer);
    const overlapLeft = Math.max(previewBox.left, box.left);
    const overlapTop = Math.max(previewBox.top, box.top);
    const overlapRight = Math.min(previewBox.right, box.right);
    const overlapBottom = Math.min(previewBox.bottom, box.bottom);
    if (overlapRight <= overlapLeft || overlapBottom <= overlapTop) return null;

    const image = await loadImg(layer.src);
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const scaleX = state.metrics.pw / state.metrics.w;
    const scaleY = state.metrics.ph / state.metrics.h;
    const unitX = scaleX * layer.scale;
    const unitY = scaleY * layer.scale;
    if (unitX <= 0 || unitY <= 0) return null;

    const rectX1 = clamp(Math.floor((overlapLeft - previewBox.left) / unitX), 0, width - 1);
    const rectY1 = clamp(Math.floor((overlapTop - previewBox.top) / unitY), 0, height - 1);
    const rectX2 = clamp(Math.ceil((overlapRight - previewBox.left) / unitX), 1, width);
    const rectY2 = clamp(Math.ceil((overlapBottom - previewBox.top) / unitY), 1, height);
    if (rectX2 <= rectX1 || rectY2 <= rectY1) return null;

    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = width;
    sourceCanvas.height = height;
    const sourceCtx = sourceCanvas.getContext("2d");
    sourceCtx.drawImage(image, 0, 0, width, height);
    const sourceImageData = sourceCtx.getImageData(0, 0, width, height);
    const sourcePixels = sourceImageData.data;

    const alphaThreshold = 24;
    const visited = new Uint8Array(width * height);
    const selected = new Uint8Array(width * height);
    let visibleCount = 0;
    let selectedCount = 0;

    for (let point = 0; point < width * height; point += 1) {
      if (sourcePixels[(point * 4) + 3] >= alphaThreshold) visibleCount += 1;
    }

    for (let y = rectY1; y < rectY2; y += 1) {
      for (let x = rectX1; x < rectX2; x += 1) {
        const seed = (y * width) + x;
        if (visited[seed]) continue;
        const seedAlpha = sourcePixels[(seed * 4) + 3];
        if (seedAlpha < alphaThreshold) {
          visited[seed] = 1;
          continue;
        }

        const queue = [seed];
        visited[seed] = 1;
        const component = [];

        while (queue.length) {
          const point = queue.pop();
          component.push(point);
          const px = point % width;
          const py = Math.floor(point / width);
          const neighbors = [
            [px - 1, py],
            [px + 1, py],
            [px, py - 1],
            [px, py + 1]
          ];

          neighbors.forEach(([nx, ny]) => {
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) return;
            const np = (ny * width) + nx;
            if (visited[np]) return;
            const alpha = sourcePixels[(np * 4) + 3];
            if (alpha < alphaThreshold) {
              visited[np] = 1;
              return;
            }
            visited[np] = 1;
            queue.push(np);
          });
        }

        component.forEach((point) => {
          if (!selected[point]) {
            selected[point] = 1;
            selectedCount += 1;
          }
        });
      }
    }

    if (selectedCount < 20) return null;
    if ((selectedCount / Math.max(1, visibleCount)) >= 0.96) {
      return { noSplit: true, reason: "single-layer" };
    }

    const baseData = new Uint8ClampedArray(sourcePixels);
    const splitData = new Uint8ClampedArray(sourcePixels.length);
    for (let point = 0; point < selected.length; point += 1) {
      if (!selected[point]) continue;
      const offset = point * 4;
      splitData[offset] = sourcePixels[offset];
      splitData[offset + 1] = sourcePixels[offset + 1];
      splitData[offset + 2] = sourcePixels[offset + 2];
      splitData[offset + 3] = sourcePixels[offset + 3];
      baseData[offset] = 0;
      baseData[offset + 1] = 0;
      baseData[offset + 2] = 0;
      baseData[offset + 3] = 0;
    }

    let baseHasPixels = false;
    for (let i = 3; i < baseData.length; i += 4) {
      if (baseData[i] > 0) {
        baseHasPixels = true;
        break;
      }
    }

    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = width;
    baseCanvas.height = height;
    const baseCtx = baseCanvas.getContext("2d");
    const baseImageData = baseCtx.createImageData(width, height);
    baseImageData.data.set(baseData);
    baseCtx.putImageData(baseImageData, 0, 0);

    const splitCanvas = document.createElement("canvas");
    splitCanvas.width = width;
    splitCanvas.height = height;
    const splitCtx = splitCanvas.getContext("2d");
    const splitImageData = splitCtx.createImageData(width, height);
    splitImageData.data.set(splitData);
    splitCtx.putImageData(splitImageData, 0, 0);

    return {
      baseSrc: baseCanvas.toDataURL("image/png"),
      splitSrc: splitCanvas.toDataURL("image/png"),
      baseHasPixels
    };
  }

  function toLayerLocalPoint(layer, stagePoint) {
    const scaleX = state.metrics.pw / state.metrics.w;
    const scaleY = state.metrics.ph / state.metrics.h;
    const rotation = (normalizeRotation(layer.rotation || 0) * Math.PI) / 180;
    const flipX = layer.flipX === -1 ? -1 : 1;
    const flipY = layer.flipY === -1 ? -1 : 1;
    const centerX = (state.metrics.pw / 2) + layer.x;
    const centerY = (state.metrics.ph / 2) + layer.y;
    const dx = stagePoint.x - centerX;
    const dy = stagePoint.y - centerY;

    const unrotatedX = (dx * Math.cos(rotation)) + (dy * Math.sin(rotation));
    const unrotatedY = (-dx * Math.sin(rotation)) + (dy * Math.cos(rotation));
    const unitXRaw = scaleX * layer.scale * flipX;
    const unitYRaw = scaleY * layer.scale * flipY;
    const unitX = Math.abs(unitXRaw) < 1e-6 ? (unitXRaw < 0 ? -1e-6 : 1e-6) : unitXRaw;
    const unitY = Math.abs(unitYRaw) < 1e-6 ? (unitYRaw < 0 ? -1e-6 : 1e-6) : unitYRaw;

    return {
      x: (unrotatedX / unitX) + (layer.w / 2),
      y: (unrotatedY / unitY) + (layer.h / 2)
    };
  }

  function isPointInPolygon(x, y, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
      const xi = polygon[i].x;
      const yi = polygon[i].y;
      const xj = polygon[j].x;
      const yj = polygon[j].y;
      const intersect = ((yi > y) !== (yj > y))
        && (x < (((xj - xi) * (y - yi)) / ((yj - yi) || 1e-9)) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  async function splitForegroundByPolygon(layer, polygonStagePoints) {
    if (!Array.isArray(polygonStagePoints) || polygonStagePoints.length < 3) return null;

    const image = await loadImg(layer.src);
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const polygon = polygonStagePoints.map((point) => toLayerLocalPoint(layer, point));
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = width;
    sourceCanvas.height = height;
    const sourceCtx = sourceCanvas.getContext("2d");
    sourceCtx.drawImage(image, 0, 0, width, height);
    const sourceImageData = sourceCtx.getImageData(0, 0, width, height);
    const sourcePixels = sourceImageData.data;

    const minX = clamp(Math.floor(Math.min(...polygon.map((p) => p.x))), 0, width - 1);
    const minY = clamp(Math.floor(Math.min(...polygon.map((p) => p.y))), 0, height - 1);
    const maxX = clamp(Math.ceil(Math.max(...polygon.map((p) => p.x))), 1, width);
    const maxY = clamp(Math.ceil(Math.max(...polygon.map((p) => p.y))), 1, height);
    if (maxX <= minX || maxY <= minY) return null;

    const selected = new Uint8Array(width * height);
    const alphaThreshold = 24;
    let selectedCount = 0;
    let visibleCount = 0;
    for (let point = 0; point < width * height; point += 1) {
      if (sourcePixels[(point * 4) + 3] >= alphaThreshold) visibleCount += 1;
    }

    for (let y = minY; y < maxY; y += 1) {
      for (let x = minX; x < maxX; x += 1) {
        if (!isPointInPolygon(x + 0.5, y + 0.5, polygon)) continue;
        const point = (y * width) + x;
        const alpha = sourcePixels[(point * 4) + 3];
        if (alpha < alphaThreshold) continue;
        selected[point] = 1;
        selectedCount += 1;
      }
    }

    if (selectedCount < 20) return null;
    if ((selectedCount / Math.max(1, visibleCount)) >= 0.96) {
      return { noSplit: true, reason: "single-layer" };
    }

    const baseData = new Uint8ClampedArray(sourcePixels);
    const splitData = new Uint8ClampedArray(sourcePixels.length);
    for (let point = 0; point < selected.length; point += 1) {
      if (!selected[point]) continue;
      const offset = point * 4;
      splitData[offset] = sourcePixels[offset];
      splitData[offset + 1] = sourcePixels[offset + 1];
      splitData[offset + 2] = sourcePixels[offset + 2];
      splitData[offset + 3] = sourcePixels[offset + 3];
      baseData[offset] = 0;
      baseData[offset + 1] = 0;
      baseData[offset + 2] = 0;
      baseData[offset + 3] = 0;
    }

    let baseHasPixels = false;
    for (let i = 3; i < baseData.length; i += 4) {
      if (baseData[i] > 0) {
        baseHasPixels = true;
        break;
      }
    }

    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = width;
    baseCanvas.height = height;
    const baseCtx = baseCanvas.getContext("2d");
    const baseImageData = baseCtx.createImageData(width, height);
    baseImageData.data.set(baseData);
    baseCtx.putImageData(baseImageData, 0, 0);

    const splitCanvas = document.createElement("canvas");
    splitCanvas.width = width;
    splitCanvas.height = height;
    const splitCtx = splitCanvas.getContext("2d");
    const splitImageData = splitCtx.createImageData(width, height);
    splitImageData.data.set(splitData);
    splitCtx.putImageData(splitImageData, 0, 0);

    return {
      baseSrc: baseCanvas.toDataURL("image/png"),
      splitSrc: splitCanvas.toDataURL("image/png"),
      baseHasPixels
    };
  }

  async function applyLassoSplit(layer, polygonStagePoints) {
    if (!layer) {
      setStatus("No foreground layer to split");
      return;
    }

    setStatus("Cutting by lasso...");
    const split = await splitForegroundByPolygon(layer, polygonStagePoints);
    if (!split) {
      setStatus("No object found inside the closed lasso.");
      return;
    }
    if (split.noSplit) {
      setStatus("Layer hiện tại chỉ còn 1 object chính, không tách thêm để tránh bị copy.");
      return;
    }

    const baseSource = {
      x: layer.x,
      y: layer.y,
      scale: layer.scale,
      rotation: layer.rotation || 0,
      flipX: layer.flipX || 1,
      flipY: layer.flipY || 1
    };
    if (split.baseHasPixels) {
      const baseCrop = await cropImageToVisible(split.baseSrc);
      applyCropToLayer(layer, baseCrop || { src: split.baseSrc, w: layer.w, h: layer.h, offsetX: 0, offsetY: 0 });
      markLayerNeedsCutout(layer);
    }
    const splitLayer = createForegroundLayer({
      src: split.splitSrc,
      sourceSrc: split.splitSrc,
      isCutoutReady: false,
      w: layer.w,
      h: layer.h,
      x: baseSource.x + 20,
      y: baseSource.y - 20,
      scale: baseSource.scale,
      rotation: baseSource.rotation,
      flipX: baseSource.flipX,
      flipY: baseSource.flipY
    });
    const splitCrop = await cropImageToVisible(splitLayer.src);
    applyCropToLayer(splitLayer, splitCrop || { src: splitLayer.src, w: splitLayer.w, h: splitLayer.h, offsetX: 0, offsetY: 0 });
    markLayerNeedsCutout(splitLayer);

    if (!split.baseHasPixels) {
      state.foregrounds = state.foregrounds.filter((item) => item.id !== layer.id);
      setActiveForeground(splitLayer.id);
    }

    bringForegroundToFront(splitLayer.id);
    renderForeground();
    updateControlLabels();
    renderLayerSidebar();
    setStatus("Lasso cut complete. Drag the new layer independently.");
  }

  async function applyMarqueeSplit(box) {
    const layer = getActiveForeground();
    if (!layer) {
      setStatus("No foreground layer to split");
      return;
    }

    setStatus("Splitting selected region...");
    const split = await splitForegroundByBox(layer, box);
    if (!split) {
      setStatus("No object found in the selected box.");
      return;
    }
    if (split.noSplit) {
      setStatus("Layer hiện tại chỉ còn 1 object chính, không tách thêm để tránh bị copy.");
      return;
    }

    const baseSource = {
      x: layer.x,
      y: layer.y,
      scale: layer.scale,
      rotation: layer.rotation || 0,
      flipX: layer.flipX || 1,
      flipY: layer.flipY || 1
    };
    if (split.baseHasPixels) {
      const baseCrop = await cropImageToVisible(split.baseSrc);
      applyCropToLayer(layer, baseCrop || { src: split.baseSrc, w: layer.w, h: layer.h, offsetX: 0, offsetY: 0 });
      markLayerNeedsCutout(layer);
    }
    const splitLayer = createForegroundLayer({
      src: split.splitSrc,
      sourceSrc: split.splitSrc,
      isCutoutReady: false,
      w: layer.w,
      h: layer.h,
      x: baseSource.x + 20,
      y: baseSource.y - 20,
      scale: baseSource.scale,
      rotation: baseSource.rotation,
      flipX: baseSource.flipX,
      flipY: baseSource.flipY
    });
    const splitCrop = await cropImageToVisible(splitLayer.src);
    applyCropToLayer(splitLayer, splitCrop || { src: splitLayer.src, w: splitLayer.w, h: splitLayer.h, offsetX: 0, offsetY: 0 });
    markLayerNeedsCutout(splitLayer);

    if (!split.baseHasPixels) {
      state.foregrounds = state.foregrounds.filter((item) => item.id !== layer.id);
      setActiveForeground(splitLayer.id);
    }

    bringForegroundToFront(splitLayer.id);
    renderForeground();
    updateControlLabels();
    renderLayerSidebar();
    setStatus("Selected object(s) separated. Drag new layer independently.");
  }

  async function splitConnectedComponent(layer, pixelX, pixelY) {
    const image = await loadImg(layer.src);
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const sourceCanvas = document.createElement("canvas");
    sourceCanvas.width = width;
    sourceCanvas.height = height;
    const sourceCtx = sourceCanvas.getContext("2d");
    sourceCtx.drawImage(image, 0, 0, width, height);
    const sourceImageData = sourceCtx.getImageData(0, 0, width, height);
    const sourcePixels = sourceImageData.data;

    const clampedX = Math.max(0, Math.min(width - 1, Math.floor(pixelX)));
    const clampedY = Math.max(0, Math.min(height - 1, Math.floor(pixelY)));
    const startOffset = ((clampedY * width) + clampedX) * 4;
    const alphaThreshold = 24;
    if (sourcePixels[startOffset + 3] < alphaThreshold) return null;

    const visited = new Uint8Array(width * height);
    const queue = [clampedY * width + clampedX];
    visited[queue[0]] = 1;
    const component = [];

    while (queue.length) {
      const point = queue.pop();
      component.push(point);
      const x = point % width;
      const y = Math.floor(point / width);
      const neighbors = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1]
      ];

      neighbors.forEach(([nx, ny]) => {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) return;
        const np = (ny * width) + nx;
        if (visited[np]) return;
        if (sourcePixels[(np * 4) + 3] < alphaThreshold) return;
        visited[np] = 1;
        queue.push(np);
      });
    }

    if (component.length < 20) return null;
    let visibleCount = 0;
    for (let point = 0; point < width * height; point += 1) {
      if (sourcePixels[(point * 4) + 3] >= alphaThreshold) visibleCount += 1;
    }
    if ((component.length / Math.max(1, visibleCount)) >= 0.96) {
      return { noSplit: true, reason: "single-layer" };
    }

    const baseData = new Uint8ClampedArray(sourcePixels);
    const splitData = new Uint8ClampedArray(sourcePixels.length);

    component.forEach((point) => {
      const offset = point * 4;
      splitData[offset] = sourcePixels[offset];
      splitData[offset + 1] = sourcePixels[offset + 1];
      splitData[offset + 2] = sourcePixels[offset + 2];
      splitData[offset + 3] = sourcePixels[offset + 3];
      baseData[offset] = 0;
      baseData[offset + 1] = 0;
      baseData[offset + 2] = 0;
      baseData[offset + 3] = 0;
    });

    let baseHasPixels = false;
    for (let i = 3; i < baseData.length; i += 4) {
      if (baseData[i] > 0) {
        baseHasPixels = true;
        break;
      }
    }

    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = width;
    baseCanvas.height = height;
    const baseCtx = baseCanvas.getContext("2d");
    const baseImageData = baseCtx.createImageData(width, height);
    baseImageData.data.set(baseData);
    baseCtx.putImageData(baseImageData, 0, 0);

    const splitCanvas = document.createElement("canvas");
    splitCanvas.width = width;
    splitCanvas.height = height;
    const splitCtx = splitCanvas.getContext("2d");
    const splitImageData = splitCtx.createImageData(width, height);
    splitImageData.data.set(splitData);
    splitCtx.putImageData(splitImageData, 0, 0);

    return {
      baseSrc: baseCanvas.toDataURL("image/png"),
      splitSrc: splitCanvas.toDataURL("image/png"),
      baseHasPixels
    };
  }

  async function splitForegroundAtPointer(event) {
    if (state.selectionMode || state.currentView !== "result" || !state.cutMode) return;

    const target = event.target;
    if (!(target instanceof HTMLImageElement)) return;
    const layerId = target.dataset.layerId;
    const layer = getForegroundById(layerId);
    if (!layer) return;
    event.preventDefault();

    const rect = target.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = (event.clientX - rect.left) / rect.width;
    const relY = (event.clientY - rect.top) / rect.height;
    if (relX < 0 || relX > 1 || relY < 0 || relY > 1) return;

    try {
      setStatus("Splitting selected object...");
      const split = await splitConnectedComponent(layer, relX * layer.w, relY * layer.h);
      if (!split) {
        setStatus("No isolated object at clicked point.");
        return;
      }
      if (split.noSplit) {
        setStatus("Layer hiện tại chỉ còn 1 object chính, không tách thêm để tránh bị copy.");
        return;
      }

      const baseSource = {
        x: layer.x,
        y: layer.y,
        scale: layer.scale,
        rotation: layer.rotation || 0,
        flipX: layer.flipX || 1,
        flipY: layer.flipY || 1
      };
      if (split.baseHasPixels) {
        const baseCrop = await cropImageToVisible(split.baseSrc);
        applyCropToLayer(layer, baseCrop || { src: split.baseSrc, w: layer.w, h: layer.h, offsetX: 0, offsetY: 0 });
        markLayerNeedsCutout(layer);
      }
      const splitLayer = createForegroundLayer({
        src: split.splitSrc,
        sourceSrc: split.splitSrc,
        isCutoutReady: false,
        w: layer.w,
        h: layer.h,
        x: baseSource.x + 18,
        y: baseSource.y - 18,
        scale: baseSource.scale,
        rotation: baseSource.rotation,
        flipX: baseSource.flipX,
        flipY: baseSource.flipY
      });
      const splitCrop = await cropImageToVisible(splitLayer.src);
      applyCropToLayer(splitLayer, splitCrop || { src: splitLayer.src, w: splitLayer.w, h: splitLayer.h, offsetX: 0, offsetY: 0 });
      markLayerNeedsCutout(splitLayer);

      if (!split.baseHasPixels) {
        state.foregrounds = state.foregrounds.filter((item) => item.id !== layer.id);
        setActiveForeground(splitLayer.id);
      }

      bringForegroundToFront(splitLayer.id);
      updateControlLabels();
      renderForeground();
      renderLayerSidebar();
      setStatus("Object separated. Drag this layer independently.");
    } catch (error) {
      console.error(error);
      setStatus("Split failed");
      alert(error?.message || "Could not split the selected object.");
    }
  }

  async function exportLayout() {
    const bg = getBg();
    const ref = bg || getActiveForeground()?.src || state.sourceImage;
    if (!ref) {
      setStatus("Nothing to download");
      return;
    }

    const refImage = await loadImg(ref);
    const canvas = document.createElement("canvas");
    canvas.width = refImage.naturalWidth;
    canvas.height = refImage.naturalHeight;
    const ctx = canvas.getContext("2d");

    if (bg) {
      const bgImage = await loadImg(bg);
      ctx.drawImage(bgImage, 0, 0, canvas.width, canvas.height);
    } else if (!hasForegrounds() && state.sourceImage) {
      const source = await loadImg(state.sourceImage);
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    }

    if (hasForegrounds()) {
      for (const fg of state.foregrounds) {
        const fgImage = await loadImg(fg.src);
        const centerX = (canvas.width / 2) + (fg.x * state.metrics.sx);
        const centerY = (canvas.height / 2) + (fg.y * state.metrics.sy);
        const rotation = (normalizeRotation(fg.rotation || 0) * Math.PI) / 180;
        const sx = (fg.flipX === -1 ? -1 : 1) * fg.scale;
        const sy = (fg.flipY === -1 ? -1 : 1) * fg.scale;
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(rotation);
        ctx.scale(sx, sy);
        ctx.drawImage(fgImage, -(fg.w / 2), -(fg.h / 2), fg.w, fg.h);
        ctx.restore();
      }
    }

    const outputCanvas = bg ? canvas : trimCanvasToVisible(canvas);
    const link = document.createElement("a");
    link.href = outputCanvas.toDataURL("image/png");
    link.download = "digital-atelier-master.png";
    link.click();
  }

  function beginBoxSelection(event) {
    if (state.selectionMode || state.currentView !== "result" || !state.cutMode || !hasForegrounds()) return;
    if (event.button !== 0) return;

    const point = toStagePoint(event.clientX, event.clientY);
    if (!point) return;
    const layerId = event.target instanceof HTMLImageElement
      ? event.target.dataset.layerId
      : getActiveForeground()?.id;
    const layer = getForegroundById(layerId);
    if (!layer) {
      setStatus("Select a layer before cutting.");
      return;
    }
    setActiveForeground(layer.id);

    state.boxSelect = {
      layerId: layer.id,
      points: [point]
    };
    updateBoxSelectionVisual(state.boxSelect.points);
    event.preventDefault();
  }

  function moveBoxSelection(event) {
    if (!state.boxSelect) return;
    const point = toStagePoint(event.clientX, event.clientY);
    if (!point) return;
    const points = state.boxSelect.points;
    const lastPoint = points[points.length - 1];
    if (distanceBetweenPoints(lastPoint, point) < 2) return;
    points.push(point);
    const firstPoint = points[0];
    const isClosed = points.length > 6 && distanceBetweenPoints(firstPoint, point) <= 18;
    updateBoxSelectionVisual(points, isClosed);
  }

  async function endBoxSelection() {
    if (!state.boxSelect) return;
    const { points, layerId } = state.boxSelect;
    state.boxSelect = null;
    clearBoxSelectionVisual();
    if (!points || points.length < 8) {
      setStatus("Draw a longer lasso path.");
      return;
    }

    const firstPoint = points[0];
    const lastPoint = points[points.length - 1];
    const isClosed = distanceBetweenPoints(firstPoint, lastPoint) <= 18;
    if (!isClosed) {
      setStatus("Đường cắt chưa khép kín. Hãy nối điểm cuối về gần điểm đầu.");
      return;
    }

    const closedPolygon = [...points, firstPoint];
    const layer = getForegroundById(layerId) || getActiveForeground();
    await applyLassoSplit(layer, closedPolygon);
  }

  function beginDrag(event) {
    if (state.selectionMode || state.currentView !== "result" || state.cutMode || state.boxSelect) return;
    if (event.button !== 0 && event.button !== 2) return;
    const layerId = event.currentTarget?.dataset?.layerId;
    const layer = getForegroundById(layerId);
    if (!layer) return;
    setActiveForeground(layerId);
    state.drag = {
      layerId,
      x: event.clientX,
      y: event.clientY,
      startX: layer.x,
      startY: layer.y
    };
    renderForeground();
    updateControlLabels();
    renderLayerSidebar();
    event.target.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  function handleLayerListClick(event) {
    const actionEl = event.target.closest("[data-action]");
    if (!actionEl) return;

    const layerId = actionEl.dataset.layerId;
    const action = actionEl.dataset.action;
    const index = state.foregrounds.findIndex((layer) => layer.id === layerId);
    if (index < 0) return;

    if (action === "select") {
      setActiveForeground(layerId);
      renderForeground();
      updateControlLabels();
      renderLayerSidebar();
      return;
    }

    if (action === "up") {
      const moved = moveForegroundLayer(index, Math.min(state.foregrounds.length - 1, index + 1));
      if (!moved) return;
      renderForeground();
      updateControlLabels();
      renderLayerSidebar();
      return;
    }

    if (action === "down") {
      const moved = moveForegroundLayer(index, Math.max(0, index - 1));
      if (!moved) return;
      renderForeground();
      updateControlLabels();
      renderLayerSidebar();
    }
  }

  function handleLayerListDragStart(event) {
    const row = event.target.closest("[data-layer-id]");
    if (!row) return;
    state.layerListDragId = row.dataset.layerId || null;
    row.classList.add("opacity-50");
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", state.layerListDragId || "");
    }
  }

  function handleLayerListDragOver(event) {
    const row = event.target.closest("[data-layer-id]");
    if (!row || !state.layerListDragId) return;
    event.preventDefault();
    row.classList.add("ring-1", "ring-primary/60");
  }

  function handleLayerListDragLeave(event) {
    const row = event.target.closest("[data-layer-id]");
    if (!row) return;
    row.classList.remove("ring-1", "ring-primary/60");
  }

  function handleLayerListDrop(event) {
    const row = event.target.closest("[data-layer-id]");
    if (!row || !state.layerListDragId) return;
    event.preventDefault();
    row.classList.remove("ring-1", "ring-primary/60");

    const fromId = state.layerListDragId;
    const toId = row.dataset.layerId;
    state.layerListDragId = null;

    if (!fromId || !toId || fromId === toId) {
      renderLayerSidebar();
      return;
    }

    const fromIndex = state.foregrounds.findIndex((layer) => layer.id === fromId);
    const toIndex = state.foregrounds.findIndex((layer) => layer.id === toId);
    const moved = moveForegroundLayer(fromIndex, toIndex);
    if (!moved) {
      renderLayerSidebar();
      return;
    }

    renderForeground();
    updateControlLabels();
    renderLayerSidebar();
  }

  function handleLayerListDragEnd() {
    state.layerListDragId = null;
    renderLayerSidebar();
  }

  function moveDrag(event) {
    if (state.boxSelect) {
      moveBoxSelection(event);
      return;
    }
    if (!state.drag) return;
    const fg = getForegroundById(state.drag.layerId);
    if (!fg) return;
    fg.x = Math.round(state.drag.startX + (event.clientX - state.drag.x));
    fg.y = Math.round(state.drag.startY + (event.clientY - state.drag.y));
    renderForeground();
    updateControlLabels();
  }

  function endDrag() {
    if (state.boxSelect) {
      void endBoxSelection();
    }
    state.drag = null;
  }

  function wheelZoom(event) {
    const fg = getActiveForeground();
    if (state.selectionMode || state.currentView !== "result" || !fg) return;
    event.preventDefault();
    fg.scale = Number(
      Math.min(2.5, Math.max(0.2, fg.scale + (event.deltaY < 0 ? 0.08 : -0.08))).toFixed(2)
    );
    renderForeground();
    updateControlLabels();
  }

  function rotateActiveLayer(delta) {
    const fg = getActiveForeground();
    if (!fg) {
      setStatus("No layer to rotate");
      return;
    }
    fg.rotation = normalizeRotation((fg.rotation || 0) + delta);
    renderForeground();
    updateControlLabels();
    setStatus(`Layer rotated to ${Math.round(fg.rotation)}deg`);
  }

  function applyRotationFromInput() {
    const fg = getActiveForeground();
    if (!fg) {
      setStatus("No layer to rotate");
      return;
    }
    const value = Number(el.rotateAngleInput?.value);
    if (!Number.isFinite(value)) {
      setStatus("Rotation must be a valid number");
      return;
    }
    fg.rotation = normalizeRotation(value);
    renderForeground();
    updateControlLabels();
    setStatus(`Layer rotated to ${Math.round(fg.rotation)}deg`);
  }

  function flipActiveLayer(axis) {
    const fg = getActiveForeground();
    if (!fg) {
      setStatus("No layer to flip");
      return;
    }
    if (axis === "x") fg.flipX = fg.flipX === -1 ? 1 : -1;
    if (axis === "y") fg.flipY = fg.flipY === -1 ? 1 : -1;
    renderForeground();
    updateControlLabels();
    setStatus("Layer orientation updated");
  }

  function resetForeground() {
    const fg = getActiveForeground();
    if (!fg) {
      setStatus("No foreground to reset");
      return;
    }

    fg.scale = 1;
    fg.x = 0;
    fg.y = 0;
    fg.rotation = 0;
    fg.flipX = 1;
    fg.flipY = 1;
    renderForeground();
    updateControlLabels();
    setStatus("Selected layer reset");
  }

  function removeActiveLayer() {
    const active = getActiveForeground();
    if (!active) {
      setStatus("No layer to delete");
      return;
    }
    state.foregrounds = state.foregrounds.filter((layer) => layer.id !== active.id);
    state.activeForegroundId = state.foregrounds.length ? state.foregrounds[state.foregrounds.length - 1].id : null;
    renderForeground();
    updateControlLabels();
    setStatus("Selected layer deleted");
    void render();
  }

  function solidBg(color) {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 900;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  }

  el.resultTab?.addEventListener("click", () => {
    state.currentView = "result";
    void render();
  });
  el.originalTab?.addEventListener("click", () => {
    state.currentView = "original";
    void render();
  });
  el.removeBgBtn?.addEventListener("click", () => void removeBackground());
  el.detectBtn?.addEventListener("click", () => void detectObjects());
  el.keepBtn?.addEventListener("click", () => void buildForegroundFromSelection());
  el.clearBtn?.addEventListener("click", () => {
    state.selection = [];
    state.selectionMode = false;
    setStatus("Selection cleared");
    void render();
  });
  el.generateBgBtn?.addEventListener("click", () => void generateBackground());
  el.downloadBtn?.addEventListener("click", () => void exportLayout());
  el.addSubjectBtn?.addEventListener("click", () => el.addSubjectInput?.click());
  el.cutModeBtn?.addEventListener("click", () => void toggleCutMode());
  el.layoutPresetSelect?.addEventListener("change", () => void applyLayoutPreset(el.layoutPresetSelect.value));
  el.newProjectBtnTop?.addEventListener("click", triggerNewProjectPicker);
  el.newProjectCard?.addEventListener("click", triggerNewProjectPicker);
  el.newProjectInput?.addEventListener("change", (event) => {
    void setMainSource(event.target.files[0]);
    event.target.value = "";
  });
  el.addSubjectInput?.addEventListener("change", (event) => {
    void addSubjectsFromFiles(event.target.files);
    event.target.value = "";
  });
  el.backgroundUploadCard?.addEventListener("click", () => el.backgroundUploadInput?.click());
  el.backgroundUploadInput?.addEventListener("change", (event) => {
    void setBackground(event.target.files[0]);
    event.target.value = "";
  });
  el.foregroundLayerStage?.addEventListener("pointerdown", beginBoxSelection);
  el.foregroundLayerStage?.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });
  el.foregroundLayerStage?.addEventListener("dblclick", (event) => {
    void splitForegroundAtPointer(event);
  });
  el.compositionStage?.addEventListener("wheel", wheelZoom, { passive: false });
  document.addEventListener("pointermove", moveDrag);
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);
  el.flipHBtn?.addEventListener("click", () => flipActiveLayer("x"));
  el.flipVBtn?.addEventListener("click", () => flipActiveLayer("y"));
  el.rotateLeftBtn?.addEventListener("click", () => rotateActiveLayer(-90));
  el.rotateRightBtn?.addEventListener("click", () => rotateActiveLayer(90));
  el.rotateApplyBtn?.addEventListener("click", applyRotationFromInput);
  el.rotateAngleInput?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    applyRotationFromInput();
  });
  el.resetTransformBtn?.addEventListener("click", resetForeground);
  el.deleteLayerBtn?.addEventListener("click", removeActiveLayer);
  el.layerList?.addEventListener("click", handleLayerListClick);
  el.layerList?.addEventListener("dragstart", handleLayerListDragStart);
  el.layerList?.addEventListener("dragover", handleLayerListDragOver);
  el.layerList?.addEventListener("dragleave", handleLayerListDragLeave);
  el.layerList?.addEventListener("drop", handleLayerListDrop);
  el.layerList?.addEventListener("dragend", handleLayerListDragEnd);
  document.addEventListener("keydown", (event) => {
    const activeTag = document.activeElement?.tagName;
    const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA";
    if (isTyping) return;
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      removeActiveLayer();
    }
  });

  toneButtons.forEach((btn) => btn.addEventListener("click", async () => {
    state.customBackground = solidBg(btn.dataset.color);
    state.generatedBackground = null;
    state.currentView = "result";
    setStatus("Background color applied.");
    await render();
  }));

  presetItems.forEach((item) => item.addEventListener("click", async () => {
    try {
      state.customBackground = await urlToDataUrl(item.dataset.presetSrc);
      state.generatedBackground = null;
      state.currentView = "result";
      setStatus("Preset background ready.");
      await render();
    } catch (error) {
      console.error(error);
      setStatus("Preset background failed");
    }
  }));

  window.addEventListener("resize", () => {
    if (state.sourceImage || hasForegrounds() || getBg()) {
      void render();
    }
  });

  if (el.layoutPresetSelect) {
    el.layoutPresetSelect.value = state.selectedLayout;
  }
  updateSelectionCount();
  updateControlLabels();
  void render();
});
