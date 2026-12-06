(function () {
  "use strict";
  var picker = document.querySelector(".facility-room-picker");
  var links = Array.from(document.querySelectorAll("[data-room-choice]"));
  var panels = Array.from(document.querySelectorAll("[data-room-panel]"));
  var status = document.getElementById("facility-room-status");
  if (!picker || links.length !== 2 || panels.length !== 2) return;

  var roomNames = { balloon: "熱氣球房", cloud: "雲朵房" };
  var roomAliases = { balloon: "balloon", blue: "balloon", cloud: "cloud" };
  var legacyAnchors = {
    "gas-bbq": "cloud-gas-bbq",
    "mosquito-prevention": "cloud-mosquito-prevention",
    "automatic-mahjong": "balloon-automatic-mahjong",
    "outdoor-cinema": "balloon-outdoor-cinema"
  };
  var activeRoom = "balloon";

  function selectRoom(room) {
    activeRoom = roomNames[room] ? room : "balloon";
    panels.forEach(function (panel) {
      panel.hidden = panel.dataset.roomPanel !== activeRoom;
    });
    links.forEach(function (link) {
      var selected = link.dataset.roomChoice === activeRoom;
      link.setAttribute("aria-current", String(selected));
      link.querySelector("[data-room-choice-state]").textContent = selected ? "目前查看" : "查看使用說明";
    });
    status.textContent = "目前查看：" + roomNames[activeRoom] + "，包含帳篷內與專屬草地。";
    document.title = roomNames[activeRoom] + "入住使用指南｜揪好森";
  }

  function scrollTo(target) {
    window.requestAnimationFrame(function () {
      target.scrollIntoView({ block: "start" });
    });
  }

  function applyHash(shouldScroll) {
    var hash;
    try { hash = decodeURIComponent(window.location.hash.slice(1)); }
    catch (error) { hash = ""; }
    var target = document.getElementById(legacyAnchors[hash] || hash);
    var panel = target && target.closest("[data-room-panel]");
    var room = roomAliases[hash] || (panel && panel.dataset.roomPanel) || (hash ? activeRoom : "balloon");
    selectRoom(room);
    if (target && panel) {
      var detail = target.closest("details");
      if (detail) detail.open = true;
      if (shouldScroll) scrollTo(target);
    } else if (roomAliases[hash] && shouldScroll) {
      scrollTo(picker);
    }
  }

  links.forEach(function (link) {
    link.addEventListener("click", function (event) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      var room = link.dataset.roomChoice;
      if (window.location.hash !== "#" + room) {
        window.history.pushState(null, "", "#" + room);
      }
      selectRoom(room);
      scrollTo(picker);
    });
  });
  window.addEventListener("hashchange", function () { applyHash(true); });
  applyHash(Boolean(window.location.hash));
})();
