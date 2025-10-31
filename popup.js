// Popup script for extension UI
import { showToast } from "./utils/toast.js";
import { CONSTANTS } from "./utils/constants.js";

let encrypted = null;
let statusCheckInterval = null;

// Load encrypted data from extension directory
async function loadEncryptedData() {
  try {
    const res = await fetch(chrome.runtime.getURL("utils/envData.enc.json"));
    if (!res.ok) {
      throw new Error(`Failed to load encrypted data: ${res.statusText}`);
    }
    encrypted = await res.json();
  } catch (error) {
    console.error("Error loading encrypted data:", error);
    showToast("❌ Failed to load encrypted data file", "error");
  }
}

// Check unlock status and update UI
async function updateUnlockStatus() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: "getTimeRemaining",
    });
    const fillButton = document.getElementById("fill");
    const unlockButton = document.getElementById("unlock");
    const keyInput = document.getElementById("key");
    const statusText = document.getElementById("status-text");

    if (response?.hasData) {
      fillButton.disabled = false;
      unlockButton.disabled = true;
      keyInput.disabled = true;
      if (statusText) {
        statusText.textContent = "🔓 Unlocked";
        statusText.style.color = "#4caf50";
      }
    } else {
      fillButton.disabled = true;
      unlockButton.disabled = false;
      keyInput.disabled = false;
      if (statusText) {
        statusText.textContent = "🔒 Locked";
        statusText.style.color = "#999";
      }
    }
  } catch (error) {
    console.error("Error checking status:", error);
  }
}

// Initialize
(async () => {
  await loadEncryptedData();
  await updateUnlockStatus();

  // Check status periodically
  statusCheckInterval = setInterval(updateUnlockStatus, 1000);
})();

// Cleanup on popup close
window.addEventListener("beforeunload", () => {
  if (statusCheckInterval) {
    clearInterval(statusCheckInterval);
  }
});

// Unlock button handler
document.getElementById("unlock").addEventListener("click", async () => {
  const key = document.getElementById("key").value.trim();
  const unlockButton = document.getElementById("unlock");
  const fillButton = document.getElementById("fill");

  if (!key) {
    showToast("⚠️ Please enter a decryption key", "warning");
    return;
  }

  if (!encrypted || !encrypted.data) {
    showToast("❌ Encrypted data not loaded", "error");
    return;
  }

  unlockButton.disabled = true;
  unlockButton.textContent = "Unlocking...";

  try {
    const bytes = CryptoJS.AES.decrypt(encrypted.data, key);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);

    if (!decrypted) {
      throw new Error("Decryption failed - invalid key or corrupted data");
    }

    const envData = JSON.parse(decrypted);
    if (!envData || typeof envData !== "object") {
      throw new Error("Invalid decrypted data format");
    }

    const response = await chrome.runtime.sendMessage({
      action: "storeData",
      data: envData,
    });

    if (response?.status === "stored") {
      fillButton.disabled = false;
      unlockButton.textContent = "Unlock"; // Reset text before disabling
      unlockButton.disabled = true; // Disable unlock button when unlocked
      document.getElementById("key").value = ""; // Clear key for security
      showToast("🔓 Unlocked successfully!", "success");
      await updateUnlockStatus();
    } else {
      throw new Error(response?.error || "Failed to store data");
    }
  } catch (error) {
    console.error("Unlock error:", error);
    if (error.message.includes("JSON")) {
      showToast("❌ Invalid key or corrupted data", "error");
    } else {
      showToast(`❌ ${error.message || "Invalid key"}`, "error");
    }
    // Re-enable unlock button on error
    unlockButton.disabled = false;
    unlockButton.textContent = "Unlock";
  }
});

// Fill button handler
document.getElementById("fill").addEventListener("click", async () => {
  const fillButton = document.getElementById("fill");
  fillButton.disabled = true;
  fillButton.textContent = "Filling...";

  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!tab || !tab.id) {
      throw new Error("No active tab found");
    }

    const response = await chrome.runtime.sendMessage({ action: "getData" });

    if (!response?.data) {
      fillButton.disabled = false;
      fillButton.textContent = "Fill Form";
      return showToast("⚠️ Please unlock first to fill data", "warning");
    }

    // Inject content script on-demand
    // Note: The content script uses dynamic imports to load utilities
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });
    } catch (injectError) {
      // Content script might already be injected, try sending message anyway
      console.warn("Script injection note:", injectError.message);
    }

    // Send message to content script with timeout
    let fillResponse;
    try {
      fillResponse = await Promise.race([
        chrome.tabs.sendMessage(tab.id, {
          action: "fillForm",
          data: response.data,
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Request timeout")), 10000)
        ),
      ]);
    } catch (msgError) {
      // Handle cases where sendMessage fails (e.g., content script not responding)
      console.error("Error sending message to content script:", msgError);
      if (msgError.message?.includes("Could not establish connection")) {
        throw new Error(
          "Content script not responding. The page may need to be refreshed."
        );
      }
      if (msgError.message?.includes("timeout")) {
        throw new Error(
          "Request timed out. The form filling may have taken too long."
        );
      }
      throw msgError;
    }

    if (!fillResponse) {
      throw new Error("No response from content script");
    }

    if (fillResponse.success === true) {
      const count = fillResponse.filledCount || 0;
      if (count > 0) {
        showToast(`✅ Filled ${count} field(s) successfully!`, "success");
      } else {
        showToast("⚠️ No matching fields found on this page", "warning");
      }
    } else {
      // Check if we got error details
      const errorMsg =
        fillResponse.error ||
        fillResponse.errorDetails?.message ||
        "Failed to fill form";
      console.error("Fill form error response:", fillResponse);
      throw new Error(errorMsg);
    }
  } catch (error) {
    console.error("Fill error:", error);
    if (error.message.includes("Cannot access")) {
      showToast("⚠️ Cannot access this page. Try a regular webpage.", "error");
    } else if (error.message.includes("No active tab")) {
      showToast("⚠️ No active tab found", "error");
    } else {
      showToast(`❌ ${error.message || "Failed to fill form"}`, "error");
    }
  } finally {
    fillButton.disabled = false;
    fillButton.textContent = "Fill Form";
  }
});
