// Form filling utility with support for all field types
// Import dependencies - works with both relative and absolute paths
let findMatchingKey, shouldFillField, CONSTANTS;

try {
  const formMatcherModule = await import("./formMatcher.js");
  findMatchingKey = formMatcherModule.findMatchingKey;
  shouldFillField = formMatcherModule.shouldFillField;

  const constantsModule = await import("./constants.js");
  CONSTANTS = constantsModule.CONSTANTS;
} catch (e) {
  // Fallback: try with chrome.runtime.getURL if available
  if (typeof chrome !== "undefined" && chrome.runtime) {
    try {
      const formMatcherModule = await import(
        chrome.runtime.getURL("utils/formMatcher.js")
      );
      findMatchingKey = formMatcherModule.findMatchingKey;
      shouldFillField = formMatcherModule.shouldFillField;

      const constantsModule = await import(
        chrome.runtime.getURL("utils/constants.js")
      );
      CONSTANTS = constantsModule.CONSTANTS;
    } catch (e2) {
      console.error("Failed to load dependencies:", e2);
      throw new Error("Cannot load form filler dependencies");
    }
  } else {
    throw e;
  }
}

/**
 * Trigger input events on a field
 */
function triggerInputEvents(field) {
  CONSTANTS.INPUT_EVENTS.forEach((eventType) => {
    const event = new Event(eventType, { bubbles: true, cancelable: true });
    field.dispatchEvent(event);
  });

  // Also trigger React/Vue compatible events
  const inputEvent = new InputEvent("input", {
    bubbles: true,
    cancelable: true,
  });
  field.dispatchEvent(inputEvent);
}

/**
 * Fill a text input or textarea field
 */
function fillTextField(field, value) {
  const originalValue = field.value;
  field.value = value;
  triggerInputEvents(field);
  return originalValue !== value;
}

/**
 * Fill a select dropdown field
 */
function fillSelectField(field, value) {
  const valueStr = String(value).toLowerCase();

  // Try exact value match first
  for (const option of field.options) {
    if (
      option.value.toLowerCase() === valueStr ||
      option.text.toLowerCase() === valueStr
    ) {
      field.value = option.value;
      triggerInputEvents(field);
      return true;
    }
  }

  // Try partial match
  for (const option of field.options) {
    if (
      option.text.toLowerCase().includes(valueStr) ||
      option.value.toLowerCase().includes(valueStr)
    ) {
      field.value = option.value;
      triggerInputEvents(field);
      return true;
    }
  }

  return false;
}

/**
 * Fill a checkbox field
 */
function fillCheckbox(field, value) {
  const shouldCheck = Boolean(value);
  if (field.checked !== shouldCheck) {
    field.checked = shouldCheck;
    triggerInputEvents(field);
    return true;
  }
  return false;
}

/**
 * Fill a radio button field
 */
function fillRadioButton(field, value) {
  const valueStr = String(value).toLowerCase();
  const fieldValue = (field.value || "").toLowerCase();

  if (
    fieldValue === valueStr ||
    fieldValue.includes(valueStr) ||
    valueStr.includes(fieldValue)
  ) {
    if (!field.checked) {
      field.checked = true;
      triggerInputEvents(field);
      return true;
    }
  }
  return false;
}

/**
 * Fill a single form field
 */
function fillField(field, data, filledFields) {
  if (!shouldFillField(field)) {
    return false;
  }

  const matchingKey = findMatchingKey(field, Object.keys(data));
  if (!matchingKey || !data[matchingKey]) {
    return false;
  }

  const value = data[matchingKey];
  let filled = false;

  try {
    switch (field.tagName.toLowerCase()) {
      case "select":
        filled = fillSelectField(field, value);
        break;

      case "input":
        switch (field.type.toLowerCase()) {
          case "checkbox":
            filled = fillCheckbox(field, value);
            break;
          case "radio":
            filled = fillRadioButton(field, value);
            break;
          default:
            filled = fillTextField(field, value);
        }
        break;

      case "textarea":
        filled = fillTextField(field, value);
        break;
    }

    if (filled) {
      filledFields.push({
        field: field,
        key: matchingKey,
        value: value,
        label: field.name || field.id || field.placeholder || "Unknown field",
      });
    }
  } catch (error) {
    console.warn("Error filling field:", error);
  }

  return filled;
}

/**
 * Fill all matching fields in the form
 */
export function fillForm(data) {
  const filledFields = [];
  const errors = [];

  try {
    const allFields = document.querySelectorAll("input, textarea, select");

    // Fill regular fields
    allFields.forEach((field) => {
      try {
        fillField(field, data, filledFields);
      } catch (error) {
        console.warn(`Error filling field ${field.name || field.id}:`, error);
        errors.push({ field: field.name || field.id, error: error.message });
      }
    });

    // Handle radio buttons in groups (fill the first matching one)
    try {
      const radioGroups = new Map();
      document.querySelectorAll('input[type="radio"]').forEach((radio) => {
        const name = radio.name;
        if (!name) return;

        if (!radioGroups.has(name)) {
          radioGroups.set(name, []);
        }
        radioGroups.get(name).push(radio);
      });

      // Try to fill radio groups that weren't filled yet
      radioGroups.forEach((radios, name) => {
        try {
          const anyChecked = radios.some((r) => r.checked);
          if (!anyChecked) {
            // Find matching data for this radio group
            const matchingKey = findMatchingKey(radios[0], Object.keys(data));
            if (matchingKey && data[matchingKey]) {
              fillField(
                radios.find((r) =>
                  (r.value || "")
                    .toLowerCase()
                    .includes(String(data[matchingKey]).toLowerCase())
                ) || radios[0],
                data,
                filledFields
              );
            }
          }
        } catch (error) {
          console.warn(`Error filling radio group ${name}:`, error);
          errors.push({ field: name, error: error.message });
        }
      });
    } catch (error) {
      console.warn("Error handling radio buttons:", error);
      errors.push({ field: "radio groups", error: error.message });
    }
  } catch (error) {
    console.error("Critical error in fillForm:", error);
    errors.push({ field: "general", error: error.message });
  }

  // Return filled fields even if there were some errors
  // The errors are logged but don't prevent successful fills
  if (errors.length > 0 && filledFields.length === 0) {
    throw new Error(
      `Failed to fill any fields: ${errors.map((e) => e.error).join(", ")}`
    );
  }

  return filledFields;
}

/**
 * Create visual highlights for filled fields
 */
export function highlightFilledFields(filledFields) {
  filledFields.forEach(({ field }) => {
    const originalOutline = field.style.outline;
    field.style.outline = "2px solid #4caf50";
    field.style.transition = "outline 0.3s ease";

    setTimeout(() => {
      field.style.outline = originalOutline;
      setTimeout(() => {
        field.style.transition = "";
      }, 300);
    }, 2000);
  });
}
