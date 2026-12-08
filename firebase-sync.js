import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  push,
  onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const firebaseConfig = {
  apiKey: "AIzaSyAtcAlogYmUJQMSZcmA2HkjICXiYPy248o",
  authDomain: "gestionepersonale-aaf13.firebaseapp.com",
  databaseURL: "https://gestionepersonale-aaf13-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "gestionepersonale-aaf13",
  storageBucket: "gestionepersonale-aaf13.firebasestorage.app",
  messagingSenderId: "194957805188",
  appId: "1:194957805188:web:7a35fa65e6a7cb7fe024d1"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

export async function registraLetturaQR(percorso, codiceQR, operatore = "") {
  const payload = {
    qr: codiceQR,
    operatore: operatore || "non_specificato",
    gpsStato: "standby",
    timestamp: Date.now(),
    aggiornatoAlle: new Date().toISOString()
  };
  await set(ref(db, percorso), payload);
  await push(ref(db, `${percorso}_storico`), payload);
  return payload;
}

export function ascoltaUltimaLetturaQR(percorso, callback) {
  return onValue(
    ref(db, percorso),
    (snapshot) => {
      callback(snapshot.val(), null);
    },
    (error) => {
      callback(null, error);
    }
  );
}
