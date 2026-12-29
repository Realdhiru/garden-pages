// Season for the garden: follows the visitor's date and time zone, or the choice saved in a cookie. The scene knows four seasons; ?season=spring previews one without saving it.
(() => {
  const root = document.documentElement;
  const ORDER = ["auto", "winter", "spring", "summer", "autumn"];
  let tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch {}
  const SOUTH_ASIA = ["Asia/Kolkata", "Asia/Calcutta", "Asia/Dhaka", "Asia/Karachi", "Asia/Colombo", "Asia/Kathmandu", "Asia/Katmandu", "Asia/Thimphu"];
  const SOUTH = ["Australia/", "Pacific/Auckland", "Pacific/Chatham", "Pacific/Fiji", "America/Sao_Paulo", "America/Argentina/", "America/Santiago", "America/Montevideo", "America/Asuncion", "Africa/Johannesburg", "Africa/Maputo", "Africa/Harare", "Africa/Lusaka", "Africa/Windhoek", "Africa/Gaborone", "Africa/Maseru", "Africa/Mbabane", "Indian/Antananarivo", "Indian/Mauritius"];

  function autoSeason(d = new Date()) {
    const m = d.getMonth();
    if (SOUTH_ASIA.includes(tz)) {
      if (m === 11 || m <= 1) return "winter";
      if (m === 2) return "spring";
      if (m <= 8) return "summer";
      return "autumn";
    }
    const n = SOUTH.some((p) => tz.startsWith(p)) ? (m + 6) % 12 : m;
    if (n === 11 || n <= 1) return "winter";
    if (n <= 4) return "spring";
    if (n <= 7) return "summer";
    return "autumn";
  }

  const host = /(^|\.)realdhiru\.me$/.test(location.hostname) ? "; domain=.realdhiru.me" : "";
  const read = () => {
    const m = document.cookie.match(/(?:^|; )season=([a-z]+)/);
    return m && ORDER.includes(m[1]) ? m[1] : "auto";
  };
  const preview = (location.search.match(/[?&]season=(winter|spring|summer|autumn)/) || [])[1];
  let pref = preview || read();

  function apply() {
    const active = pref === "auto" ? autoSeason() : pref;
    root.dataset.seasonPref = pref;
    root.dataset.seasonName = active;
    root.dataset.season = active;
    return active;
  }
  function set(next) {
    pref = next;
    document.cookie = `season=${pref}; path=/; max-age=31536000; SameSite=Lax${host}`;
    return apply();
  }
  apply();
  // Auto already shows one season, so the manual cycle skips that one instead of repeating it.
  const cycle = () => {
    const auto = autoSeason();
    const order = ["auto", ...ORDER.slice(1).filter((s) => s !== auto)];
    const at = order.indexOf(pref === auto ? "auto" : pref);
    return set(order[(at + 1) % order.length]);
  };
  window.seasonPref = { apply, set, cycle, get: () => pref };
})();
