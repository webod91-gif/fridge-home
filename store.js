const config = window.FRIDGE_CONFIG;
const shared = !!(config.url || config.publishableKey);
const key = "kitchen.items.v1";
const conflict = "다른 곳에서 먼저 변경했어요. 최신 내용을 확인해 주세요.";
const offline = "저장을 확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요.";
const normalize = (x) => ({
  ...x,
  buy: x.buy || "",
  exp: x.exp || "",
  icon: iconFor(x.name),
});
const payload = ({ name, qty, buy, exp, z, bin, memo }) => ({
  name,
  qty,
  buy: buy || null,
  exp: exp || null,
  z,
  bin,
  memo,
});
const localRows = () => JSON.parse(localStorage.getItem(key) || "[]");
let cloud,
  channel,
  account,
  live = false;
async function readRows() {
  if (!shared) return localRows().map(normalize);
  const member = await cloud
    .from("fridge_members")
    .select("slot")
    .eq("user_id", account)
    .maybeSingle();
  if (member.error) throw Error("network");
  if (!member.data) throw Error("denied");
  const rows = [];
  for (let i = 0; ; i += 500) {
    const { data, error } = await cloud
      .from("fridge_items")
      .select("*")
      .order("id")
      .range(i, i + 499);
    if (error) throw Error("network");
    rows.push(...data);
    if (data.length < 500) return rows.map(normalize);
  }
}
async function writeRows(old, values, id) {
  const list = Array.isArray(values) ? values : values ? [values] : [];
  const entries = list.map((x) => ({ ...payload(x), id: x.id || id }));
  if (!shared) {
    const save = () => {
      const rows = localRows();
      const index = old
        ? rows.findIndex((x) => x.id === old.id && x.version === old.version)
        : -1;
      if (old && index < 0) throw Error(conflict);
      if (old) rows.splice(index, 1);
      for (const x of entries) {
        if (rows.some((r) => r.id === x.id)) throw Error(conflict);
        rows.push({
          ...x,
          version: crypto.randomUUID(),
          updated_at: new Date().toISOString(),
        });
      }
      localStorage.setItem(key, JSON.stringify(rows));
    };
    return navigator.locks ? navigator.locks.request(key, save) : save();
  }
  if (!navigator.onLine) throw Error(offline);
  const table = cloud.from("fridge_items");
  const action = old
    ? (values ? table.update(payload(values)) : table.delete())
        .eq("id", old.id)
        .eq("version", old.version)
    : table.insert(entries);
  const { data, error } = await action
    .select("id")
    .abortSignal(AbortSignal.timeout(15000));
  if (error || !data.length)
    throw Error(error && error.code !== "23505" ? offline : conflict);
}
function connect() {
  cloud = supabase.createClient(config.url, config.publishableKey, {
    auth: { flowType: "pkce" },
  });
  cloud.auth.onAuthStateChange((event, session) => {
    if (account && (event === "SIGNED_OUT" || session?.user.id !== account))
      location.reload();
  });
}
function subscribe() {
  channel = cloud
    .channel("home-items")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "fridge_items" },
      () => refresh(),
    )
    .subscribe((status) => {
      live = status === "SUBSCRIBED";
      refresh();
    });
}
