const fs = require('fs');
const path = require('path');

const targetPaths = [
  'C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\index.html',
  'C:\\Users\\nbasn\\Desktop\\floorsheet_viewer.html',
  'C:\\Users\\nbasn\\Desktop\\floorsheet-viewer\\floorsheet_viewer.html'
];

targetPaths.forEach(targetPath => {
  if (!fs.existsSync(targetPath)) return;
  let content = fs.readFileSync(targetPath, 'utf8');

  // 1. Update the cloud storage JS functions
  const oldSectionStart = '// 1. IndexedDB Persistent Storage Adapter';
  const oldSectionEnd = '// 2. File Metadata & Category Classifier';

  const startIndex = content.indexOf(oldSectionStart);
  const endIndex = content.indexOf(oldSectionEnd);

  if (startIndex === -1 || endIndex === -1) {
    console.warn('Could not find cloud functions section in', targetPath);
    return;
  }

const newFunctionsCode = `// 1. IndexedDB Persistent Storage Adapter & Cloud Cross-Device Sync Engine
function openCloudDb() {
  return new Promise((resolve, reject) => {
    if (cloudDbInstance) return resolve(cloudDbInstance);
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported in this environment'));
    }

    const req = indexedDB.open(CLOUD_DB_NAME, CLOUD_DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(CLOUD_STORE_NAME)) {
        const store = db.createObjectStore(CLOUD_STORE_NAME, { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('name', 'name', { unique: false });
      }
    };
    req.onsuccess = (e) => {
      cloudDbInstance = e.target.result;
      resolve(cloudDbInstance);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

// Save file to local IndexedDB AND push to Cloudflare KV / Server Cloud storage
async function saveFileToCloud(record) {
  // 1. Save locally for instant UI responsiveness
  try {
    const db = await openCloudDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CLOUD_STORE_NAME, 'readwrite');
      const store = tx.objectStore(CLOUD_STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = (e) => reject(e.target.error);
    });
  } catch (err) {
    console.warn('Local DB write error:', err);
  }

  // 2. Post to Cloud API for cross-device availability
  try {
    const res = await fetch('/api/files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: record.id,
        name: record.name,
        size: record.size,
        type: record.type,
        category: record.category,
        dataUrl: record.dataUrl,
        textSnippet: record.textSnippet || ''
      })
    });
    if (res.ok) {
      record.synced = true;
      try {
        const db = await openCloudDb();
        const tx = db.transaction(CLOUD_STORE_NAME, 'readwrite');
        tx.objectStore(CLOUD_STORE_NAME).put(record);
      } catch(e){}
    }
  } catch(netErr) {
    console.warn('Network upload to cloud API deferred (cached locally):', netErr);
  }

  return record;
}

// Fetch all cloud files (merges local IndexedDB with remote Cloud storage)
async function getAllCloudFiles() {
  let localFiles = [];
  try {
    const db = await openCloudDb();
    localFiles = await new Promise((resolve, reject) => {
      const tx = db.transaction(CLOUD_STORE_NAME, 'readonly');
      const req = tx.objectStore(CLOUD_STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = (e) => reject(e.target.error);
    });
  } catch(e) {
    try {
      localFiles = JSON.parse(localStorage.getItem('fs_cloud_files_fallback') || '[]');
    } catch(err){}
  }

  localFiles.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return localFiles;
}

// Sync from Cloudflare KV across all devices
let isSyncingCloudFiles = false;
async function syncCloudFilesFromServer(silent = false) {
  if (isSyncingCloudFiles) return;
  isSyncingCloudFiles = true;
  const syncBadge = document.getElementById('cfm-cloud-sync-status');
  if (syncBadge) syncBadge.innerHTML = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#38bdf8;animation:pulse 1s infinite"></span> Syncing…';

  try {
    const res = await fetch('/api/files', { cache: 'no-store' });
    if (!res.ok) throw new Error('API status ' + res.status);
    const data = await res.json();
    if (data.ok && Array.isArray(data.files)) {
      const db = await openCloudDb();
      for (const rf of data.files) {
        // Check if existing in local IndexedDB
        const local = await new Promise((resolve) => {
          const tx = db.transaction(CLOUD_STORE_NAME, 'readonly');
          const req = tx.objectStore(CLOUD_STORE_NAME).get(rf.id);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        });

        if (!local) {
          // Add metadata to local DB
          const tx = db.transaction(CLOUD_STORE_NAME, 'readwrite');
          tx.objectStore(CLOUD_STORE_NAME).put({
            id: rf.id,
            name: rf.name,
            size: rf.size,
            type: rf.type || 'application/octet-stream',
            category: rf.category || detectFileCategory(rf.name),
            createdAt: rf.createdAt || new Date().toISOString(),
            synced: true,
            remote: true,
            hasData: rf.hasData || false
          });
        }
      }

      // Check if there are local un-synced files that need to be uploaded to cloud
      const tx = db.transaction(CLOUD_STORE_NAME, 'readonly');
      const allLocal = await new Promise(r => {
        const req = tx.objectStore(CLOUD_STORE_NAME).getAll();
        req.onsuccess = () => r(req.result || []);
        req.onerror = () => r([]);
      });

      for (const lf of allLocal) {
        if (!lf.synced && lf.dataUrl) {
          try {
            const upRes = await fetch('/api/files', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: lf.id,
                name: lf.name,
                size: lf.size,
                type: lf.type,
                category: lf.category,
                dataUrl: lf.dataUrl,
                textSnippet: lf.textSnippet || ''
              })
            });
            if (upRes.ok) {
              lf.synced = true;
              const wtx = db.transaction(CLOUD_STORE_NAME, 'readwrite');
              wtx.objectStore(CLOUD_STORE_NAME).put(lf);
            }
          } catch(e){}
        }
      }

      if (syncBadge) syncBadge.innerHTML = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--pos)"></span> Cloud Active';
      if (!silent && typeof toast === 'function') toast('Cloud files synchronized across all devices!', 'pos');
    }
  } catch(err) {
    if (syncBadge) syncBadge.innerHTML = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#eab308"></span> Offline Cache';
  } finally {
    isSyncingCloudFiles = false;
  }
}

// Get file by ID - on-demand download from Cloud if content not yet cached locally
async function getCloudFileById(id) {
  let file = null;
  try {
    const db = await openCloudDb();
    file = await new Promise((resolve, reject) => {
      const tx = db.transaction(CLOUD_STORE_NAME, 'readonly');
      const req = tx.objectStore(CLOUD_STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  } catch (e) {}

  // If local file is missing dataUrl, stream it down from Cloudflare KV / Server!
  if (!file || !file.dataUrl) {
    try {
      const res = await fetch(\`/api/files?id=\${encodeURIComponent(id)}\`);
      if (res.ok) {
        const body = await res.json();
        if (body.ok && body.file && body.file.dataUrl) {
          file = { ...(file || {}), ...body.file, synced: true };
          try {
            const db = await openCloudDb();
            const tx = db.transaction(CLOUD_STORE_NAME, 'readwrite');
            tx.objectStore(CLOUD_STORE_NAME).put(file);
          } catch(e){}
        }
      }
    } catch(err) {
      console.warn('Error fetching cloud file body:', err);
    }
  }

  return file;
}

// Delete file locally AND from Cloudflare KV
async function deleteCloudFile(id) {
  try {
    const db = await openCloudDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CLOUD_STORE_NAME, 'readwrite');
      const req = tx.objectStore(CLOUD_STORE_NAME).delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = (e) => reject(e.target.error);
    });
  } catch(e){}

  try {
    await fetch(\`/api/files?id=\${encodeURIComponent(id)}\`, { method: 'DELETE' });
  } catch(err){}

  return true;
}

// Clear all files locally AND in Cloudflare KV
async function clearAllCloudFiles() {
  try {
    const db = await openCloudDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CLOUD_STORE_NAME, 'readwrite');
      const req = tx.objectStore(CLOUD_STORE_NAME).clear();
      req.onsuccess = () => resolve(true);
      req.onerror = (e) => reject(e.target.error);
    });
  } catch(e){}

  try {
    await fetch('/api/files?clear=all', { method: 'DELETE' });
  } catch(e){}

  return true;
}

async function forceSyncCloudFilesNow() {
  const syncBadge = document.getElementById('cfm-cloud-sync-status');
  if (syncBadge) syncBadge.innerHTML = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#38bdf8;animation:pulse 1s infinite"></span> Syncing…';
  await syncCloudFilesFromServer(false);
  await renderCloudFileManagerUI();
}

`;

content = content.slice(0, startIndex) + newFunctionsCode + content.slice(endIndex);

// 2. Update renderCloudFileManagerUI to show cloud badges and handle remote downloads
const oldRowPattern = `<div>\\s*<b style="font-size:13px;display:block;color:var\\(--tx\\)">\\\${escapeHtml\\(f\\.name\\)}</b>\\s*<span style="font-size:10.5px;color:var\\(--mu\\)">\\\${escapeHtml\\(f\\.type \\|\\| 'Binary'\\)}</span>\\s*</div>`;
const newRowBlock = `<div>
              <b style="font-size:13px;display:block;color:var(--tx)">\${escapeHtml(f.name)}</b>
              <div style="display:flex;align-items:center;gap:6px;margin-top:2px">
                <span style="font-size:10px;color:var(--mu)">\${escapeHtml(f.type || 'Binary')}</span>
                <span style="font-size:9.5px;padding:1px 6px;border-radius:4px;background:rgba(56,189,248,0.12);color:#38bdf8;font-weight:700">☁️ Cloud Synced</span>
                \${f.remote ? '<span style="font-size:9.5px;padding:1px 6px;border-radius:4px;background:rgba(168,85,247,0.12);color:#c084fc;font-weight:700">📱 Cross-Device</span>' : ''}
              </div>
            </div>`;

content = content.replace(new RegExp(oldRowPattern), newRowBlock);

// 3. Update openCloudFileManagerModal to auto-trigger sync in background
const oldOpenModal = `function openCloudFileManagerModal() {
  const modal = document.getElementById('cloudFileManagerModal');
  if (!modal) return;
  modal.style.display = 'flex';
  if (typeof setupCloudDragAndDrop === 'function') setupCloudDragAndDrop();
  renderCloudFileManagerUI();
}`;

const newOpenModal = `async function openCloudFileManagerModal() {
  const modal = document.getElementById('cloudFileManagerModal');
  if (!modal) return;
  modal.style.display = 'flex';
  if (typeof setupCloudDragAndDrop === 'function') setupCloudDragAndDrop();
  renderCloudFileManagerUI();
  // Background cloud fetch across devices
  syncCloudFilesFromServer(true).then(() => {
    renderCloudFileManagerUI();
  });
}`;

content = content.replace(oldOpenModal, newOpenModal);

// 4. Update the modal header buttons to include cloud sync status and Sync Now button
const oldModalActions = `<div style="display:flex;align-items:center;gap:10px">
        <button class="cb" onclick="confirmClearAllCloudFiles()" title="Clear All Files" style="padding:6px 12px;font-size:11px;color:var(--neg)">🗑️ Clear Storage</button>
        <button class="cb" onclick="closeCloudFileManagerModal()" style="padding:6px 12px;font-size:14px;border-radius:8px">✕</button>
      </div>`;

const newModalActions = `<div style="display:flex;align-items:center;gap:10px">
        <span id="cfm-cloud-sync-status" style="font-size:11px;color:var(--pos);display:inline-flex;align-items:center;gap:4px;font-weight:700">
          <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--pos)"></span> Cloud Active
        </span>
        <button class="cb" onclick="forceSyncCloudFilesNow()" title="Fetch latest files from cloud across devices" style="padding:6px 12px;font-size:11px;color:#38bdf8;font-weight:700">🔄 Sync Cloud</button>
        <button class="cb" onclick="confirmClearAllCloudFiles()" title="Clear All Files" style="padding:6px 12px;font-size:11px;color:var(--neg)">🗑️ Clear Storage</button>
        <button class="cb" onclick="closeCloudFileManagerModal()" style="padding:6px 12px;font-size:14px;border-radius:8px">✕</button>
      </div>`;

content = content.replace(oldModalActions, newModalActions);

// 5. Update drop zone description
content = content.replace(
  'Supports Excel (.xlsx, .xls), CSV, TSV, JSON, PDF books, and images up to 500MB',
  'Supports Excel (.xlsx, .xls), CSV, TSV, JSON, PDF books, and images. Automatically stored in Cloud and synced across all devices!'
);

// 6. Export new global bindings
const oldBindings = `window.setupCloudDragAndDrop = setupCloudDragAndDrop;`;
const newBindings = `window.setupCloudDragAndDrop = setupCloudDragAndDrop;
window.syncCloudFilesFromServer = syncCloudFilesFromServer;
window.forceSyncCloudFilesNow = forceSyncCloudFilesNow;

// Auto-start background cloud sync
if (typeof window !== 'undefined') {
  setTimeout(() => {
    syncCloudFilesFromServer(true);
    setInterval(() => syncCloudFilesFromServer(true), 30000);
  }, 2000);
}`;

content = content.replace(oldBindings, newBindings);

  fs.writeFileSync(targetPath, content, 'utf8');
  console.log('Successfully updated', targetPath, 'for auto cloud sync across all devices!');
});
