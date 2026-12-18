(async () => {
  const topElement = document.getElementById("top");
  const submitButton = document.querySelector('button[type="submit"]');
  const textarea = document.getElementById("newMessage");
  const conversationIdInput = document.getElementById("conversationId");

  const appender = (message) => {
    const newMessageEl = document.createElement("p");
    newMessageEl.textContent = message;
    topElement.appendChild(newMessageEl);
  };

  submitButton.addEventListener("click", async (event) => {
    event.preventDefault();

    // 送信するメッセージの取得
    const sendMessage = textarea.value;
    textarea.value = "";

    // メッセージの表示
    appender(sendMessage);

    // サーバに送信
    const res = await fetch("http://localhost:3000/chat/message", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        conversationId: conversationIdInput.value || null,
        characterId: "mizuki-akiyama",
        message: sendMessage,
      }),
    });

    const data = await res.json();
    appender(data.response.message.content);
    conversationIdInput.value = data.conversationId;
  });
})();
