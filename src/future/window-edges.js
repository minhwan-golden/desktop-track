/**
 * Future track source. Not used by the running app.
 *
 * A later version can drive along the top edges of open windows, the way
 * some desktop pets walk title bars. Build a track with the same shape
 * createLoopTrack() returns (arc-length samples, pointAt, nearest) from
 * work-area-relative rects {x, y, width, height}, and hand it to the
 * simulator in place of the desktop loop. Return null until that exists.
 *
 * @param {Array<{x:number,y:number,width:number,height:number}>} _windows
 * @returns {null}
 */
function trackFromWindowTops(_windows) {
  return null;
}

if (typeof module === 'object' && module.exports) {
  module.exports = { trackFromWindowTops };
}
