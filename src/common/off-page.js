export default function commonOffPage(CPX) {
  CPX.offPage = (() => {
    const HOSTS = new Set(["www.twitch.tv", "twitch.tv"]);
    const LIST = new Set(["annual-recap"]);
    return (loc) => {
      if (!loc || !HOSTS.has(String(loc.hostname || "").toLowerCase())) return false;
      let seg = String(loc.pathname || "").split("/")[1] || "";
      try {
        seg = decodeURIComponent(seg);
      } catch (_) {}
      seg = seg.toLowerCase();
      return seg !== "" && (LIST.has(seg) || !/^[a-z0-9_]+$/.test(seg));
    };
  })();
}
