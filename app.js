const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  panel = $("#panel"),
  order = $("#order");
// 검색 결과는 어느 칸인지까지 알려 준다. 냉장실은 칸 이름만으로 알 수 있다
const where = (x) =>
  !x.bin
    ? place(x.z)
    : (x.z === 0 ? "4도어" : x.z === 3 ? "김치냉장고" : place(x.z)) +
      " · " +
      x.bin;
const pages = ["김치냉장고", "4도어 냉장고", "실온보관함"];
const groups = [[3, 4, 5], [0, 1, 2], [6]];
let page = 0,
  globalList = false;
const original = $(".layout").cloneNode(true);
const VIEW = "kitchen.view",
  DRAFT = "kitchen.draft";
function readSaved(name) {
  try {
    return JSON.parse(localStorage.getItem(name));
  } catch {
    return null;
  }
}
function saveView() {
  try {
    localStorage.setItem(
      VIEW,
      JSON.stringify({ page, order: order.selectedIndex }),
    );
  } catch {} // 보던 화면은 저장하지 못해도 재고에 영향이 없다
}
const savedView = readSaved(VIEW);
if (pages[savedView?.page]) page = savedView.page;
if (order.options[savedView?.order]) order.selectedIndex = savedView.order;
function highlight(i) {
  $(".tabs").style.setProperty("--i", i);
  document.querySelectorAll("[data-page]").forEach((b, j) => {
    if (i === j) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  $("h1").textContent = pages[i];
}
let data = [];
let zone = -1,
  soon = false,
  timer;
function node(tag, txt, cls = "") {
  let e = document.createElement(tag);
  e.className = cls;
  e.textContent = txt;
  return e;
}
// 그림은 core.js에 적힌 것만 쓴다. 사용자 입력은 넣지 않는다
function pic(x, cls = "") {
  const e = node("span", "", cls);
  if (DRAWN[x.icon])
    e.innerHTML =
      '<svg class="food" viewBox="0 0 32 32" aria-hidden="true">' +
      DRAWN[x.icon] +
      "</svg>";
  else e.textContent = x.icon;
  return e;
}
function btn(txt, cls, fn) {
  let e = node("button", txt, cls);
  e.onclick = fn;
  return e;
}
function msg(t) {
  let e = $("#toast");
  (dialog.open ? dialog : document.body).append(e);
  e.textContent = t;
  e.hidden = false;
  // 방금 넣은 줄을 가리면 위쪽에 띄운다
  e.classList.remove("up");
  const row = $("#list .flash")?.getBoundingClientRect(),
    box = e.getBoundingClientRect();
  e.classList.toggle(
    "up",
    !!row && row.top < box.bottom && row.bottom > box.top,
  );
  clearTimeout(timer);
  timer = setTimeout(() => (e.hidden = true), 2500);
}
function openPanel(title, html = "") {
  showFound = null;
  dialog.classList.remove("finding");
  $(".head h2").textContent = title;
  panel.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.addEventListener("close", () => {
  if (dialog.querySelector("#toast")) document.body.append($("#toast"));
  clearDraft();
  showFound = null;
  if (updateHeld) offerUpdate();
  // 아이폰은 창을 닫은 뒤에도 상태바에 어두운 색을 남긴다. 위쪽에 바탕색을 잠깐 깔아 다시 읽게 한다
  const edge = node("div", "", "edge");
  document.body.append(edge);
  setTimeout(() => edge.remove(), 300);
});
$("#close").onclick = () => dialog.close();
let slot = "",
  opening = false;
function inside(el) {
  const top = node("div", "", "flex insideTop"),
    cold = zone === 0;
  top.append(
    node("h3", place(zone)),
    btn("닫고 전체 보기", "soft", () => choose(-1)),
  );
  const shell = node(
    "div",
    "",
    "cabinet" + (opening ? " opening" : "") + " model" + zone,
  );
  opening = false;
  function section(name, start, num, cls) {
    const col = node("div", "", "rack " + cls);
    col.append(node("div", name, "rackName"));
    for (let j = start; j < start + num; j++) {
      const key = bins(zone)[j],
        group = data
          .filter((x) => x.z === zone && x.bin === key)
          .sort((a, b) => left(a) - left(b));
      const pocket = btn("", "pocket", () => {
        slot = slot === key ? "" : key;
        render();
      });
      pocket.dataset.bin = j;
      pocket.setAttribute("aria-pressed", slot === key);
      pocket.setAttribute("aria-label", key + " " + group.length + "개");
      const door = cold && j >= 7,
        compact = cold && [4, 5, 6].includes(j);
      const short = cold
        ? { 4: "왼쪽", 5: "중앙", 6: "오른쪽" }
        : { 2: "왼쪽 캔", 3: "가운데 캔", 4: "오른쪽 병" };
      const line = node(
        "span",
        door
          ? doors[(j - 7) % 3]
          : (cold || zone === 3 ? short[j] : null) || key,
        "caption",
      );
      const limit =
        door || compact
          ? 1
          : cold && [1, 2].includes(j)
            ? 1
            : zone === 3 && j >= 2 && j <= 4
              ? 2
              : 3;
      if (
        compact ||
        (zone === 1 && j > 0) ||
        (zone === 2 && j === 2) ||
        (zone === 3 && j === 5)
      )
        pocket.classList.add("drawer");
      if (compact) pocket.title = key;

      const contents = node("span", "", "contents");
      for (let x of group.slice(0, limit)) {
        let f = pic(x, urgent(x) ? "dot" : "");
        f.title = x.name;
        contents.append(f);
      }
      if (!group.length)
        contents.append(node("span", compact ? "빈칸" : "비어 있음", "vacant"));
      if (group.length > limit)
        contents.append(node("span", "+" + (group.length - limit), "extra"));
      pocket.append(line, contents);
      col.append(pocket);
    }
    shell.append(col);
  }
  if (cold) section("왼쪽 문", 7, 3, "left");
  section(
    cold ? "냉장실" : zone === 3 ? "일반 냉장" : "냉동실",
    0,
    cold ? 7 : bins(zone).length,
    "middle",
  );
  if (cold) section("오른쪽 문", 10, 3, "right");
  const foot = node("div", "", "insideFoot");
  foot.append(
    btn(
      "이 칸 전체 " + data.filter((x) => x.z === zone).length,
      slot ? "soft" : "primary",
      () => {
        slot = "";
        render();
      },
    ),
    node("span", "● 3일 내 임박", "legend"),
  );
  el.replaceChildren(top, shell, foot);
}
function choose(i) {
  globalList = false;
  slot = "";
  opening = bins(i).length > 0;
  zone = i;
  soon = false;
  dialog.close();
  render();
}
function locations(el, current = page, zoneIndex = zone, dueOnly = soon) {
  const zone = zoneIndex,
    soon = dueOnly;
  const local = data.filter((x) => groups[current].includes(x.z));
  if (bins(zone).length) return inside(el);
  const bar = node("div", "", "bar"),
    map = node("div", "", "map");
  const all = btn("전체 " + local.length, "", () => choose(-1));
  const due = btn("3일 내 임박 " + local.filter(urgent).length, "due", () => {
    chooseSoon();
  });
  due.classList.add("soon");
  all.setAttribute("aria-pressed", zone === -1 && !soon);
  due.setAttribute("aria-pressed", soon);
  bar.append(all, due);
  function compartment(i) {
    const items = data
      .filter((x) => x.z === i)
      .sort((a, b) => left(a) - left(b));
    const selected = i === zone && !soon;
    const count = items.filter(urgent).length;
    const button = btn("", "bay bay" + i, () => choose(selected ? -1 : i));
    button.setAttribute("aria-pressed", selected);
    button.setAttribute(
      "aria-label",
      place(i) + " " + items.length + "개, 기한 임박 " + count + "개",
    );
    button.dataset.zone = i;
    const label = node("span", "", "label");
    label.append(
      node(
        "span",
        [
          "냉장",
          "왼쪽 냉동",
          "오른쪽 냉동",
          "냉장",
          "김치",
          "바나나·고구마",
          "실온보관함",
        ][i],
      ),
      node("b", items.length),
    );
    const icons = node("span", "", "foods");
    const max = [4, 1, 1, 3, 2, 2, 4][i];
    for (const x of items.slice(0, max)) {
      const food = pic(x, urgent(x) ? "dot" : "");
      food.title = x.name;
      icons.append(food);
    }
    if (!items.length) icons.append(node("span", "비어 있음", "empty"));
    button.append(label, icons);
    if (i === 0 || i === 3) {
      button.classList.add(i === 0 ? "double" : "single");
      button.append(node("span", "문 열기  ›", "hint"));
    }
    return button;
  }
  for (let i of current === 2 ? [] : [groups[current][0]]) {
    const block = node("div", "", "unit " + (i ? "kim" : "fit")),
      box = node("div", "", "fridge");
    block.append(box);
    for (let j = i; j < i + 3; j++) box.append(compartment(j));
    map.append(block);
  }
  if (current === 2) {
    const shelf = node("div", "", "pantry");
    const items = local.slice().sort((a, b) => left(a) - left(b));
    for (let j = 0; j < 2; j++) {
      const row = node("div", "", "rackLine");
      for (const x of items.slice(j * 4, j * 4 + 4)) {
        const b = btn("", urgent(x) ? "dot" : "", () => edit(x));
        b.append(pic(x));
        b.setAttribute("aria-label", x.name);
        row.append(b);
      }
      if (!items.length && j === 0)
        row.append(node("span", "비어 있음", "empty"));
      shelf.append(row);
    }
    el.replaceChildren(bar, shelf);
  } else el.replaceChildren(bar, map);
}
function chooseSoon() {
  globalList = false;
  slot = "";
  zone = -1;
  soon = !soon;
  render();
}

function showToday() {
  $("#today").textContent = new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Seoul",
  }).format(new Date());
}
function foodRow(x, spot) {
  const row = btn("", "row", () => edit(x)),
    info = node("span", x.name, "info"),
    end = node("span", "", "end"),
    d = left(x);
  info.append(
    node(
      "span",
      [x.qty || "용량 미입력", spot, x.memo].filter(Boolean).join(" · "),
      "desc",
    ),
  );
  end.append(
    node(
      "span",
      d === Infinity
        ? "기한 미입력"
        : d < 0
          ? "기한 지남"
          : d === 0
            ? "오늘까지"
            : "D-" + d,
      "badge " + (d <= 1 ? "hot" : d <= 3 ? "warm" : ""),
    ),
  );
  if (x.exp) end.append(node("span", x.exp.slice(5).replace("-", "."), "desc"));
  row.append(pic(x, "emoji"), info, end, node("i", "›"));
  return row;
}
function render(flash, root = main, current = page) {
  const preview = root !== main;
  const q = (sel) => root.querySelector(sel);
  const z = preview ? -1 : zone,
    cell = preview ? "" : slot,
    due = preview ? false : soon;
  const all = !preview && globalList;
  if (!preview) {
    showFound?.();
    saveView();
    highlight(page);
    showToday();
  }
  locations(q("#side"), current, z, due);
  const scope = q("#scope");
  scope.textContent = all ? "이 탭만" : "집 전체";
  scope.setAttribute("aria-pressed", all);
  scope.onclick = () => {
    globalList = !globalList;
    zone = -1;
    slot = "";
    soon = false;
    render();
  };

  let items = data
    .filter(
      (x) =>
        (all || groups[current].includes(x.z)) &&
        (!cell || x.bin === cell) &&
        (z < 0 || z === x.z) &&
        (!due || urgent(x)),
    )
    .sort((a, b) =>
      order.selectedIndex === 1
        ? a.name.localeCompare(b.name, "ko")
        : order.selectedIndex === 2
          ? b.buy.localeCompare(a.buy)
          : left(a) - left(b),
    );
  let title = q("#title");
  title.textContent =
    (all
      ? "집 전체"
      : due
        ? "기한 임박"
        : z < 0
          ? "보관 식품"
          : cell || zones[z]) + " ";
  title.append(node("b", items.length));
  let list = q("#list");
  list.replaceChildren();
  q("#order").hidden = !data.length;
  if (!preview) $("#find").hidden = !data.length;
  if (!data.length && z < 0 && !due) {
    list.append(node("p", "＋를 눌러 첫 식품을 등록해 보세요."));
    return;
  }
  if (!items.length)
    list.append(
      node(
        "p",
        due
          ? "기한이 임박한 식품이 없어요."
          : "＋를 눌러 보관할 식품을 등록하세요.",
      ),
    );
  for (const x of items) {
    const row = foodRow(x, z === x.z && x.bin ? x.bin : place(x.z));
    if (x === flash) row.classList.add("flash");
    list.append(row);
  }
  if (flash) {
    let r = $(".flash");
    r?.scrollIntoView({ block: "center" });
    setTimeout(() => r?.classList.remove("flash"), 1900);
  }
}
order.onchange = () => render();
// 검색은 보던 탭과 상관없이 집 전체에서 찾는다
let showFound = null;
$("#find").onclick = () => {
  openPanel(
    "식품 검색",
    '<input id="search" type="search" enterkeyhint="search" autocomplete="off" placeholder="예) 대파, 채소" aria-label="식품 이름이나 종류"><p id="count" role="status"></p><div id="found"></div>',
  );
  dialog.classList.add("finding");
  const input = $("#search");
  showFound = () => {
    const items = data
      .filter((x) => finds(x, input.value))
      .sort((a, b) => left(a) - left(b));
    $("#count").textContent = items.length
      ? (input.value.trim() ? "찾은 식품 " : "집 전체 ") + items.length
      : "집에 없는 식품이에요.";
    $("#found").replaceChildren(...items.map((x) => foodRow(x, where(x))));
  };
  input.oninput = showFound;
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) input.blur(); // 자판을 내려 결과를 보인다
  };
  showFound();
  input.focus();
};
// 입력 중인 식품은 바로 기기에 보관한다. 창을 닫거나 저장하면 지운다
function clearDraft() {
  try {
    localStorage.removeItem(DRAFT);
  } catch {}
}
function restoreDraft() {
  const draft = readSaved(DRAFT);
  if (!draft || dialog.open) return;
  if (draft.account !== (account || "") || !draft.values) return clearDraft();
  edit(draft.x || undefined, draft.values.z, draft);
}
function edit(x, target = zone, draft = null) {
  if (!draft) clearDraft();
  openPanel(
    x ? "식품 수정" : "식품 추가",
    '<form><label>식품 이름<span class="named"><span id="icon"></span><input required maxlength="60" id="name" placeholder="예) 두부"></span></label><label>남은 용량<input maxlength="80" id="qty" placeholder="예) 반 모, 300g"></label><div class="pair"><label>구입일자<input type="date" min="1900-01-01" max="9999-12-31" id="buy"></label><label>유통기한<input type="date" min="1900-01-01" max="9999-12-31" id="exp"></label></div><label>보관 위치<select id="z"></select></label><label id="binLabel">세부 보관 위치<select id="bin"></select></label><label>위치 메모 (선택)<input maxlength="200" id="memo" placeholder="예) 안쪽 밀폐용기"></label><button class="primary">저장하기</button></form>',
  );
  zones.forEach((_, i) => $("#z").add(new Option(place(i), i)));
  let fields = ["name", "qty", "buy", "exp", "z", "memo"],
    v = draft?.values ||
      x || { buy: date(0), z: target < 0 ? groups[page][0] : target };
  for (let k of fields) $("#" + k).value = v[k] ?? "";
  const showIcon = () =>
    $("#icon").replaceChildren(pic(kindOf($("#name").value), "emoji"));
  $("#name").oninput = showIcon;
  showIcon();
  const id = x?.id || draft?.id || crypto.randomUUID();
  function fillBins(selected) {
    const opts = bins(+$("#z").value),
      sel = $("#bin");
    $("#binLabel").hidden = !opts.length;
    sel.replaceChildren();
    opts.forEach((key) => sel.add(new Option(key, key)));
    if (opts.includes(selected)) sel.value = selected;
  }
  fillBins(draft ? v.bin : x ? x.bin : target === zone ? slot : "");
  $("#z").onchange = () => fillBins("");
  fields.push("bin");
  const clearDateError = () => {
    const error = $("#problem");
    if (
      error?.textContent.startsWith("유통기한보다") &&
      (!$("#buy").value ||
        !$("#exp").value ||
        $("#buy").value <= $("#exp").value)
    )
      error.remove();
  };
  $("#buy").oninput = $("#exp").oninput = clearDateError;
  let warned = false;
  $("form").addEventListener("input", () => {
    const values = Object.fromEntries(fields.map((k) => [k, $("#" + k).value]));
    values.z = +values.z;
    try {
      localStorage.setItem(
        DRAFT,
        JSON.stringify({ account: account || "", x: x || null, id, values }),
      );
    } catch {
      if (!warned)
        msg("작성 중인 내용을 임시로 보관하지 못했어요. 바로 저장해 주세요.");
      warned = true;
    }
  });
  if (draft) {
    const note = node("div", "", "restored");
    note.append(
      node("span", "작성 중이던 내용을 불러왔어요."),
      btn("지우기", "soft", () => {
        clearDraft();
        edit(x && (data.find((y) => y.id === x.id) || x), target);
      }),
    );
    panel.prepend(note);
  }
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let y = Object.fromEntries(fields.map((k) => [k, $("#" + k).value.trim()]));
    if (!y.name) return $("#name").focus();
    y.z = +y.z;
    if (y.buy && y.exp && y.buy > y.exp)
      return panelError(
        "유통기한보다 구입일자가 늦어요. 날짜를 확인해 주세요.",
      );
    commit(x, y, id);
  };
  if (x) {
    let pair = node("div", "", "pair");
    pair.style.marginTop = "12px";
    pair.append(
      btn("다 먹었어요", "soft", () => commit(x, null, x.id, true)),
      btn("삭제", "", () => {
        if (confirm("이 식품을 삭제할까요?")) commit(x, null, x.id);
      }),
    );
    panel.append(pair);
  }
}
$("#add").onclick = () => {
  if (slot || page === 2) return edit(undefined, slot ? zone : 6);
  openPanel(pages[page] + "에 추가");
  for (const i of groups[page]) {
    const b = btn("", "destination", () => edit(undefined, i));
    b.dataset.target = i;
    const detail =
      zone === i ? "현재 위치" : bins(i).length ? bins(i).length + "칸" : "";
    b.append(node("span", zones[i]), node("span", detail, "detail"));
    panel.append(b);
  }
};
$("#ask").onclick = () => {
  openPanel(
    "AI 메뉴 추천",
    '<div class="pair"><button>오늘 점심</button><button>오늘 저녁</button></div><p>질문을 복사해 사용 중인 AI에 붙여넣으세요.</p><textarea readonly aria-label="질문 미리보기"></textarea><button class="primary" id="copy">질문 복사하기</button><h3>포함할 식품</h3><div id="choices"></div>',
  );
  let meal = 1,
    items = eligible(data),
    checks = [];
  function update() {
    $("#copy").textContent = "질문 복사하기";
    let selected = items.filter((x, i) => checks[i].checked);
    $("#copy").disabled = !selected.length;
    $("textarea").value = promptFor(selected, meal ? "저녁" : "점심");
    panel.querySelectorAll(".pair button").forEach((b, i) => {
      b.className = i === meal ? "primary" : "soft";
      b.onclick = () => {
        meal = i;
        update();
      };
    });
  }
  items.forEach((x) => {
    let l = node(
        "label",
        x.name +
          " · " +
          (x.qty || "용량 미입력") +
          " · " +
          (x.exp || "기한 미입력"),
        "pick",
      ),
      c = node("input", "");
    c.type = "checkbox";
    c.checked = !!x.exp;
    c.onchange = update;
    checks.push(c);
    l.prepend(c);
    $("#choices").append(l);
  });
  if (!items.length)
    $("#choices").append(
      node("p", "추천에 쓸 식품이 없어요. 기한이 지난 식품은 제외됩니다."),
      btn("식품 추가", "soft", () => edit()),
    );
  const snapshot = JSON.stringify(data),
    day = date();
  update();
  $("#copy").onclick = async () => {
    if (day !== date() || snapshot !== JSON.stringify(data)) {
      $("#ask").click();
      panelError("재고나 날짜가 바뀌어 다시 불러왔어요. 재료를 확인해 주세요.");
      return;
    }
    try {
      await navigator.clipboard.writeText($("textarea").value);
      $("#copy").textContent = "복사했어요 ✓";
    } catch {
      $("textarea").select();
      $("#copy").textContent = "선택된 질문을 직접 복사하세요";
    }
  };
};
const main = $("main"),
  notice = $("#notice"),
  mode = $("#mode");
let busy = false,
  seq = 0,
  lastDay = date(),
  loaded = false;
function panelError(message) {
  let e = $("#problem");
  if (!e) {
    e = node("div", "", "problem");
    e.id = "problem";
    e.setAttribute("role", "alert");
    panel.prepend(e);
  }
  e.textContent = message;
  dialog.scrollTop = 0;
  return e;
}
const root = document.documentElement,
  version = "버전 " + root.dataset.version;
// 멈춘 자리를 화면에서 바로 알 수 있게 시작 단계를 남긴다
function stage(name) {
  root.dataset.stage = name;
}
function showNotice(message, ...controls) {
  const at = root.dataset.stage;
  notice.replaceChildren(
    node("span", message),
    ...controls,
    node("small", version + (at ? " · 멈춘 단계: " + at : ""), "diag"),
  );
  notice.hidden = false;
}
let waiting = null,
  updateHeld = false;
function applyUpdate() {
  let done = false;
  const reload = () => {
    if (!done) location.reload();
    done = true;
  };
  navigator.serviceWorker.addEventListener("controllerchange", reload);
  waiting.postMessage("go");
  setTimeout(reload, 4000);
}
function offerUpdate() {
  updateHeld = dialog.open;
  if (updateHeld) return;
  msg("새 버전이 있어요");
  const toast = $("#toast");
  toast.append(btn("새로고침", "", applyUpdate));
  clearTimeout(timer);
  timer = setTimeout(() => (toast.hidden = true), 10000);
}
function watchUpdate() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  navigator.serviceWorker.ready
    .then((registration) => {
      const check = () => {
        if (!registration.waiting || !navigator.serviceWorker.controller)
          return;
        waiting = registration.waiting;
        offerUpdate();
      };
      const follow = () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed") setTimeout(check, 0);
        });
      };
      registration.addEventListener("updatefound", follow);
      follow();
      check();
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) return;
        registration.update().catch(() => {});
        check();
      });
    })
    .catch(() => {});
}
function lock(flag) {
  busy = flag;
  dialog
    .querySelectorAll("button,input,select")
    .forEach((b) => (b.disabled = flag));
}
dialog.oncancel = (e) => {
  if (busy) e.preventDefault();
};
async function withDeadline(task) {
  let timeout;
  try {
    return await Promise.race([
      task,
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(Error("timeout")), 15000);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}
async function refresh(flashId) {
  const current = ++seq,
    first = !loaded;
  try {
    const next = await withDeadline(readRows());
    if (current !== seq) return;
    const changed = JSON.stringify(next) !== JSON.stringify(data);
    data = next;
    main.hidden = false;
    notice.hidden = true;
    mode.textContent = shared
      ? live
        ? "실시간 공유"
        : "가족 공유"
      : "이 기기";
    if (changed || !loaded || flashId || lastDay !== date())
      render(data.find((x) => x.id === flashId));
    loaded = true;
    lastDay = date();
    stage("");
    if (shared && !channel) subscribe();
    if (first) restoreDraft();
  } catch (e) {
    if (current !== seq) return;
    const denied = e.message === "denied";
    stage(
      denied ? "가족 등록 확인" : shared ? "가족 재고 조회" : "저장소 확인",
    );
    if (denied) {
      if (channel) {
        cloud.removeChannel(channel);
        channel = null;
      }
      data = [];
      main.hidden = true;
      loaded = false;
      dialog.close();
      $("#side").replaceChildren();
      $("#list").replaceChildren();
      mode.textContent = "등록 대기";
    } else mode.textContent = shared ? "연결 확인" : "저장소 확인";
    showNotice(
      denied
        ? "등록되지 않은 계정입니다. 사용자 ID를 복사해 가족 등록을 진행하세요."
        : shared
          ? "최신 재고를 불러오지 못했어요. 연결을 확인해 주세요."
          : "이 브라우저에서 저장소를 열 수 없어요. 사이트 데이터 허용 여부를 확인해 주세요.",
      btn("다시 시도", "soft", () => refresh()),
    );
    if (denied)
      notice.append(
        btn("사용자 ID 복사", "soft", async () => {
          try {
            await navigator.clipboard.writeText(account);
            msg("복사했어요");
          } catch {
            notice.append(node("span", account));
          }
        }),
        btn("계정 전환", "", signout),
      );
  }
}
async function commit(old, values, id, undo = false) {
  if (busy) return;
  lock(true);
  try {
    await writeRows(old, values, id);
    dialog.close();
    if (values && !Array.isArray(values)) {
      globalList = false;
      page = groups.findIndex((g) => g.includes(values.z));
      if (zone !== values.z) {
        zone = -1;
        slot = "";
      } else if (slot) slot = values.bin;
      soon = false;
    }
    await refresh(id);
    if (undo) {
      msg("목록에서 뺐어요");
      const toast = $("#toast");
      toast.append(
        btn("되돌리기", "", async () => {
          if (busy) return;
          toast.hidden = true;
          try {
            await writeRows(null, old, id);
            await refresh(id);
            msg("원래 위치에 복원했어요");
          } catch {
            msg("복원하지 못했어요. 설정에서 다시 시도하세요.");
          }
        }),
      );
      lastRemoved = old;
      clearTimeout(timer);
      timer = setTimeout(() => (toast.hidden = true), 6500);
    } else msg(values ? "저장했어요" : "삭제했어요");
  } catch (err) {
    const changed = err.message === conflict;
    const e = panelError(
      changed
        ? conflict
        : shared
          ? offline
          : "저장 공간과 브라우저 권한을 확인해 주세요.",
    );
    if (changed) {
      await refresh();
      const latest = data.find((x) => x.id === id);
      if (latest) {
        e.append(
          node(
            "p",
            [
              latest.name,
              latest.qty,
              latest.buy,
              latest.exp,
              place(latest.z),
              latest.bin,
              latest.memo,
            ]
              .filter(Boolean)
              .join(" · "),
          ),
          btn("최신 내용으로 다시 열기", "soft", () => edit(latest)),
        );
      } else e.append(node("p", "현재 목록에 없는 식품이에요."));
    }
  } finally {
    lock(false);
  }
}
let lastRemoved;
async function signout() {
  clearDraft();
  if (cloud) {
    await cloud.auth.signOut({ scope: "local" });
    location.reload();
  }
}
function exportFile() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ schema: 1, items: data }, null, 2)], {
      type: "application/json",
    }),
  );
  const a = node("a", "");
  a.href = url;
  a.download = "우리집-재고-" + date() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function importFile(file) {
  if (!file || busy) return;
  try {
    if (file.size > 5000000) throw Error();
    const obj = JSON.parse(await file.text());
    if (obj.schema !== 1 || !Array.isArray(obj.items)) throw Error();
    const seen = new Set(data.map((x) => x.id)),
      rows = [];
    for (const x of obj.items) {
      if (
        !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x.id) ||
        !Number.isInteger(x.z) ||
        x.z < 0 ||
        x.z > 6 ||
        !(bins(x.z).length ? bins(x.z).includes(x.bin) : x.bin === "")
      )
        throw Error();
      for (const [k, n] of Object.entries({ name: 60, qty: 80, memo: 200 }))
        if (typeof x[k] !== "string" || x[k].length > n) throw Error();
      if (!x.name.trim()) throw Error();
      for (const d of [x.buy, x.exp])
        if (
          d !== "" &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(d) ||
            new Date(d).toISOString().slice(0, 10) !== d)
        )
          throw Error();
      if (!seen.has(x.id)) {
        rows.push(x);
        seen.add(x.id);
      }
    }
    if (!rows.length) return panelError("새로 추가할 식품이 없어요.");
    if (
      confirm(
        (shared ? "가족 공유 목록" : "이 기기") +
          "에 식품 " +
          rows.length +
          "개를 추가할까요? 기존 항목은 유지됩니다.",
      )
    )
      await commit(null, rows, rows[0].id);
  } catch {
    panelError("백업 파일 형식을 확인해 주세요.");
  }
}
// 내 계정에 연결된 AI. 상대방의 연결은 상대방 계정에서만 보이고 끊을 수 있다
const aiName = (name) =>
  /chatgpt|openai/i.test(name)
    ? "챗지피티"
    : /claude|anthropic/i.test(name)
      ? "클로드"
      : name || "이름 없는 AI";
function aiSettings(prefs) {
  const group = node("div", "", "group");
  prefs.append(node("h3", "AI 연결"), group);
  const failed = (retry) =>
    group.replaceChildren(
      node("p", "연결된 AI를 확인하지 못했어요."),
      btn("다시 확인", "soft", retry),
    );
  const connectButton = (text) => btn(text, "soft", () => aiGuide(0));
  async function load() {
    group.replaceChildren(node("p", "연결된 AI를 확인하고 있어요."));
    try {
      const { data: grants, error } = await withDeadline(
        cloud.auth.oauth.listGrants(),
      );
      if (error) throw error;
      draw(grants);
    } catch {
      failed(load);
    }
  }
  function draw(grants, asking) {
    if (!grants.length)
      return group.replaceChildren(
        node(
          "p",
          "챗지피티나 클로드에서 사진과 대화로 재고를 관리할 수 있어요.",
        ),
        connectButton("AI 연결하기"),
      );
    const rows = grants.map((grant) => {
      const name = aiName(grant.client.name);
      if (grant === asking) {
        const box = node("div", "", "ask"),
          two = node("div", "", "two");
        two.append(
          btn("취소", "soft", () => draw(grants)),
          btn("연결 끊기", "red", async () => {
            two.querySelectorAll("button").forEach((b) => (b.disabled = true));
            try {
              const { error } = await withDeadline(
                cloud.auth.oauth.revokeGrant({ clientId: grant.client.id }),
              );
              if (error) throw error;
              draw(grants.filter((x) => x !== grant));
              msg(name + " 연결을 끊었어요");
            } catch {
              draw(grants, grant);
              msg("연결을 끊지 못했어요. 다시 시도해 주세요.");
            }
          }),
        );
        box.append(
          node("b", name + " 연결을 끊을까요?"),
          node(
            "div",
            name +
              "에서 재고를 보거나 바꿀 수 없게 돼요. 저장된 식품은 그대로 남아요.",
          ),
          two,
        );
        return box;
      }
      const row = node("div", "", "ai"),
        info = node("div", ""),
        when = new Date(grant.granted_at);
      info.append(node("b", name));
      if (!isNaN(when))
        info.append(
          node(
            "span",
            when.toLocaleDateString("ko-KR", {
              ...(when.getFullYear() !== new Date().getFullYear() && {
                year: "numeric",
              }),
              month: "long",
              day: "numeric",
              timeZone: "Asia/Seoul",
            }) + "에 연결",
          ),
        );
      const off = btn("연결 끊기", "soft", () => draw(grants, grant));
      off.setAttribute("aria-label", name + " 연결 끊기");
      row.append(info, off);
      return row;
    });
    group.replaceChildren(...rows, connectButton("다른 AI 연결하기"));
    if (asking) group.querySelector(".two button").focus();
  }
  load();
}
const AI_STEPS = [
  [
    "챗지피티",
    [
      "**사파리나 PC 브라우저**에서 chatgpt.com/plugins를 열어요. 처음 연결은 챗지피티 앱에서 할 수 없어요.",
      "**＋**를 누르고 **Add custom MCP server**를 골라요.",
      "이름에 **냉장고**를 적고, 아래 주소를 붙여넣어요.",
      "등록한 구글 계정으로 로그인하고 **허용**을 눌러요.",
    ],
  ],
  [
    "클로드",
    [
      "클로드 **설정**에서 **커넥터**를 열어요.",
      "**커스텀 커넥터 추가**를 누르고 이름에 **냉장고**를 적어요.",
      "아래 주소를 붙여넣어요.",
      "등록한 구글 계정으로 로그인하고 **허용**을 눌러요.",
    ],
  ],
];
function aiGuide(which) {
  openPanel("AI 연결하기");
  const tabs = node("div", "", "seg"),
    steps = node("ol", "", "steps"),
    address = config.url + "/functions/v1/mcp";
  AI_STEPS.forEach(([name], i) => {
    const b = btn(name, "", () => aiGuide(i));
    b.setAttribute("aria-pressed", i === which);
    tabs.append(b);
  });
  AI_STEPS[which][1].forEach((text, i) => {
    const li = node("li", "");
    text
      .split("**")
      .forEach((part, j) => li.append(j % 2 ? node("b", part) : part));
    if (i === 2) {
      const row = node("div", "", "addr"),
        code = node("code", address);
      row.append(
        code,
        btn("복사", "copy", async () => {
          try {
            await navigator.clipboard.writeText(address);
            msg("주소를 복사했어요");
          } catch {
            getSelection().selectAllChildren(code);
            msg("선택된 주소를 길게 눌러 복사해 주세요");
          }
        }),
      );
      li.append(row);
    }
    steps.append(li);
  });
  panel.append(
    tabs,
    steps,
    node(
      "p",
      "연결한 뒤 장 본 사진을 올리고 “냉장고에 넣어 줘”라고 말해 보세요.",
      "tip",
    ),
  );
}
$("#settings").onclick = () => {
  updateHeld = false;
  openPanel("설정", '<div id="prefs"></div>');
  const prefs = $("#prefs");
  prefs.append(
    node("h3", shared ? "가족 공유" : "이 기기에 저장 중"),
    node(
      "p",
      shared
        ? "허용된 두 계정의 재고를 공유합니다."
        : "현재 브라우저에만 저장됩니다. 데이터 삭제나 기기 변경 전에 백업하세요. 공유 앱에서도 이 파일을 가져올 수 있어요.",
    ),
  );
  if (shared && account) prefs.append(btn("로그아웃", "soft", signout));
  if (config.ai && account) aiSettings(prefs);
  if (loaded) {
    if (config.ai) prefs.append(node("h3", "백업"));
    const file = node("input", "");
    file.type = "file";
    file.accept = ".json,application/json";
    file.hidden = true;
    file.onchange = () => importFile(file.files[0]);
    prefs.append(
      file,
      btn("재고 백업 파일 저장", "soft", exportFile),
      btn("백업 파일 가져오기", "soft", () => file.click()),
    );
    if (lastRemoved && !data.some((x) => x.id === lastRemoved.id))
      prefs.append(
        btn("최근 소진 복원 · " + lastRemoved.name, "soft", () =>
          commit(null, lastRemoved, lastRemoved.id),
        ),
      );
  }
  if (waiting) prefs.append(btn("새 버전으로 바꾸기", "primary", applyUpdate));
  prefs.append(node("p", version, "diag"));
};
async function boot() {
  showToday();
  try {
    if (
      !shared &&
      !["localhost", "127.0.0.1", "[::1]", ""].includes(location.hostname)
    ) {
      mode.textContent = "설정 필요";
      showNotice("공유 저장소 연결이 필요해요. 앱의 연결 설정을 확인하세요.");
      return;
    }
    if (shared) {
      if (
        !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url) ||
        !config.publishableKey.startsWith("sb_publishable_")
      )
        throw Error();
      const startup = $("#startup");
      if (startup) startup.textContent = "구글 로그인 상태를 확인하고 있어요";
      stage("구글 로그인 확인");
      connect();
      const {
        data: { session },
        error,
      } = await withDeadline(cloud.auth.getSession());
      if (error) throw error;
      if (!session) {
        mode.textContent = "로그인";
        stage("");
        showNotice(
          "두 분이 함께 쓰는 냉장고입니다. 등록한 구글 계정으로 로그인하세요.",
          btn("구글로 로그인", "primary", async () => {
            const redirectTo = new URL("./", location.href).href;
            const { error } = await cloud.auth.signInWithOAuth({
              provider: "google",
              options: {
                redirectTo,
                queryParams: { prompt: "select_account" },
              },
            });
            if (error) msg("구글 연결 설정을 확인해 주세요.");
          }),
        );
        return;
      }
      if (startup) startup.textContent = "가족 재고를 불러오고 있어요";
      stage("가족 재고 조회");
      account = session.user.id;
      history.replaceState(null, "", location.pathname);
    } else {
      localStorage.setItem("kitchen.check", "1");
      localStorage.removeItem("kitchen.check");
    }
    await refresh();
    window.addEventListener("storage", (e) => {
      if (!shared && e.key === key) refresh();
    });
    window.addEventListener("online", () => refresh());
    window.addEventListener("offline", () => {
      if (shared) mode.textContent = "오프라인";
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refresh();
    });
    setInterval(() => {
      if (!document.hidden && shared) refresh();
    }, 30000);
    function midnight() {
      setTimeout(
        () => {
          refresh();
          midnight();
        },
        Date.parse(date(1) + "T00:00:00+09:00") - Date.now() + 50,
      );
    }
    midnight();
  } catch {
    showNotice(
      shared
        ? "공유 연결 설정과 로그인 상태를 확인해 주세요."
        : "브라우저에서 저장을 허용한 다음 다시 시도해 주세요.",
      btn(
        "다시 열기",
        "soft",
        window.fridgeReopen || (() => location.reload()),
      ),
    );
  }
}
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const GAP = 14,
  wide = matchMedia("(min-width:1024px)"),
  EASE = "cubic-bezier(.2,.8,.2,1)";
// order: 메뉴와 같은 순서의 화면 이름들. here(): 지금 화면. peek(이름): 그 화면의 조각(들)을 새로 만들어 돌려준다
// go(이름): 상태·메뉴·위쪽 답을 바꾼다(손을 떼는 즉시). done(이름): 다 넘어간 뒤 #main을 진짜로 그린다
// also: main 말고도 밀기를 들을 곳. 돌려주는 함수는 메뉴를 눌렀을 때 쓴다
function swipe({ order, here, peek, go, done, also = [] }) {
  const main = $("#main");
  let g = null,
    busy = false,
    ended = 0,
    pending;
  const place = (x) => {
    for (const c of g.kids) c.style.transform = `translateX(${x}px)`;
    g.x = x;
  };
  const begin = (to) => {
    // 옆 화면을 나란히 놓는다. to가 없으면 더 갈 곳이 없는 쪽이다
    const pad = getComputedStyle(main),
      left = parseFloat(pad.paddingLeft),
      width = main.clientWidth - left - parseFloat(pad.paddingRight);
    g.to = to;
    g.ghost = null;
    g.side = to ? Math.sign(order.indexOf(to) - order.indexOf(here())) : 0;
    g.w = width + GAP;
    g.kids = [...main.children];
    if (to) {
      g.ghost = node("div", "", "ghost");
      g.ghost.inert = true;
      g.ghost.append(peek(to));
      Object.assign(g.ghost.style, {
        left: `${left + g.side * g.w}px`,
        top: `${parseFloat(pad.paddingTop) + scrollY}px`,
        width: `${width}px`,
      });
      main.append(g.ghost);
      g.kids.push(g.ghost);
    }
    main.classList.add("sliding");
  };
  const clean = ({ kids, ghost }) => {
    kids.forEach((c) => {
      c.style.transform = "";
      c.getAnimations().forEach((a) => a.id === "slide" && a.cancel());
    });
    ghost?.remove();
    main.classList.remove("sliding");
  };
  const finish = (yes) => {
    const was = g,
      { side, w, x, kids, to } = g,
      end = yes ? -side * w : 0;
    g = null;
    if (yes) go(to);
    let once = false;
    const settle = () => {
      if (once) return;
      once = true;
      clean(was);
      if (yes) {
        done(to);
        scrollTo(0, 0);
      }
      busy = false;
      pending = null;
    };
    if (wide.matches || still() || x === end || !kids.length) return settle();
    busy = true;
    const runs = kids.map((c) =>
      c.animate(
        [
          { transform: `translateX(${x}px)` },
          { transform: `translateX(${end}px)` },
        ],
        { id: "slide", duration: 260, easing: EASE, fill: "forwards" },
      ),
    );
    pending = settle;
    runs[0].onfinish = settle;
    setTimeout(settle, 400);
  };
  [main, ...also].forEach((a) =>
    a.addEventListener("pointerdown", (e) => {
      pending?.();
      if (
        e.target.closest("input,textarea,select") ||
        busy ||
        g ||
        !e.isPrimary ||
        e.button ||
        !order.includes(here()) ||
        wide.matches
      )
        return;
      if (
        e.pointerType !== "mouse" &&
        (e.clientX < 20 || e.clientX > innerWidth - 20)
      )
        return; // 화면 끝은 사파리의 뒤로 가기 자리
      g = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        on: false,
        last: [[e.timeStamp, e.clientX]],
      };
    }),
  );
  document
    .querySelector("header")
    .addEventListener("pointerdown", () => pending?.());
  addEventListener("pointermove", (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0,
      dy = e.clientY - g.y0;
    if (!g.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        g = null;
        return;
      } // 위아래로 읽는 중
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      g.on = true;
      g.x0 += Math.sign(dx) * 10;
    }
    g.last.push([e.timeStamp, e.clientX]);
    g.last = g.last.filter(([t]) => e.timeStamp - t < 100);
    const d = e.clientX - g.x0,
      dir = Math.sign(d) || g.dir || Math.sign(dx);
    if (dir !== g.dir) {
      if (g.dir) clean(g);
      g.dir = dir;
      begin(order[order.indexOf(here()) - dir]);
    } // 밀던 손을 반대로 돌리면 그쪽 화면으로 바꾼다
    place(g.to ? Math.max(-g.w, Math.min(g.w, d)) : d * 0.2); // 더 갈 곳이 없으면 무겁게 끌린다
  });
  const up = (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.on) {
      g = null;
      return;
    }
    ended = e.timeStamp;
    const [t, x] = g.last[0],
      v =
        e.timeStamp - g.last.at(-1)[0] > 100
          ? 0
          : (e.clientX - x) / Math.max(1, e.timeStamp - t),
      way = -g.side;
    finish(
      !!g.to &&
        e.type === "pointerup" &&
        g.x * way > 0 &&
        v * way > -0.1 &&
        (g.x * way > g.w * 0.35 || v * way > 0.35),
    );
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  addEventListener(
    "click",
    (e) => {
      if (ended && e.timeStamp - ended < 60 && main.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
      ended = 0;
    },
    true,
  ); // 밀다가 손을 뗀 자리가 눌리지 않게
  return (to) => {
    pending?.();
    if (busy || g) return;
    if (to === here())
      return scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });
    g = { x: 0 };
    begin(to);
    finish(true);
  };
}

const switchPage = swipe({
  order: ["0", "1", "2"],
  here: () => String(page),
  peek(to) {
    const clone = original.cloneNode(true);
    render(null, clone, +to);
    clone.querySelector("select").selectedIndex = order.selectedIndex;
    clone.querySelectorAll("[id]").forEach((e) => {
      e.dataset.preview = e.id;
      e.removeAttribute("id");
    });
    return clone;
  },
  go(to) {
    page = +to;
    zone = -1;
    slot = "";
    soon = globalList = false;
    highlight(page);
  },
  done() {
    render();
  },
});
document
  .querySelectorAll("[data-page]")
  .forEach((b) => (b.onclick = () => switchPage(b.dataset.page)));
watchUpdate();
boot();
