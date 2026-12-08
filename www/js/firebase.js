import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyCQOB2wHz7QfrJovEGzRLNJoFZw4jWOJBk",
  authDomain: "incident-reporter-847ec.firebaseapp.com",
  projectId: "incident-reporter-847ec",
  storageBucket: "incident-reporter-847ec.firebasestorage.app",
  messagingSenderId: "613886592463",
  appId: "1:613886592463:web:5d2674c51c3d21041bfeba"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);