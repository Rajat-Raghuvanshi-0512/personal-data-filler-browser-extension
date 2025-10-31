// Advanced form field matching utility
// Import constants - works with both relative and absolute paths
let CONSTANTS;
try {
  const constantsModule = await import("./constants.js");
  CONSTANTS = constantsModule.CONSTANTS;
} catch (e) {
  // Fallback: try with chrome.runtime.getURL if available
  if (typeof chrome !== "undefined" && chrome.runtime) {
    try {
      const constantsModule = await import(
        chrome.runtime.getURL("utils/constants.js")
      );
      CONSTANTS = constantsModule.CONSTANTS;
    } catch (e2) {
      // Last resort: define minimal constants inline
      console.warn("Could not load constants, using defaults");
      CONSTANTS = {
        FIELD_PATTERNS: {},
        INPUT_EVENTS: ["input", "change", "blur"],
      };
    }
  } else {
    throw e;
  }
}

/**
 * Get all possible identifiers for a field to match against data keys
 */
function getFieldIdentifiers(field) {
  const identifiers = new Set();

  // Direct attributes
  if (field.name) identifiers.add(field.name.toLowerCase());
  if (field.id) identifiers.add(field.id.toLowerCase());
  if (field.placeholder) identifiers.add(field.placeholder.toLowerCase());

  // ARIA attributes
  if (field.getAttribute("aria-label")) {
    identifiers.add(field.getAttribute("aria-label").toLowerCase());
  }
  if (field.getAttribute("aria-describedby")) {
    identifiers.add(field.getAttribute("aria-describedby").toLowerCase());
  }

  // Field type (for specific types like email, tel)
  if (field.type) {
    identifiers.add(field.type.toLowerCase());
  }

  // Associated label text
  const label = getAssociatedLabel(field);
  if (label) {
    identifiers.add(label.toLowerCase());
  }

  // Class names (common patterns)
  if (field.className) {
    const classes = field.className.split(/\s+/);
    classes.forEach((cls) => {
      if (
        cls.toLowerCase().includes("email") ||
        cls.toLowerCase().includes("phone") ||
        cls.toLowerCase().includes("name")
      ) {
        identifiers.add(cls.toLowerCase());
      }
    });
  }

  return identifiers;
}

/**
 * Get label text associated with a field
 */
function getAssociatedLabel(field) {
  // Check for explicit label association via 'for' attribute
  if (field.id) {
    const label = document.querySelector(`label[for="${field.id}"]`);
    if (label) return label.textContent.trim();
  }

  // Check for parent label
  let parent = field.parentElement;
  while (parent && parent.tagName !== "BODY") {
    if (parent.tagName === "LABEL") {
      return parent.textContent.trim();
    }
    parent = parent.parentElement;
  }

  // Check for aria-labelledby
  const labelledBy = field.getAttribute("aria-labelledby");
  if (labelledBy) {
    const labelElement = document.getElementById(labelledBy);
    if (labelElement) return labelElement.textContent.trim();
  }

  return null;
}

/**
 * Find matching data key for a field
 */
export function findMatchingKey(field, dataKeys) {
  const identifiers = getFieldIdentifiers(field);
  const fieldType = field.type ? field.type.toLowerCase() : "";

  // Check each data key against identifiers
  for (const dataKey of dataKeys) {
    const keyLower = dataKey.toLowerCase();

    // Direct identifier match
    for (const identifier of identifiers) {
      if (identifier.includes(keyLower) || keyLower.includes(identifier)) {
        return dataKey;
      }
    }

    // Pattern-based matching
    if (CONSTANTS.FIELD_PATTERNS[dataKey]) {
      for (const pattern of CONSTANTS.FIELD_PATTERNS[dataKey]) {
        for (const identifier of identifiers) {
          if (identifier.includes(pattern) || pattern.includes(identifier)) {
            return dataKey;
          }
        }
      }
    }

    // Type-specific matching (email, tel)
    if (
      fieldType === "email" &&
      (keyLower.includes("email") || keyLower.includes("mail"))
    ) {
      return dataKey;
    }
    if (
      fieldType === "tel" &&
      (keyLower.includes("phone") || keyLower.includes("tel"))
    ) {
      return dataKey;
    }
  }

  return null;
}

/**
 * Check if field should be filled (excludes hidden, disabled, readonly fields that shouldn't change)
 */
export function shouldFillField(field) {
  // Skip hidden fields (unless it's a hidden input that needs filling)
  if (
    field.type === "hidden" &&
    field.name &&
    !field.name.toLowerCase().includes("token")
  ) {
    return true; // Some hidden fields like CSRF tokens might need values
  }
  if (field.style.display === "none" || field.style.visibility === "hidden") {
    return false;
  }

  // Skip disabled fields
  if (field.disabled) return false;

  // Skip readonly fields (but allow if explicitly configured)
  if (field.readOnly) return false;

  // Skip submit buttons and similar
  if (["submit", "button", "reset"].includes(field.type)) {
    return false;
  }

  return true;
}
