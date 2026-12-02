/**
 * Applies the saved theme colour, gray base and radius before first paint so
 * there is no flash of the default theme. Keep in sync with lib/theme-config.ts.
 */
export const THEME_BOOTSTRAP = `(function () {
  try {
    var k = "atwork-theme";
    var s = { color: "emerald", base: "neutral", radius: 0.5 };
    var colors = ["emerald", "indigo", "violet", "rose", "orange", "amber", "zinc"];
    var bases = ["neutral", "slate", "stone", "zinc"];
    var radii = [0, 0.3, 0.5, 0.75, 1];
    var r = document.documentElement;
    try {
      var p = JSON.parse(localStorage.getItem(k) || "null");
      if (p && typeof p === "object") {
        if (colors.indexOf(p.color) >= 0) s.color = p.color;
        if (bases.indexOf(p.base) >= 0) s.base = p.base;
        if (radii.indexOf(Number(p.radius)) >= 0) s.radius = Number(p.radius);
      }
    } catch (e) {}
    r.setAttribute("data-color", s.color);
    r.setAttribute("data-base", s.base);
    r.setAttribute("data-radius", String(s.radius));
    r.style.setProperty("--radius", s.radius + "rem");
  } catch (e) {}
})();`;
