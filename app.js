const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  panel = $("#panel"),
  search = $("#search"),
  order = $("#order");
const zones = [
  "상부 냉장",
  "왼쪽 냉동",
  "오른쪽 냉동",
  "상부 냉장",
  "김치 서랍",
  "바나나·고구마 서랍",
  "실온 보관함",
];
const place = (i) =>
  (i < 3 ? "키친핏 · " : i < 6 ? "김치냉장고 · " : "") + zones[i];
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
function btn(txt, cls, fn) {
  let e = node("button", txt, cls);
  e.onclick = fn;
  return e;
}
function msg(t) {
  let e = $("#toast");
  document.body.append(e);
  e.textContent = t;
  e.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (e.hidden = true), 2500);
}
function openPanel(title, html = "") {
  $(".head h2").textContent = title;
  panel.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
$("#close").onclick = () => dialog.close();
let slot = "",
  opening = false;
const doors = ["위칸", "가운데칸", "아래칸"];
const layout = [
  [
    "1단 선반",
    "2단 왼쪽",
    "2단 오른쪽",
    "3단 선반",
    "하단 왼쪽",
    "하단 가운데",
    "하단 오른쪽",
    ...["왼쪽", "오른쪽"].flatMap((s) => doors.map((d) => s + " 문 " + d)),
  ],
  ["상단 트레이", "가운데 서랍", "하단 서랍"],
  ["상단 트레이", "가운데 트레이", "하단 서랍"],
  [
    "1단 선반",
    "2단 선반",
    "3단 왼쪽 캔 정리대",
    "3단 가운데 캔 정리대",
    "3단 오른쪽 병 보관",
    "하단 얕은 서랍",
  ],
];
const bins = (z) => layout[z] || [];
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
        search.value = "";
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
        let f = node("span", x.icon, urgent(x) ? "dot" : "");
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
        search.value = "";
        render();
      },
    ),
    node("span", "● 3일 내 임박", "legend"),
  );
  el.replaceChildren(top, shell, foot);
}
function choose(i) {
  slot = "";
  opening = bins(i).length > 0;
  zone = i;
  soon = false;
  search.value = "";
  dialog.close();
  render();
}
function locations(el) {
  if (bins(zone).length) return inside(el);
  const bar = node("div", "", "bar"),
    map = node("div", "", "map");
  const all = btn("전체 " + data.length, "", () => choose(-1));
  const due = btn("3일 내 임박 " + data.filter(urgent).length, "due", () => {
    chooseSoon();
  });
  due.id = "soon";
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
          "실온 보관함",
        ][i],
      ),
      node("b", items.length),
    );
    const icons = node("span", "", "foods");
    const max = [4, 1, 1, 3, 2, 2, 4][i];
    for (const x of items.slice(0, max)) {
      const food = node("span", x.icon, urgent(x) ? "dot" : "");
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
  for (let i of [0, 3]) {
    const block = node("div", "", "unit " + (i ? "kim" : "fit")),
      box = node("div", "", "fridge");
    block.append(node("h3", i ? "김치냉장고" : "키친핏 4도어"), box);
    for (let j = i; j < i + 3; j++) box.append(compartment(j));
    map.append(block);
  }
  el.replaceChildren(bar, map, compartment(6));
}
function chooseSoon() {
  slot = "";
  zone = -1;
  soon = !soon;
  search.value = "";
  render();
}

function render(flash) {
  locations($("#side"));
  let items = data
    .filter(
      (x) =>
        (!slot || x.bin === slot) &&
        (zone < 0 || zone === x.z) &&
        (!soon || urgent(x)) &&
        x.name.includes(search.value.trim()),
    )
    .sort((a, b) =>
      order.selectedIndex === 1
        ? a.name.localeCompare(b.name, "ko")
        : order.selectedIndex === 2
          ? b.buy.localeCompare(a.buy)
          : left(a) - left(b),
    );
  let title = $("#title");
  title.textContent =
    (soon ? "기한 임박" : zone < 0 ? "전체 식품" : slot || place(zone)) + " ";
  title.append(node("b", items.length));
  let list = $("#list");
  list.replaceChildren();
  $(".filters").hidden = !data.length && !search.value;
  if (!data.length && zone < 0 && !soon && !search.value) {
    list.append(node("p", "식품 추가를 눌러 첫 식품을 등록해 보세요."));
    return;
  }
  if (!items.length)
    list.append(
      node(
        "p",
        search.value
          ? "검색 결과가 없어요."
          : soon
            ? "기한이 임박한 식품이 없어요."
            : "식품 추가를 눌러 보관할 식품을 등록하세요.",
      ),
    );
  for (let x of items) {
    let row = btn("", "row" + (x === flash ? " flash" : ""), () => edit(x)),
      info = node("span", x.name, "info"),
      end = node("span", "", "end"),
      d = left(x);
    info.append(
      node(
        "span",
        (x.qty || "용량 미입력") +
          " · " +
          (zone === x.z && x.bin ? x.bin : place(x.z)) +
          (x.memo ? " · " + x.memo : ""),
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
    if (x.exp)
      end.append(node("span", x.exp.slice(5).replace("-", "."), "desc"));
    row.append(node("span", x.icon, "emoji"), info, end, node("i", "›"));
    list.append(row);
  }
  if (flash) {
    let r = $(".flash");
    r?.scrollIntoView({ block: "center" });
    setTimeout(() => r?.classList.remove("flash"), 1900);
  }
}
search.oninput = order.onchange = () => render();
function edit(x) {
  openPanel(
    x ? "식품 수정" : "식품 추가",
    '<form><label>식품 이름<input required maxlength="60" id="name" placeholder="예) 두부"></label><label>남은 용량<input maxlength="80" id="qty" placeholder="예) 반 모, 300g"></label><div class="pair"><label>구입일자<input type="date" min="1900-01-01" max="9999-12-31" id="buy"></label><label>유통기한<input type="date" min="1900-01-01" max="9999-12-31" id="exp"></label></div><label>보관 위치<select id="z"></select></label><label id="binLabel">세부 보관 위치<select id="bin"></select></label><label>위치 메모 (선택)<input maxlength="200" id="memo" placeholder="예) 안쪽 밀폐용기"></label><button class="primary">저장하기</button></form>',
  );
  zones.forEach((_, i) => $("#z").add(new Option(place(i), i)));
  let fields = ["name", "qty", "buy", "exp", "z", "memo"],
    v = x || { buy: date(0), z: Math.max(0, zone) };
  for (let k of fields) $("#" + k).value = v[k] ?? "";
  const id = x?.id || crypto.randomUUID();
  function fillBins(selected) {
    const opts = bins(+$("#z").value),
      sel = $("#bin");
    $("#binLabel").hidden = !opts.length;
    sel.replaceChildren();
    opts.forEach((key) => sel.add(new Option(key, key)));
    if (opts.includes(selected)) sel.value = selected;
  }
  fillBins(x ? x.bin : slot);
  $("#z").onchange = () => fillBins("");
  fields.push("bin");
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
$("#add").onclick = () => edit();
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
function showNotice(message, ...controls) {
  notice.replaceChildren(node("span", message), ...controls);
  notice.hidden = false;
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
async function refresh(flashId) {
  const current = ++seq;
  try {
    const next = await readRows();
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
    if (shared && !channel) subscribe();
  } catch (e) {
    if (current !== seq) return;
    const denied = e.message === "denied";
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
      if (zone !== values.z) {
        zone = -1;
        slot = "";
      } else if (slot) slot = values.bin;
      soon = false;
      search.value = "";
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
  if (cloud) {
    await cloud.auth.signOut({ scope: "local" });
    location.reload();
  }
}
function theme(navy) {
  const s = document.documentElement.style;
  s.setProperty("--blue", navy ? "#304263" : "#235bd0");
  s.setProperty("--banner", navy ? "#e0e5ee" : "#dceaff");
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
$("#settings").onclick = () => {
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
  if (loaded) {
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
  prefs.append(node("h3", "화면 색상"));
  const pair = node("div", "", "pair");
  ["파랑", "남색"].forEach((t, i) =>
    pair.append(
      btn(t, "soft", () => {
        theme(i);
        localStorage.setItem("kitchen.color", i);
        dialog.close();
      }),
    ),
  );
  prefs.append(
    pair,
    node("h3", "아이폰 홈 화면"),
    node(
      "p",
      "배포된 주소를 사파리로 열고 공유 버튼에서 ‘홈 화면에 추가’를 선택하세요.",
    ),
  );
};
async function boot() {
  try {
    theme(localStorage.getItem("kitchen.color") === "1");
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
      connect();
      const {
        data: { session },
        error,
      } = await cloud.auth.getSession();
      if (error) throw error;
      if (!session) {
        mode.textContent = "로그인";
        showNotice(
          "두 분이 함께 쓰는 냉장고입니다. 등록한 구글 계정으로 로그인하세요.",
          btn("구글로 로그인", "primary", async () => {
            const redirectTo = location.origin + location.pathname;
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
      btn("다시 열기", "soft", () => location.replace(location.pathname)),
    );
  }
}
if ("serviceWorker" in navigator && location.protocol !== "file:")
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => msg("앱 캐시를 준비하지 못했어요"));
boot();
