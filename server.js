const express = require("express");
const fs = require("fs/promises");
const path = require("path");

const app = express();
const port = process.env.PORT || 3000;
const filePath = path.join(__dirname, "data", "bookmarks.json");
const bookmarkClients = new Set();

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

async function readBookmarks() {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}
async function saveBookmarks(bookmarks) {
  await fs.writeFile(filePath, JSON.stringify(bookmarks, null, 2) + "\n");
}
function nextId(items) {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

app.get("/api/bookmarks/stream", async (req, res, next) => {
  try {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    res.write("data: " + JSON.stringify(await readBookmarks()) + "\\n\\n");
    bookmarkClients.add(res);
    req.on("close", () => bookmarkClients.delete(res));
  } catch (error) { next(error); }
});

function broadcastBookmarks(bookmarks) {
  const payload = "data: " + JSON.stringify(bookmarks) + "\\n\\n";
  for (const client of bookmarkClients) client.write(payload);
}

app.get("/api/bookmarks", async (_req, res, next) => {
  try { res.json(await readBookmarks()); } catch (error) { next(error); }
});

app.post("/api/bookmarks", async (req, res, next) => {
  try {
    const title = String(req.body?.title || "").trim();
    const url = String(req.body?.url || "").trim();
    if (!title || !url) return res.status(400).json({ error: "Title and URL are required." });
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Invalid protocol");
    const bookmarks = await readBookmarks();
    const bookmark = { id: nextId(bookmarks), title, url: parsed.toString(), favorite: Boolean(req.body.favorite) };
    bookmarks.push(bookmark);
    await saveBookmarks(bookmarks);
    broadcastBookmarks(bookmarks);
    res.status(201).json(bookmark);
  } catch (error) {
    if (error instanceof TypeError || error.message === "Invalid protocol") {
      return res.status(400).json({ error: "Enter a valid HTTP or HTTPS URL." });
    }
    next(error);
  }
});

app.delete("/api/bookmarks/:id", async (req, res, next) => {
  try {
    const bookmarks = await readBookmarks();
    const remaining = bookmarks.filter((item) => item.id !== Number(req.params.id));
    if (remaining.length === bookmarks.length) return res.status(404).json({ error: "Bookmark not found." });
    await saveBookmarks(remaining);
    broadcastBookmarks(remaining);
    res.status(204).end();
  } catch (error) { next(error); }
});

app.patch("/api/bookmarks/:id/favorite", async (req, res, next) => {
  try {
    const bookmarks = await readBookmarks();
    const bookmark = bookmarks.find((item) => item.id === Number(req.params.id));
    if (!bookmark) return res.status(404).json({ error: "Bookmark not found." });
    bookmark.favorite = typeof req.body?.favorite === "boolean" ? req.body.favorite : !bookmark.favorite;
    await saveBookmarks(bookmarks);
    broadcastBookmarks(bookmarks);
    res.json(bookmark);
  } catch (error) { next(error); }
});

app.listen(port, () => console.log("TXON_03 running at http://localhost:" + port));
