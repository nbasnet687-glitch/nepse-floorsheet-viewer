const fs = require('fs');

const tvCustomCss = `
/* ===== NEPSELPHA & SASTO SHARE TRADINGVIEW WORKSPACE STYLING ===== */
.tv-workspace {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 720px;
  background: var(--bg);
  color: var(--tx);
  font-family: -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif;
  overflow: hidden;
  position: relative;
  border-radius: 14px;
}

/* TOP TOOLBAR (TradingView / NepseAlpha exact layout) */
.tv-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  min-height: 44px;
  padding: 0 12px;
  background: color-mix(in srgb, var(--card) 96%, var(--bg));
  border-bottom: 1px solid var(--bd);
  user-select: none;
  gap: 8px;
  overflow-x: auto;
}
.tv-header-left, .tv-header-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.tv-sym-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--ac) 14%, var(--card));
  border: 1px solid color-mix(in srgb, var(--ac) 35%, var(--bd));
  color: var(--tx);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.15s ease;
}
.tv-sym-pill:hover {
  background: color-mix(in srgb, var(--ac) 24%, var(--card));
  border-color: var(--ac);
}
.tv-sym-badge {
  background: var(--ac);
  color: var(--onac);
  font-size: 10px;
  font-weight: 900;
  padding: 1px 5px;
  border-radius: 4px;
}
.tv-top-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 9px;
  border-radius: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--tx);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}
.tv-top-btn:hover {
  background: color-mix(in srgb, var(--card) 90%, var(--ac));
  border-color: var(--bd);
}
.tv-top-btn.active, .tv-top-btn.on {
  background: color-mix(in srgb, var(--ac) 18%, var(--card));
  border-color: var(--ac);
  color: var(--ac);
}
.tv-top-btn.primary {
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  color: #fff;
  border-color: #2563eb;
  box-shadow: 0 0 10px rgba(37,99,235,0.35);
}
.tv-top-btn.primary:hover {
  background: linear-gradient(135deg, #1d4ed8, #1e40af);
}
.tv-v-sep {
  width: 1px;
  height: 20px;
  background: var(--bd);
  margin: 0 3px;
}

/* MIDDLE ROW: Left Tools + Canvas + Right Tools */
.tv-main-stage {
  display: flex;
  flex: 1;
  position: relative;
  min-height: 480px;
  background: var(--bg);
  overflow: hidden;
}

/* LEFT DRAWING TOOLBAR (Docked) */
.tv-left-dock {
  width: 44px;
  min-width: 44px;
  background: color-mix(in srgb, var(--card) 98%, var(--bg));
  border-right: 1px solid var(--bd);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 0;
  gap: 4px;
  user-select: none;
  z-index: 10;
}
.tv-tool-btn {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--mu);
  font-size: 15px;
  cursor: pointer;
  transition: all 0.12s ease;
  position: relative;
}
.tv-tool-btn:hover {
  background: color-mix(in srgb, var(--card) 85%, var(--ac));
  color: var(--tx);
  border-color: var(--bd);
}
.tv-tool-btn.active {
  background: var(--ac);
  color: var(--onac);
  border-color: var(--ac);
  box-shadow: 0 0 8px rgba(250,204,21,0.4);
}
.tv-tool-sep {
  width: 24px;
  height: 1px;
  background: var(--bd);
  margin: 4px 0;
}

/* CENTER CANVAS AREA */
.tv-canvas-center {
  flex: 1;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  background: var(--bg);
}
.tv-legend-overlay {
  position: absolute;
  top: 10px;
  left: 14px;
  z-index: 8;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.tv-legend-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 800;
  color: var(--tx);
  text-shadow: 0 1px 4px rgba(0,0,0,0.8);
}
.tv-legend-icon {
  width: 18px;
  height: 18px;
  background: #2563eb;
  color: #fff;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 900;
}
.tv-legend-ohlcv {
  font-size: 12px;
  color: var(--mu);
  font-family: 'Roboto Mono', 'SF Mono', monospace;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  text-shadow: 0 1px 3px rgba(0,0,0,0.85);
  pointer-events: auto;
}

/* RIGHT UTILITY DOCK */
.tv-right-dock {
  width: 44px;
  min-width: 44px;
  background: color-mix(in srgb, var(--card) 98%, var(--bg));
  border-left: 1px solid var(--bd);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 0;
  gap: 4px;
  user-select: none;
  z-index: 10;
}

/* BOTTOM BAR & TABS */
.tv-footer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 38px;
  min-height: 38px;
  padding: 0 12px;
  background: color-mix(in srgb, var(--card) 96%, var(--bg));
  border-top: 1px solid var(--bd);
  user-select: none;
  font-size: 11.5px;
  gap: 12px;
}
.tv-footer-range-group {
  display: flex;
  align-items: center;
  gap: 4px;
}
.tv-footer-range-group button {
  padding: 3px 8px;
  border-radius: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--mu);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.12s;
}
.tv-footer-range-group button:hover {
  background: var(--card);
  color: var(--tx);
}
.tv-footer-range-group button.active, .tv-footer-range-group button.on {
  background: color-mix(in srgb, var(--ac) 20%, var(--card));
  color: var(--ac);
  border-color: var(--ac);
}
.tv-footer-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  background: color-mix(in srgb, var(--card) 94%, #000);
  border-top: 1px solid var(--bd);
  overflow-x: auto;
}
.tv-tab-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--mu);
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}
.tv-tab-item:hover {
  background: var(--card);
  color: var(--tx);
}
.tv-tab-item.active {
  background: color-mix(in srgb, var(--ac) 15%, var(--card));
  color: var(--ac);
  border-color: var(--ac);
}
`;

console.log('CSS snippet length:', tvCustomCss.length);
