// APIキー認証（issue #27）用ヘルパー
// 「APIキー」入力欄は localStorage に保存され、リポジトリにはコミットされない。
// 認証が無効なサーバーでもヘッダは送られるが、サーバー側で無視される。
const API_KEY_STORAGE_KEY = "apiKey";

function getApiKey() {
  return localStorage.getItem(API_KEY_STORAGE_KEY) ?? "";
}

/**
 * fetch をラップし、APIキー入力欄に値があれば x-api-key ヘッダを付与する
 * @param url リクエスト先URL
 * @param options fetchOptions（headers を含む）
 * @returns Promise<Response>
 */
function apiFetch(url, options = {}) {
  const headers = { ...(options.headers ?? {}) };
  const key = getApiKey();
  if (key) {
    headers["x-api-key"] = key;
  }
  return fetch(url, { ...options, headers });
}

// 「apiKey」入力欄があれば初期値を復元し、変更を localStorage に保存する
const apiKeyInput = document.getElementById("apiKey");
if (apiKeyInput) {
  apiKeyInput.value = getApiKey();
  apiKeyInput.addEventListener("input", () => {
    localStorage.setItem(API_KEY_STORAGE_KEY, apiKeyInput.value.trim());
  });
}
