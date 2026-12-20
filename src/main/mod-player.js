export default function mainModPlayer(CPX) {
  CPX.modPlayer = (() => {
    const selector = ".modview-player-widget";
    function matches(widget) {
      if (!widget || widget.hidden || !CPX.route.login) return false;
      const p = CPX.react.upProps(widget, (props) => typeof props?.channelLogin === "string");
      const login = p?.channelLogin;
      return typeof login === "string" && login.toLowerCase() === CPX.route.login;
    }
    function root() {
      const widgets = [...document.querySelectorAll(selector)].filter(matches);
      if (widgets.length <= 1) return widgets[0] || null;

      const visible = widgets.filter((w) => w.getClientRects().length && w.querySelector("video"));
      return visible.length === 1 ? visible[0] : null;
    }
    return { root, matches };
  })();
}
