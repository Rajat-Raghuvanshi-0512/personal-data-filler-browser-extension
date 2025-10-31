// Content script for form filling
// Make script idempotent - safe to inject multiple times
(function () {
  // Check if already initialized to avoid redeclaration errors
  if (window.__personalDataFillerInitialized) {
    return;
  }
  window.__personalDataFillerInitialized = true;

  // Load utilities dynamically to handle ES modules in content scripts
  let formFillerUtils = null;

  async function loadUtils() {
    if (formFillerUtils) return formFillerUtils;

    try {
      // Load dependencies in order using chrome.runtime.getURL
      // This ensures absolute paths work correctly
      const constantsUrl = chrome.runtime.getURL("utils/constants.js");
      const formMatcherUrl = chrome.runtime.getURL("utils/formMatcher.js");
      const formFillerUrl = chrome.runtime.getURL("utils/formFiller.js");

      console.log("Loading utilities from:", {
        constants: constantsUrl,
        formMatcher: formMatcherUrl,
        formFiller: formFillerUrl,
      });

      // First load constants
      await import(constantsUrl);

      // Then load formMatcher (depends on constants)
      await import(formMatcherUrl);

      // Finally load formFiller (depends on both)
      const formFillerModule = await import(formFillerUrl);
      formFillerUtils = formFillerModule;
      console.log("✅ Utilities loaded successfully");
      return formFillerUtils;
    } catch (error) {
      console.error(
        "Failed to load form filler utils with absolute paths:",
        error
      );
      console.error("Error details:", {
        message: error.message,
        stack: error.stack,
        name: error.name,
      });
      // Fallback: try relative imports
      try {
        console.log("Trying fallback relative imports...");
        await import("./utils/constants.js");
        await import("./utils/formMatcher.js");
        const formFillerModule = await import("./utils/formFiller.js");
        formFillerUtils = formFillerModule;
        console.log("✅ Utilities loaded with relative imports");
        return formFillerUtils;
      } catch (fallbackError) {
        console.error("Fallback import also failed:", fallbackError);
        console.error("Fallback error details:", {
          message: fallbackError.message,
          stack: fallbackError.stack,
          name: fallbackError.name,
        });
        throw new Error(
          `Cannot load form filler utilities: ${fallbackError.message}`
        );
      }
    }
  }

  // Register message listener
  // The IIFE guard ensures this only runs once, so listener is only added once
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "fillForm") {
      // Handle async response properly
      (async () => {
        try {
          const data = msg.data;
          if (!data || typeof data !== "object") {
            throw new Error("Invalid data format");
          }

          // Load utilities
          const utils = await loadUtils();
          if (!utils || !utils.fillForm) {
            throw new Error("Form filler utilities not properly loaded");
          }

          // Fill the form
          let filledFields = [];
          try {
            filledFields = utils.fillForm(data);
          } catch (fillError) {
            console.error("Error during form filling:", fillError);
            // Still send response with partial results if any fields were filled
            filledFields = filledFields || [];
            throw new Error(`Form filling error: ${fillError.message}`);
          }

          // Highlight filled fields (don't fail if highlighting fails)
          if (filledFields.length > 0) {
            try {
              if (utils.highlightFilledFields) {
                utils.highlightFilledFields(filledFields);
              }
            } catch (highlightError) {
              console.warn(
                "Error highlighting fields (non-critical):",
                highlightError
              );
              // Don't throw - highlighting is optional
            }
          }

          // Send response with fill status
          sendResponse({
            success: true,
            filledCount: filledFields.length,
            fields: filledFields.map((f) => f?.label || "Unknown field"),
          });

          console.log(
            `✅ Form filled: ${filledFields.length} field(s) filled`,
            filledFields
          );
        } catch (error) {
          console.error("❌ Error filling form:", error);
          console.error("Error stack:", error.stack);
          console.error("Error name:", error.name);
          sendResponse({
            success: false,
            error: error.message || String(error),
            errorDetails: {
              name: error.name,
              stack: error.stack,
            },
          });
        }
      })();

      return true; // Indicates we will send response asynchronously
    }
    // Return false for other messages so Chrome knows we're not handling them
    return false;
  });

  // Handle dynamically added forms
  const observer = new MutationObserver((mutations) => {
    // Optionally re-attempt filling if new form fields are added
    // This could be enhanced to auto-fill if data is available
  });

  // Start observing for dynamic content (can be enabled if needed)
  // observer.observe(document.body, {
  //   childList: true,
  //   subtree: true
  // });
})();
