let encrypted = null;

// Load encrypted data from extension directory
async function loadEncryptedData() {
  const res = await fetch(chrome.runtime.getURL("utils/envData.enc.json"));
  encrypted = await res.json();
}

await loadEncryptedData();

function showToast(message, type = "info") {
  // Create toast container if not present
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.style.position = "fixed";
    container.style.bottom = "20px";
    container.style.right = "20px";
    container.style.zIndex = "9999";
    document.body.appendChild(container);
  }

  // Create toast element
  const toast = document.createElement("div");
  toast.textContent = message;
  toast.style.background =
    {
      success: "#4caf50",
      error: "#f44336",
      warning: "#ff9800",
      info: "#2196f3",
    }[type] || "#333";

  toast.style.color = "#fff";
  toast.style.padding = "10px 16px";
  toast.style.borderRadius = "6px";
  toast.style.marginTop = "8px";
  toast.style.fontSize = "14px";
  toast.style.boxShadow = "0 2px 6px rgba(0,0,0,0.2)";
  toast.style.opacity = "0";
  toast.style.transition = "opacity 0.3s ease";

  container.appendChild(toast);
  requestAnimationFrame(() => (toast.style.opacity = "1"));

  // Remove after 3s
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

document.getElementById("unlock").addEventListener("click", async () => {
  const key = document.getElementById("key").value.trim();
  if (!key) return alert("Enter a key");

  try {
    const bytes = CryptoJS.AES.decrypt(encrypted.data, key);
    const envData = JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
    if (!envData) throw new Error();

    await chrome.runtime.sendMessage({ action: "storeData", data: envData });
    document.getElementById("fill").disabled = false;
    alert("🔓 Unlocked successfully!");
  } catch {
    alert("❌ Invalid key");
  }
});

document.getElementById("fill").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  const response = await chrome.runtime.sendMessage({ action: "getData" });
  if (!response.data)
    return showToast("Please unlock first to fill data.", "warning");

  try {
    // 🧩 Ensure content script is injected
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });

    // 📨 Try sending message to content.js
    await chrome.tabs.sendMessage(tab.id, {
      action: "fillForm",
      data: response.data,
    });
    showToast("✅ Data filled successfully!", "success");
  } catch (error) {
    console.warn("Error sending message:", error);
    showToast("⚠️ This page doesn't support autofill.", "error");
  }
});
