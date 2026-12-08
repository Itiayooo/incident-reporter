import { auth } from "./firebase.js";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const authScreen = document.getElementById("auth-screen");
const mainScreen = document.getElementById("main-screen");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const errorBox = document.getElementById("auth-error");

function showError(err) {
    const messages = {
        "auth/invalid-credential": "Wrong email or password.",
        "auth/email-already-in-use": "That email already has an account.",
        "auth/weak-password": "Password must be at least 6 characters.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/missing-password": "Enter your password."
    };
    errorBox.textContent = messages[err.code] || err.message;
}

document.getElementById("register-btn").addEventListener("click", async () => {
    errorBox.textContent = "";
    try {
        await createUserWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
    } catch (err) { showError(err); }
});

document.getElementById("login-btn").addEventListener("click", async () => {
    errorBox.textContent = "";
    try {
        await signInWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
    } catch (err) { showError(err); }
});

document.getElementById("logout-btn").addEventListener("click", () => signOut(auth));

// Runs on app start and whenever the user logs in or out
onAuthStateChanged(auth, (user) => {
    if (user) {
        document.getElementById("user-email").textContent = user.email;
        authScreen.classList.add("hidden");
        mainScreen.classList.remove("hidden");
    } else {
        mainScreen.classList.add("hidden");
        authScreen.classList.remove("hidden");
    }
});