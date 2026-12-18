const API_BASE = "http://localhost:3000";

const characterList = document.getElementById("characterList");
const contextList = document.getElementById("contextList");

/**
 * 一覧を表示する（共通処理）
 * @param element 描画先要素
 * @param items 表示する項目のリスト
 */
function renderList(element, items) {
  element.innerHTML = "";
  items.forEach((item) => {
    const row = document.createElement("div");
    row.textContent = `${item.id} / ${item.name}`;
    element.appendChild(row);
  });
}

/**
 * キャラクター一覧を取得して表示する
 */
async function refreshCharacters() {
  const res = await fetch(`${API_BASE}/characters`);
  const characters = await res.json();
  renderList(characterList, characters);
}

/**
 * コンテキスト一覧を取得して表示する
 */
async function refreshContexts() {
  const res = await fetch(`${API_BASE}/contexts`);
  const contexts = await res.json();
  renderList(contextList, contexts);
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

  const res = await fetch(`${API_BASE}/characters`, {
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

  const res = await fetch(`${API_BASE}/contexts`, {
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

// 初期表示：一覧を取得
refreshCharacters();
refreshContexts();

// イベント設定
document.getElementById("refreshCharacters").addEventListener("click", refreshCharacters);
document.getElementById("refreshContexts").addEventListener("click", refreshContexts);
document.getElementById("createCharacter").addEventListener("click", createCharacter);
document.getElementById("createContext").addEventListener("click", createContext);