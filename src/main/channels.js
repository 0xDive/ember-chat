export default function mainChannels(CPX) {
  function push() {
    const s = CPX.chat.state;
    const channels = s ? [{ id: s.channelId, login: s.login }] : [];
    CPX.bg.call("tab.setChannels", { channels }).catch(() => {});
  }
  CPX.boot.add(
    "channels",
    () => {
      CPX.chat.on("attach", push);
      CPX.chat.on("detach", push);
      CPX.bg.on("bridge:bg", (d) => d && d.up && push());
      if (CPX.chat.state) push();
    },
    11,
  );
}
