chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === "fillForm") {
    const mapping = msg.data;

    for (const field of document.querySelectorAll("input, textarea")) {
      const name = field.name?.toLowerCase() || "";
      for (const key in mapping) {
        if (name.includes(key.toLowerCase())) {
          field.value = mapping[key];
        }
      }
    }

    console.log("✅ Form filled with personal data");
  }
});
