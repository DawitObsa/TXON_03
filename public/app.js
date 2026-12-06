const form = document.querySelector("#bookmark-form");
const list = document.querySelector("#bookmarks");
const status = document.querySelector("#status");
const search = document.querySelector("#search");
const total = document.querySelector("#total");
let bookmarks = [];
let activeFilter = "all";

const safe = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
}[character]));

function render() {
  const query = search.value.trim().toLowerCase();
  const visible = bookmarks.filter((item) => {
    const matchesQuery = (item.title + " " + item.url).toLowerCase().includes(query);
    return matchesQuery && (activeFilter === "all" || item.favorite);
  });
  total.textContent = bookmarks.length;
  list.innerHTML = visible.length ? visible.map((item) => {
    let domain = "LINK";
    try { domain = new URL(item.url).hostname.replace("www.", ""); } catch {}
    return '<article class="card"><span class="card-domain">' + safe(domain) + '</span><h3>' +
      safe(item.title) + '</h3><a href="' + safe(item.url) + '" target="_blank" rel="noopener">' +
      safe(item.url) + '</a><div class="actions"><button class="' + (item.favorite ? "active" : "") +
      '" data-favorite="' + item.id + '">' + (item.favorite ? "★ Saved" : "☆ Save") +
      '</button><button data-delete="' + item.id + '">Remove</button></div></article>';
  }).join("") : '<p class="empty">Nothing here yet. Save a link above to start your library.</p>';
}

async function load() {
  bookmarks = await fetch("/api/bookmarks").then((response) => response.json());
  render();
}

document.querySelectorAll(".filter").forEach((button) => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter;
  document.querySelectorAll(".filter").forEach((item) => item.classList.toggle("active", item === button));
  render();
}));

search.addEventListener("input", render);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const response = await fetch("/api/bookmarks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: data.get("title"), url: data.get("url"), favorite: data.get("favorite") === "on" })
  });
  const result = await response.json();
  status.textContent = response.ok ? "Saved to the vault." : result.error;
  status.style.color = response.ok ? "#ffc857" : "#ff9d9d";
  if (response.ok) { form.reset(); await load(); }
});

list.addEventListener("click", async (event) => {
  const favoriteId = event.target.dataset.favorite;
  const deleteId = event.target.dataset.delete;
  if (favoriteId) await fetch("/api/bookmarks/" + favoriteId + "/favorite", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
  if (deleteId) await fetch("/api/bookmarks/" + deleteId, { method: "DELETE" });
  load();
});

load();


const bookmarkStream = new EventSource("/api/bookmarks/stream");
bookmarkStream.onmessage = (event) => {
  bookmarks = JSON.parse(event.data);
  render();
};
