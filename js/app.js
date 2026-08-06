// ===== GymFlow – App-Logik =====
"use strict";

// ---------- Speicher ----------
const STORAGE_KEY = "gymflow-v1";

const state = loadState();

function loadState() {
  const defaults = {
    customExercises: [],
    plans: [],
    history: [],
    settings: { restSec: 90 },
    activeWorkout: null,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? Object.assign(defaults, JSON.parse(raw)) : defaults;
  } catch {
    return defaults;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ---------- Übungs-Helfer ----------
function allExercises() {
  return BUILTIN_EXERCISES.concat(state.customExercises);
}

function exById(id) {
  return allExercises().find(e => e.id === id)
    || { id, name: "Unbekannte Übung", muscle: "?", equipment: "?" };
}

function allPlans() {
  return state.plans.concat(BUILTIN_PLANS);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

// ---------- Navigation ----------
const views = ["home", "workout", "plans", "plan-editor", "exercises", "progress"];

function showView(name) {
  views.forEach(v => {
    document.getElementById("view-" + v).classList.toggle("active", v === name);
  });
  document.querySelectorAll(".nav-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.view === name
      || (name === "workout" && b.dataset.view === "home")
      || (name === "plan-editor" && b.dataset.view === "plans"));
  });
  const render = {
    home: renderHome, workout: renderWorkout, plans: renderPlans,
    exercises: renderExercises, progress: renderProgress,
  }[name];
  if (render) render();
  window.scrollTo(0, 0);
}

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.view;
    if (target === "home" && state.activeWorkout) showView("workout");
    else showView(target);
  });
});

// ---------- Start-Ansicht ----------
function renderHome() {
  const h = new Date().getHours();
  document.getElementById("home-greeting").textContent =
    h < 11 ? "Guten Morgen! Bereit fürs Training?" :
    h < 18 ? "Bereit fürs Training?" : "Abend-Session? Los geht's!";

  // Banner für laufendes Workout
  const banner = document.getElementById("home-active-banner");
  if (state.activeWorkout) {
    banner.classList.remove("hidden");
    banner.innerHTML = `<div class="active-banner">▶ Workout läuft – fortsetzen<span>›</span></div>`;
    banner.onclick = () => showView("workout");
  } else {
    banner.classList.add("hidden");
  }

  // Statistiken
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  weekStart.setHours(0, 0, 0, 0);
  const thisWeek = state.history.filter(w => new Date(w.date) >= weekStart);
  const weekVolume = thisWeek.reduce((s, w) => s + workoutVolume(w), 0);

  document.getElementById("home-stats").innerHTML = `
    <div class="stat-tile"><div class="num">${thisWeek.length}</div><div class="lbl">Diese Woche</div></div>
    <div class="stat-tile"><div class="num">${state.history.length}</div><div class="lbl">Insgesamt</div></div>
    <div class="stat-tile"><div class="num">${formatVolume(weekVolume)}</div><div class="lbl">kg-Volumen (Woche)</div></div>`;

  // Plan-Schnellstart
  const list = document.getElementById("home-plan-list");
  list.innerHTML = "";
  allPlans().forEach(plan => {
    const card = document.createElement("div");
    card.className = "card tappable";
    card.innerHTML = `
      <div class="card-row">
        <div>
          <h3>${esc(plan.name)}</h3>
          <div class="card-sub">${plan.items.length} Übungen</div>
        </div>
        <span style="color:var(--accent);font-size:1.4rem">▶</span>
      </div>`;
    card.addEventListener("click", () => startWorkout(plan));
    list.appendChild(card);
  });

  // Letztes Workout
  const lastBox = document.getElementById("home-last-workout");
  const last = state.history[0];
  if (!last) {
    lastBox.innerHTML = `<p class="empty-hint">Noch kein Workout absolviert. Zeit für das erste! 💪</p>`;
  } else {
    lastBox.innerHTML = "";
    lastBox.appendChild(historyCard(last));
  }
}

document.getElementById("btn-free-workout").addEventListener("click", () => {
  startWorkout(null);
});

// ---------- Workout ----------
let workoutClockInterval = null;

function startWorkout(plan) {
  if (state.activeWorkout) {
    if (!confirm("Es läuft bereits ein Workout. Verwerfen und neu starten?")) {
      showView("workout");
      return;
    }
  }
  state.activeWorkout = {
    startedAt: Date.now(),
    planName: plan ? plan.name : "Freies Workout",
    entries: plan
      ? plan.items.map(([exId, sets, reps]) => makeEntry(exId, sets, reps))
      : [],
  };
  saveState();
  showView("workout");
}

function makeEntry(exId, numSets, reps) {
  const lastSets = lastSetsFor(exId);
  return {
    exId,
    targetReps: reps,
    sets: Array.from({ length: numSets }, (_, i) => ({
      weight: "", reps: "", done: false,
      lastWeight: lastSets[i] ? lastSets[i].weight : null,
      lastReps: lastSets[i] ? lastSets[i].reps : null,
    })),
  };
}

function lastSetsFor(exId) {
  for (const w of state.history) {
    const entry = w.entries.find(e => e.exId === exId);
    if (entry && entry.sets.length) return entry.sets;
  }
  return [];
}

function renderWorkout() {
  const w = state.activeWorkout;
  if (!w) { showView("home"); return; }

  document.getElementById("workout-title").textContent = w.planName;
  updateWorkoutMeta();

  clearInterval(workoutClockInterval);
  workoutClockInterval = setInterval(updateWorkoutMeta, 1000);

  const box = document.getElementById("workout-exercises");
  box.innerHTML = "";
  w.entries.forEach((entry, ei) => box.appendChild(workoutExerciseCard(entry, ei)));
}

function updateWorkoutMeta() {
  const w = state.activeWorkout;
  if (!w) { clearInterval(workoutClockInterval); return; }
  const sec = Math.floor((Date.now() - w.startedAt) / 1000);
  document.getElementById("workout-clock").textContent = formatClock(sec);
  const done = w.entries.reduce((s, e) => s + e.sets.filter(x => x.done).length, 0);
  document.getElementById("workout-sets-done").textContent = `${done} Sätze ✓`;
}

function workoutExerciseCard(entry, ei) {
  const ex = exById(entry.exId);
  const card = document.createElement("div");
  card.className = "workout-ex";

  const lastSets = lastSetsFor(entry.exId);
  const lastInfo = lastSets.length
    ? `Letztes Mal: ${lastSets.map(s => `${s.weight}×${s.reps}`).join(" · ")}`
    : "Erstes Mal – viel Erfolg!";

  card.innerHTML = `
    <h3>${esc(ex.name)}</h3>
    <div class="last-time">${esc(ex.muscle)} · ${lastInfo}</div>
    <div class="set-grid">
      <div class="set-row">
        <span class="set-head">Satz</span><span class="set-head">kg</span>
        <span class="set-head">Wdh.</span><span class="set-head">✓</span>
      </div>
    </div>
    <button class="add-set-btn">+ Satz hinzufügen</button>`;

  const grid = card.querySelector(".set-grid");
  entry.sets.forEach((set, si) => grid.appendChild(setRow(entry, set, ei, si)));

  card.querySelector(".add-set-btn").addEventListener("click", () => {
    const prev = entry.sets[entry.sets.length - 1];
    entry.sets.push({
      weight: "", reps: "", done: false,
      lastWeight: prev ? (prev.weight || prev.lastWeight) : null,
      lastReps: prev ? (prev.reps || prev.lastReps) : null,
    });
    saveState();
    renderWorkout();
  });

  return card;
}

function setRow(entry, set, ei, si) {
  const row = document.createElement("div");
  row.className = "set-row" + (set.done ? " done" : "");
  row.innerHTML = `
    <span class="set-num">${si + 1}</span>
    <input type="number" inputmode="decimal" step="0.5" min="0"
      placeholder="${set.lastWeight ?? "kg"}" value="${set.weight}">
    <input type="number" inputmode="numeric" min="0"
      placeholder="${set.lastReps ?? (entry.targetReps || "Wdh.")}" value="${set.reps}">
    <button class="set-check">✓</button>`;

  const [wInput, rInput] = row.querySelectorAll("input");
  wInput.addEventListener("input", () => { set.weight = wInput.value; saveState(); });
  rInput.addEventListener("input", () => { set.reps = rInput.value; saveState(); });

  row.querySelector(".set-check").addEventListener("click", () => {
    if (!set.done) {
      // Leere Felder mit Platzhalter-Werten (letztes Mal / vorheriger Satz / Ziel) füllen
      if (!wInput.value) {
        const prevSet = entry.sets[si - 1];
        const fallback = (prevSet && prevSet.weight !== "" && prevSet.weight != null)
          ? prevSet.weight : set.lastWeight;
        if (fallback != null) { wInput.value = fallback; set.weight = wInput.value; }
      }
      if (!rInput.value) {
        const prevSet = entry.sets[si - 1];
        const fallback = (prevSet && prevSet.reps !== "" && prevSet.reps != null)
          ? prevSet.reps
          : (set.lastReps != null ? set.lastReps : entry.targetReps);
        if (fallback != null) { rInput.value = fallback; set.reps = rInput.value; }
      }
      set.done = true;
      startRestTimer();
    } else {
      set.done = false;
    }
    row.classList.toggle("done", set.done);
    saveState();
    updateWorkoutMeta();
  });

  return row;
}

document.getElementById("btn-workout-add-exercise").addEventListener("click", () => {
  openPicker(exId => {
    state.activeWorkout.entries.push(makeEntry(exId, 3, null));
    saveState();
    renderWorkout();
  });
});

document.getElementById("btn-cancel-workout").addEventListener("click", () => {
  if (confirm("Workout wirklich abbrechen? Eingaben gehen verloren.")) {
    state.activeWorkout = null;
    saveState();
    stopRestTimer();
    showView("home");
  }
});

document.getElementById("btn-finish-workout").addEventListener("click", () => {
  const w = state.activeWorkout;
  const entries = w.entries
    .map(e => ({
      exId: e.exId,
      sets: e.sets
        .filter(s => s.done && Number(s.reps) > 0)
        .map(s => ({ weight: Number(s.weight) || 0, reps: Number(s.reps) })),
    }))
    .filter(e => e.sets.length);

  if (!entries.length) {
    alert("Noch kein Satz abgehakt – hake mindestens einen Satz mit ✓ ab.");
    return;
  }

  const workout = {
    id: uid(),
    date: new Date().toISOString(),
    planName: w.planName,
    durationSec: Math.floor((Date.now() - w.startedAt) / 1000),
    entries,
  };
  state.history.unshift(workout);
  state.activeWorkout = null;
  saveState();
  stopRestTimer();
  clearInterval(workoutClockInterval);
  showSummary(workout);
});

function showSummary(workout) {
  const totalSets = workout.entries.reduce((s, e) => s + e.sets.length, 0);
  const volume = workoutVolume(workout);
  document.getElementById("summary-content").innerHTML = `
    <div class="stat-row" style="margin-bottom:14px">
      <div class="stat-tile"><div class="num">${formatClock(workout.durationSec)}</div><div class="lbl">Dauer</div></div>
      <div class="stat-tile"><div class="num">${totalSets}</div><div class="lbl">Sätze</div></div>
      <div class="stat-tile"><div class="num">${formatVolume(volume)}</div><div class="lbl">kg-Volumen</div></div>
    </div>
    <p class="empty-hint">${esc(workout.planName)} abgeschlossen – gespeichert im Verlauf.</p>`;
  document.getElementById("summary-modal").classList.remove("hidden");
}

document.getElementById("btn-summary-close").addEventListener("click", () => {
  document.getElementById("summary-modal").classList.add("hidden");
  showView("home");
});

// ---------- Pausen-Timer ----------
let restInterval = null;
let restRemaining = 0;
let restTotal = 0;
const REST_CIRCUMFERENCE = 2 * Math.PI * 44;

function startRestTimer() {
  restTotal = state.settings.restSec;
  restRemaining = restTotal;
  document.getElementById("rest-timer").classList.remove("hidden");
  updateRestUI();
  clearInterval(restInterval);
  restInterval = setInterval(() => {
    restRemaining--;
    if (restRemaining <= 0) {
      stopRestTimer();
      beep();
    } else {
      updateRestUI();
    }
  }, 1000);
}

function stopRestTimer() {
  clearInterval(restInterval);
  restInterval = null;
  document.getElementById("rest-timer").classList.add("hidden");
}

function updateRestUI() {
  document.getElementById("rest-time-label").textContent = formatClock(restRemaining);
  const frac = restTotal > 0 ? restRemaining / restTotal : 0;
  document.getElementById("rest-ring-fg").style.strokeDashoffset =
    (REST_CIRCUMFERENCE * (1 - frac)).toFixed(1);
}

document.getElementById("btn-rest-plus").addEventListener("click", () => {
  restRemaining += 15; restTotal = Math.max(restTotal, restRemaining); updateRestUI();
});
document.getElementById("btn-rest-minus").addEventListener("click", () => {
  restRemaining = Math.max(1, restRemaining - 15); updateRestUI();
});
document.getElementById("btn-rest-skip").addEventListener("click", stopRestTimer);

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.22);
    });
  } catch { /* Ton nicht verfügbar */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

// ---------- Pläne ----------
function renderPlans() {
  const customBox = document.getElementById("plans-custom");
  customBox.innerHTML = "";
  if (!state.plans.length) {
    customBox.innerHTML = `<p class="empty-hint">Noch keine eigenen Pläne – bau dir einen aus deinen Lieblingsübungen!</p>`;
  }
  state.plans.forEach(p => customBox.appendChild(planCard(p, true)));

  const builtinBox = document.getElementById("plans-builtin");
  builtinBox.innerHTML = "";
  BUILTIN_PLANS.forEach(p => builtinBox.appendChild(planCard(p, false)));
}

function planCard(plan, editable) {
  const card = document.createElement("div");
  card.className = "card";
  const preview = plan.items.slice(0, 3).map(([exId]) => exById(exId).name).join(", ")
    + (plan.items.length > 3 ? " …" : "");
  card.innerHTML = `
    <h3>${esc(plan.name)}</h3>
    <div class="card-sub">${plan.items.length} Übungen · ${esc(preview)}</div>
    <div class="card-actions">
      <button class="btn btn-mini btn-skip" data-act="start">▶ Starten</button>
      <button class="btn btn-mini" data-act="edit">${editable ? "Bearbeiten" : "Als Vorlage nutzen"}</button>
    </div>`;
  card.querySelector('[data-act="start"]').addEventListener("click", () => startWorkout(plan));
  card.querySelector('[data-act="edit"]').addEventListener("click", () => openPlanEditor(plan, editable));
  return card;
}

document.getElementById("btn-new-plan").addEventListener("click", () => openPlanEditor(null, true));

// ---------- Plan-Editor ----------
let editingPlan = null; // { id|null, name, items: [{exId, sets, reps}] }

function openPlanEditor(plan, editable) {
  if (plan) {
    editingPlan = {
      id: editable ? plan.id : null, // Vorlage wird als Kopie gespeichert
      name: editable ? plan.name : plan.name + " (Kopie)",
      items: plan.items.map(([exId, sets, reps]) => ({ exId, sets, reps })),
    };
  } else {
    editingPlan = { id: null, name: "", items: [] };
  }
  document.getElementById("editor-title").textContent = editingPlan.id ? "Plan bearbeiten" : "Plan erstellen";
  document.getElementById("editor-name").value = editingPlan.name;
  document.getElementById("btn-editor-delete").classList.toggle("hidden", !editingPlan.id);
  renderEditorItems();
  showView("plan-editor");
}

function renderEditorItems() {
  const box = document.getElementById("editor-items");
  box.innerHTML = "";
  document.getElementById("editor-empty").classList.toggle("hidden", editingPlan.items.length > 0);

  editingPlan.items.forEach((item, i) => {
    const ex = exById(item.exId);
    const el = document.createElement("div");
    el.className = "editor-item";
    el.innerHTML = `
      <span class="drag-handle" title="Zum Sortieren ziehen">⠿</span>
      <div class="editor-item-main">
        <div class="name">${esc(ex.name)}</div>
        <div class="meta">${esc(ex.muscle)} · ${esc(ex.equipment)}</div>
      </div>
      <div class="setrep-inputs">
        <input type="number" inputmode="numeric" min="1" max="20" value="${item.sets}" aria-label="Sätze">
        <span class="x">×</span>
        <input type="number" inputmode="numeric" min="1" max="100" value="${item.reps}" aria-label="Wiederholungen">
      </div>
      <button class="editor-remove" aria-label="Entfernen">✕</button>`;

    const [setsInput, repsInput] = el.querySelectorAll("input");
    setsInput.addEventListener("input", () => { item.sets = Number(setsInput.value) || 1; });
    repsInput.addEventListener("input", () => { item.reps = Number(repsInput.value) || 1; });
    el.querySelector(".editor-remove").addEventListener("click", () => {
      editingPlan.items.splice(i, 1);
      renderEditorItems();
    });
    enableDragReorder(el, el.querySelector(".drag-handle"), i);
    box.appendChild(el);
  });
}

// Drag & Drop-Sortierung per Pointer-Events (funktioniert mit Touch & Maus)
function enableDragReorder(el, handle, index) {
  handle.addEventListener("pointerdown", startEvent => {
    startEvent.preventDefault();
    handle.setPointerCapture(startEvent.pointerId);
    el.classList.add("dragging");
    const startY = startEvent.clientY;
    const siblings = () => Array.from(el.parentNode.children);
    let currentIndex = index;

    const onMove = moveEvent => {
      const dy = moveEvent.clientY - startY;
      el.style.transform = `translateY(${dy}px)`;
      // Prüfen, ob wir die Mitte eines Nachbarn überschritten haben
      const rect = el.getBoundingClientRect();
      const centerY = rect.top + rect.height / 2;
      siblings().forEach(sib => {
        if (sib === el) return;
        const r = sib.getBoundingClientRect();
        const sibIndex = siblings().indexOf(sib);
        if (
          (sibIndex < currentIndex && centerY < r.top + r.height / 2) ||
          (sibIndex > currentIndex && centerY > r.top + r.height / 2)
        ) {
          // Element im Array und im DOM verschieben
          const [moved] = editingPlan.items.splice(currentIndex, 1);
          editingPlan.items.splice(sibIndex, 0, moved);
          if (sibIndex < currentIndex) el.parentNode.insertBefore(el, sib);
          else el.parentNode.insertBefore(el, sib.nextSibling);
          currentIndex = sibIndex;
          // Transform zurücksetzen, Ausgangspunkt neu setzen
          el.style.transform = "";
        }
      });
    };

    const onUp = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      el.classList.remove("dragging");
      el.style.transform = "";
      renderEditorItems(); // Indizes der Listener neu aufbauen
    };

    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  });
}

document.getElementById("btn-editor-add").addEventListener("click", () => {
  openPicker(exId => {
    editingPlan.items.push({ exId, sets: 3, reps: 10 });
    renderEditorItems();
  });
});

document.getElementById("btn-editor-save").addEventListener("click", () => {
  const name = document.getElementById("editor-name").value.trim();
  if (!name) { alert("Bitte gib dem Plan einen Namen."); return; }
  if (!editingPlan.items.length) { alert("Füge mindestens eine Übung hinzu."); return; }

  const planData = {
    id: editingPlan.id || uid(),
    name,
    items: editingPlan.items.map(it => [it.exId, it.sets, it.reps]),
  };
  const existing = state.plans.findIndex(p => p.id === planData.id);
  if (existing >= 0) state.plans[existing] = planData;
  else state.plans.unshift(planData);
  saveState();
  showView("plans");
});

document.getElementById("btn-editor-delete").addEventListener("click", () => {
  if (confirm("Diesen Plan wirklich löschen?")) {
    state.plans = state.plans.filter(p => p.id !== editingPlan.id);
    saveState();
    showView("plans");
  }
});

document.getElementById("btn-editor-back").addEventListener("click", () => showView("plans"));

// ---------- Übungs-Bibliothek ----------
let exerciseFilter = "Alle";

function renderExercises() {
  renderFilterChips("exercise-filters", exerciseFilter, f => {
    exerciseFilter = f;
    renderExercises();
  });
  const query = document.getElementById("exercise-search").value.trim().toLowerCase();
  const list = document.getElementById("exercise-list");
  list.innerHTML = "";

  filteredExercises(query, exerciseFilter).forEach(ex => {
    const isCustom = state.customExercises.some(c => c.id === ex.id);
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="card-row">
        <div>
          <h3>${esc(ex.name)}</h3>
          <div class="card-sub">${esc(ex.muscle)} · ${esc(ex.equipment)}${isCustom ? " · Eigene" : ""}</div>
        </div>
        ${isCustom ? '<button class="editor-remove" aria-label="Löschen">✕</button>' : ""}
      </div>`;
    if (isCustom) {
      card.querySelector(".editor-remove").addEventListener("click", () => {
        if (confirm(`„${ex.name}" löschen?`)) {
          state.customExercises = state.customExercises.filter(c => c.id !== ex.id);
          saveState();
          renderExercises();
        }
      });
    }
    list.appendChild(card);
  });

  if (!list.children.length) {
    list.innerHTML = `<p class="empty-hint">Keine Übungen gefunden.</p>`;
  }
}

function filteredExercises(query, muscle) {
  return allExercises().filter(ex =>
    (muscle === "Alle" || ex.muscle === muscle) &&
    (!query || ex.name.toLowerCase().includes(query))
  );
}

function renderFilterChips(containerId, active, onSelect) {
  const box = document.getElementById(containerId);
  box.innerHTML = "";
  ["Alle"].concat(MUSCLE_GROUPS).forEach(g => {
    const chip = document.createElement("button");
    chip.className = "chip" + (g === active ? " active" : "");
    chip.textContent = g;
    chip.addEventListener("click", () => onSelect(g));
    box.appendChild(chip);
  });
}

document.getElementById("exercise-search").addEventListener("input", renderExercises);

// Eigene Übung anlegen
document.getElementById("btn-new-exercise").addEventListener("click", () => {
  const muscleSelect = document.getElementById("ex-form-muscle");
  muscleSelect.innerHTML = MUSCLE_GROUPS.map(g => `<option>${g}</option>`).join("");
  document.getElementById("ex-form-name").value = "";
  document.getElementById("exercise-modal").classList.remove("hidden");
});

document.getElementById("btn-ex-form-save").addEventListener("click", () => {
  const name = document.getElementById("ex-form-name").value.trim();
  if (!name) { alert("Bitte gib einen Namen ein."); return; }
  state.customExercises.push({
    id: "custom-" + uid(),
    name,
    muscle: document.getElementById("ex-form-muscle").value,
    equipment: document.getElementById("ex-form-equipment").value,
  });
  saveState();
  document.getElementById("exercise-modal").classList.add("hidden");
  renderExercises();
});

document.getElementById("btn-ex-form-close").addEventListener("click", () => {
  document.getElementById("exercise-modal").classList.add("hidden");
});

// ---------- Übungs-Auswahl (Picker-Modal) ----------
let pickerCallback = null;
let pickerFilter = "Alle";

function openPicker(callback) {
  pickerCallback = callback;
  pickerFilter = "Alle";
  document.getElementById("picker-search").value = "";
  renderPicker();
  document.getElementById("picker-modal").classList.remove("hidden");
}

function renderPicker() {
  renderFilterChips("picker-filters", pickerFilter, f => {
    pickerFilter = f;
    renderPicker();
  });
  const query = document.getElementById("picker-search").value.trim().toLowerCase();
  const list = document.getElementById("picker-list");
  list.innerHTML = "";
  filteredExercises(query, pickerFilter).forEach(ex => {
    const item = document.createElement("div");
    item.className = "picker-item";
    item.innerHTML = `
      <div>
        <div class="p-name">${esc(ex.name)}</div>
        <div class="p-meta">${esc(ex.muscle)} · ${esc(ex.equipment)}</div>
      </div>
      <span class="p-add">+</span>`;
    item.addEventListener("click", () => {
      document.getElementById("picker-modal").classList.add("hidden");
      if (pickerCallback) pickerCallback(ex.id);
    });
    list.appendChild(item);
  });
}

document.getElementById("picker-search").addEventListener("input", renderPicker);
document.getElementById("btn-picker-close").addEventListener("click", () => {
  document.getElementById("picker-modal").classList.add("hidden");
});

// ---------- Fortschritt ----------
function renderProgress() {
  const total = state.history.length;
  const totalVolume = state.history.reduce((s, w) => s + workoutVolume(w), 0);
  const totalSets = state.history.reduce(
    (s, w) => s + w.entries.reduce((x, e) => x + e.sets.length, 0), 0);

  document.getElementById("progress-stats").innerHTML = `
    <div class="stat-tile"><div class="num">${total}</div><div class="lbl">Workouts</div></div>
    <div class="stat-tile"><div class="num">${totalSets}</div><div class="lbl">Sätze</div></div>
    <div class="stat-tile"><div class="num">${formatVolume(totalVolume)}</div><div class="lbl">kg gesamt</div></div>`;

  // Übungsauswahl: nur Übungen, die im Verlauf vorkommen
  const trainedIds = [...new Set(
    state.history.flatMap(w => w.entries.map(e => e.exId))
  )];
  const select = document.getElementById("progress-exercise-select");
  if (trainedIds.length) {
    const current = select.value;
    select.innerHTML = trainedIds
      .map(id => `<option value="${esc(id)}">${esc(exById(id).name)}</option>`)
      .join("");
    if (trainedIds.includes(current)) select.value = current;
    renderExerciseChart(select.value);
  } else {
    select.innerHTML = `<option>Noch keine Daten</option>`;
    document.getElementById("progress-chart-box").innerHTML =
      `<div class="chart-empty">Absolviere dein erstes Workout, um hier deinen Fortschritt zu sehen. 📈</div>`;
  }

  // Verlauf
  const historyBox = document.getElementById("progress-history");
  historyBox.innerHTML = "";
  if (!state.history.length) {
    historyBox.innerHTML = `<p class="empty-hint">Noch keine Workouts im Verlauf.</p>`;
  }
  state.history.forEach(w => historyBox.appendChild(historyCard(w, true)));
}

document.getElementById("progress-exercise-select").addEventListener("change", e => {
  renderExerciseChart(e.target.value);
});

function renderExerciseChart(exId) {
  // Bestleistung (höchstes Gewicht) je Workout, chronologisch
  const points = state.history
    .map(w => {
      const entry = w.entries.find(e => e.exId === exId);
      if (!entry) return null;
      const best = Math.max(...entry.sets.map(s => s.weight));
      return { date: new Date(w.date), weight: best };
    })
    .filter(Boolean)
    .reverse();

  const box = document.getElementById("progress-chart-box");
  if (points.length < 2) {
    const info = points.length === 1
      ? `Bisher 1 Einheit (${points[0].weight} kg) – ab der zweiten gibt's eine Kurve.`
      : "Keine Daten für diese Übung.";
    box.innerHTML = `<div class="chart-empty">${info}</div>`;
    return;
  }

  const W = 500, H = 220, PAD = 36;
  const weights = points.map(p => p.weight);
  const min = Math.min(...weights), max = Math.max(...weights);
  const range = max - min || 1;
  const x = i => PAD + (i / (points.length - 1)) * (W - PAD * 2);
  const y = v => H - PAD - ((v - min) / range) * (H - PAD * 2);

  const line = points.map((p, i) => `${x(i)},${y(p.weight)}`).join(" ");
  const dots = points.map((p, i) =>
    `<circle cx="${x(i)}" cy="${y(p.weight)}" r="4" fill="var(--accent)"/>
     <text x="${x(i)}" y="${y(p.weight) - 10}" text-anchor="middle" fill="var(--text)" font-size="11">${p.weight}</text>`
  ).join("");
  const labels = points.map((p, i) =>
    `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" fill="var(--text-dim)" font-size="10">
       ${p.date.getDate()}.${p.date.getMonth() + 1}.</text>`
  ).join("");

  box.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Fortschritts-Diagramm">
      <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
      ${dots}${labels}
    </svg>
    <div class="chart-empty" style="padding:6px 0 0">Bestes Gewicht pro Einheit (kg)</div>`;
}

// ---------- Verlauf-Karten ----------
function historyCard(workout, expandable = false) {
  const card = document.createElement("div");
  card.className = "card history-card" + (expandable ? " tappable" : "");
  const d = new Date(workout.date);
  const dateStr = d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });
  const totalSets = workout.entries.reduce((s, e) => s + e.sets.length, 0);

  card.innerHTML = `
    <div class="card-row">
      <div>
        <h3>${esc(workout.planName)}</h3>
        <div class="card-sub">${dateStr} · ${formatClock(workout.durationSec)} · ${totalSets} Sätze · ${formatVolume(workoutVolume(workout))} kg</div>
      </div>
      ${expandable ? '<span style="color:var(--text-dim)">▾</span>' : ""}
    </div>
    <div class="history-sets">
      ${workout.entries.map(e => `
        <div class="h-ex">
          <div class="h-name">${esc(exById(e.exId).name)}</div>
          <div class="h-detail">${e.sets.map(s => `${s.weight}×${s.reps}`).join(" · ")}</div>
        </div>`).join("")}
    </div>`;

  if (expandable) {
    card.addEventListener("click", () => card.classList.toggle("open"));
  }
  return card;
}

// ---------- Format-Helfer ----------
function workoutVolume(workout) {
  return workout.entries.reduce(
    (s, e) => s + e.sets.reduce((x, set) => x + set.weight * set.reps, 0), 0);
}

function formatVolume(kg) {
  return kg >= 10000 ? (kg / 1000).toFixed(1) + "t" : Math.round(kg).toLocaleString("de-DE");
}

function formatClock(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ---------- Service Worker & Start ----------
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

showView(state.activeWorkout ? "workout" : "home");
