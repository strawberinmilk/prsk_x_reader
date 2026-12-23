const API_BASE = "http://localhost:3000";

const characterList = document.getElementById("characterList");
const contextList = document.getElementById("contextList");

/**
 * 一覧を表示する（共通処理）
 * @param element 描画先要素
 * @param items 表示する項目のリスト
 */
function renderList(element, items, onLoad) {
  element.innerHTML = "";
  items.forEach((item) => {
    const row = document.createElement("div");
    row.textContent = `${item.id} / ${item.name}`;

    const button = document.createElement("button");
    button.textContent = "内容を読み込む";
    button.addEventListener("click", () => onLoad(item.id));

    element.appendChild(row);
    element.appendChild(button);
  });
}

/**
 * キャラクター一覧を取得して表示する
 */
async function refreshCharacters() {
  const res = await apiFetch(`${API_BASE}/characters`);
  const characters = await res.json();
  renderList(characterList, characters, loadCharacter);
}

/**
 * コンテキスト一覧を取得して表示する
 */
async function refreshContexts() {
  const res = await apiFetch(`${API_BASE}/contexts`);
  const contexts = await res.json();
  renderList(contextList, contexts, loadContext);
}

/**
 * キャラクターを作成する
 */
async function createCharacter() {
  const body = {
    id: document.getElementById("charId").value,
    name: document.getElementById("charName").value,
    prompt: document.getElementById("charPrompt").value,
    contextIds: document
      .getElementById("charContextIds")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  };

  const res = await apiFetch(`${API_BASE}/characters`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (res.ok) {
    refreshCharacters();
  } else {
    alert("作成に失敗しました");
  }
}

/**
 * コンテキストを作成する
 */
async function createContext() {
  const body = {
    id: document.getElementById("ctxId").value,
    name: document.getElementById("ctxName").value,
    content: document.getElementById("ctxContent").value,
  };

  const res = await apiFetch(`${API_BASE}/contexts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (res.ok) {
    refreshContexts();
  } else {
    alert("作成に失敗しました");
  }
}

/**
 * 指定IDのキャラクターを取得して編集フォームに流し込む
 * ID入力欄は readonly になったため、一覧の「内容を読み込む」ボタンから
 * 直接 ID を受け取って呼び出される
 * @param id 対象キャラクターID
 */
async function loadCharacter(id) {
  const res = await apiFetch(`${API_BASE}/characters/${id}`);
  if (!res.ok) {
    alert("キャラクターの取得に失敗しました");
    return;
  }

  const character = await res.json();
  document.getElementById("charUpdateId").value = character.id;
  document.getElementById("charEditName").value = character.name;
  document.getElementById("charEditPrompt").value = character.prompt;
  document.getElementById("charEditContextIds").value = character.contextIds.join(",");
}

/**
 * 編集フォームの内容でキャラクターを更新する
 */
async function updateCharacter() {
  const id = document.getElementById("charUpdateId").value;

  const body = {
    name: document.getElementById("charEditName").value,
    prompt: document.getElementById("charEditPrompt").value,
    contextIds: document
      .getElementById("charEditContextIds")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  };

  const res = await apiFetch(`${API_BASE}/characters/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (res.ok) {
    refreshCharacters();
  } else {
    alert("更新に失敗しました");
  }
}

/**
 * 指定IDのコンテキストを取得して編集フォームに流し込む
 * ID入力欄は readonly になったため、一覧の「内容を読み込む」ボタンから
 * 直接 ID を受け取って呼び出される
 * @param id 対象コンテキストID
 */
async function loadContext(id) {
  const res = await apiFetch(`${API_BASE}/contexts/${id}`);
  if (!res.ok) {
    alert("コンテキストの取得に失敗しました");
    return;
  }

  const context = await res.json();
  document.getElementById("ctxUpdateId").value = context.id;
  document.getElementById("ctxEditName").value = context.name;
  document.getElementById("ctxEditContent").value = context.content;
}

/**
 * 編集フォームの内容でコンテキストを更新する
 */
async function updateContext() {
  const id = document.getElementById("ctxUpdateId").value;

  const body = {
    name: document.getElementById("ctxEditName").value,
    content: document.getElementById("ctxEditContent").value,
  };

  const res = await apiFetch(`${API_BASE}/contexts/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (res.ok) {
    refreshContexts();
  } else {
    alert("更新に失敗しました");
  }
}

// 初期表示：一覧を取得
refreshCharacters();
refreshContexts();

// イベント設定
document.getElementById("refreshCharacters").addEventListener("click", refreshCharacters);
document.getElementById("refreshContexts").addEventListener("click", refreshContexts);
document.getElementById("createCharacter").addEventListener("click", createCharacter);
document.getElementById("createContext").addEventListener("click", createContext);
document.getElementById("updateCharacter").addEventListener("click", updateCharacter);
document.getElementById("updateContext").addEventListener("click", updateContext);