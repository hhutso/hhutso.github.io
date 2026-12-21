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

// Last movie watched on Letterboxd. Letterboxd blocks browser requests,
// so this goes through my Cloudflare Worker, which adds the missing header.
// Shown as a line under the nav (home) or a section (interests).
const movie = document.getElementById("movie");
const watched = document.getElementById("watched");

if (movie || watched) {
  fetch("https://letterboxd.hhutso.workers.dev")
    .then((res) => res.text())
    .then((text) => {
      // The feed is XML, so turn it into a document we can search like HTML
      const feed = new DOMParser().parseFromString(text, "application/xml");
      const item = feed.querySelector("item"); // newest entry comes first
      const title = item.getElementsByTagName("letterboxd:filmTitle")[0].textContent;
      const year = item.getElementsByTagName("letterboxd:filmYear")[0].textContent;
      // The star rating is at the end of <title>, e.g. "Dune, 2021 - ★★★★½" (missing if unrated)
      const match = item.querySelector("title").textContent.match(/[★½]+$/);
      const stars = match ? match[0] : "";
      const url = item.querySelector("link").textContent;

      if (movie) {
        const link = document.getElementById("movie-link");
        link.textContent = title;
        link.href = url;
        document.getElementById("movie-info").textContent = `${year} ${stars}`;
        movie.hidden = false;
      }

      if (watched) {
        const link = document.getElementById("watched-link");
        link.textContent = `${title} · ${year} ${stars}`;
        link.href = url;
        watched.hidden = false;
      }
    })
    .catch(() => {}); // If the worker fails, the section just stays hidden
}
