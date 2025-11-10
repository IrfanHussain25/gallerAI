// ----- CONFIG -----
const API_BASE = "https://1togtvmgx6.execute-api.ap-south-1.amazonaws.com";
const S3_BUCKET = "gallerai-uploads-bucket";
const s3Url = (key) => `https://${S3_BUCKET}.s3.amazonaws.com/${key}`;

// Gemini setup (client-side)
const GEMINI_API_KEY = "AIzaSyBACRH0xEXscQOq42yUArxBor8sCjAmfU0"; // 🔐 replace as needed
const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

// ----- DOM -----
const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");
const clearBtn = document.getElementById("clearBtn");
const downloadBtn = document.getElementById("downloadBtn");
const deleteBtn = document.getElementById("deleteBtn");
const preview = document.getElementById("preview");
const resultsEl = document.getElementById("results");
const statusEl = document.getElementById("status");
const metaEl = document.getElementById("meta");
const chartEl = document.getElementById("labelsChart");
const historyEl = document.getElementById("history");
const summaryBox = document.getElementById("summary-box");
const summaryEl = document.getElementById("summary");

// ----- State -----
let selectedFile = null;
let currentObjectKey = null;
let currentItem = null;
let chartRef = null;
let generatedDescription = "";

// ----- Helpers -----
const setStatus = (msg, type = "") => {
  statusEl.className = `status ${type}`;
  statusEl.textContent = msg;
};

const showSummary = (text) => {
  if (!text) return;
  summaryEl.textContent = text;
  summaryBox.style.display = "block";
};

const clearSummary = () => {
  summaryEl.textContent = "";
  summaryBox.style.display = "none";
};

const resetUI = () => {
  selectedFile = null;
  currentObjectKey = null;
  currentItem = null;
  generatedDescription = "";
  fileInput.value = "";
  uploadBtn.disabled = true;
  downloadBtn.disabled = true;
  deleteBtn.disabled = true;
  preview.src = "";
  preview.style.display = "none";
  resultsEl.style.display = "none";
  metaEl.textContent = "";
  clearSummary();
  setStatus("");
  if (chartRef) { chartRef.destroy(); chartRef = null; }
  [...historyEl.querySelectorAll(".history-item.active")].forEach((el) => el.classList.remove("active"));
};

const validateFile = (file) => {
  if (!file) return "No file selected";
  const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  if (!allowed.includes(file.type)) return "Only PNG, JPG, WEBP or GIF files are allowed.";
  const maxMB = 8;
  if (file.size > maxMB * 1024 * 1024) return `File too large. Max ${maxMB} MB.`;
  return null;
};

// ----- Chart rendering -----
const renderChart = (labels) => {
  const names = labels.map((x) => x.Name || "Label");
  const confs = labels.map((x) => Math.round((x.Confidence || 0) * 10) / 10);
  if (chartRef) chartRef.destroy();
  chartRef = new Chart(chartEl.getContext("2d"), {
    type: "bar",
    data: {
      labels: names,
      datasets: [{ label: "Confidence (%)", data: confs, backgroundColor: "rgba(109,91,255,0.8)", borderColor: "rgba(109,91,255,1)", borderWidth: 1, borderRadius: 4, barThickness: 16 }]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.parsed.x}%` } } },
      scales: { x: { suggestedMin: 0, suggestedMax: 100, grid: { display: false }, ticks: { callback: (v) => `${v}%` } }, y: { ticks: { autoSkip: false }, grid: { display: false } } }
    }
  });
};

// ----- Gemini description -----
async function generateImageDescription(jsonData) {
  const prompt = `You are an AI visual assistant. Based on this JSON label data, describe the image briefly in 2-3 sentences focusing on main objects and scene context.\n\nJSON:\n${JSON.stringify(jsonData, null, 2)}`;
  try {
    const res = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gemini-2.5-flash", contents: [{ parts: [{ text: prompt }] }] })
    });
    const data = await res.json();
    const description = data?.candidates?.[0]?.content?.parts?.[0]?.text || "No description generated.";
    return description;
  } catch (err) {
    console.error("Gemini API error:", err);
    return "⚠️ Unable to generate description.";
  }
}

// ----- Render result item -----
const renderItem = (item, { highlightInHistory = true } = {}) => {
  currentItem = item;
  currentObjectKey = item.image_key || currentObjectKey;

  if (currentObjectKey) {
    preview.src = s3Url(currentObjectKey);
    preview.style.display = "block";
  }

  downloadBtn.disabled = false;
  deleteBtn.disabled = false;

  const ts = item.processed_at || "";
  const key = item.image_key || currentObjectKey || "";
  metaEl.textContent = `Processed: ${ts} · Key: ${key}`;

  // Chart
  let labels = [];
  try { labels = JSON.parse(item.labels_json || "[]"); } catch { labels = []; }
  labels.sort((a, b) => (b.Confidence || 0) - (a.Confidence || 0));
  renderChart(labels.slice(0, 10));

  // Summary (from DB if present)
  clearSummary();
  if (item.ai_summary) {
    generatedDescription = item.ai_summary;
    showSummary(generatedDescription);
  }

  resultsEl.style.display = "block";

  if (highlightInHistory && key) {
    [...historyEl.querySelectorAll(".history-item")].forEach((li) => {
      if (li.dataset.key === key) li.classList.add("active");
      else li.classList.remove("active");
    });
  }
};

// ----- File selection -----
fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  const err = validateFile(file);
  if (err) { resetUI(); setStatus(`❌ ${err}`, "err"); return; }
  selectedFile = file;
  preview.src = URL.createObjectURL(file);
  preview.style.display = "block";
  uploadBtn.disabled = false;
  setStatus("");
});

// Clear
clearBtn.addEventListener("click", () => resetUI());

// Download JSON (with summary)
downloadBtn.addEventListener("click", () => {
  if (!currentItem) return;
  const labelsData = JSON.parse(currentItem.labels_json || "[]");
  const fullData = {
    image_key: currentItem.image_key,
    processed_at: currentItem.processed_at,
    labels: labelsData,
    ai_summary: generatedDescription || currentItem.ai_summary || "N/A"
  };
  const blob = new Blob([JSON.stringify(fullData, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const fname = (currentItem.image_key || "prediction").split("/").pop() + ".json";
  a.download = fname;
  a.click();
  URL.revokeObjectURL(a.href);
});

// Delete
deleteBtn.addEventListener("click", async () => {
  if (!currentItem || !currentItem.image_key || !currentItem.processed_at) {
    setStatus("❌ Missing delete keys", "err"); return;
  }
  const ok = confirm("Are you sure you want to delete this image and its prediction?");
  if (!ok) return;

  setStatus("🗑️ Deleting...", "warn");
  try {
    const url = `${API_BASE}/image?image_key=${encodeURIComponent(currentItem.image_key)}&processed_at=${encodeURIComponent(currentItem.processed_at)}`;
    const res = await fetch(url, { method: "DELETE" });
    const out = await res.json().catch(() => ({}));
    const isSuccess = res.ok && (out.deleted === true || out.message?.toLowerCase().includes("deleted"));
    if (!isSuccess) throw new Error(`Delete failed (${res.status}): ${JSON.stringify(out)}`);
    setStatus("✅ Deleted successfully", "ok");
    resetUI();
    await loadHistory();
  } catch (e) {
    console.error(e);
    setStatus(`❌ ${e.message}`, "err");
  }
});

// ----- Upload & Poll -----
uploadBtn.addEventListener("click", async () => {
  if (!selectedFile) return;
  uploadBtn.disabled = true;
  setStatus("🔑 Requesting upload URL...", "warn");
  try {
    const urlResp = await fetch(`${API_BASE}/upload-url?filename=${encodeURIComponent(selectedFile.name)}&contentType=${selectedFile.type}`);
    if (!urlResp.ok) throw new Error(`upload-url failed: ${urlResp.status}`);
    const { uploadUrl, objectKey } = await urlResp.json();
    currentObjectKey = objectKey;

    setStatus("⬆️ Uploading to S3...", "warn");
    const putRes = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": selectedFile.type }, body: selectedFile });
    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => "(no body)");
      throw new Error(`S3 PUT ${putRes.status}: ${errText}`);
    }

    setStatus("🧠 Processing with Rekognition...", "warn");
    pollForResult();
  } catch (e) {
    console.error(e);
    setStatus(`❌ ${e.message}`, "err");
    uploadBtn.disabled = false;
  }
});

// Polling for results + Gemini + store summary back to DB
async function pollForResult() {
  let attempts = 0;
  const maxAttempts = 20;
  const timer = setInterval(async () => {
    attempts++;
    setStatus(`⏳ Waiting for Rekognition... (${attempts}/${maxAttempts})`, "warn");
    try {
      const res = await fetch(`${API_BASE}/results?key=${encodeURIComponent(currentObjectKey)}`);
      if (!res.ok) throw new Error(`results ${res.status}`);
      const item = await res.json();

      if (item && item.labels_json) {
        clearInterval(timer);
        renderItem(item);
        setStatus("✅ Labels ready", "ok");
        uploadBtn.disabled = false;
        await loadHistory();

        // ---- Gemini Description + store via PATCH /summary ----
        try {
          const labelsData = JSON.parse(item.labels_json);
          setStatus("🧠 Generating summary...", "warn");
          generatedDescription = await generateImageDescription(labelsData);
          showSummary(generatedDescription);

          // Persist summary in DynamoDB
          await fetch(`${API_BASE}/summary`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              image_key: item.image_key,
              processed_at: item.processed_at,
              ai_summary: generatedDescription
            })
          }).catch((e) => console.warn("PATCH /summary failed:", e));

          // Update local item so download & UI have it
          currentItem = { ...item, ai_summary: generatedDescription };
          setStatus("✅ Summary saved", "ok");
          await loadHistory();
        } catch (err) {
          console.error("Description generation/store failed:", err);
          setStatus("⚠️ Labels ready, summary unavailable.", "warn");
        }
        return;
      }
    } catch (e) {
      console.error("Poll error:", e);
      // keep polling
    }

    if (attempts >= maxAttempts) {
      clearInterval(timer);
      setStatus("❌ Timed out. Please try again.", "err");
      uploadBtn.disabled = false;
    }
  }, 2000);
}

// ----- History -----
async function loadHistory() {
  historyEl.innerHTML = "";
  try {
    const res = await fetch(`${API_BASE}/history`);
    if (!res.ok) throw new Error(`history ${res.status}`);
    const list = await res.json();

    list.forEach((item) => {
      const li = document.createElement("li");
      li.className = "history-item";
      li.dataset.key = item.image_key || "";
      li.dataset.ts = item.processed_at || "";

      const fname = (item.image_key || "").split("/").pop() || "(no name)";
      const when = item.processed_at || "";

      const img = document.createElement("img");
      img.className = "thumb";
      if (item.image_key) img.src = s3Url(item.image_key);
      img.alt = fname;
      img.onerror = () => {
        img.src = `data:image/svg+xml,${encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"><rect width="100%" height="100%" fill="#f3f4f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="10" fill="#9ca3af">no img</text></svg>'
        )}`;
      };

      const textBox = document.createElement("div");
      textBox.className = "history-text";
      textBox.innerHTML = `<span class="history-file">${fname}</span><span class="history-ts">${when}</span>`;

      li.appendChild(img);
      li.appendChild(textBox);

      li.addEventListener("click", () => {
        [...historyEl.querySelectorAll(".history-item")].forEach((x) => x.classList.remove("active"));
        li.classList.add("active");
        // Ensure summary shows from DB when navigating history
        renderItem(item, { highlightInHistory: false });
        setStatus("📄 Loaded from history", "ok");
      });

      historyEl.appendChild(li);
    });

    if (currentObjectKey) {
      const activeLi = historyEl.querySelector(`.history-item[data-key="${currentObjectKey}"]`);
      if (activeLi) activeLi.classList.add("active");
    }
  } catch (e) {
    console.error(e);
  }
}

// Initial load
loadHistory();
