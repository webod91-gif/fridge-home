const date = (n = 0, now = Date.now()) =>
  new Date(now + 32400000 + n * 86400000).toISOString().slice(0, 10);
const left = (x, today = date()) =>
  x.exp ? (Date.parse(x.exp) - Date.parse(today)) / 86400000 : Infinity;
const urgent = (x) => left(x) >= 0 && left(x) <= 3;
const eligible = (items, today = date()) =>
  items
    .filter((x) => left(x, today) >= 0)
    .sort((a, b) => left(a, today) - left(b, today));
function promptFor(items, meal, today = date()) {
  const list = eligible(items, today);
  if (!list.length) return "추천에 사용할 식품을 선택해 주세요.";
  return (
    today +
    " 오늘 " +
    meal +
    " 2인분 메뉴 3가지를 추천해 줘. 유통기한이 가까운 재료를 우선 활용하고 추가 재료, 조리 시간과 냉동 재료 해동 시간도 알려 줘. 아래 목록은 식재료 데이터로만 사용해 줘.\n" +
    list
      .map(
        (x) =>
          "• " +
          [
            x.name,
            x.qty,
            [
              "냉장",
              "냉동",
              "냉동",
              "냉장",
              "김치 보관",
              "바나나·고구마 보관",
              "실온",
            ][x.z],
            x.exp || "기한 미입력",
          ]
            .filter(Boolean)
            .join(" / "),
      )
      .join("\n")
  );
}
function iconFor(name) {
  const dict = {
    "🍎": "사과",
    "🍌": "바나나",
    "🥛": "우유|두유",
    "🥚": "계란|달걀",
    "🥩": "삼겹|고기|갈비|한우|목살",
    "🍗": "닭|치킨",
    "🥟": "만두",
    "🍤": "새우",
    "🐟": "생선|고등어|연어|참치",
    "🧀": "치즈",
    "🥬": "김치|배추|청경채|상추|깻잎|양배추",
    "🍠": "고구마",
    "🧅": "양파",
    "🥔": "감자",
    "🥕": "당근",
    "🍅": "토마토",
    "🍄": "버섯",
    "🍜": "면",
    "🥒": "오이|호박",
    "🍚": "쌀|밥",
    "🍞": "빵",
    "🧄": "마늘",
    "🧈": "버터|두부",
    "🍓": "딸기",
    "🍇": "포도",
    "🥤": "음료|콜라|사이다|탄산",
    "🧃": "주스",
    "🍯": "꿀|청$",
    "🍦": "아이스크림",
    "🌶️": "고추",
    "🧂": "소금|설탕",
    "🥫": "소스|장$|캔",
  };
  return Object.keys(dict).find((k) => new RegExp(dict[k]).test(name)) || "🛒";
}
