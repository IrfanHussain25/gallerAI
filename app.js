// const API_BASE = "https://1togtvmgx6.execute-api.ap-south-1.amazonaws.com";

// const fileInput = document.getElementById("fileInput");
// const uploadBtn = document.getElementById("uploadBtn");
// const preview = document.getElementById("preview");
// const resultsBox = document.getElementById("results");
// const labelsBox = document.getElementById("labels");
// const statusBox = document.getElementById("status");

// let selectedFile = null;

// fileInput.addEventListener("change", (e) => {
//   selectedFile = e.target.files[0];
//   uploadBtn.disabled = !selectedFile;

//   if (selectedFile) {
//     preview.src = URL.createObjectURL(selectedFile);
//     preview.style.display = "block";
//   }
// });

// uploadBtn.addEventListener("click", async () => {
//   if (!selectedFile) return;

//   uploadBtn.disabled = true;
//   uploadBtn.textContent = "Uploading...";

//   const getUrlRes = await fetch(
//     `${API_BASE}/upload-url?filename=${encodeURIComponent(selectedFile.name)}&contentType=${selectedFile.type}`
//   );

//   const { uploadUrl, objectKey } = await getUrlRes.json();
//   console.log("✅ Presigned URL received:", uploadUrl);

//   const putRes = await fetch(uploadUrl, {
//     method: "PUT",
//     headers: { "Content-Type": selectedFile.type },
//     body: selectedFile
//   });

//   console.log("UPLOAD STATUS:", putRes.status, putRes.statusText);

//   if (!putRes.ok) {
//     const errorText = await putRes.text();
//     console.error("UPLOAD ERROR:", errorText);
//     statusBox.textContent = `❌ Upload failed: ${putRes.status}`;
//     uploadBtn.disabled = false;
//     return;
//   }

//   statusBox.textContent = "✅ Uploaded! Processing...";
//   uploadBtn.textContent = "Processing...";

//   setTimeout(fetchResults, 2500);
// });

// async function fetchResults() {
//   const res = await fetch(`${API_BASE}/results`);
//   const items = await res.json();
//   console.log("✅ Results received:", items);

//   if (!Array.isArray(items) || items.length === 0) {
//     statusBox.textContent = "⚠️ No results found yet...";
//     return;
//   }

//   const latest = items[0];
//   const labels = JSON.parse(latest.labels_json);

//   labelsBox.textContent = JSON.stringify(labels, null, 2);
//   resultsBox.style.display = "block";

//   uploadBtn.textContent = "Upload & Process";
//   uploadBtn.disabled = false;
//   statusBox.textContent = "✅ Done!";
// }




// const API_BASE = "https://1togtvmgx6.execute-api.ap-south-1.amazonaws.com";

// const fileInput = document.getElementById("fileInput");
// const uploadBtn = document.getElementById("uploadBtn");
// const preview = document.getElementById("preview");
// const resultsBox = document.getElementById("results");
// const labelsBox = document.getElementById("labels");
// const statusBox = document.getElementById("status");

// let selectedFile = null;
// let currentObjectKey = null;

// fileInput.addEventListener("change", (e) => {
//   selectedFile = e.target.files[0];
//   uploadBtn.disabled = !selectedFile;

//   if (selectedFile) {
//     preview.src = URL.createObjectURL(selectedFile);
//     preview.style.display = "block";
//     resultsBox.style.display = "none";
//     statusBox.textContent = "";
//   }
// });

// uploadBtn.addEventListener("click", async () => {
//   if (!selectedFile) return;

//   uploadBtn.disabled = true;
//   uploadBtn.textContent = "Requesting upload URL...";

//   const getUrlRes = await fetch(
//     `${API_BASE}/upload-url?filename=${encodeURIComponent(selectedFile.name)}&contentType=${selectedFile.type}`
//   );

//   const { uploadUrl, objectKey } = await getUrlRes.json();
//   currentObjectKey = objectKey;
//   console.log("✅ Presigned URL received:", uploadUrl);

//   uploadBtn.textContent = "Uploading to S3...";

//   const putRes = await fetch(uploadUrl, {
//     method: "PUT",
//     headers: { "Content-Type": selectedFile.type },
//     body: selectedFile
//   });

//   if (!putRes.ok) {
//     const errorText = await putRes.text();
//     console.error("❌ Upload error:", errorText);
//     statusBox.textContent = `❌ Upload failed (${putRes.status})`;
//     uploadBtn.disabled = false;
//     return;
//   }

//   statusBox.textContent = "⏳ Processing image with Rekognition...";
//   uploadBtn.textContent = "Processing...";

//   pollForResult();
// });

// async function pollForResult() {
//   let attempts = 0;
//   const maxAttempts = 15; // 30 sec

//   const interval = setInterval(async () => {
//     attempts++;

//     const res = await fetch(
//       `${API_BASE}/results?key=${encodeURIComponent(currentObjectKey)}`
//     );

//     const item = await res.json();
//     console.log("🔍 Poll response:", item);

//     if (item && item.labels_json) {
//       clearInterval(interval);

//       labelsBox.textContent = JSON.stringify(
//         JSON.parse(item.labels_json),
//         null,
//         2
//       );

//       resultsBox.style.display = "block";
//       statusBox.textContent = "✅ Done!";
//       uploadBtn.textContent = "Upload & Process";
//       uploadBtn.disabled = false;
//       return;
//     }

//     statusBox.textContent = `⏳ Waiting for Rekognition... (${attempts}/${maxAttempts})`;

//     if (attempts >= maxAttempts) {
//       clearInterval(interval);
//       statusBox.textContent = "❌ Timed out. Try again.";
//       uploadBtn.textContent = "Upload & Process";
//       uploadBtn.disabled = false;
//     }
//   }, 2000);
// }











// ----- CONFIG -----
const API_BASE = "https://1togtvmgx6.execute-api.ap-south-1.amazonaws.com";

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

// ----- State -----
let selectedFile = null;
let currentObjectKey = null;  // key of the image currently being processed/viewed
let currentItem = null;       // full DynamoDB item currently shown
let chartRef = null;

// ----- Helpers -----
const setStatus = (msg, type = "") => {
  statusEl.className = `status ${type}`;
  statusEl.textContent = msg;
};

const resetUI = () => {
  selectedFile = null;
  currentObjectKey = null;
  currentItem = null;
  fileInput.value = "";
  uploadBtn.disabled = true;
  downloadBtn.disabled = true;
  deleteBtn.disabled = true;
  preview.src = "";
  preview.style.display = "none";
  resultsEl.style.display = "none";
  metaEl.textContent = "";
  setStatus("");
  if (chartRef) { chartRef.destroy(); chartRef = null; }
};

const validateFile = (file) => {
  if (!file) return "No file selected";
  const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  if (!allowed.includes(file.type)) return "Only PNG, JPG, WEBP or GIF files are allowed.";
  const maxMB = 8;
  if (file.size > maxMB * 1024 * 1024) return `File too large. Max ${maxMB} MB.`;
  return null;
};

const renderChart = (labels) => {
  const names = labels.map(x => x.Name || "Label");
  const confs = labels.map(x => Math.round((x.Confidence || 0) * 10) / 10);
  if (chartRef) chartRef.destroy();
  chartRef = new Chart(chartEl.getContext("2d"), {
    type: "bar",
    data: { labels: names, datasets: [{ label: "Confidence (%)", data: confs }] },
    options: {
      indexAxis: "y",
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ` ${ctx.parsed.x}%` } }
      },
      scales: { x: { suggestedMin: 0, suggestedMax: 100, ticks: { callback: v => `${v}%` } }, y: { ticks: { autoSkip: false } } }
    }
  });
};

const renderItem = (item) => {
  currentItem = item;
  currentObjectKey = item.image_key || currentObjectKey;

  // enable actions for a loaded item
  downloadBtn.disabled = false;
  deleteBtn.disabled = false;

  const ts = item.processed_at || "";
  const key = item.image_key || currentObjectKey || "";
  metaEl.textContent = `Processed: ${ts} · Key: ${key}`;

  let labels = [];
  try { labels = JSON.parse(item.labels_json || "[]"); } catch { labels = []; }
  labels.sort((a, b) => (b.Confidence || 0) - (a.Confidence || 0));

  renderChart(labels.slice(0, 10));
  resultsEl.style.display = "block";
};

// ----- File selection -----
fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  const err = validateFile(file);
  if (err) {
    resetUI();
    setStatus(`❌ ${err}`, "err");
    return;
  }
  selectedFile = file;
  preview.src = URL.createObjectURL(file);
  preview.style.display = "block";
  uploadBtn.disabled = false;
  setStatus("");
});

// Clear
clearBtn.addEventListener("click", () => resetUI());

// Download JSON for current item
downloadBtn.addEventListener("click", () => {
  if (!currentItem) return;
  const blob = new Blob([JSON.stringify(currentItem, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const fname = (currentItem.image_key || "prediction").split("/").pop();
  a.download = `${fname}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

// Delete current item (+ confirm)
deleteBtn.addEventListener("click", async () => {
  if (!currentItem || !currentItem.image_key) return;
  const ok = confirm("Are you sure you want to delete this image and its prediction?");
  if (!ok) return;

  setStatus("🗑️ Deleting...", "warn");
  try {
    const res = await fetch(`${API_BASE}/image?key=${encodeURIComponent(currentItem.image_key)}`, {
      method: "DELETE"
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out.deleted) throw new Error(`Delete failed (${res.status})`);

    setStatus("✅ Deleted", "ok");
    resetUI();
    await loadHistory();
  } catch (e) {
    console.error(e);
    setStatus(`❌ ${e.message}`, "err");
  }
});

// ----- Upload + Poll -----
uploadBtn.addEventListener("click", async () => {
  if (!selectedFile) return;

  uploadBtn.disabled = true;
  setStatus("🔑 Requesting upload URL...", "warn");
  try {
    // 1) Get presigned URL
    const urlResp = await fetch(
      `${API_BASE}/upload-url?filename=${encodeURIComponent(selectedFile.name)}&contentType=${selectedFile.type}`
    );
    if (!urlResp.ok) throw new Error(`upload-url failed: ${urlResp.status}`);
    const { uploadUrl, objectKey } = await urlResp.json();
    currentObjectKey = objectKey;

    setStatus("⬆️ Uploading to S3...", "warn");

    // 2) PUT to S3
    const putRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": selectedFile.type },
      body: selectedFile
    });
    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => "(no body)");
      throw new Error(`S3 PUT ${putRes.status}: ${errText}`);
    }

    setStatus("🧠 Processing with Rekognition...", "warn");

    // 3) Poll for this object's results
    pollForResult();
  } catch (e) {
    console.error(e);
    setStatus(`❌ ${e.message}`, "err");
    uploadBtn.disabled = false;
  }
});

async function pollForResult() {
  let attempts = 0;
  const maxAttempts = 20; // 40s total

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
        setStatus("✅ Done!", "ok");
        uploadBtn.disabled = false;
        await loadHistory(); // refresh history
        return;
      }
    } catch (e) {
      console.error("Poll error:", e);
      // continue polling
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
    const list = await res.json(); // array (newest first)
    list.forEach(item => {
      const li = document.createElement("li");
      li.className = "history-item";
      const fname = (item.image_key || "").split("/").pop();
      li.innerHTML = `
        <span class="history-file">${fname || "(no name)"}</span>
        <span class="history-ts">${item.processed_at || ""}</span>
      `;
      li.addEventListener("click", () => {
        currentObjectKey = item.image_key;
        renderItem(item);
        setStatus("📄 Loaded from history", "ok");
      });
      historyEl.appendChild(li);
    });
  } catch (e) {
    console.error(e);
    // not fatal for main flow
  }
}

// Initial history load
loadHistory();
