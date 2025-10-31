let decryptedData = null;
let unlockTimer = null;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "storeData") {
    decryptedData = msg.data;

    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(() => {
      decryptedData = null;
      console.log("🔒 Data auto-locked after 10 mins");
    }, 10 * 60 * 1000);

    sendResponse({ status: "stored" });
  }

  if (msg.action === "getData") {
    sendResponse({ data: decryptedData });
  }
});
