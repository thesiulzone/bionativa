/**
 * BIONATIVA LAB - Seguimiento centralizado de Píxeles (TikTok Ads & Meta Ads)
 * Incluye soporte para PageView automático, eventos de e-commerce y relay
 * opcional hacia TikTok Events API (server-side) con deduplicación por event_id.
 */
(function (window, document) {
  'use strict';

  // Configuración centralizada de píxeles
  const PIXEL_CONFIG = {
    TIKTOK_PIXEL_ID: 'DCFGH4BC77U4IHGH9EL0',
    META_PIXEL_ID: '', // Coloca aquí tu Meta Pixel ID cuando lo tengas (ej. '123456789012345')
    TIKTOK_EVENTS_API_ENDPOINT: '/api/tiktok-events',
    CURRENCY: 'PEN'
  };

  function generateEventId(prefix) {
    return (prefix || 'evt') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
  }

  // --- Inicialización de TikTok Pixel ---
  function initTikTokPixel(pixelId) {
    if (!pixelId) return;
    !function (w, d, t) {
      w.TiktokAnalyticsObject = t;
      var ttq = w[t] = w[t] || [];
      ttq.methods = [
        'page', 'track', 'identify', 'instances', 'debug', 'on', 'off',
        'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie',
        'holdConsent', 'revokeConsent', 'grantConsent'
      ];
      ttq.setAndDefer = function (t, e) {
        t[e] = function () {
          t.push([e].concat(Array.prototype.slice.call(arguments, 0)));
        };
      };
      for (var i = 0; i < ttq.methods.length; i++) {
        ttq.setAndDefer(ttq, ttq.methods[i]);
      }
      ttq.instance = function (t) {
        var e = ttq._i[t] || [];
        for (var n = 0; n < ttq.methods.length; n++) {
          ttq.setAndDefer(e, ttq.methods[n]);
        }
        return e;
      };
      ttq.load = function (e, n) {
        var r = 'https://analytics.tiktok.com/i18n/pixel/events.js';
        var o = n && n.partner;
        ttq._i = ttq._i || {};
        ttq._i[e] = [];
        ttq._i[e]._u = r;
        ttq._t = ttq._t || {};
        ttq._t[e] = +new Date();
        ttq._o = ttq._o || {};
        ttq._o[e] = n || {};
        var a = document.createElement('script');
        a.type = 'text/javascript';
        a.async = true;
        a.src = r + '?sdkid=' + e + '&lib=' + t;
        var s = document.getElementsByTagName('script')[0];
        s.parentNode.insertBefore(a, s);
      };
      ttq.load(pixelId);
      ttq.page();
    }(window, document, 'ttq');
  }

  // --- Inicialización de Meta Pixel (Facebook Ads) ---
  function initMetaPixel(pixelId) {
    if (!pixelId) return;
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = true;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', pixelId);
    window.fbq('track', 'PageView');
  }

  // --- Envío opcional a TikTok Events API (server-side) ---
  function sendTikTokServerEvent(eventName, eventId, properties) {
    if (!PIXEL_CONFIG.TIKTOK_PIXEL_ID || !PIXEL_CONFIG.TIKTOK_EVENTS_API_ENDPOINT) return;
    try {
      var payload = {
        event: eventName,
        event_id: eventId,
        url: window.location.href,
        properties: properties || {}
      };
      if (navigator.sendBeacon) {
        var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        navigator.sendBeacon(PIXEL_CONFIG.TIKTOK_EVENTS_API_ENDPOINT, blob);
      } else {
        fetch(PIXEL_CONFIG.TIKTOK_EVENTS_API_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          keepalive: true
        }).catch(function () {});
      }
    } catch (_) {
      // Silenciar errores de red en analítica
    }
  }

  function trackBoth(ttEvent, fbEvent, payload) {
    var eventId = generateEventId(ttEvent);
    var safePayload = Object.assign({ currency: PIXEL_CONFIG.CURRENCY }, payload || {});

    if (PIXEL_CONFIG.TIKTOK_PIXEL_ID && window.ttq) {
      window.ttq.track(ttEvent, safePayload, { event_id: eventId });
      sendTikTokServerEvent(ttEvent, eventId, safePayload);
    }

    if (PIXEL_CONFIG.META_PIXEL_ID && window.fbq) {
      window.fbq('track', fbEvent, safePayload, { eventID: eventId });
    }
  }

  // Inicializar píxeles al cargar
  initTikTokPixel(PIXEL_CONFIG.TIKTOK_PIXEL_ID);
  initMetaPixel(PIXEL_CONFIG.META_PIXEL_ID);

  // API pública para eventos de e-commerce
  window.bionativaTrack = {
    config: PIXEL_CONFIG,
    viewContent: function (product) {
      if (!product) return;
      trackBoth('ViewContent', 'ViewContent', {
        content_id: String(product.id || product.sku || ''),
        content_name: String(product.name || ''),
        content_type: 'product',
        value: Number(product.price || 0)
      });
    },
    addToCart: function (product, quantity) {
      if (!product) return;
      var qty = Number(quantity || 1);
      var unitPrice = Number(product.price || 0);
      trackBoth('AddToCart', 'AddToCart', {
        content_id: String(product.id || product.sku || ''),
        content_name: String(product.name || ''),
        content_type: 'product',
        quantity: qty,
        value: Number((unitPrice * qty).toFixed(2))
      });
    },
    initiateCheckout: function (items, total) {
      var contents = Array.isArray(items)
        ? items.map(function (item) {
            return {
              content_id: String(item.id || item.sku || ''),
              content_name: String(item.name || ''),
              quantity: Number(item.quantity || 1),
              price: Number(item.price || 0)
            };
          })
        : [];
      trackBoth('InitiateCheckout', 'InitiateCheckout', {
        contents: contents,
        value: Number(total || 0)
      });
    },
    purchase: function (order) {
      if (!order) return;
      trackBoth('CompletePayment', 'Purchase', {
        content_type: 'product',
        value: Number(order.total || 0),
        order_id: String(order.orderId || '')
      });
    }
  };
})(window, document);
