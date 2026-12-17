const fs = require('fs');

const indexPath = 'C:/Users/nbasn/Desktop/floorsheet-viewer/index.html';
let html = fs.readFileSync(indexPath, 'utf8');

console.log('Original HTML size:', html.length);

// 1. FIX getAvailableDates(): Strict descending chronological order (LATEST date is ALWAYS index 0)
const targetGetAvailableDates = `function getAvailableDates(){
  let localDates = Object.keys(store).filter(d => store[d] && !store[d].isSample);
  if (!localDates.length) localDates = Object.keys(store);
  const cloudDates = Array.isArray(window.CLOUD_DATES) ? window.CLOUD_DATES : [];
  const set = new Set([...localDates, ...cloudDates]);
  // Always sorted newest/latest date first (on top)
  const list = Array.from(set).filter(Boolean).sort((a, b) => b.localeCompare(a));
  const latestUploaded = localStorage.getItem('fs_latest_uploaded_date');
  if (latestUploaded && list.includes(latestUploaded)) {
    // Pin newly uploaded date to the very top
    return [latestUploaded, ...list.filter(d => d !== latestUploaded)];
  }
  return list;
}`;

const replaceGetAvailableDates = `function getAvailableDates(){
  let localDates = Object.keys(store).filter(d => store[d] && !store[d].isSample && /^\\d{4}-\\d{2}-\\d{2}$/.test(d));
  if (!localDates.length) localDates = Object.keys(store).filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d));
  const cloudDates = Array.isArray(window.CLOUD_DATES) ? window.CLOUD_DATES.filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d)) : [];
  const set = new Set([...localDates, ...cloudDates]);
  // Strict descending sort: newest/latest calendar date is ALWAYS at index 0 (at the very top!)
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}`;

if (html.includes(targetGetAvailableDates)) {
  html = html.replace(targetGetAvailableDates, replaceGetAvailableDates);
  console.log('✓ Replaced getAvailableDates');
} else {
  console.log('- getAvailableDates already replaced or different');
}

// 2. FIX refreshDates(): prioritize latest date, never duplicate emojis in badge
const targetRefreshDates = `function refreshDates(){
  const ks=getAvailableDates(); // already sorted newest/latest date first
  const latestUploaded = localStorage.getItem('fs_latest_uploaded_date');
  if(latestUploaded && ks.includes(latestUploaded) && store[latestUploaded]) {
    if (!cur || !ks.includes(cur)) cur = latestUploaded;
  }
  if(!cur||!ks.includes(cur)||(!store[cur]&&ks.length))cur=ks[0]||null;
  $('date').innerHTML=ks.map(k=>{
    const isLoaded=!!(store[k]&&store[k].stocks);
    return \`<option value="\${k}" \${k===cur?'selected':''}>\${k}\${isLoaded?'':' ☁️'}</option>\`;
  }).join('');
  $('date').style.display=ks.length?'':'none';
  if(view==='stocks') $('drop').style.display=ks.length?'none':'block';
  else if($('drop')) $('drop').style.display='none';
  if($('chgDateBtn'))$('chgDateBtn').style.display=ks.length?'':'none';
  if($('dateBadge'))$('dateBadge').textContent = cur ? '📅 ' + cur : '';
}`;

const replaceRefreshDates = `function refreshDates(){
  const ks=getAvailableDates(); // strictly sorted newest/latest date first (index 0 is top)
  if(!cur || !ks.includes(cur) || (!store[cur] && ks.length)) cur = ks[0] || null;
  const cleanCur = (cur || '').match(/\\d{4}-\\d{2}-\\d{2}/)?.[0] || cur || '';
  if($('remixActiveDateBadge')) $('remixActiveDateBadge').textContent = cleanCur || 'Today';
  $('date').innerHTML=ks.map(k=>{
    const isLoaded=!!(store[k]&&store[k].stocks);
    return \`<option value="\${k}" \${k===cur?'selected':''}>\${k}\${isLoaded?'':' ☁️'}</option>\`;
  }).join('');
  $('date').style.display=ks.length?'':'none';
  if(view==='stocks') $('drop').style.display=ks.length?'none':'block';
  else if($('drop')) $('drop').style.display='none';
  if($('chgDateBtn'))$('chgDateBtn').style.display=ks.length?'':'none';
  if($('dateBadge'))$('dateBadge').textContent = cleanCur ? '📅 ' + cleanCur : '';
}`;

if (html.includes(targetRefreshDates)) {
  html = html.replace(targetRefreshDates, replaceRefreshDates);
  console.log('✓ Replaced refreshDates');
} else {
  console.log('- refreshDates already replaced or different');
}

// 3. FIX startup date selection: ensure cur = latest available date (ks[0])
const targetStartupCur = `const preSavedUploaded = localStorage.getItem('fs_latest_uploaded_date') || localStorage.getItem('fs_cur_date');
if (preSavedUploaded && store[preSavedUploaded]) {
  cur = preSavedUploaded;
}
if (!cur || !store[cur]) {
  const ks = Object.keys(store).filter(d => !store[d]?.isSample);
  cur = (ks.length ? ks[ks.length - 1] : Object.keys(store)[0]) || '';
}`;

const replaceStartupCur = `const availDatesInit = getAvailableDates();
if (availDatesInit.length > 0) {
  cur = availDatesInit[0]; // ALWAYS default to latest calendar date on top
} else {
  const preSavedUploaded = localStorage.getItem('fs_cur_date');
  if (preSavedUploaded && store[preSavedUploaded]) cur = preSavedUploaded;
  if (!cur || !store[cur]) cur = Object.keys(store)[0] || '';
}`;

if (html.includes(targetStartupCur)) {
  html = html.replace(targetStartupCur, replaceStartupCur);
  console.log('✓ Replaced targetStartupCur');
} else {
  console.log('- targetStartupCur already replaced or different');
}

// 4. FIX secondary startup date selection in async load:
const targetSavedUploadedDate = `      const savedUploadedDate = localStorage.getItem('fs_latest_uploaded_date');
      const savedCurDate = localStorage.getItem('fs_cur_date');
      const targetDate = (savedUploadedDate && store[savedUploadedDate]) 
        ? savedUploadedDate 
        : ((savedCurDate && store[savedCurDate]) 
          ? savedCurDate 
          : (getAvailableDates().find(d => store[d] && store[d].stocks) || Object.keys(store).sort().pop()));
      if (targetDate) cur = targetDate;`;

const replaceSavedUploadedDate = `      const allAvail = getAvailableDates();
      const targetDate = (allAvail.length > 0) ? allAvail[0] : (getAvailableDates().find(d => store[d] && store[d].stocks) || Object.keys(store).sort().pop());
      if (targetDate) cur = targetDate;`;

if (html.includes(targetSavedUploadedDate)) {
  html = html.replace(targetSavedUploadedDate, replaceSavedUploadedDate);
  console.log('✓ Replaced targetSavedUploadedDate');
} else {
  console.log('- targetSavedUploadedDate already replaced or different');
}

// 5. FIX setInterval date badge update to never double emojis
const targetBadgeInterval = `  // Update Topbar active date display (guarantee clean YYYY-MM-DD, NEVER duplicate emojis)
  setInterval(() => {
    const rDate = document.getElementById('remixActiveDateBadge');
    if (rDate) {
      const activeStr = (typeof cur === 'string' && cur) ? cur : '';
      const dBadge = document.getElementById('dateBadge');
      const badgeRaw = dBadge ? (dBadge.textContent || '') : '';
      const m = (activeStr || badgeRaw).match(/\\d{4}-\\d{2}-\\d{2}/);
      const cleanDate = m ? m[0] : (activeStr || 'Today');
      if (rDate.textContent !== cleanDate) {
        rDate.textContent = cleanDate;
      }
    }`;

const replaceBadgeInterval = `  // Update Topbar active date display (guarantee clean YYYY-MM-DD, NEVER duplicate emojis)
  setInterval(() => {
    const rDate = document.getElementById('remixActiveDateBadge');
    if (rDate) {
      const activeStr = (typeof cur === 'string' && cur) ? cur : '';
      const dBadge = document.getElementById('dateBadge');
      const badgeRaw = dBadge ? (dBadge.textContent || '') : '';
      const m = (activeStr || badgeRaw).match(/\\d{4}-\\d{2}-\\d{2}/);
      const cleanDate = m ? m[0] : (activeStr.replace(/[^\\d\\w\\s-]/g, '').trim() || 'Today');
      if (rDate.textContent !== cleanDate) {
        rDate.textContent = cleanDate;
      }
    }`;

if (html.includes(targetBadgeInterval)) {
  html = html.replace(targetBadgeInterval, replaceBadgeInterval);
  console.log('✓ Replaced targetBadgeInterval');
} else {
  console.log('- targetBadgeInterval already replaced or different');
}

// 6. FIX toggleNepseDatePickerPopover, closeNepseDatePickerPopover, renderNepseDatePopoverList, selectSessionDateFromPopover
const popoverStart = html.indexOf('function toggleNepseDatePickerPopover(e) {');
const popoverEnd = html.indexOf('function toggleAlertsPopover', popoverStart);

if (popoverStart === -1 || popoverEnd === -1) {
  console.error('ERROR: Could not locate popover block boundaries!');
  process.exit(1);
}

const replacePopoverBlock = `function toggleNepseDatePickerPopover(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  const p = $('nepseDatePickerPopover');
  if (!p) return;
  if (p.style.display === 'flex') {
    closeNepseDatePickerPopover();
  } else {
    p.style.display = 'flex';
    renderNepseDatePopoverList();
    if (typeof window.setOverlay === 'function') {
      window.setOverlay('datepicker');
    }
  }
}

function closeNepseDatePickerPopover() {
  const p = $('nepseDatePickerPopover');
  if (p) p.style.display = 'none';
  if (window.activeOverlay === 'datepicker' && typeof window.closeOverlay === 'function') {
    window.closeOverlay('datepicker');
  }
}

function renderNepseDatePopoverList() {
  const container = $('nepseDatePopoverList');
  if (!container) return;
  // Strict descending chronological sort: LATEST date is ALWAYS index 0 (at the very top!)
  const ks = (typeof getAvailableDates === 'function') ? getAvailableDates() : Object.keys(store).filter(d => /^\\d{4}-\\d{2}-\\d{2}$/.test(d)).sort((a,b)=>b.localeCompare(a));
  
  // Header with active file details and direct access buttons
  let headerHtml = '<div style="padding:10px 12px;background:var(--bg);border-radius:10px;margin-bottom:10px;border:1px solid var(--bd);display:flex;flex-direction:column;gap:8px">' +
    '<div style="display:flex;align-items:center;justify-content:space-between">' +
      '<span style="font-size:12px;color:var(--mu);font-weight:700">Active Floorsheet File:</span>' +
      '<span style="font-size:12.5px;font-weight:800;color:var(--pos);background:rgba(16,185,129,0.14);padding:2px 8px;border-radius:6px">📅 ' + (cur || 'None') + '</span>' +
    '</div>' +
    '<div style="display:flex;align-items:center;gap:6px">' +
      '<button class="p" onclick="openActiveFloorsheetDirectly()" style="flex:1;padding:6px 10px;font-size:11.5px;font-weight:700;border-radius:8px;cursor:pointer" title="Directly open and view floorsheet table for ' + cur + '">📂 Open File View</button>' +
      '<button class="cb" onclick="viewSessionRawTape(\\'' + cur + '\\')" style="padding:6px 10px;font-size:11.5px;font-weight:700;border-radius:8px;cursor:pointer" title="View executed trades tape">📊 Trades</button>' +
      '<button class="cb" onclick="triggerUniversalCloudSync(event)" style="padding:6px 8px;font-size:11.5px;border-radius:8px;cursor:pointer" title="Sync from Cloud">☁️</button>' +
    '</div>' +
  '</div>';

  const listItemsHtml = ks.map(k => {
    const isCur = (k === cur);
    const isHoliday = (typeof isNepseHolidayDate === 'function' && isNepseHolidayDate(k));
    const holidayName = isHoliday ? (window.NEPSE_HOLIDAYS_MAP ? window.NEPSE_HOLIDAYS_MAP[k] : 'Holiday') : '';
    const stCount = store[k]?.stocks ? store[k].stocks.length : 0;
    const rowCount = store[k]?.rows || (store[k]?.stocks ? (stCount * 40) : 0);
    const statusLabel = isHoliday ? holidayName : (store[k]?.stocks ? (nf(rowCount) + ' trades • ' + stCount + ' stocks') : '☁️ Cloud Session');
    
    return '<div class="date-opt-item ' + (isCur ? 'active' : '') + ' ' + (isHoliday ? 'disabled' : '') + '" ' +
      'data-date="' + k + '" ' +
      'onclick="' + (isHoliday ? 'void(0)' : 'selectSessionDateFromPopover(\\'' + k + '\\', true)') + '" ' +
      'title="' + (isHoliday ? ('NEPSE Holiday: ' + holidayName) : ('Click to load and view file for ' + k)) + '" ' +
      'style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;cursor:pointer;margin-bottom:4px;user-select:none;pointer-events:auto !important">' +
      '<div style="display:flex;flex-direction:column;gap:2px;pointer-events:none">' +
        '<span style="font-weight:800;font-size:13px;display:flex;align-items:center;gap:6px">' + (isCur ? '✓ ' : '') + '📅 ' + k + '</span>' +
        '<small style="color:var(--mu);font-size:11px">' + statusLabel + '</small>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:4px">' +
        (isHoliday ? ('<span class="holiday-pill">' + holidayName + '</span>') : 
          ('<button class="cb" onclick="event.stopPropagation();selectSessionDateFromPopover(\\'' + k + '\\', true)" style="padding:5px 10px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;pointer-events:auto !important" title="Open floorsheet table for ' + k + '">📂 Open</button>')) +
      '</div>' +
    '</div>';
  }).join('');

  const footerHtml = '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;gap:6px">' +
    '<button class="cb" onclick="closeNepseDatePickerPopover();if($(\\'f\\'))$(\\'f\\').click();" style="flex:1;padding:6px 10px;font-size:11.5px;font-weight:700;border-radius:8px;cursor:pointer" title="Upload new floorsheet file">📁 Upload File</button>' +
    '<button class="cb" onclick="closeNepseDatePickerPopover();openData();" style="flex:1;padding:6px 10px;font-size:11.5px;font-weight:700;border-radius:8px;cursor:pointer" title="Manage floorsheet files">⚙️ Manage Files</button>' +
  '</div>';

  container.innerHTML = headerHtml + listItemsHtml + footerHtml;
}

function openActiveFloorsheetDirectly() {
  closeNepseDatePickerPopover();
  if (typeof showView === 'function') {
    showView('stocks');
  }
  if (typeof render === 'function') {
    render();
  }
  if (typeof toast === 'function') toast('Opened Floorsheet Table for ' + (cur || 'active date'), 'pos');
}

function viewSessionRawTape(dateKey) {
  closeNepseDatePickerPopover();
  if (dateKey && dateKey !== cur) {
    selectSessionDateFromPopover(dateKey, true);
  }
  if (typeof showView === 'function') {
    showView('raw');
  }
  if (typeof toast === 'function') toast('Viewing Raw Trades Tape for ' + (cur || 'active date'), 'info');
}

function selectSessionDateFromPopover(targetDate, forceTableView = false) {
  try {
    closeNepseDatePickerPopover();
  } catch(e) {}
  if (!targetDate) return;
  cur = targetDate;
  const cleanDateStr = targetDate.match(/\\d{4}-\\d{2}-\\d{2}/)?.[0] || targetDate.replace(/[^\\d\\w\\s-]/g, '').trim();
  if ($('date')) $('date').value = targetDate;
  if ($('remixActiveDateBadge')) $('remixActiveDateBadge').textContent = cleanDateStr;
  if ($('dateBadge')) $('dateBadge').textContent = '📅 ' + cleanDateStr;
  try { localStorage.setItem('fs_cur_date', targetDate); } catch(e) {}

  if (forceTableView && typeof showView === 'function') {
    showView('stocks');
  }
  if (typeof refreshDates === 'function') refreshDates();
  if (typeof fillDays === 'function') fillDays(true);
  if (typeof render === 'function') render();
  if (typeof toast === 'function') toast('Loaded floorsheet file for ' + cleanDateStr, 'pos');

  // Async background sync without blocking UI
  setTimeout(async () => {
    try {
      if (cur !== '2026-11-03' || !store['2026-11-03'] || !store['2026-11-03'].stocks || !store['2026-11-03'].stocks.length) {
        if ((!store[cur] || !store[cur].stocks || !store[cur].stocks.length) && window.location.protocol.startsWith('http')) {
          const r = await fetch('/api/floorsheet/sync?date=' + encodeURIComponent(cur));
          if (r.ok) {
            const j = await r.json();
            if (j.ok && j.store && j.store[cur]) {
              store[cur] = j.store[cur];
              if (typeof render === 'function') render();
            }
          }
        }
      }
    } catch(e) {}
    try {
      if (typeof save === 'function') await save(true);
    } catch(e) {}
  }, 10);
}

`;

html = html.substring(0, popoverStart) + replacePopoverBlock + html.substring(popoverEnd);
console.log('✓ Replaced popover functions block cleanly!');

// 7. FIX CSS for Topbar, Scrim, Date Popover, and Table Overlap
const targetPopoverCss = `.nepse-date-popover {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 280px;
  max-width: 90vw;
  background: var(--surface-1) !important;
  border: 1px solid var(--border) !important;
  border-radius: 14px;
  box-shadow: 0 16px 40px rgba(0,0,0,0.6) !important;
  z-index: var(--z-popover) !important;
  overflow: hidden;
  display: none;
  flex-direction: column;
}`;

const replacePopoverCss = `.nepse-date-popover {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 320px;
  max-width: 95vw;
  background: var(--surface-1, #161b22) !important;
  border: 1px solid var(--border, #30363d) !important;
  border-radius: 14px;
  box-shadow: 0 16px 40px rgba(0,0,0,0.7) !important;
  z-index: 999999 !important;
  pointer-events: auto !important;
  overflow: hidden;
  display: none;
  flex-direction: column;
}
.date-opt-item {
  cursor: pointer !important;
  pointer-events: auto !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  transition: background 0.15s ease;
}
.date-opt-item:hover {
  background: rgba(255, 255, 255, 0.08) !important;
}
.date-opt-item.active {
  background: rgba(16, 185, 129, 0.16) !important;
  border: 1px solid rgba(16, 185, 129, 0.4) !important;
}
#topbarDateContainer, .topbar-date-wrapper {
  position: relative !important;
  z-index: 1002 !important;
  pointer-events: auto !important;
}`;

if (html.includes(targetPopoverCss)) {
  html = html.replace(targetPopoverCss, replacePopoverCss);
  console.log('✓ Replaced targetPopoverCss');
} else {
  console.log('- targetPopoverCss already replaced');
}

// 8. FIX Topbar z-index in CSS so it sits above globalScrim (which is z-index: 900)
const targetTopBarCss = `/* 1. TOP BAR: STRICTLY 5 ELEMENTS */
#remixTopBar {
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);`;

const replaceTopBarCss = `/* 1. TOP BAR: STRICTLY 5 ELEMENTS */
#remixTopBar {
  position: sticky;
  top: 0;
  z-index: 1001 !important;`;

if (html.includes(targetTopBarCss)) {
  html = html.replace(targetTopBarCss, replaceTopBarCss);
  console.log('✓ Replaced targetTopBarCss');
} else {
  console.log('- targetTopBarCss already replaced');
}

// 9. FIX table-layout: auto and min-widths for Turnover and VWAP to eliminate overlap
const targetTableCss = `.enhanced-table {
  width: max-content;           /* Allows table to expand naturally across X-axis */
  min-width: 100%;
  border-collapse: separate;    /* Required for sticky positioning */
  border-spacing: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
  font-size: calc(var(--font-size) * var(--table-scale));
  color: var(--t-text);
  font-variant-numeric: tabular-nums;
  table-layout: fixed;
}`;

const replaceTableCss = `.enhanced-table {
  width: max-content !important;
  min-width: 100% !important;
  border-collapse: separate !important;
  border-spacing: 0 !important;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
  font-size: calc(var(--font-size) * var(--table-scale));
  color: var(--t-text);
  font-variant-numeric: tabular-nums;
  table-layout: auto !important;
}`;

if (html.includes(targetTableCss)) {
  html = html.replace(targetTableCss, replaceTableCss);
  console.log('✓ Replaced targetTableCss');
} else {
  console.log('- targetTableCss already replaced');
}

// 10. FIX #t table styling
const targetTTableCss = `#t {
  width: 100%;
  border-collapse: separate !important;
  border-spacing: 0 !important;
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
}`;

const replaceTTableCss = `#t {
  width: max-content !important;
  min-width: 100% !important;
  table-layout: auto !important;
  border-collapse: separate !important;
  border-spacing: 0 !important;
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
}`;

if (html.includes(targetTTableCss)) {
  html = html.replace(targetTTableCss, replaceTTableCss);
  console.log('✓ Replaced targetTTableCss');
} else {
  console.log('- targetTTableCss already replaced');
}

// 11. FIX thCols for Turnover and VWAP: give min-widths and white-space nowrap
const targetThTurnoverVwap = `  // Turnover Header
  if (cv.amt) {
    const isSortedAmt = (sortK === 'amt');
    const sortArrowAmt = isSortedAmt ? (sortD > 0 ? ' <span class="sort-indicator active">▲</span>' : ' <span class="sort-indicator active">▼</span>') : ' <span class="sort-indicator inactive">↕</span>';
    thCols.push('<th onclick="sortBy(\\'amt\\')" title="Sort by Turnover Amount">Turnover (Rs)' + sortArrowAmt + '</th>');
  }

  // VWAP Header
  if (cv.vwap) {
    const isSortedVwap = (sortK === 'vwap');
    const sortArrowVwap = isSortedVwap ? (sortD > 0 ? ' <span class="sort-indicator active">▲</span>' : ' <span class="sort-indicator active">▼</span>') : ' <span class="sort-indicator inactive">↕</span>';
    thCols.push('<th onclick="sortBy(\\'vwap\\')" title="Sort by VWAP">VWAP' + sortArrowVwap + '</th>');
  }`;

const replaceThTurnoverVwap = `  // Turnover Header
  if (cv.amt) {
    const isSortedAmt = (sortK === 'amt');
    const sortArrowAmt = isSortedAmt ? (sortD > 0 ? ' <span class="sort-indicator active">▲</span>' : ' <span class="sort-indicator active">▼</span>') : ' <span class="sort-indicator inactive">↕</span>';
    thCols.push('<th class="col-turnover" style="min-width:150px;white-space:nowrap;padding:8px 12px;text-align:right" onclick="sortBy(\\'amt\\')" title="Sort by Turnover Amount">Turnover (Rs)' + sortArrowAmt + '</th>');
  }

  // VWAP Header
  if (cv.vwap) {
    const isSortedVwap = (sortK === 'vwap');
    const sortArrowVwap = isSortedVwap ? (sortD > 0 ? ' <span class="sort-indicator active">▲</span>' : ' <span class="sort-indicator active">▼</span>') : ' <span class="sort-indicator inactive">↕</span>';
    thCols.push('<th class="col-vwap" style="min-width:115px;white-space:nowrap;padding:8px 12px;text-align:right" onclick="sortBy(\\'vwap\\')" title="Sort by VWAP">VWAP' + sortArrowVwap + '</th>');
  }`;

if (html.includes(targetThTurnoverVwap)) {
  html = html.replace(targetThTurnoverVwap, replaceThTurnoverVwap);
  console.log('✓ Replaced targetThTurnoverVwap');
} else {
  console.log('- targetThTurnoverVwap already replaced');
}

// 12. FIX renderStockRow cells for Turnover and VWAP: give min-widths and white-space nowrap
const targetRowTurnoverVwap = `    // Turnover
    if (cv.amt) {
      cells.push('<td style="font-weight:600" class="num-mono">Rs. ' + nfIndian(s.amt) + '</td>');
    }

    // VWAP
    if (cv.vwap) {
      const vwapVal = s.vwap || (s.qty ? s.amt / s.qty : s.ltp);
      cells.push('<td class="num-mono">Rs. ' + pf(vwapVal) + '</td>');
    }`;

const replaceRowTurnoverVwap = `    // Turnover
    if (cv.amt) {
      cells.push('<td style="font-weight:600;min-width:150px;white-space:nowrap;padding:8px 12px;text-align:right" class="num-mono col-turnover">Rs. ' + nfIndian(s.amt) + '</td>');
    }

    // VWAP
    if (cv.vwap) {
      const vwapVal = s.vwap || (s.qty ? s.amt / s.qty : s.ltp);
      cells.push('<td class="num-mono col-vwap" style="min-width:115px;white-space:nowrap;padding:8px 12px;text-align:right">Rs. ' + pf(vwapVal) + '</td>');
    }`;

if (html.includes(targetRowTurnoverVwap)) {
  html = html.replace(targetRowTurnoverVwap, replaceRowTurnoverVwap);
  console.log('✓ Replaced targetRowTurnoverVwap');
} else {
  console.log('- targetRowTurnoverVwap already replaced');
}

// 13. Write updated HTML back to index.html
fs.writeFileSync(indexPath, html, 'utf8');
console.log('SUCCESS: Updated index.html successfully!');
