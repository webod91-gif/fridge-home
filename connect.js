// AI 연결 승인 화면. 챗지피티나 클로드가 연결을 요청하면 Supabase가 이 화면을 연다.
// 기존 앱의 시작 코드와 따로 움직인다. 서버에서 온 글은 textContent로만 넣는다.
(() => {
  // 이름은 누구나 마음대로 적을 수 있으므로 돌아갈 주소로 어떤 AI인지 정한다
  const AIS = {
    "chatgpt.com": "챗지피티",
    "claude.ai": "클로드",
    "claude.com": "클로드",
  };
  const KEEP = "fridge.connect",
    view = document.getElementById("view"),
    config = window.FRIDGE_CONFIG;
  const node = (tag, text = "", cls = "") => {
    const e = document.createElement(tag);
    e.textContent = text;
    e.className = cls;
    return e;
  };
  const button = (text, fn, cls = "") => {
    const e = node("button", text, cls);
    e.onclick = async () => {
      const all = [...view.querySelectorAll("button")];
      all.forEach((b) => (b.disabled = true));
      try {
        await fn();
      } catch {
        trouble();
      }
    };
    return e;
  };
  function show(title, body, ...buttons) {
    const parts = [node("h1", title)].concat(
      typeof body === "string" ? node("p", body, "say") : body,
    );
    if (buttons.length) {
      const stack = node("div", "", "stack");
      stack.append(...buttons);
      parts.push(stack);
    }
    view.replaceChildren(...parts);
  }
  const trouble = () =>
    show(
      "연결을 확인하지 못했어요",
      "인터넷 연결을 확인하고 다시 시도해 주세요.",
      button("다시 시도", () => location.reload(), "primary"),
    );
  const expired = () => {
    sessionStorage.removeItem(KEEP);
    show("연결 요청이 만료됐어요", "AI 앱으로 돌아가 다시 연결해 주세요.");
  };
  const unknown = () =>
    show(
      "연결할 수 없는 곳이에요",
      "챗지피티와 클로드만 연결할 수 있어요. 직접 시작한 연결이 아니라면 이 창을 닫으세요.",
    );
  const hostOf = (address) => {
    try {
      const url = new URL(address);
      return url.protocol === "https:" && !url.port && AIS[url.hostname]
        ? url.hostname
        : "";
    } catch {
      return "";
    }
  };
  // 답이 없으면 15초 뒤 다시 시도할 수 있게 한다
  const wait = (work) =>
    Promise.race([
      work,
      new Promise((_, no) => setTimeout(() => no(Error("timeout")), 15000)),
    ]);
  const gone = (error) =>
    error.status >= 400 &&
    error.status < 500 &&
    ![401, 408, 429].includes(error.status);
  function back(address) {
    if (!hostOf(address)) return unknown();
    sessionStorage.removeItem(KEEP);
    show("AI 앱으로 돌아가고 있어요", "잠시만 기다려 주세요.");
    location.assign(address);
  }

  async function start() {
    // 다른 사이트 안에 숨겨 놓고 [허용]을 누르게 하는 속임수를 막는다
    if (window.top !== window.self) return unknown();
    const asked = new URLSearchParams(location.search).get("authorization_id");
    if (asked) sessionStorage.setItem(KEEP, asked);
    const id = asked || sessionStorage.getItem(KEEP) || "";
    if (!/^[\w-]{8,200}$/.test(id)) return expired();
    const cloud = supabase.createClient(config.url, config.publishableKey, {
      auth: { flowType: "pkce" },
    });
    const login = async () => {
      const { error } = await cloud.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: new URL("./connect.html", location.href).href,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    };
    const {
      data: { session },
      error,
    } = await wait(cloud.auth.getSession());
    if (error && !gone(error)) throw error;
    if (!session)
      return show(
        "AI를 냉장고에 연결하기",
        "등록한 구글 계정으로 로그인하세요.",
        button("구글로 로그인", login, "primary"),
      );
    const member = await wait(
      cloud
        .from("fridge_members")
        .select("slot")
        .eq("user_id", session.user.id)
        .maybeSingle(),
    );
    if (member.error) throw member.error;
    if (!member.data)
      return show(
        "등록된 계정이 아니에요",
        `${session.user.email} 계정은 이 냉장고에 등록되어 있지 않아요.`,
        button("다른 계정으로 로그인", login, "primary"),
      );
    const { data, error: failed } = await wait(
      cloud.auth.oauth.getAuthorizationDetails(id),
    );
    if (failed) {
      if (gone(failed)) return expired();
      throw failed;
    }
    // 이미 허용해 둔 AI는 묻지 않고 돌려보낸다
    if (data.redirect_url) return back(data.redirect_url);
    const host = hostOf(data.redirect_uri);
    if (!host) return unknown();
    const ai = AIS[host],
      list = node("dl");
    for (const [name, value] of [
      ["할 수 있는 일", "보기, 등록, 수정, 다 먹음"],
      ["되돌리기", "30일 안에 가능"],
      ["내 계정", session.user.email],
      ["연결할 곳", host],
    ]) {
      const line = node("div");
      line.append(node("dt", name), node("dd", value));
      list.append(line);
    }
    const answer = (method) => async () => {
      const { data, error } = await wait(
        cloud.auth.oauth[method](id, { skipBrowserRedirect: true }),
      );
      if (error) {
        if (gone(error)) return expired();
        throw error;
      }
      back(data.redirect_url);
    };
    show(
      `${ai}가 우리 집 재고를 보고 바꾸게 할까요?`,
      [
        list,
        node(
          "p",
          `허용하면 식품 이름, 양, 날짜, 위치, 메모가 ${ai}로 전달돼요. 직접 시작한 연결이 아니면 거부하세요.`,
          "note",
        ),
      ],
      button("허용", answer("approveAuthorization"), "primary"),
      button("거부", answer("denyAuthorization")),
    );
  }
  start().catch(trouble);
})();
