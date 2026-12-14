// ==UserScript==
// @name         HR WORKS kiosk camera zoom
// @namespace    hrworks-kiosk-zoom
// @version      1.1.0
// @description  Applies digital zoom to the kiosk camera so QR codes on phones are easier to scan.
// @match        https://kiosk.hrworks.de/*
// @match        https://time.hrworks.de/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

// Bump @version whenever this file changes, otherwise Tampermonkey
// will not pick up the update from the hosting URL.

(function () {
  'use strict';

  // Desired zoom factor. It is clamped to the range the camera reports.
  var ZOOM_FACTOR = 2;

  // Show a small status badge in the bottom-left corner of the page.
  // Set to false once everything works.
  var DEBUG = true;

  // How many times to re-check a track before giving up on zoom support.
  // Android often reports camera capabilities a moment after the stream starts.
  var MAX_TRIES = 15;

  var tracks = [];
  var status = 'script loaded, waiting for camera';

  function renderBadge() {
    if (!DEBUG || !document.body) return;
    var badge = document.getElementById('kiosk-zoom-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'kiosk-zoom-badge';
      badge.style.cssText =
        'position:fixed;left:4px;bottom:4px;z-index:2147483647;' +
        'padding:2px 6px;font:12px sans-serif;color:#fff;' +
        'background:rgba(0,0,0,0.6);border-radius:4px;pointer-events:none;';
      document.body.appendChild(badge);
    }
    badge.textContent = 'zoom: ' + status;
  }

  function setStatus(text) {
    status = text;
    console.log('[kiosk-zoom] ' + text);
    renderBadge();
  }

  function remember(stream) {
    if (!stream || !stream.getVideoTracks) return;
    stream.getVideoTracks().forEach(function (track) {
      if (tracks.indexOf(track) === -1) tracks.push(track);
    });
  }

  // Catch every camera stream the page requests, even if it is never
  // attached to a <video> element we can find.
  var mediaDevices = navigator.mediaDevices;
  if (mediaDevices && mediaDevices.getUserMedia) {
    var originalGetUserMedia = mediaDevices.getUserMedia.bind(mediaDevices);
    mediaDevices.getUserMedia = function (constraints) {
      return originalGetUserMedia(constraints).then(function (stream) {
        remember(stream);
        setStatus('camera stream detected');
        return stream;
      });
    };
  } else {
    setStatus('getUserMedia not available');
  }

  // Fallback: also look for streams on <video> elements, including
  // same-origin iframes.
  function collectFromDocument(doc) {
    if (!doc) return;
    doc.querySelectorAll('video').forEach(function (video) {
      remember(video.srcObject);
    });
    doc.querySelectorAll('iframe').forEach(function (frame) {
      try {
        collectFromDocument(frame.contentDocument);
      } catch (err) {
        // Cross-origin iframe, cannot be inspected.
      }
    });
  }

  function zoomTrack(track) {
    if (track._kioskZoomDone || track._kioskZoomBusy) return;
