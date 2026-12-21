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
}

/**
 * メッセージを送信してチャットする
 */
async function sendMessage() {
  const message = newMessageInput.value;
  if (!message) return;

  newMessageInput.value = "";

  // ユーザーメッセージを表示
  appendMessage("user", message);

  // サーバに送信
  const res = await fetch(`${API_BASE}/chat/message`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      conversationId: conversationIdInput.value || null,
      characterId: characterIdInput.value,
      message,
    }),
  });

  const data = await res.json();

  // キャラクターの応答を表示
  appendMessage("assistant", data.response.message.content);

  // 会話IDを控える
  conversationIdInput.value = data.conversationId;
}

/**
 * チャットログにメッセージを追加する
 */
function appendMessage(role, content) {
  const element = document.createElement("div");
  element.textContent = `${role}: ${content}`;
  chatLog.appendChild(element);
}

// 初期表示：会話一覧を取得
refreshConversations();

// イベント設定
sendButton.addEventListener("click", sendMessage);
refreshButton.addEventListener("click", refreshConversations);