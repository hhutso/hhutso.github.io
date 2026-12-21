const root = document.documentElement;
const button = document.getElementById("theme");
const icon = document.querySelector('link[rel="icon"]');

// The button shows the theme you would switch to
function updateLabel() {
  button.textContent = root.dataset.theme === "day" ? "night" : "day";
}

// Tab icon matches the theme (yuji.png is the dark one)
function updateIcon() {
  icon.href = root.dataset.theme === "day" ? "assets/invertedYuji.png" : "assets/yuji.png";
}

button.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "day" ? "night" : "day";
  localStorage.setItem("theme", root.dataset.theme);
  updateLabel();
  updateIcon();
});

updateLabel();
updateIcon();

// Command bar: / opens it, enter runs a command, esc or clicking away closes it.
// Made here instead of in the HTML so it doesn't have to be copied into every page.
const bar = document.createElement("form");
bar.id = "cmd";
bar.hidden = true;
bar.innerHTML = '<p id="cmd-out"></p><label>&gt; <input aria-label="command" autocomplete="off" spellcheck="false"></label>';
document.body.append(bar);
const input = bar.querySelector("input");
const out = bar.querySelector("#cmd-out");
const cdPages = { home: "index.html", projects: "projects.html", interests: "interests.html", cv: "resume.html" };

bar.addEventListener("submit", (e) => {
  e.preventDefault(); // a form reloads the page on submit unless we stop it
  const text = input.value.trim().toLowerCase();
  const [cmd, arg] = text.split(/\s+/); // "cd projects" → cmd "cd", arg "projects"
  input.value = "";

  // textContent (not innerHTML) so whatever someone types is shown as plain text
  if (!cmd) return;
  else if (cmd === "help") out.textContent = "commands: help · cd home|projects|interests|cv · theme [day|night]";
  else if (cmd === "cd" && cdPages[arg || "home"]) location.href = cdPages[arg || "home"];
  else if (cmd === "cd") out.textContent = `no such page: ${arg}`;
  else if (cmd === "theme" && (!arg || arg === "day" || arg === "night")) {
    // No arg → always flips; "day"/"night" → only flips if that isn't the current theme
    if (arg !== root.dataset.theme) button.click();
    out.textContent = `theme: ${root.dataset.theme}`;
  }
  else if (text === "litany against fear") location.href = "game.html"; // secret, not listed in help
  else out.textContent = `command not found: ${text}`;
});

// Esc unfocuses the input, and losing focus (esc or clicking away) closes the bar
input.addEventListener("keydown", (e) => {
  if (e.key === "Escape") input.blur();
});
input.addEventListener("blur", () => {
  bar.hidden = true;
  out.textContent = "";
});

// Keyboard shortcuts: a letter goes to a page, t flips the theme, ? shows the key list (pages that have #keys)
const pages = { h: "index.html", p: "projects.html", i: "interests.html", c: "resume.html" };

document.addEventListener("keydown", (e) => {
  // Leave browser shortcuts (ctrl+c, cmd+r...), typing in text boxes, and the game page alone
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.matches("input, textarea")) return;
  if (location.pathname.includes("game")) return;

  if (pages[e.key]) location.href = pages[e.key];
  if (e.key === "t") button.click();
  const keys = document.getElementById("keys");
  if (e.key === "?" && keys) keys.hidden = !keys.hidden;
  if (e.key === "/") {
    e.preventDefault(); // otherwise the "/" gets typed into the input
    bar.hidden = false;
    input.focus();
  }
});

// Note for anyone who opens dev tools. %c applies the CSS in the second argument to the text after it.
console.log("%chi, you're curious. try the cv footer.", "color: #1f6f74; font: 14px monospace;");

// GitHub contributions for the last six months, one square per day.
// Only runs on pages that have the grid (the home page).
const grid = document.querySelector(".contrib");

if (grid) {
  fetch("https://github-contributions-api.jogruber.de/v4/hhutso?y=last")
    .then((res) => res.json())
    .then((data) => {
      // The API only gives a full year, so keep the last 26 weeks (182 days)
      const days = data.contributions.slice(-182);
      let total = 0;
      days.forEach((day, i) => {
        total += day.count;
        const square = document.createElement("span");
        square.dataset.level = day.level;
        square.title = `${day.count} on ${day.date}`;
        // Start the first square on its weekday row so each column is one week
        if (i === 0) square.style.gridRowStart = new Date(day.date).getUTCDay() + 1;
        grid.append(square);
      });
      document.getElementById("contrib-total").textContent =
        `${total} contributions in the last six months`;
      document.getElementById("contrib").hidden = false;
    })
    .catch(() => {}); // If the API fails, the section just stays hidden
}

// "site last updated" line in the home footer, from the newest commit of this site's repo
const updated = document.getElementById("updated");

if (updated) {
  fetch("https://api.github.com/repos/hhutso/hhutso.github.io/commits?per_page=1")
    .then((res) => res.json())
    .then((commits) => {
      const date = new Date(commits[0].commit.committer.date);
      // Milliseconds since the commit ÷ milliseconds in a day, rounded down
      const days = Math.floor((Date.now() - date) / 86400000);
      const ago = days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
      updated.textContent = `site last updated ${ago}`;
      updated.hidden = false;
    })
    .catch(() => {}); // If the API fails, the line just stays hidden
}

// My top 2 Spotify songs of about the last 4 weeks (interests page).
// The Spotify keys live in my "spotify" Cloudflare Worker as secrets; it only sends back names, artists and links.
const songs = document.getElementById("songs");

if (songs) {
  fetch("https://spotify.hhutso.workers.dev")
    .then((res) => res.json())
    .then((data) => {
      data.forEach((song) => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.className = "hl";
        link.href = song.url;
        link.target = "_blank";
        link.textContent = song.name;
        item.append(link, ` ${song.artist}`);
        songs.querySelector("ul").append(item);
      });
      songs.hidden = false;
    })
    .catch(() => {}); // If the worker fails (or isn't set up yet), the section just stays hidden
}

// Recent movies watched on Letterboxd. Letterboxd blocks browser requests,
// so this goes through my Cloudflare Worker, which adds the missing header.
// Shown as one line under the nav (home) or a list of the last 3 (interests).
const movie = document.getElementById("movie");
const watched = document.getElementById("watched");

if (movie || watched) {
  fetch("https://letterboxd.hhutso.workers.dev")
    .then((res) => res.text())
    .then((text) => {
      // The feed is XML, so turn it into a document we can search like HTML
      const feed = new DOMParser().parseFromString(text, "application/xml");
      // [...] turns the list of entries into an array so filter/slice/map work.
      // Newest comes first. Entries that aren't films (like lists) have no film title, so skip them.
      const films = [...feed.querySelectorAll("item")]
        .filter((item) => item.getElementsByTagName("letterboxd:filmTitle")[0])
        .slice(0, 3)
        .map((item) => {
          // The star rating is at the end of <title>, e.g. "Dune, 2021 - ★★★★½" (missing if unrated)
          const match = item.querySelector("title").textContent.match(/[★½]+$/);
          return {
            title: item.getElementsByTagName("letterboxd:filmTitle")[0].textContent,
            year: item.getElementsByTagName("letterboxd:filmYear")[0].textContent,
            stars: match ? match[0] : "",
            url: item.querySelector("link").textContent,
          };
        });

      if (films.length === 0) return; // no films in the feed: keep everything hidden

      if (movie) {
        films.forEach((film) => {
          const line = document.createElement("li");
          const link = document.createElement("a");
          link.className = "hl";
          link.href = film.url;
          link.target = "_blank";
          link.textContent = film.title;
          line.append(link, ` ${film.year} ${film.stars}`);
          movie.querySelector("ul").append(line);
        });
        movie.hidden = false;
      }

      if (watched) {
        const film = films[0];
        const link = document.getElementById("watched-link");
        link.textContent = `${film.title} · ${film.year} ${film.stars}`;
        link.href = film.url;
        watched.hidden = false;
      }
    })
    .catch(() => {}); // If the worker fails, the section just stays hidden
}
