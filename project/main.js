// ----- CONFIGURE FIREBASE -----
const firebaseConfig = {
  apiKey: "AIzaSyB2wDxVQGhd4pwflIV2KPrBGjTADUsX9ww",
  authDomain: "library-management-syste-f7ec0.firebaseapp.com",
  databaseURL:
    "https://library-management-syste-f7ec0-default-rtdb.firebaseio.com",
  projectId: "library-management-syste-f7ec0",
  storageBucket: "library-management-syste-f7ec0.firebasestorage.app",
  messagingSenderId: "329896346633",
  appId: "1:329896346633:web:5625cb6349edcba453e4d8",
  measurementId: "G-N6WZSM5NKK",
};

// ---------- IMPORTS ----------
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";
import {
  getDatabase,
  ref,
  set,
  push,
  get,
  update,
  remove,
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// ---------- PAGE DETECTION ----------
function getCurrentPage() {
  const path = window.location.pathname;
  if (path.endsWith("register.html")) return "register";
  if (path.endsWith("admin-dashboard.html")) return "admin-dashboard";
  if (path.endsWith("student-dashboard.html")) return "student-dashboard";
  if (path.endsWith("librarian-dashboard.html")) return "librarian-dashboard";
  if (path.endsWith("technician-dashboard.html")) return "technician-dashboard";
  return "login"; // Default to login page
}

// ---------- AUTH STATE MANAGEMENT ----------
let currentUserRole = null;

function setupAuthStateListener() {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      currentUserRole = await getUserRole(user.uid);
      console.log("User logged in:", user.email, "Role:", currentUserRole);

      // Update UI elements if they exist on current page
      const userEmail = document.getElementById("user-email");
      const userRole = document.getElementById("user-role");
      if (userEmail) userEmail.textContent = user.email;
      if (userRole) userRole.textContent = currentUserRole;

      // Refresh register page access
      if (getCurrentPage() === "register") {
        handleRegisterPageAccess();
      }
    } else {
      currentUserRole = null;
      console.log("User logged out");
      if (getCurrentPage() === "register") {
        handleRegisterPageAccess();
      }
    }
  });
}

// ---------- REGISTER PAGE ACCESS HANDLING ----------
function handleRegisterPageAccess() {
  const registerForm = document.getElementById("register-form");
  const registerStatus = document.getElementById("register-status");

  if (!registerForm || !registerStatus) return;

  if (currentUserRole === "admin") {
    registerForm.style.display = "block";
    registerStatus.style.display = "none";
  } else if (currentUserRole) {
    registerStatus.textContent = "Only admins can create new accounts.";
    registerStatus.className = "status-message status-error";
    registerStatus.style.display = "block";
    registerForm.style.display = "none";
  } else {
    registerStatus.textContent =
      "You must be logged in as an admin to register new users.";
    registerStatus.className = "status-message status-error";
    registerStatus.style.display = "block";
    registerForm.style.display = "none";
  }
}

// Helper: Wait for auth to settle
function waitForAuth() {
  return new Promise((resolve) => {
    if (auth.currentUser) return resolve(auth.currentUser);
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve(user);
    });
  });
}

// ---------- GOOGLE DRIVE API SETUP ----------
const GOOGLE_CLIENT_ID =
  "329896346633-fvlhdbq4nvlfj3mmeqobf5bhhev7cfnk.apps.googleusercontent.com";
const GOOGLE_API_SCOPE = "https://www.googleapis.com/auth/drive.file";

function initGoogleDriveClient() {
  if (typeof gapi === "undefined") {
    console.log("Google API not loaded yet");
    return;
  }

  gapi.load("client:auth2", () => {
    gapi.client
      .init({
        clientId: GOOGLE_CLIENT_ID,
        scope: GOOGLE_API_SCOPE,
      })
      .then(() => {
        console.log("Google Drive API initialized");
        const signInButton = document.getElementById("btn-signin-google");
        if (signInButton && gapi.auth2.getAuthInstance().isSignedIn.get()) {
          signInButton.textContent = "Signed in to Google";
          signInButton.disabled = true;
        } else if (signInButton) {
          signInButton.textContent = "Sign in to Google";
          signInButton.disabled = false;
        }
      })
      .catch((error) => {
        console.error("Google API initialization failed:", error);
        const uploadStatus = document.getElementById("upload-status");
        if (uploadStatus) {
          uploadStatus.textContent = "Google API initialization failed";
          uploadStatus.style.color = "red";
        }
      });
  });
}

// ---------- PAGE-SPECIFIC INITIALIZATION ----------
document.addEventListener("DOMContentLoaded", function () {
  const currentPage = getCurrentPage();

  switch (currentPage) {
    case "login":
      initLoginPage();
      break;
    case "register":
      initRegisterPage();
      break;
    case "admin-dashboard":
      initAdminDashboard();
      break;
    case "student-dashboard":
      initStudentDashboard();
      break;
    default:
      if (currentPage.includes("dashboard")) {
        initDashboardCommon();
      }
  }

  setupAuthStateListener();
});

// ---------- LOGIN PAGE ----------
function initLoginPage() {
  const loginForm = document.getElementById("login-form");
  const authStatus = document.getElementById("auth-status");
  const createAdminLink = document.getElementById("create-admin-link");

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const email = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-pass").value;

      if (!email || !password) {
        showStatus(authStatus, "Please fill in all fields", "error");
        return;
      }

      showStatus(authStatus, "Signing in...", "info");

      try {
        await signInWithEmailAndPassword(auth, email, password);
        showStatus(authStatus, "Login successful! Redirecting...", "success");
        setTimeout(() => redirectToRoleDashboard(currentUserRole), 1500);
      } catch (error) {
        showStatus(authStatus, "Login failed: " + error.message, "error");
      }
    });
  }

  if (createAdminLink) {
    createAdminLink.addEventListener("click", async (e) => {
      e.preventDefault();
      const email = prompt("Enter admin email (e.g. admin@example.com)");
      const pass = prompt("Password (min 6 chars)");

      if (!email || !pass || pass.length < 6) return;

      try {
        const cred = await createUserWithEmailAndPassword(auth, email, pass);
        await set(ref(db, "users/" + cred.user.uid), {
          email,
          role: "admin",
          createdAt: Date.now(),
        });
        showStatus(authStatus, "Demo admin created. Login now.", "success");
        document.getElementById("login-email").value = email;
        document.getElementById("login-pass").value = pass;
      } catch (error) {
        showStatus(authStatus, "Failed: " + error.message, "error");
      }
    });
  }
}

// ---------- REGISTER PAGE ----------
function initRegisterPage() {
  const registerForm = document.getElementById("register-form");
  const registerStatus = document.getElementById("register-status");

  // Initial check (will be updated by auth listener)
  handleRegisterPageAccess();

  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const user = await waitForAuth();
      if (!user) {
        showStatus(registerStatus, "You must be logged in as admin.", "error");
        return;
      }

      const role = await getUserRole(user.uid);
      if (role !== "admin") {
        showStatus(registerStatus, "Only admins can create users.", "error");
        return;
      }

      const email = document.getElementById("reg-email").value.trim();
      const password = document.getElementById("reg-pass").value.trim();
      const userRole = document.getElementById("reg-role").value;

      if (!email || !password) {
        showStatus(registerStatus, "Please fill all fields", "error");
        return;
      }

      showStatus(registerStatus, "Creating account...", "info");

      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );
        await set(ref(db, "users/" + cred.user.uid), {
          email,
          role: userRole,
          createdAt: Date.now(),
        });

        showStatus(registerStatus, "User created! Redirecting...", "success");
        registerForm.reset();

        // Redirect to admin dashboard after success
        setTimeout(() => redirectToRoleDashboard("admin"), 1200);
      } catch (error) {
        showStatus(registerStatus, "Error: " + error.message, "error");
      }
    });
  }

  // Navigation buttons
  const buttonContainer = document.createElement("div");
  buttonContainer.className = "button-group";
  buttonContainer.style.marginTop = "20px";

  const backButton = document.createElement("button");
  backButton.textContent = "Back to Dashboard";
  backButton.className = "btn btn-secondary";
  backButton.onclick = () =>
    redirectToRoleDashboard(currentUserRole || "student");

  const loginButton = document.createElement("button");
  loginButton.textContent = "Go to Login";
  loginButton.className = "btn";
  loginButton.onclick = () => (window.location.href = "index.html");

  buttonContainer.appendChild(backButton);
  buttonContainer.appendChild(loginButton);

  const authFooter = document.querySelector(".auth-footer");
  if (authFooter) authFooter.appendChild(buttonContainer);
}

// ---------- ADMIN DASHBOARD ----------
function initAdminDashboard() {
  initDashboardCommon();
  initGoogleDriveClient();

  const btnSaveBook = document.getElementById("btn-save-book");
  const btnClearBook = document.getElementById("btn-clear-book");
  const btnSearch = document.getElementById("btn-search");
  const btnIssue = document.getElementById("btn-issue");
  const btnReturn = document.getElementById("btn-return");
  const btnRenew = document.getElementById("btn-renew");
  const btnReserve = document.getElementById("btn-reserve");
  const btnExportJson = document.getElementById("btn-export-json");
  const btnRepairCounts = document.getElementById("btn-repair-counts");
  const btnUploadDrive = document.getElementById("btn-upload-drive");
  const btnSigninGoogle = document.getElementById("btn-signin-google");

  if (btnSaveBook) btnSaveBook.addEventListener("click", saveBook);
  if (btnClearBook) btnClearBook.addEventListener("click", clearBookForm);
  if (btnSearch)
    btnSearch.addEventListener("click", () =>
      loadBooks(document.getElementById("search-q").value.trim())
    );
  if (btnIssue) btnIssue.addEventListener("click", issueBook);
  if (btnReturn)
    btnReturn.addEventListener("click", () =>
      returnTx(document.getElementById("tx-id").value.trim())
    );
  if (btnRenew)
    btnRenew.addEventListener("click", () =>
      renewTx(document.getElementById("tx-id").value.trim())
    );
  if (btnReserve)
    btnReserve.addEventListener("click", () =>
      alert("Reserve prototype – implement in DB.")
    );
  if (btnExportJson) btnExportJson.addEventListener("click", exportJson);
  if (btnRepairCounts) btnRepairCounts.addEventListener("click", repairCounts);
  if (btnSigninGoogle)
    btnSigninGoogle.addEventListener("click", handleGoogleSignIn);
  if (btnUploadDrive) btnUploadDrive.addEventListener("click", uploadToDrive);

  loadUsers();
  loadBooks();
  loadTransactions();
  loadOnlineBooks();
  updateReports();
}

// ---------- STUDENT DASHBOARD ----------
function initStudentDashboard() {
  initDashboardCommon();
  const btnSearch = document.getElementById("btn-search");
  if (btnSearch)
    btnSearch.addEventListener("click", () =>
      loadBooks(document.getElementById("search-q").value.trim())
    );
  loadBooks();
  loadOnlineBooks();
  loadMyBooks();
}

// ---------- COMMON DASHBOARD FUNCTIONS ----------
function initDashboardCommon() {
  const logoutBtn = document.getElementById("btn-logout");
  const navLinks = document.querySelectorAll(".nav-link");
  const panels = document.querySelectorAll(".panel");

  navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      navLinks.forEach((nav) => nav.classList.remove("active"));
      link.classList.add("active");
      panels.forEach((p) => (p.style.display = "none"));
      const panel = document.getElementById(`panel-${link.dataset.panel}`);
      if (panel) panel.style.display = "block";
    });
  });

  window.showPanel = (name) => {
    navLinks.forEach((nav) => nav.classList.remove("active"));
    panels.forEach((p) => (p.style.display = "none"));
    const link = document.querySelector(`[data-panel="${name}"]`);
    if (link) link.classList.add("active");
    const panel = document.getElementById(`panel-${name}`);
    if (panel) panel.style.display = "block";
  };

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await signOut(auth);
      window.location.href = "index.html";
    });
  }

  onAuthStateChanged(auth, (user) => {
    if (user) loadDashboardData();
  });
}

// ---------- UTILITY FUNCTIONS ----------
async function getUserRole(uid) {
  try {
    const snap = await get(ref(db, "users/" + uid));
    return snap.exists() ? snap.val().role : null;
  } catch (e) {
    console.error(e);
    return null;
  }
}

function showStatus(element, message, type) {
  if (!element) return;
  element.textContent = message;
  element.className = "status-message";
  element.classList.add(
    type === "success"
      ? "status-success"
      : type === "error"
      ? "status-error"
      : "status-info"
  );
  element.style.display = "block";
}

function redirectToRoleDashboard(role) {
  const map = {
    admin: "admin-dashboard.html",
    student: "student-dashboard.html",
    librarian: "librarian-dashboard.html",
    technician: "technician-dashboard.html",
  };
  window.location.href = map[role] || "student-dashboard.html";
}

// ---------- DASHBOARD DATA ----------
async function loadDashboardData() {
  try {
    const [booksSnap, txSnap] = await Promise.all([
      get(ref(db, "books")),
      get(ref(db, "transactions")),
    ]);
    const totalBooks = booksSnap.exists()
      ? Object.keys(booksSnap.val()).length
      : 0;
    const totalCopies = booksSnap.exists()
      ? Object.values(booksSnap.val()).reduce((s, b) => s + (b.copies || 0), 0)
      : 0;
    const activeTx = txSnap.exists()
      ? Object.values(txSnap.val()).filter((t) => !t.returnedAt).length
      : 0;
    const overdue = txSnap.exists()
      ? Object.values(txSnap.val()).filter(
          (t) => !t.returnedAt && t.dueAt < Date.now()
        ).length
      : 0;

    const els = [
      "stat-total-books",
      "stat-total-copies",
      "stat-active-loans",
      "stat-overdue",
    ]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    els[0] && (els[0].textContent = totalBooks);
    els[1] && (els[1].textContent = totalCopies);
    els[2] && (els[2].textContent = activeTx);
    els[3] && (els[3].textContent = overdue);
  } catch (e) {
    console.error(e);
  }
}

// ---------- BOOK MANAGEMENT ----------
async function saveBook() {
  const user = auth.currentUser;
  if (!user) return alert("Login required");
  const role = await getUserRole(user.uid);
  if (!["admin", "librarian"].includes(role))
    return alert("Admins/Librarians only");

  const id = document.getElementById("book-id").value.trim() || null;
  const title = document.getElementById("book-title").value.trim();
  const author = document.getElementById("book-author").value.trim();
  const subject = document.getElementById("book-subject").value.trim();
  const copies = parseInt(document.getElementById("book-copies").value) || 1;

  if (!title) return alert("Title required");

  try {
    const path = id ? `books/${id}` : `books/${push(ref(db, "books")).key}`;
    await set(ref(db, path), {
      id: id || path.split("/").pop(),
      title,
      author,
      subject,
      copies,
      available: copies,
    });
    alert("Book saved");
    loadBooks();
  } catch (e) {
    alert("Error: " + e.message);
  }
}

function clearBookForm() {
  [
    "book-id",
    "book-title",
    "book-author",
    "book-subject",
    "book-copies",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
}

async function loadBooks(q = "") {
  const tbody = document.querySelector("#books-table tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  const role = auth.currentUser
    ? await getUserRole(auth.currentUser.uid)
    : null;

  const snap = await get(ref(db, "books"));
  if (!snap.exists()) return;

  Object.entries(snap.val()).forEach(([k, b]) => {
    if (
      q &&
      !`${b.title} ${b.author} ${b.subject}`
        .toLowerCase()
        .includes(q.toLowerCase())
    )
      return;
    const tr = document.createElement("tr");
    const actions = ["admin", "librarian"].includes(role)
      ? `<button data-id='${b.id}' class='btn-edit-book'>Edit</button> <button data-id='${b.id}' class='btn-del-book'>Delete</button>`
      : "";
    tr.innerHTML = `<td>${b.title}</td><td>${b.author}</td><td>${
      b.subject
    }</td><td>${b.available || 0}/${b.copies || 0}</td><td>${actions}</td>`;
    tbody.appendChild(tr);
  });
}

// ---------- USER MANAGEMENT ----------
async function loadUsers() {
  const tbody = document.querySelector("#users-table tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  const snap = await get(ref(db, "users"));
  if (!snap.exists()) return;
  Object.entries(snap.val()).forEach(([uid, u]) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${u.email}</td><td>${
      u.role || "student"
    }</td><td>${new Date(
      u.createdAt
    ).toLocaleDateString()}</td><td><button data-uid='${uid}' class='btn-edit-user'>Edit</button> <button data-uid='${uid}' class='btn-del-user'>Delete</button></td>`;
    tbody.appendChild(tr);
  });
}

document.addEventListener("click", async (e) => {
  if (e.target.classList.contains("btn-del-user")) {
    if (confirm("Delete user?")) {
      await remove(ref(db, "users/" + e.target.dataset.uid));
      loadUsers();
    }
  }
  if (e.target.classList.contains("btn-edit-user")) {
    const snap = await get(ref(db, "users/" + e.target.dataset.uid));
    if (snap.exists()) {
      const u = snap.val();
      const role = prompt("New role", u.role);
      if (role) {
        await update(ref(db, "users/" + e.target.dataset.uid), { role });
        loadUsers();
      }
    }
  }
  if (e.target.classList.contains("btn-del-book")) {
    if (confirm("Delete book?")) {
      await remove(ref(db, "books/" + e.target.dataset.id));
      loadBooks();
    }
  }
  if (e.target.classList.contains("btn-edit-book")) {
    const snap = await get(ref(db, "books/" + e.target.dataset.id));
    if (snap.exists()) {
      const b = snap.val();
      document.getElementById("book-id").value = b.id;
      document.getElementById("book-title").value = b.title;
      document.getElementById("book-author").value = b.author;
      document.getElementById("book-subject").value = b.subject;
      document.getElementById("book-copies").value = b.copies;
    }
  }
});

// ---------- CIRCULATION ----------
async function issueBook() {
  const user = auth.currentUser;
  if (!user) return alert("Login required");
  const role = await getUserRole(user.uid);
  if (!["admin", "student", "librarian"].includes(role))
    return alert("Permission denied");

  const bookId = document.getElementById("issue-book-id").value.trim();
  const email = document.getElementById("issue-user-email").value.trim();
  const days = parseInt(document.getElementById("issue-days").value) || 14;

  if (!bookId || !email) return alert("Fill book ID and email");

  const bookSnap = await get(ref(db, "books/" + bookId));
  if (!bookSnap.exists() || (bookSnap.val().available || 0) <= 0)
    return alert("Book unavailable");

  const usersSnap = await get(ref(db, "users"));
  let uid = null;
  usersSnap.forEach((s) => {
    if (s.val().email === email) uid = s.key;
  });
  if (!uid) return alert("User not found");

  const txRef = push(ref(db, "transactions"));
  await set(txRef, {
    id: txRef.key,
    bookId,
    userId: uid,
    userEmail: email,
    issuedAt: Date.now(),
    dueAt: Date.now() + days * 86400000,
    returnedAt: null,
    renewCount: 0,
  });
  await update(ref(db, "books/" + bookId), {
    available: bookSnap.val().available - 1,
  });
  alert("Issued! TxID: " + txRef.key);
  loadTransactions();
}

async function returnTx(id) {
  const snap = await get(ref(db, "transactions/" + id));
  if (!snap.exists() || snap.val().returnedAt)
    return alert("Invalid/Already returned");
  await update(ref(db, "transactions/" + id), { returnedAt: Date.now() });
  const book = (await get(ref(db, "books/" + snap.val().bookId))).val();
  await update(ref(db, "books/" + snap.val().bookId), {
    available: (book.available || 0) + 1,
  });
  alert("Returned");
  loadTransactions();
}

async function renewTx(id) {
  const snap = await get(ref(db, "transactions/" + id));
  if (!snap.exists() || snap.val().returnedAt) return alert("Invalid");
  const due = (snap.val().dueAt || Date.now()) + 7 * 86400000;
  await update(ref(db, "transactions/" + id), {
    dueAt: due,
    renewCount: (snap.val().renewCount || 0) + 1,
  });
  alert("Renewed +7 days");
  loadTransactions();
}

async function loadTransactions() {
  const tbody = document.querySelector("#tx-table tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  const snap = await get(ref(db, "transactions"));
  if (snap.exists()) {
    Object.values(snap.val()).forEach((t) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${t.id}</td><td>${t.bookId}</td><td>${
        t.userEmail
      }</td><td>${t.dueAt ? new Date(t.dueAt).toLocaleString() : ""}</td><td>${
        t.returnedAt ? new Date(t.returnedAt).toLocaleString() : ""
      }</td>`;
      tbody.appendChild(tr);
    });
  }
}

async function updateReports() {
  const [booksSnap, txSnap] = await Promise.all([
    get(ref(db, "books")),
    get(ref(db, "transactions")),
  ]);
  const totalBooks = booksSnap.exists()
    ? Object.keys(booksSnap.val()).length
    : 0;
  const totalCopies = booksSnap.exists()
    ? Object.values(booksSnap.val()).reduce((s, b) => s + (b.copies || 0), 0)
    : 0;
  const active = txSnap.exists()
    ? Object.values(txSnap.val()).filter((t) => !t.returnedAt).length
    : 0;

  const summary = document.getElementById("report-summary");
  if (summary)
    summary.innerHTML = `Books: ${totalBooks} | Copies: ${totalCopies} | Active: ${active}`;
}

async function exportJson() {
  const snap = await get(ref(db));
  const output = document.getElementById("output");
  if (output) output.textContent = JSON.stringify(snap.val(), null, 2);
}

async function repairCounts() {
  const [booksSnap, txSnap] = await Promise.all([
    get(ref(db, "books")),
    get(ref(db, "transactions")),
  ]);
  const books = booksSnap.val() || {};
  const active = {};
  Object.values(txSnap.val() || {}).forEach((t) => {
    if (!t.returnedAt) active[t.bookId] = (active[t.bookId] || 0) + 1;
  });
  for (const id in books) {
    const avail = Math.max(0, (books[id].copies || 0) - (active[id] || 0));
    await update(ref(db, "books/" + id), { available: avail });
  }
  alert("Counts repaired");
  loadBooks();
}

async function handleGoogleSignIn() {
  try {
    await gapi.auth2.getAuthInstance().signIn();
    document.getElementById("btn-signin-google").textContent = "Signed in";
    document.getElementById("btn-signin-google").disabled = true;
  } catch (e) {
    alert("Sign-in failed");
  }
}

async function uploadToDrive() {
  const user = auth.currentUser;
  if (!user || (await getUserRole(user.uid)) !== "admin")
    return alert("Admin only");
  if (!gapi.auth2.getAuthInstance().isSignedIn.get())
    return alert("Sign in to Google");

  const file = document.getElementById("book-file").files[0];
  const title = document.getElementById("drive-book-title").value.trim();
  const author = document.getElementById("drive-book-author").value.trim();
  if (!file || !title) return alert("File and title required");

  const status = document.getElementById("upload-status");
  status.textContent = "Uploading...";

  try {
    await gapi.client.load("drive", "v3");
    const metadata = {
      name: file.name,
      mimeType: file.type,
      parents: ["root"],
    };
    const form = new FormData();
    form.append(
      "metadata",
      new Blob([JSON.stringify(metadata)], { type: "application/json" })
    );
    form.append("file", file);

    const res = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${
            gapi.auth2.getAuthInstance().currentUser.get().getAuthResponse()
              .access_token
          }`,
        },
        body: form,
      }
    );
    const data = await res.json();
    const link = `https://drive.google.com/file/d/${data.id}/view`;

    const refBook = push(ref(db, "onlineBooks"));
    await set(refBook, {
      id: refBook.key,
      title,
      author,
      fileName: file.name,
      fileSize: (file.size / 1024 / 1024).toFixed(2),
      fileId: data.id,
      driveLink: link,
      uploadedAt: Date.now(),
      uploadedBy: user.email,
    });

    status.textContent = "Uploaded!";
    status.style.color = "green";
    loadOnlineBooks();
  } catch (e) {
    status.textContent = "Failed: " + e.message;
    status.style.color = "red";
  }
}

async function loadOnlineBooks() {
  const tbody = document.querySelector("#online-books-table tbody");
  if (!tbody) return;
  tbody.innerHTML = "<tr><td colspan='5'>Loading...</td></tr>";
  const role = auth.currentUser
    ? await getUserRole(auth.currentUser.uid)
    : null;
  const snap = await get(ref(db, "onlineBooks"));
  tbody.innerHTML = "";
  if (snap.exists()) {
    Object.values(snap.val()).forEach((b) => {
      const del =
        role === "admin"
          ? `<button data-id="${b.id}" data-file-id="${b.fileId}" class="btn btn-danger btn-del-online-book">Delete</button>`
          : "";
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${b.title}</td><td>${
        b.author || "N/A"
      }</td><td><a href="${
        b.driveLink
      }" target="_blank">View</a></td><td>${new Date(
        b.uploadedAt
      ).toLocaleDateString()}</td><td>${del}</td>`;
      tbody.appendChild(tr);
    });
  } else {
    tbody.innerHTML = "<tr><td colspan='5'>No online books</td></tr>";
  }
}

document.addEventListener("click", async (e) => {
  if (e.target.classList.contains("btn-del-online-book")) {
    if (!confirm("Delete from Drive?")) return;
    try {
      const token = gapi.auth2
        .getAuthInstance()
        .currentUser.get()
        .getAuthResponse().access_token;
      await fetch(
        `https://www.googleapis.com/drive/v3/files/${e.target.dataset.fileId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      await remove(ref(db, "onlineBooks/" + e.target.dataset.id));
      alert("Deleted");
      loadOnlineBooks();
    } catch (e) {
      alert("Delete failed");
    }
  }
});

async function loadMyBooks() {
  const tbody = document.querySelector("#my-books-table tbody");
  if (!tbody || !auth.currentUser) return;
  tbody.innerHTML = "";
  const snap = await get(ref(db, "transactions"));
  if (!snap.exists()) return;
  Object.values(snap.val()).forEach((t) => {
    if (t.userEmail === auth.currentUser.email && !t.returnedAt) {
      const tr = document.createElement("tr");
      const due = new Date(t.dueAt);
      const status =
        due < new Date()
          ? "<span style='color:red'>Overdue</span>"
          : "<span style='color:green'>On time</span>";
      tr.innerHTML = `<td>${
        t.bookId
      }</td><td>${due.toLocaleDateString()}</td><td>${status}</td><td><button class="btn btn-warning" onclick="renewTx('${
        t.id
      }')">Renew</button></td>`;
      tbody.appendChild(tr);
    }
  });
}

window.onload = initGoogleDriveClient;
