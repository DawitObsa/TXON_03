const form = document.querySelector("#bookmark-form");
const list = document.querySelector("#bookmarks");
const status = document.querySelector("#status");

function safe(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[character]));
}

async function loadBookmarks() {
  const bookmarks = await fetch("/api/bookmarks").then((response) => response.json());
  list.innerHTML = bookmarks.map((bookmark) =>
    '<article class="card"><h2>' + safe(bookmark.title) + '</h2>' +
    '<a href="' + safe(bookmark.url) + '" target="_blank" rel="noopener">' + safe(bookmark.url) + '</a>' +
    '<div class="actions"><button class="' + (bookmark.favorite ? "active" : "") +
    '" data-favorite="' + bookmark.id + '">' + (bookmark.favorite ? "★ Favorite" : "☆ Favorite") +
    '</button><button data-delete="' + bookmark.id + '">Delete</button></div></article>'
  ).join("");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const response = await fetch("/api/bookmarks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: data.get("title"), url: data.get("url"), favorite: data.get("favorite") === "on" })
  });
  const result = await response.json();
  status.textContent = response.ok ? "Bookmark saved." : result.error;
  if (response.ok) { form.reset(); loadBookmarks(); }
});

list.addEventListener("click", async (event) => {
  if (event.target.dataset.favorite) {
    await fetch("/api/bookmarks/" + event.target.dataset.favorite + "/favorite", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}"
    });
  }
  if (event.target.dataset.delete) {
    await fetch("/api/bookmarks/" + event.target.dataset.delete, { method: "DELETE" });
  }
  loadBookmarks();
});

loadBookmarks();
