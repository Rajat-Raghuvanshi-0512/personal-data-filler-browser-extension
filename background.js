// Background service worker for managing encrypted data storage

const AUTO_LOCK_TIMEOUT = 10 * 60 * 1000; // 10 minutes

let unlockTimer = null;

/**
 * Clear decrypted data from storage and reset timer
 */
async function lockData() {
  await chrome.storage.session.remove("decryptedData");
  console.log("🔒 Data auto-locked");
}

/**
 * Set auto-lock timer
 */
function setAutoLockTimer() {
  if (unlockTimer) {
    clearTimeout(unlockTimer);
  }

  unlockTimer = setTimeout(() => {
    lockData();
    unlockTimer = null;
  }, AUTO_LOCK_TIMEOUT);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Handle async responses
  if (msg.action === "storeData") {
    (async () => {
      try {
        await chrome.storage.session.set({ decryptedData: msg.data });
        setAutoLockTimer();
        sendResponse({ status: "stored" });
      } catch (error) {
        console.error("Error storing data:", error);
        sendResponse({ status: "error", error: error.message });
      }
    })();
    return true; // Indicates we will send response asynchronously
  }

  if (msg.action === "getData") {
    (async () => {
      try {
        const result = await chrome.storage.session.get("decryptedData");
        sendResponse({ data: result.decryptedData || null });
      } catch (error) {
        console.error("Error getting data:", error);
        sendResponse({ data: null, error: error.message });
      }
    })();
    return true; // Indicates we will send response asynchronously
  }

  if (msg.action === "getTimeRemaining") {
    (async () => {
      try {
        const result = await chrome.storage.session.get("decryptedData");
        if (result.decryptedData && unlockTimer) {
          // Calculate remaining time (approximate, since we can't get exact timeout remaining)
          // This is a simplified version - in production, you'd want to store the unlock timestamp
          sendResponse({ hasData: true });
        } else {
          sendResponse({ hasData: false });
        }
      } catch (error) {
        sendResponse({ hasData: false });
      }
    })();
    return true;
  }

  if (msg.action === "lock") {
    (async () => {
      await lockData();
      if (unlockTimer) {
        clearTimeout(unlockTimer);
        unlockTimer = null;
      }
      sendResponse({ status: "locked" });
    })();
    return true;
  }
});
