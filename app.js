import { QUESTIONS } from "./questions.js";

const root = document.getElementById("root");
const restartBtn = document.getElementById("restartBtn");

const SCALE = [
  { value: 1, label: "No Way", emoji: "😠" },
  { value: 2, label: "Nope", emoji: "🙁" },
  { value: 3, label: "Meh", emoji: "😐" },
  { value: 4, label: "Yeah", emoji: "🙂" },
  { value: 5, label: "Love it!", emoji: "🤩" },
];

const TAGS = {
  H: { name: "Healthcare", examples: ["MBBS", "Nursing (GNM/BSc)", "Pharmacy (D/B Pharm)", "Paramedical"] },
  T: { name: "Technology", examples: ["BCA", "BTech/Engineering", "Data/AI", "Cybersecurity"] },
  B: { name: "Business", examples: ["BBA", "MBA", "Marketing", "Finance"] },
  C: { name: "Creative", examples: ["Graphic/UI Design", "Animation/VFX", "Media/Content", "Fashion"] },
  G: { name: "Government/Law", examples: ["LLB", "UPSC/MPSC", "SSC/Bank", "Administration"] },
  P: { name: "People/Teaching", examples: ["Teaching", "HR", "Counseling", "Training/Coaching"] },
};

const STORAGE_KEY = "career_quiz_v2";

// Helper to shuffle array
function shuffle(array) {
  let currentIndex = array.length, randomIndex;
  // While there remain elements to shuffle.
  while (currentIndex != 0) {
    // Pick a remaining element.
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    // And swap it with the current element.
    [array[currentIndex], array[randomIndex]] = [
      array[randomIndex], array[currentIndex]];
  }
  return array;
}

let state = loadState() ?? {
  step: 0,
  answers: {}, // { [questionId]: 1..5 }
  finished: false,
  started: false,
  questionIds: [], // Added to track which questions selected
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

restartBtn.addEventListener("click", () => {
  if (confirm("Are you sure you want to restart?")) {
    state = { step: 0, answers: {}, finished: false, started: false, questionIds: [] };
    saveState();
    render();
  }
});

function scoreAll() {
  const totals = { H: 0, T: 0, B: 0, C: 0, G: 0, P: 0 };
  const counts = { H: 0, T: 0, B: 0, C: 0, G: 0, P: 0 };

  // Only score answered questions that are in the current set
  const currentQIds = state.questionIds.length > 0
    ? state.questionIds
    : QUESTIONS.map(q => q.id); // Fallback for legacy state/full set

  for (const id of currentQIds) {
    const q = QUESTIONS.find(x => x.id === id);
    if (!q) continue;

    const v = state.answers[q.id];
    if (typeof v === "number") {
      totals[q.tag] += v;
      counts[q.tag] += 1;
    }
  }

  // compute normalized average (1..5) for fairness
  const avg = {};
  for (const k of Object.keys(totals)) {
    avg[k] = counts[k] ? totals[k] / counts[k] : 0;
  }

  const ranked = Object.keys(avg)
    .map((k) => ({ tag: k, avg: avg[k] }))
    .sort((a, b) => b.avg - a.avg);

  return { totals, counts, avg, ranked };
}

function renderStart() {
  const total = QUESTIONS.length;
  root.innerHTML = `
    <div class="row spread">
      <span class="pill">Database: <b>${total} Questions</b></span>
      <span class="pill">Scale: <b>1–5</b></span>
    </div>

    <div class="hr"></div>

    <h2 style="margin:0 0 8px 0;">Configure Your Quiz</h2>
    <p class="muted" style="margin:0 0 20px 0;">
      Select how many questions you want to answer. A longer test gives more accurate results.
    </p>

    <div style="margin-bottom:24px;">
      <label style="display:block; margin-bottom:8px; font-weight:bold;">Number of Questions:</label>
      <div class="row">
        <button class="choice q-select selected" data-n="20">
          <b>20</b>
          <small>Express</small>
        </button>
        <button class="choice q-select" data-n="60">
          <b>60</b>
          <small>Standard</small>
        </button>
        <button class="choice q-select" data-n="108">
          <b>108</b>
          <small>Deep Dive</small>
        </button>
      </div>
      <input type="hidden" id="selectedCount" value="20">
    </div>

    <div class="hr"></div>

    <div class="row">
      <button id="startBtn" class="btn btn-primary" style="padding:12px 24px; font-size:16px;">Start Quiz</button>
    </div>
  `;

  // Selection Logic
  const options = root.querySelectorAll(".q-select");
  options.forEach(btn => {
    btn.onclick = () => {
      options.forEach(b => b.classList.remove("selected"));
      btn.classList.add("selected");
      document.getElementById("selectedCount").value = btn.dataset.n;
    }
  });

  document.getElementById("startBtn").onclick = () => {
    const count = parseInt(document.getElementById("selectedCount").value);

    // Prepare questions
    let selectedIds = [];
    if (count >= 108) {
      selectedIds = QUESTIONS.map(q => q.id);
    } else {
      // Shuffle and pick N
      const allIds = QUESTIONS.map(q => q.id);
      selectedIds = shuffle(allIds).slice(0, count);
    }

    state = {
      step: 0,
      answers: {},
      finished: false,
      started: true,
      questionIds: selectedIds
    };
    saveState();
    render();
  };
}

function renderQuestion() {
  // Use stored IDs
  const currentQIds = state.questionIds;
  const total = currentQIds.length;

  // Safety check if state is corrupted or empty
  if (total === 0) {
    state.started = false;
    render();
    return;
  }

  const qId = currentQIds[state.step];
  const q = QUESTIONS.find(x => x.id === qId);

  // If question not found (shouldn't happen), skip
  if (!q) {
    root.innerHTML = `<div class="card">Error: Question ID ${qId} not found. <button onclick="location.reload()">Reset</button></div>`;
    return;
  }

  const answeredCount = Object.keys(state.answers).length;
  const progressPct = Math.round(((answeredCount) / total) * 100);

  const selected = state.answers[q.id];

  root.innerHTML = `
    <div class="row spread">
      <span class="pill">Question: <b>${state.step + 1}/${total}</b></span>
      <span class="pill">Progress: <b>${progressPct}%</b></span>
    </div>

    <div style="margin:10px 0 0 0;" class="progress">
      <div style="width:${progressPct}%;"></div>
    </div>

    <div class="hr"></div>

    <div class="pill" style="margin-bottom:10px;">
      Category: <b>${TAGS[q.tag].name}</b>
    </div>

    <div class="q">${q.text}</div>

    <div class="scale" id="scale">
      ${SCALE.map(s => `
        <div class="choice ${selected === s.value ? "selected" : ""}" data-v="${s.value}">
          <div class="emoji">${s.emoji}</div>
          <small>${s.label}</small>
        </div>
      `).join("")}
    </div>

    <div class="hr"></div>

    <div class="row spread">
      <button id="backBtn" class="btn" ${state.step === 0 ? "disabled" : ""}>Back</button>
      <div class="row">
        <!-- <button id="skipBtn" class="btn btn-ghost">Skip</button> -->
        <button id="nextBtn" class="btn btn-primary" ${selected ? "" : "disabled"}>${state.step === total - 1 ? "Finish" : "Next"}</button>
      </div>
    </div>
  `;

  document.getElementById("scale").onclick = (e) => {
    const el = e.target.closest(".choice");
    if (!el) return;
    const v = Number(el.dataset.v);
    state.answers[q.id] = v;
    saveState();
    renderQuestion();
  };

  document.getElementById("backBtn").onclick = () => {
    state.step -= 1;
    saveState();
    render();
  };

  /*
  document.getElementById("skipBtn").onclick = () => {
    if (state.step < total - 1) state.step += 1;
    saveState();
    render();
  };
  */

  document.getElementById("nextBtn").onclick = () => {
    if (state.step === total - 1) {
      state.finished = true;
    } else {
      state.step += 1;
    }
    saveState();
    render();
  };
}

function renderResult() {
  const { ranked, avg, counts } = scoreAll();
  const top3 = ranked.slice(0, 3);

  const percent = (x) => Math.round((x / 5) * 100); // avg 1..5 => %
  const currentTotal = state.questionIds.length;

  root.innerHTML = `
    <div class="row spread">
      <span class="pill">Test Complete</span>
      <span class="pill">Top Match: <b>${TAGS[top3[0].tag].name}</b></span>
    </div>

    <div class="hr"></div>

    <h2 style="margin:0 0 10px 0;">Your Interest Profile</h2>

    <div class="grid2">
      ${top3.map((r, idx) => `
        <div class="resultBox">
          <h3>#${idx + 1} ${TAGS[r.tag].name} — ${percent(r.avg)}%</h3>
          <div class="muted">Based on average score</div>
          <div class="hr"></div>
          <div><b>Recommended courses:</b></div>
          <ul>
            ${TAGS[r.tag].examples.map(x => `<li>${x}</li>`).join("")}
          </ul>
        </div>
      `).join("")}
    </div>

    <div class="hr"></div>

    <div class="resultBox">
      <h3 style="margin:0 0 8px 0;">Full Breakdown</h3>
      <div class="row" style="gap:8px;">
        ${Object.keys(TAGS).map(t => `
          <span class="pill" title="${counts[t]} questions answered">${t}: <b>${percent(avg[t] || 0)}%</b></span>
        `).join("")}
      </div>
    </div>

    <div class="hr"></div>

    <div class="row">
      <button id="restart2Btn" class="btn btn-primary" style="width:100%">Take Another Quiz</button>
    </div>
  `;

  document.getElementById("restart2Btn").onclick = () => {
    state = { step: 0, answers: {}, finished: false, started: false, questionIds: [] };
    saveState();
    render();
  };
}

function render() {
  if (!state || QUESTIONS.length === 0) {
    root.innerHTML = `<div class="muted">No questions found.</div>`;
    return;
  }

  if (state.finished) {
    renderResult();
    return;
  }

  if (!state.started) {
    renderStart();
    return;
  }

  // bounds safety
  if (state.step < 0) state.step = 0;
  if (state.step >= state.questionIds.length) state.step = state.questionIds.length - 1;

  renderQuestion();
}

render();
