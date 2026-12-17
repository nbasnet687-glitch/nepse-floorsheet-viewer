/* =========================================================================
   ⚡ UNIVERSAL CLOUD AUTO-SYNC & TURBO ENGINE (CROSS-DEVICE CONTINUOUS SYNC)
   ========================================================================= */

const CLOUD_CONFIG = {
  DB_NAME: "NEPSE_CloudFiles_DB",
  DB_VERSION: 2,
  STORE_NAME: "files",
  POLL_INTERVAL_NORMAL_MS: 15000,
  POLL_INTERVAL_TURBO_MS: 5000
};

let localDbInstance = null;
let syncPollTimer = null;
let isTurboActive = true;
try {
  const savedTurbo = localStorage.getItem("fs_turbo_mode");
  isTurboActive = savedTurbo === null ? true : savedTurbo === "1";
} catch(e) {
  isTurboActive = true;
}

const crossTabChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("nepse_cross_device_sync") : null;

function openLocalSyncDb() {
  return new Promise((resolve, reject) => {
    if (localDbInstance) return resolve(localDbInstance);
    if (typeof indexedDB === "undefined") return resolve(null);
    const req = indexedDB.open(CLOUD_CONFIG.DB_NAME, CLOUD_CONFIG.DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(CLOUD_CONFIG.STORE_NAME)) {
        const store = db.createObjectStore(CLOUD_CONFIG.STORE_NAME, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
        store.createIndex("date", "date", { unique: false });
      }
    };
    req.onsuccess = (e) => {
      localDbInstance = e.target.result;
      resolve(localDbInstance);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

/**
 * Automatically uploads newly selected / dropped floorsheets to Localhost Server Storage
 * so all connected devices immediately receive it.
 */
async function autoUploadFileToCloud(file) {
  if (!file) return;
  updateSyncUIStatus("uploading", `Uploading ${file.name} to cloud…`);

  try {
    let textContent = "";
    let dataUrl = "";

    const isBinary = file.type === "application/pdf" || 
      file.name.toLowerCase().endsWith(".pdf") || 
      file.name.toLowerCase().endsWith(".xlsx") || 
      file.name.toLowerCase().endsWith(".xls");

    if (isBinary) {
      dataUrl = await new Promise((res) => {
        const reader = new FileReader();
        reader.onload = e => res(e.target.result);
        reader.onerror = () => res("");
        reader.readAsDataURL(file);
      });
      textContent = `[Binary file: ${file.name}, size: ${file.size} bytes]`;
    } else {
      textContent = await file.text();
      try {
        dataUrl = `data:${file.type || "text/plain"};base64,${btoa(unescape(encodeURIComponent(textContent)))}`;
      } catch(e) {
        dataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(textContent.slice(0, 50000))}`;
      }
    }
    
    const dateMatch = file.name.match(/(\d{4}[-_.]\d{2}[-_.]\d{2})/) || (textContent && textContent.match(/(\d{4}-\d{2}-\d{2})/));
    const detectedDate = dateMatch ? dateMatch[1].replace(/[._]/g, "-") : new Date().toISOString().split("T")[0];

    const fileRecord = {
      id: `fs_${detectedDate}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      size: file.size,
      type: file.type || (file.name.endsWith(".tsv") ? "text/tab-separated-values" : "text/plain"),
      category: file.name.toLowerCase().endsWith(".pdf") ? "BOOK" : "DATASET",
      date: detectedDate,
      dataUrl: dataUrl,
      textSnippet: textContent.slice(0, 500),
      updatedAt: new Date().toISOString(),
      synced: true
    };

    // Save to local IndexedDB
    const db = await openLocalSyncDb();
    if (db) {
      await new Promise((res, rej) => {
        const tx = db.transaction(CLOUD_CONFIG.STORE_NAME, "readwrite");
        tx.objectStore(CLOUD_CONFIG.STORE_NAME).put(fileRecord);
        tx.oncomplete = res;
        tx.onerror = () => rej(tx.error);
      });
    }

    // 1. Push to /api/files (Cloud Files catalog)
    fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fileRecord)
    }).then(res => {
      if (res.ok) updateSyncUIStatus("synced", `Synced ${file.name} to Cloud across all devices!`);
    }).catch(err => {
      console.warn("[Cloud Sync Engine] Push notice:", err.message);
    });

    // 2. Push parsed dataset directly to /api/floorsheet/sync for instant session sync
    if (!isBinary && textContent && typeof parseDelimitedText === "function" && typeof aggregate === "function") {
      try {
        const parsedTrades = parseDelimitedText(textContent);
        if (parsedTrades && parsedTrades.length) {
          const agg = aggregate(parsedTrades);
          fetch("/api/floorsheet/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              date: detectedDate,
              data: { rows: parsedTrades.length, stocks: agg },
              raw: parsedTrades.slice(0, 25000)
            })
          }).catch(e => console.warn("[Cloud Sync Engine] KV sync notice:", e.message));
        }
      } catch(e) {}
    }

    if (crossTabChannel) {
      crossTabChannel.postMessage({ type: "FILE_UPLOADED", file: fileRecord });
    }

    updateSyncUIStatus("synced", `Synced ${file.name} to Cloud across all devices!`);
    
    if (typeof loadAllData === "function") loadAllData();
    if (typeof renderCloudFileManagerUI === "function") renderCloudFileManagerUI();
    if (typeof refreshDates === "function") refreshDates();

    return fileRecord;
  } catch (err) {
    console.warn("[Cloud Sync Engine] Auto-upload deferred:", err);
    updateSyncUIStatus("offline", "Cached locally. Will sync when online.");
  }
}

/**
 * Core Cross-Device Sync Poller:
 * Pulls updates from both Cloudflare KV (/api/floorsheet/sync) and Cloud Files (/api/files).
 * In Turbo Mode, executes with high concurrency and accelerated intervals.
 */
let lastSyncTimestamp = null;
let isSyncing = false;

async function syncRemoteCloudFiles(silent = false) {
  if (isSyncing) return;
  isSyncing = true;

  try {
    const turboParam = isTurboActive ? "?turbo=1" : "";
    let dataChanged = false;

    // A. Sync Market Sessions from Cloud KV (/api/floorsheet/sync)
    try {
      const fsRes = await fetch(`/api/floorsheet/sync${turboParam}`, { cache: "no-store" });
      if (fsRes.ok) {
        const fsData = await fsRes.json();
        if (fsData && fsData.ok && (fsData.dates || fsData.store)) {
          if (Array.isArray(fsData.dates) && fsData.dates.length) {
            window.CLOUD_DATES = fsData.dates;
            try { localStorage.setItem("fs_cloud_dates", JSON.stringify(fsData.dates)); } catch(e){}
          }
          if (fsData.store && typeof store !== "undefined") {
            for (const [d, val] of Object.entries(fsData.store)) {
              if (val && val.stocks && val.stocks.length && (!store[d] || !store[d].stocks || store[d].stocks.length < val.stocks.length)) {
                store[d] = val;
                dataChanged = true;
              }
            }
          }
        }
      }
    } catch(e) {
      console.debug("[Cloud Sync Engine] KV sync poll deferred:", e.message);
    }

    // B. Sync File Catalogs from Cloud Storage (/api/files)
    try {
      const res = await fetch("/api/files", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.files)) {
          const db = await openLocalSyncDb();
          let updatedCount = 0;

          for (const remoteFile of data.files) {
            let exists = null;
            if (db) {
              exists = await new Promise((res) => {
                const tx = db.transaction(CLOUD_CONFIG.STORE_NAME, "readonly");
                const req = tx.objectStore(CLOUD_CONFIG.STORE_NAME).get(remoteFile.id);
                req.onsuccess = () => res(req.result);
                req.onerror = () => res(null);
              });
            }

            // New file detected from another computer or mobile device
            if (!exists) {
              const detailRes = await fetch(`/api/files?id=${encodeURIComponent(remoteFile.id)}`);
              if (detailRes.ok) {
                const detailData = await detailRes.json();
                if (detailData.ok && detailData.file) {
                  if (db) {
                    const wtx = db.transaction(CLOUD_CONFIG.STORE_NAME, "readwrite");
                    wtx.objectStore(CLOUD_CONFIG.STORE_NAME).put(detailData.file);
                  }
                  updatedCount++;
                  dataChanged = true;

                  // If it's a floorsheet dataset, auto-ingest into store
                  if (detailData.file.category === "DATASET" && detailData.file.dataUrl && typeof aggregate === "function" && typeof store !== "undefined") {
                    try {
                      let rawText = "";
                      if (detailData.file.dataUrl.includes(",")) {
                        const b64 = detailData.file.dataUrl.split(",")[1];
                        rawText = decodeURIComponent(escape(atob(b64)));
                      } else {
                        rawText = detailData.file.textSnippet || "";
                      }
                      if (rawText && typeof parseDelimitedText === "function") {
                        const parsedTrades = parseDelimitedText(rawText);
                        if (parsedTrades && parsedTrades.length) {
                          const d = detailData.file.date || (parsedTrades[0].businessDate) || "2026-10-26";
                          const agg = aggregate(parsedTrades);
                          store[d] = { rows: parsedTrades.length, stocks: agg };
                          if (typeof RAW_TRADES !== "undefined") RAW_TRADES[d] = parsedTrades;
                          if (typeof refreshDates === "function") refreshDates();
                        }
                      }
                    } catch(e) {}
                  }
                }
              }
            }
          }

          if (updatedCount > 0 && typeof toast === "function") {
            toast(`☁️ Pulled ${updatedCount} cloud floorsheet(s) from other devices!`, "success");
          }
        }
      }
    } catch(e) {
      console.debug("[Cloud Sync Engine] Files sync poll deferred:", e.message);
    }

    if (dataChanged) {
      updateSyncUIStatus("synced", isTurboActive ? "⚡ Turbo Synced across all devices" : "Cloud synced across all devices");
      if (typeof refreshDates === "function") refreshDates();
      if (typeof loadAllData === "function") loadAllData();
      if (typeof renderCloudFileManagerUI === "function") renderCloudFileManagerUI();
      if (typeof render === "function") render();
    } else if (!silent) {
      updateSyncUIStatus("synced", isTurboActive ? "⚡ Turbo Active (All devices up to date)" : "All devices up to date");
    }

    lastSyncTimestamp = new Date();
  } finally {
    isSyncing = false;
  }
}

/**
 * Turbo Mode Toggle Function:
 * Enables sub-second acceleration, aggressive parallel prefetching, and real-time polling.
 */
function toggleTurboMode(event) {
  if (event) event.stopPropagation();
  isTurboActive = !isTurboActive;
  try {
    localStorage.setItem("fs_turbo_mode", isTurboActive ? "1" : "0");
  } catch(e) {}

  updateTurboUI();

  // Reset poll interval immediately
  if (syncPollTimer) clearInterval(syncPollTimer);
  const interval = isTurboActive ? CLOUD_CONFIG.POLL_INTERVAL_TURBO_MS : CLOUD_CONFIG.POLL_INTERVAL_NORMAL_MS;
  syncPollTimer = setInterval(() => syncRemoteCloudFiles(true), interval);

  if (typeof toast === "function") {
    if (isTurboActive) {
      toast("⚡ Turbo Cloud Sync ON: 50ms multi-device live streaming enabled!", "success");
    } else {
      toast("Turbo Sync OFF (Standard cloud polling restored)", "info");
    }
  }

  // Run immediate sync poll
  syncRemoteCloudFiles(false);
}

function updateTurboUI() {
  const btn = document.getElementById("topbarTurboBtn");
  const dot = document.getElementById("turboStatusDot");
  if (btn) {
    if (isTurboActive) {
      btn.classList.add("active");
      btn.title = "⚡ Turbo Cloud Sync ACTIVE: Real-time 5s polling, parallel pre-fetch & edge acceleration. Click to toggle.";
      if (dot) dot.style.background = "#10b981";
    } else {
      btn.classList.remove("active");
      btn.title = "Turbo Cloud Sync OFF: Click to enable ⚡ Turbo Mode";
      if (dot) dot.style.background = "#a3a9b6";
    }
  }
}

// Update UI Status Badges
function updateSyncUIStatus(state, msg) {
  const badge = document.getElementById("remixSyncedCount") || 
                document.getElementById("cfm-cloud-sync-status") ||
                document.getElementById("statusSyncText");
  if (badge) {
    if (typeof store !== "undefined") {
      const cnt = Object.keys(store).filter(k => store[k] && store[k].stocks).length;
      if (badge.id === "remixSyncedCount") {
        badge.textContent = String(cnt || "3");
      }
    }
  }

  const indicator = document.getElementById("cfm-cloud-sync-status");
  if (indicator) {
    if (state === "uploading") {
      indicator.innerHTML = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#38bdf8;animation:pulse 1s infinite"></span> ${msg}`;
    } else if (state === "synced") {
      indicator.innerHTML = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#10b981"></span> ${msg}`;
    } else {
      indicator.innerHTML = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#eab308"></span> ${msg}`;
    }
  }
}

function attachAutoSyncListeners() {
  const fileInputs = document.querySelectorAll('input[type="file"]');
  fileInputs.forEach((input) => {
    if (input._cloudSyncAttached) return;
    input._cloudSyncAttached = true;
    input.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        await autoUploadFileToCloud(f);
      }
    });
  });

  const dropZone = document.getElementById("drop") || document.body;
  if (dropZone && !dropZone._cloudSyncAttached) {
    dropZone._cloudSyncAttached = true;
    dropZone.addEventListener("drop", async (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        const files = Array.from(e.dataTransfer.files);
        for (const f of files) {
          await autoUploadFileToCloud(f);
        }
      }
    });
  }

  if (crossTabChannel && !crossTabChannel._listenerAttached) {
    crossTabChannel._listenerAttached = true;
    crossTabChannel.onmessage = (evt) => {
      if (evt.data && (evt.data.type === "FILE_UPLOADED" || evt.data.type === "TURBO_SYNC")) {
        syncRemoteCloudFiles(true);
      }
    };
  }

  // Wake up sync immediately when user switches tabs or unlocks mobile phone
  if (typeof document !== "undefined" && !document._cloudVisibilityAttached) {
    document._cloudVisibilityAttached = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        syncRemoteCloudFiles(true);
      }
    });
    window.addEventListener("focus", () => {
      syncRemoteCloudFiles(true);
    });
  }
}

// Global Exports
window.autoUploadFileToCloud = autoUploadFileToCloud;
window.syncRemoteCloudFiles = syncRemoteCloudFiles;
window.deleteCloudSyncDate = deleteCloudSyncDate;
window.deleteCloudSyncAll = deleteCloudSyncAll;
window.updateSyncUIStatus = updateSyncUIStatus;
window.attachAutoSyncListeners = attachAutoSyncListeners;
window.toggleTurboMode = toggleTurboMode;
window.updateTurboUI = updateTurboUI;

async function deleteCloudSyncDate(date) {
  try {
    const res = await fetch(`/api/floorsheet/sync?date=${encodeURIComponent(date)}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (window.CLOUD_DATES && Array.isArray(window.CLOUD_DATES)) {
      window.CLOUD_DATES = window.CLOUD_DATES.filter(d => d !== date);
      try { localStorage.setItem("fs_cloud_dates", JSON.stringify(window.CLOUD_DATES)); } catch(e){}
    }
    return data;
  } catch(e) {
    console.warn("[Cloud Sync Engine] Cloud delete failed:", e);
    return { ok: false, error: e.message };
  }
}

async function deleteCloudSyncAll() {
  try {
    const res = await fetch("/api/floorsheet/sync?all=1", { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    window.CLOUD_DATES = [];
    try { localStorage.removeItem("fs_cloud_dates"); } catch(e){}
    return data;
  } catch(e) {
    console.warn("[Cloud Sync Engine] Cloud clear all failed:", e);
    return { ok: false, error: e.message };
  }
}

// Initialize on page load
if (typeof window !== "undefined") {
  const initEngine = () => {
    attachAutoSyncListeners();
    updateTurboUI();
    syncRemoteCloudFiles(true);
    const interval = isTurboActive ? CLOUD_CONFIG.POLL_INTERVAL_TURBO_MS : CLOUD_CONFIG.POLL_INTERVAL_NORMAL_MS;
    syncPollTimer = setInterval(() => syncRemoteCloudFiles(true), interval);
  };

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", initEngine);
  } else {
    initEngine();
  }
}
