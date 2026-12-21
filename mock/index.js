const API_BASE = "http://localhost:3000";

const chatLog = document.getElementById("chatLog");
const conversationList = document.getElementById("conversationList");
const characterIdInput = document.getElementById("characterId");
const conversationIdInput = document.getElementById("conversationId");
const newMessageInput = document.getElementById("newMessage");
const sendButton = document.getElementById("sendButton");
const refreshButton = document.getElementById("refreshConversations");

/**
 * 会話一覧を取得して表示する
 */
async function refreshConversations() {
  const res = await fetch(`${API_BASE}/conversations`);
  const conversations = await res.json();

  conversationList.innerHTML = "";
  conversations.forEach((conversation) => {
    const item = document.createElement("div");
    item.textContent = `${conversation.id.slice(0, 8)}… (${conversation.characterId}, ${conversation.messageCount}件)`;
    item.style.cursor = "pointer";
    item.addEventListener("click", () => {
      conversationIdInput.value = conversation.id;
      // 会話IDを指定した場合、過去の会話履歴を表示する
      loadConversationLog(conversation.id);
    });
    conversationList.appendChild(item);
  });
}

/**
 * 会話IDを指定して過去の会話ログを取得・表示する
 * @param conversationId 対象の会話ID
 */
async function loadConversationLog(conversationId) {
  const res = await fetch(`${API_BASE}/conversations/${conversationId}`);
  if (!res.ok) {
    alert("会話ログの取得に失敗しました");
    return;
  }

  const conversation = await res.json();

  // 既存のログをクリアして、過去のメッセージを再表示する
  chatLog.innerHTML = "";
  conversation.messages.forEach((message) => {
    appendMessage(message.role, message.content);
  });

  // 直近の応答に thinking が残っていれば表示する
  if (conversation.lastThinking) {
    appendThinking(conversation.lastThinking);
  }
}

/**
 * メッセージを送信してチャットする（ストリーミング応答を受信する）
 */
async function sendMessage() {
  const message = newMessageInput.value;
  if (!message) return;

  newMessageInput.value = "";

  // ユーザーメッセージを表示
  appendMessage("user", message);

  // 応答用の要素を先回りして作成し、断片を逐次追記していく
  const element = appendMessage("assistant", "");
  const contentSpan = document.createElement("span");
  element.appendChild(contentSpan);

  let thinkingElement = null;
  let thinkingText = "";

  // サーバへストリーミングリクエストを送信する
  const res = await fetch(`${API_BASE}/chat/message`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      conversationId: conversationIdInput.value || null,
      characterId: characterIdInput.value,
      message,
    }),
  });

  if (!res.body) {
    alert("ストリーミング応答の取得に失敗しました");
    return;
  }

  // SSE（data: 行）を1行ずつ読み出す
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const event = JSON.parse(line.slice("data:".length).trim());
      handleStreamEvent(event, element, contentSpan);

      // thinking 用の要素を遅延作成する
      if (event.type === "thinking") {
        thinkingText += event.delta ?? "";
        if (!thinkingElement) {
          thinkingElement = appendThinking("");
        }
        thinkingElement.querySelector(".thinking-body").textContent =
          thinkingText;
      }

      // 完了イベント：会話IDを控えて統計を表示する
      if (event.type === "done" && event.conversationId) {
        conversationIdInput.value = event.conversationId;
        if (event.stats) {
          appendStats(event.stats);
        }
      }

      // エラーイベント：内容をメッセージとして表示する
      if (event.type === "error") {
        contentSpan.textContent = `エラー: ${event.error ?? "不明なエラー"}`;
      }
    }
  }
}

/**
 * ストリーミングイベントを種別ごとに処理する
 * @param event ストリームから受信したイベント
 * @param element 応答メッセージのDOM要素
 * @param contentSpan 応答本文を描画するspan要素
 */
function handleStreamEvent(event, element, contentSpan) {
  if (event.type === "content") {
    // 応答本文の断片を追記する
    contentSpan.textContent += event.delta ?? "";
  }
}

/**
 * チャットログにメッセージを追加する
 * @param role メッセージの役割（user / assistant）
 * @param content 初期の内容（空でもよい）
 * @returns 追加されたDOM要素
 */
function appendMessage(role, content) {
  const element = document.createElement("div");
  element.className = "message";
  const label = document.createElement("strong");
  label.textContent = `${role}: `;
  element.appendChild(label);
  element.appendChild(document.createTextNode(content));
  chatLog.appendChild(element);
  return element;
}

/**
 * Thinking（推論）ブロックを追加する
 * @param content 初期の内容（空でもよい）
 * @returns 追加されたDOM要素
 */
function appendThinking(content) {
  const element = document.createElement("div");
  element.className = "thinking";
  const label = document.createElement("div");
  label.className = "thinking-label";
  label.textContent = "thinking:";
  const body = document.createElement("div");
  body.className = "thinking-body";
  body.textContent = content;
  element.appendChild(label);
  element.appendChild(body);
  chatLog.appendChild(element);
  return element;
}

/**
 * 生成統計（トークン数・速度）を表示する
 * @param stats 統計情報（tokensPerSec, completionTokens, totalTokens, elapsedMs など）
 */
function appendStats(stats) {
  const element = document.createElement("div");
  element.className = "stats";

  const parts = [];
  if (stats.model) parts.push(`model: ${stats.model}`);
  if (typeof stats.completionTokens === "number")
    parts.push(`tokens: ${stats.completionTokens}`);
  if (typeof stats.totalTokens === "number")
    parts.push(`total: ${stats.totalTokens}`);
  if (typeof stats.tokensPerSec === "number")
    parts.push(`${stats.tokensPerSec} tok/s`);
  if (typeof stats.elapsedMs === "number")
    parts.push(`${(stats.elapsedMs / 1000).toFixed(2)}s`);

  element.textContent = parts.join(" | ");
  chatLog.appendChild(element);
}

// 初期表示：会話一覧を取得
refreshConversations();

// イベント設定
sendButton.addEventListener("click", sendMessage);
refreshButton.addEventListener("click", refreshConversations);
