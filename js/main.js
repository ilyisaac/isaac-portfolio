(function () {
  var root = document.documentElement;
  var btn = document.getElementById("theme");
  try {
    var saved = localStorage.getItem("portfolio-theme");
    if (saved === "light" || saved === "dark") root.setAttribute("data-theme", saved);
  } catch (e) {}
  btn.addEventListener("click", function () {
    var explicit = root.getAttribute("data-theme");
    var isDark = explicit ? explicit === "dark" : !window.matchMedia("(prefers-color-scheme: light)").matches;
    var next = isDark ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("portfolio-theme", next); } catch (e) {}
  });
})();
