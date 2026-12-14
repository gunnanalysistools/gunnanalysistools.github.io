/* Shared graph behaviour, so both graphers zoom and look alike. */
const GRAPH = {
  minor: '#f2f2f6',
  major: '#e1e1ea',
  axis: '#59546e',
  label: '#6b6780',
  font: '600 12px system-ui, sans-serif',
  zoomStep: 1.3,     // one press of + or −
  zoomSpeed: 0.005,  // scroll wheel / trackpad: raise to zoom faster

  /** How much to scale the view for one wheel event. */
  wheelFactor(e) {
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : 1);    // some mice report lines, not pixels
    const capped = Math.max(-40, Math.min(40, px));        // one mouse notch shouldn't jump too far
    return Math.exp(-capped * this.zoomSpeed * (e.ctrlKey ? 2 : 1)); // ctrlKey = trackpad pinch
  },

  clampScale: s => Math.min(5000, Math.max(2, s)),

  /** Text with a white outline, readable on top of grid lines and curves. */
  text(ctx, str, x, y) {
    ctx.save();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff';
    ctx.strokeText(str, x, y); ctx.fillText(str, x, y);
    ctx.restore();
  },
};
