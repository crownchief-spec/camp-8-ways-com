(function () {
  var STORAGE_KEY = "joyforest_admin_design_ideas_order_v1";
  var DELETED_STORAGE_KEY = "joyforest_admin_design_ideas_deleted_v1";
  var PRIORITY_MIGRATION_KEY = "joyforest_admin_design_ideas_priority_20261226";
  var priorityIds = ["hanging-cloud-vines-cloud-bench-construction", "grass-garden-cottage-landscape", "three-level-platform-fence-system"];
  var list = document.getElementById("design-idea-list");
  var status = document.getElementById("design-save-status");
  var activeCard = null;
  var activePointerId = null;
  var orderBeforeDrag = "";
  var statusTimer = null;

  document.body.hidden = false;

  function cards() {
    return Array.prototype.slice.call(list.querySelectorAll(".design-idea-card"));
  }

  function currentOrder() {
    return cards().map(function (card) { return card.dataset.designId; });
  }

  cards().forEach(function (card) {
    var sortTools = card.querySelector(".design-idea-sort");
    var topButton = document.createElement("button");
    topButton.type = "button";
    topButton.className = "design-move-btn design-move-btn--top";
    topButton.dataset.move = "top";
    topButton.setAttribute("aria-label", "將此構想移到最上方");
    topButton.title = "移到最上方";
    topButton.textContent = "置頂";
    sortTools.insertBefore(topButton, sortTools.querySelector('[data-move="up"]'));

    var deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "design-delete-btn";
    deleteButton.setAttribute("aria-label", "刪除此構想");
    deleteButton.textContent = "刪除";
    card.querySelector(".design-idea-sort").appendChild(deleteButton);
  });

  function updateNumbers() {
    cards().forEach(function (card, index) {
      var number = card.querySelector(".design-idea-number");
      if (number) number.textContent = String(index + 1).padStart(2, "0");
      var top = card.querySelector('[data-move="top"]');
      var up = card.querySelector('[data-move="up"]');
      var down = card.querySelector('[data-move="down"]');
      if (top) top.disabled = index === 0;
      if (up) up.disabled = index === 0;
      if (down) down.disabled = index === cards().length - 1;
    });
  }

  function showStatus(message, isError) {
    window.clearTimeout(statusTimer);
    status.textContent = message;
    status.classList.toggle("is-error", Boolean(isError));
    status.classList.add("is-saved");
    statusTimer = window.setTimeout(function () {
      status.classList.remove("is-saved");
      status.textContent = "共 " + cards().length + " 項構想｜此瀏覽器會自動保存排序";
    }, 1800);
  }

  function readDeletedIds() {
    try {
      var saved = JSON.parse(localStorage.getItem(DELETED_STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      return [];
    }
  }

  function saveOrder(message) {
    updateNumbers();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(currentOrder()));
      showStatus(message || "順序已儲存", false);
    } catch (error) {
      showStatus("目前瀏覽器無法儲存排序", true);
    }
  }

  function restoreOrder() {
    var saved;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch (error) {
      saved = [];
    }
    var deletedIds = readDeletedIds();
    var needsPriorityMigration = true;
    try { needsPriorityMigration = localStorage.getItem(PRIORITY_MIGRATION_KEY) !== "1"; } catch (error) {}
    if (needsPriorityMigration) {
      saved = priorityIds.concat((Array.isArray(saved) ? saved : []).filter(function (id) { return priorityIds.indexOf(id) === -1; }));
      deletedIds = deletedIds.filter(function (id) { return priorityIds.indexOf(id) === -1; });
    }
    cards().forEach(function (card) {
      if (deletedIds.indexOf(card.dataset.designId) !== -1) card.remove();
    });
    if (Array.isArray(saved)) {
      var originalCards = cards();
      var byId = {};
      originalCards.forEach(function (card) { byId[card.dataset.designId] = card; });
      var restoredIds = {};
      saved.forEach(function (id) {
        if (byId[id]) {
          list.appendChild(byId[id]);
          restoredIds[id] = true;
        }
      });
      originalCards.forEach(function (card) {
        if (!restoredIds[card.dataset.designId]) list.appendChild(card);
      });
    }
    if (needsPriorityMigration) {
      try {
        localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(deletedIds));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(currentOrder()));
        localStorage.setItem(PRIORITY_MIGRATION_KEY, "1");
      } catch (error) {}
    }
    updateNumbers();
    status.textContent = "共 " + cards().length + " 項構想｜此瀏覽器會自動保存排序";
  }

  function moveCard(card, direction) {
    if (direction === "top" && card.previousElementSibling) {
      list.insertBefore(card, list.firstElementChild);
      saveOrder("已移到最上方");
      card.scrollIntoView({ block: "start" });
    }
    if (direction === "up" && card.previousElementSibling) {
      list.insertBefore(card, card.previousElementSibling);
      saveOrder();
    }
    if (direction === "down" && card.nextElementSibling) {
      list.insertBefore(card.nextElementSibling, card);
      saveOrder();
    }
  }

  list.addEventListener("click", function (event) {
    var deleteButton = event.target.closest(".design-delete-btn");
    if (deleteButton) {
      var card = deleteButton.closest(".design-idea-card");
      var title = card.querySelector("h2").textContent.trim();
      if (!window.confirm("確定要刪除「" + title + "」嗎？\n刪除後，這台裝置的頁面將不再顯示這則構想。")) return;
      var deletedIds = readDeletedIds();
      if (deletedIds.indexOf(card.dataset.designId) === -1) deletedIds.push(card.dataset.designId);
      try {
        localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(deletedIds));
      } catch (error) {
        showStatus("目前瀏覽器無法儲存刪除結果", true);
        return;
      }
      card.remove();
      saveOrder("已刪除「" + title + "」");
      return;
    }
    var button = event.target.closest(".design-move-btn");
    if (!button) return;
    moveCard(button.closest(".design-idea-card"), button.dataset.move);
  });

  list.querySelectorAll(".design-drag-handle").forEach(function (handle) {
    handle.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      moveCard(handle.closest(".design-idea-card"), event.key === "ArrowUp" ? "up" : "down");
      handle.focus();
    });

    handle.addEventListener("pointerdown", function (event) {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      activeCard = handle.closest(".design-idea-card");
      activePointerId = event.pointerId;
      orderBeforeDrag = currentOrder().join("|");
      handle.setPointerCapture(event.pointerId);
      activeCard.classList.add("is-dragging");
      document.body.classList.add("is-sorting-design-ideas");
    });
  });

  document.addEventListener("pointermove", function (event) {
    if (!activeCard || event.pointerId !== activePointerId) return;
    event.preventDefault();
    var element = document.elementFromPoint(event.clientX, event.clientY);
    var target = element && element.closest ? element.closest(".design-idea-card") : null;
    if (target && target !== activeCard && target.parentNode === list) {
      var rect = target.getBoundingClientRect();
      if (event.clientX < rect.left + rect.width / 2) list.insertBefore(activeCard, target);
      else list.insertBefore(activeCard, target.nextElementSibling);
      updateNumbers();
    }
    if (event.clientY < 90) window.scrollBy(0, -18);
    if (event.clientY > window.innerHeight - 90) window.scrollBy(0, 18);
  }, { passive: false });

  function endDrag(event) {
    if (!activeCard || (event && event.pointerId !== activePointerId)) return;
    activeCard.classList.remove("is-dragging");
    document.body.classList.remove("is-sorting-design-ideas");
    var changed = currentOrder().join("|") !== orderBeforeDrag;
    activeCard = null;
    activePointerId = null;
    if (changed) saveOrder();
  }

  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);
  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY || event.key === DELETED_STORAGE_KEY) restoreOrder();
  });

  restoreOrder();
})();


/* Compact three-column gallery: retain full descriptions and extra images. */
(function () {
  "use strict";
  var page = document.body;
  var list = document.getElementById("design-idea-list");
  var toggle = document.getElementById("design-sort-toggle");
  if (!list || !toggle) return;
  var details = document.createElement("dialog");
  details.className = "design-detail-dialog";
  details.setAttribute("aria-labelledby", "design-detail-title");
  details.innerHTML = '<header class="design-detail-header"><h2 id="design-detail-title"></h2><button type="button" class="design-detail-close" aria-label="關閉設計說明">×</button></header><div class="design-detail-content"></div>';
  page.appendChild(details);
  var title = details.querySelector("h2");
  var content = details.querySelector(".design-detail-content");
  var close = details.querySelector(".design-detail-close");
  var focusBack = null;

  function openDetails(card, trigger) {
    var summary = card.querySelector(".design-idea-summary");
    title.textContent = trigger.textContent.trim();
    content.replaceChildren();
    var figure = card.querySelector(".design-idea-card__body figure");
    if (figure) {
      var original = figure.querySelector("img");
      var photo = original && original.cloneNode(false);
      if (photo) {
        photo.removeAttribute("loading");
        photo.className = "design-detail-cover";
        var direct = document.createElement("a");
        direct.href = original.src;
        direct.target = "_blank";
        direct.rel = "noopener noreferrer";
        direct.setAttribute("aria-label", "另開完整設計圖");
        direct.appendChild(photo);
        content.appendChild(direct);
      }
      var caption = figure.querySelector("figcaption");
      if (caption) content.appendChild(caption.cloneNode(true));
    }
    Array.prototype.forEach.call(summary.children, function (element) {
      if (element.tagName !== "H2") content.appendChild(element.cloneNode(true));
    });
    var others = Array.prototype.slice.call(card.querySelectorAll(".design-idea-card__body figure")).slice(1);
    if (others.length) {
      var gallery = document.createElement("div");
      gallery.className = "design-detail-extra";
      others.forEach(function (source) {
        var figure = document.createElement("figure");
        var img = source.querySelector("img");
        if (img) {
          var link = document.createElement("a");
          link.href = img.src;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.appendChild(img.cloneNode(false));
          figure.appendChild(link);
        }
        var caption = source.querySelector("figcaption");
        if (caption) figure.appendChild(caption.cloneNode(true));
        gallery.appendChild(figure);
      });
      content.appendChild(gallery);
    }
    focusBack = trigger;
    details.showModal();
    content.scrollTop = 0;
    close.focus();
  }

  list.querySelectorAll(".design-idea-card").forEach(function (card) {
    var heading = card.querySelector(".design-idea-summary h2");
    if (!heading) return;
    var button = document.createElement("button");
    button.type = "button";
    button.className = "design-title-button";
    button.textContent = heading.textContent.trim();
    button.setAttribute("aria-haspopup", "dialog");
    heading.replaceChildren(button);
    button.addEventListener("click", function () { openDetails(card, button); });
  });

  toggle.addEventListener("click", function () {
    var editing = toggle.getAttribute("aria-pressed") !== "true";
    toggle.setAttribute("aria-pressed", String(editing));
    toggle.textContent = editing ? "完成排序" : "管理排序";
    page.classList.toggle("design-grid-editing", editing);
  });
  close.addEventListener("click", function () { details.close(); });
  details.addEventListener("click", function (event) { if (event.target === details) details.close(); });
  details.addEventListener("close", function () {
    content.replaceChildren();
    if (focusBack && focusBack.isConnected) focusBack.focus({preventScroll: true});
  });
  page.classList.add("design-grid-ready");
})();

/* Enlarge design references without changing the saved card order. */
(function () {
  "use strict";
  var imageSelector = ".design-idea-card__body img, .admin-manual-summary-card__media img";
  var thumbnails = document.querySelectorAll(imageSelector);
  if (!thumbnails.length || document.getElementById("design-image-lightbox")) return;

  var dialog = document.createElement("dialog");
  dialog.id = "design-image-lightbox";
  dialog.className = "design-image-lightbox";
  dialog.setAttribute("aria-labelledby", "design-image-lightbox-title");
  dialog.innerHTML = '<header class="design-image-lightbox__header">' +
    '<h2 id="design-image-lightbox-title">圖片預覽</h2>' +
    '<div class="design-image-lightbox__tools">' +
    '<button type="button" data-preview-zoom aria-pressed="false">原尺寸</button>' +
    '<button type="button" data-preview-close aria-label="關閉圖片預覽">×</button></div></header>' +
    '<div class="design-image-lightbox__stage"><img class="design-image-lightbox__image" alt="" decoding="async"></div>' +
    '<footer class="design-image-lightbox__footer">' +
    '<button type="button" data-preview-prev aria-label="上一張圖片">‹</button>' +
    '<p aria-live="polite"><strong data-preview-caption></strong><span data-preview-count></span></p>' +
    '<button type="button" data-preview-next aria-label="下一張圖片">›</button></footer>';
  document.body.appendChild(dialog);

  var stage = dialog.querySelector(".design-image-lightbox__stage");
  var fullImage = dialog.querySelector(".design-image-lightbox__image");
  var caption = dialog.querySelector("[data-preview-caption]");
  var counter = dialog.querySelector("[data-preview-count]");
  var zoomButton = dialog.querySelector("[data-preview-zoom]");
  var closeButton = dialog.querySelector("[data-preview-close]");
  var previousButton = dialog.querySelector("[data-preview-prev]");
  var nextButton = dialog.querySelector("[data-preview-next]");
  var images = [];
  var index = 0;
  var returnFocus = null;
  var previousOverflow = "";

  function setZoom(zoomed) {
    dialog.classList.toggle("is-zoomed", zoomed);
    zoomButton.setAttribute("aria-pressed", String(zoomed));
    zoomButton.textContent = zoomed ? "符合畫面" : "原尺寸";
    stage.scrollTop = 0;
    stage.scrollLeft = 0;
  }

  function render() {
    var original = images[index];
    fullImage.src = original.currentSrc || original.src;
    fullImage.alt = original.alt || "";
    var figure = original.closest("figure");
    var figureCaption = figure && figure.querySelector("figcaption");
    caption.textContent = original.title || (figureCaption && figureCaption.textContent.trim()) || original.alt || "設計構想圖片";
    counter.textContent = (index + 1) + " / " + images.length;
    previousButton.disabled = index === 0;
    nextButton.disabled = index === images.length - 1;
    setZoom(false);
  }

  function openPreview(original, trigger) {
    images = Array.prototype.slice.call(document.querySelectorAll(imageSelector));
    index = images.indexOf(original);
    if (index < 0) return;
    returnFocus = trigger;
    render();
    if (!dialog.open) {
      previousOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
      dialog.showModal();
      closeButton.focus();
    }
  }

  function navigate(direction) {
    var nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    index = nextIndex;
    render();
  }

  thumbnails.forEach(function (original) {
    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "design-image-preview";
    trigger.setAttribute("aria-label", "放大圖片：" + (original.title || original.alt || "設計構想"));
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", dialog.id);
    trigger.title = "點擊放大";
    var manualLink = original.closest(".admin-manual-summary-card__media");
    if (manualLink) {
      trigger.classList.add("admin-manual-summary-card__media");
      manualLink.parentNode.replaceChild(trigger, manualLink);
    } else {
      original.parentNode.insertBefore(trigger, original);
    }
    trigger.appendChild(original);
    trigger.addEventListener("click", function (event) {
      event.stopPropagation();
      openPreview(original, trigger);
    });
  });

  closeButton.addEventListener("click", function () { dialog.close(); });
  previousButton.addEventListener("click", function () { navigate(-1); });
  nextButton.addEventListener("click", function () { navigate(1); });
  zoomButton.addEventListener("click", function () {
    setZoom(!dialog.classList.contains("is-zoomed"));
  });
  fullImage.addEventListener("click", function () {
    setZoom(!dialog.classList.contains("is-zoomed"));
  });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog || (event.target === stage && !dialog.classList.contains("is-zoomed"))) dialog.close();
  });
  dialog.addEventListener("keydown", function (event) {
    if (dialog.classList.contains("is-zoomed")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      navigate(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  dialog.addEventListener("close", function () {
    document.documentElement.style.overflow = previousOverflow;
    setZoom(false);
    fullImage.removeAttribute("src");
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  });
})();

