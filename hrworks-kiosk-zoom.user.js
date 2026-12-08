// ==UserScript==
// @name         HR WORKS kiosk camera zoom
// @namespace    hrworks-kiosk-zoom
// @version      1.0.0
// @description  Applies digital zoom to the kiosk camera so QR codes on phones are easier to scan.
// @match        https://kiosk.hrworks.de/*
// @match        https://time.hrworks.de/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// Bump @version whenever this file changes, otherwise Tampermonkey
// will not pick up the update from the hosting URL.

(function () {
  'use strict';

  // Desired zoom factor. It is clamped to the range the camera reports.
  var ZOOM_FACTOR = 2;

  function applyZoom() {
    document.querySelectorAll('video').forEach(function (video) {
      var stream = video.srcObject;
      if (!stream || !stream.getVideoTracks) return;

      stream.getVideoTracks().forEach(function (track) {
        // Each new camera stream gets a new track, so this flag resets
        // automatically when the page restarts the camera.
        if (track._kioskZoomDone) return;

        var caps = track.getCapabilities ? track.getCapabilities() : {};
        if (!caps.zoom) {
          track._kioskZoomDone = true;
          console.log('[kiosk-zoom] camera does not expose zoom');
          return;
        }

        var zoom = Math.min(caps.zoom.max, Math.max(caps.zoom.min, ZOOM_FACTOR));
        track.applyConstraints({ advanced: [{ zoom: zoom }] })
          .then(function () {
            track._kioskZoomDone = true;
            console.log('[kiosk-zoom] zoom set to ' + zoom);
          })
          .catch(function (err) {
            console.log('[kiosk-zoom] failed to set zoom: ' + err);
          });
      });
    });
  }

  // The camera can start or restart at any time, so keep checking.
  setInterval(applyZoom, 1000);
})();
