import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, get, set, push, update, onValue, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getAuth, signInAnonymously, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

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
export const db = getDatabase(app);
export const auth = getAuth(app);
export { ref, get, set, push, update, onValue, serverTimestamp, signInAnonymously, signInWithEmailAndPassword, signOut, onAuthStateChanged };
