// Registrazione Service Worker per installazione come App su Android / iOS
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => console.log('Service Worker registrato:', reg.scope))
      .catch((err) => console.warn('Errore registrazione SW:', err));
  });
}

// Helper posizione GPS (funziona su HTTPS come GitHub Pages; in locale file:// spesso viene bloccato)
function ottieniPosizioneGPS(callbackSuccess, callbackError) {
  if (!navigator.geolocation) {
    if (callbackError) callbackError(new Error('Geolocalizzazione non supportata dal browser.'));
    return;
  }

  const opzioni = {
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0
  };

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      if (callbackSuccess) {
        callbackSuccess({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp
        });
      }
    },
    (err) => {
      let msg = 'Errore GPS sconosciuto.';
      if (err.code === 1) msg = 'Permesso GPS negato. Controlla i permessi del browser.';
      else if (err.code === 2) msg = 'Posizione GPS non disponibile (segnale assente o in locale).';
      else if (err.code === 3) msg = 'Timeout nella lettura del segnale GPS.';
      if (callbackError) callbackError(new Error(msg));
    },
    opzioni
  );
}
