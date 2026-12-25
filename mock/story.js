/**
 * ストーリー生成モック
 *
 * - POST /story/generate（キャラ複数選択・追加コンテキスト複数選択）
 * - GET /characters / GET /contexts で選択肢を取得
 * - キャラクターに紐づくコンテキストは自動適応（削除不可）
 * - 追加コンテキストは別の複数選択プルダウンで選択・削除可能
 */

const API_BASE = "http://localhost:3000";

// ---------------------------------------------------------------
// 状態
// ---------------------------------------------------------------

/** @type {Array<{id: string, name: string, contextIds: string[]}>} */
let characters = [];
/** @type {Array<{id: string, name: string, content: string}>} */
let contexts = [];
/** @type {Set<string>} 選択済みキャラクターID */
const selectedCharacters = new Set();
/** @type {Set<string>} 選択済み追加コンテキストID */
const selectedContexts = new Set();

// ---------------------------------------------------------------
// ユーティリティ
// ---------------------------------------------------------------

/** 選択中キャラクターに紐づくコンテキストID（自動適応） */
function linkedContextIds() {
  const ids = new Set();
  for (const character of characters) {
    if (!selectedCharacters.has(character.id)) {
      continue;
    }
    for (const contextId of character.contextIds) {
      ids.add(contextId);
    }
  }
  return ids;
}

/** 追加コンテキストプルダウンに出す候補（自動適応分を除く） */
function contextCandidates() {
  const linked = linkedContextIds();
  return contexts.filter((context) => !linked.has(context.id));
}

function findCharacterName(id) {
  const character = characters.find((item) => item.id === id);
  return character ? character.name : id;
}

function findContextName(id) {
  const context = contexts.find((item) => item.id === id);
  return context ? context.name : id;
}

// ---------------------------------------------------------------
// 複数選択プルダウン
// ---------------------------------------------------------------

/**
 * 複数選択プルダウンを組み立てる。
 *
 * @param {string} toggleId 開閉ボタンのID
 * @param {string} panelId パネルのID
 * @param {Array<{id: string, name: string}>} items 選択肢
 * @param {Set<string>} selection 選択状態（checkbox と共有）
 */
function buildSelect(toggleId, panelId, items, selection) {
  const toggle = document.getElementById(toggleId);
  const panel = document.getElementById(panelId);

  panel.innerHTML = "";
  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.textContent = "選択肢がありません。";
    panel.appendChild(empty);
    return;
  }

  for (const item of items) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = item.id;
    checkbox.checked = selection.has(item.id);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        selection.add(item.id);
      } else {
        selection.delete(item.id);
      }
      renderSummary();
    });
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(` ${item.id} / ${item.name}`));
    panel.appendChild(label);
  }

  toggle.addEventListener("click", () => {
    panel.classList.toggle("open");
  });

  // パネル外でクリックしたら閉じる
  document.addEventListener("click", (event) => {
    if (!panel.contains(event.target) && event.target !== toggle) {
      panel.classList.remove("open");
    }
  });
}

// ---------------------------------------------------------------
// 表示の更新
// ---------------------------------------------------------------

/** 選択内容のサマリー（ボタン文言・自動適用チップ・追加チップ）を描画する */
function renderSummary() {
  // キャラクター選択トグルの文言
  const characterToggle = document.getElementById("characterToggle");
  const selectedNames = [...selectedCharacters].map(findCharacterName);
  characterToggle.textContent =
    selectedNames.length === 0
      ? "キャラクターを選択…"
      : `${selectedNames.join("、")} を選択中`;

  // 自動適応コンテキスト（削除不可）
  const autoChips = document.getElementById("autoContextChips");
  autoChips.innerHTML = "";
  const linked = [...linkedContextIds()];
  if (linked.length === 0 && selectedCharacters.size > 0) {
    const note = document.createElement("span");
    note.textContent = "紐づくコンテキストはありません。";
    note.style.color = "#666";
    note.style.fontSize = "0.8rem";
    autoChips.appendChild(note);
  }
  for (const contextId of linked) {
    const chip = document.createElement("span");
    chip.className = "chip locked";
    chip.textContent = `${findContextName(contextId)}（自動適応）`;
    autoChips.appendChild(chip);
  }

  // 追加コンテキスト（削除可能）
  const extraChips = document.getElementById("extraContextChips");
  extraChips.innerHTML = "";
  for (const contextId of selectedContexts) {
    const chip = document.createElement("span");
    chip.className = "chip-extra";
    const label = document.createElement("span");
    label.textContent = findContextName(contextId);
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = "×";
    removeButton.title = "削除";
    removeButton.addEventListener("click", () => {
      selectedContexts.delete(contextId);
      const checkbox = document.querySelector(
        `#contextPanel input[value="${contextId}"]`,
      );
      if (checkbox) {
        checkbox.checked = false;
      }
      renderSummary();
    });
    chip.appendChild(label);
    chip.appendChild(removeButton);
    extraChips.appendChild(chip);
  }

  // 生成ボタンはキャラを1体以上選ぶまで押せない
  document.getElementById("generateButton").disabled =
    selectedCharacters.size === 0;
}

/** 自動適応分が変わるので、追加コンテキストの候補も描き直す */
function refreshContextPanel() {
  buildSelect(
    "contextToggle",
    "contextPanel",
    contextCandidates().map((context) => ({ id: context.id, name: context.name })),
    selectedContexts,
  );
  renderSummary();
}

// ---------------------------------------------------------------
// データ取得
// ---------------------------------------------------------------

async function fetchCharacters() {
  const res = await apiFetch(`${API_BASE}/characters`);
  if (!res.ok) {
    return [];
  }
  return await res.json();
}

async function fetchContexts() {
  const res = await apiFetch(`${API_BASE}/contexts`);
  if (!res.ok) {
    return [];
  }
  return await res.json();
}

// ---------------------------------------------------------------
// 生成結果の描画
// ---------------------------------------------------------------

/**
 * Scene の elements を描画する。
 * narration は地文、dialogue は話者名付きの発話として表示する。
 *
 * @param {object} scene POST /story/generate のレスポンス
 */
function renderScene(scene) {
  const log = document.getElementById("storyLog");
  // 既存の生成結果要素（見出し以外）をクリア
  for (const child of [...log.children]) {
    if (child.id !== "storyLogTitle") {
      child.remove();
    }
  }

  const title = document.getElementById("storyLogTitle");
  if (!title) {
    const heading = document.createElement("h2");
    heading.id = "storyLogTitle";
    heading.textContent = "生成結果";
    log.prepend(heading);
  }

  for (const element of scene.elements) {
    const block = document.createElement("div");
    if (element.type === "narration") {
      block.className = "narration";
      block.textContent = element.content;
    } else if (element.type === "dialogue") {
      block.className = "dialogue";
      const speaker = document.createElement("div");
      speaker.className = "speaker";
      speaker.textContent = `${findCharacterName(element.characterId)}「`;
      const body = document.createElement("div");
      body.textContent = `${element.content」`;
      block.appendChild(speaker);
      block.appendChild(body);
    }
    log.appendChild(block);
  }

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = `sceneId: ${scene.id} / characters: ${scene.characterIds.join(", ")}`;
  log.appendChild(meta);
}

/** エラー表示 */
function renderError(text) {
  const log = document.getElementById("storyLog");
  const block = document.createElement("div");
  block.className = "error";
  block.textContent = text;
  log.appendChild(block);
}

// ---------------------------------------------------------------
// 生成
// ---------------------------------------------------------------

async function generateStory() {
  const prompt = document.getElementById("storyPrompt").value.trim();
  if (!prompt) {
    renderError("プロンプトを入力してください。");
    return;
  }

  const button = document.getElementById("generateButton");
  button.disabled = true;
  button.textContent = "生成中…";

  try {
    const res = await apiFetch(`${API_BASE}/story/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        characterIds: [...selectedCharacters],
        prompt,
        // 追加コンテキスト（キャラ紐付きは API 側で自動適応されるため含めない）
        contextIds: [...selectedContexts],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      renderError(`HTTP ${res.status}: ${text}`);
      return;
    }

    const scene = await res.json();
    renderScene(scene);
  } catch (error) {
    renderError(`通信エラー: ${error.message}`);
  } finally {
    button.disabled = selectedCharacters.size === 0;
    button.textContent = "生成";
  }
}

// ---------------------------------------------------------------
// 初期化
// ---------------------------------------------------------------

async function init() {
  characters = await fetchCharacters();
  contexts = await fetchContexts();

  buildSelect(
    "characterToggle",
    "characterPanel",
    characters.map((character) => ({ id: character.id, name: character.name })),
    selectedCharacters,
  );

  // キャラクター選択が変わると自動適応コンテキストが変わるので、
  // 追加コンテキストの候補も毎回描き直す
  const characterPanel = document.getElementById("characterPanel");
  characterPanel.addEventListener("change", () => {
    // 自動適応から外れた既存の追加選択は残しておくと二重管理になるため、
    // 追加候補に存在しない ID を選択から外す
    const candidateIds = new Set(contextCandidates().map((c) => c.id));
    for (const contextId of [...selectedContexts]) {
      if (!candidateIds.has(contextId)) {
        selectedContexts.delete(contextId);
      }
    }
    refreshContextPanel();
  });

  refreshContextPanel();

  document.getElementById("generateButton").addEventListener("click", generateStory);
}

init();