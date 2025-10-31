// Extension constants and configuration
export const CONSTANTS = {
  // Auto-lock timeout in milliseconds (10 minutes)
  AUTO_LOCK_TIMEOUT: 10 * 60 * 1000,

  // Toast display duration
  TOAST_DURATION: 3000,

  // Common field name patterns for matching
  FIELD_PATTERNS: {
    email: ["email", "e-mail", "mail", "correo"],
    phone: ["phone", "tel", "telephone", "mobile", "cell"],
    firstName: ["firstname", "first-name", "first_name", "fname", "givenname"],
    lastName: [
      "lastname",
      "last-name",
      "last_name",
      "lname",
      "surname",
      "familyname",
    ],
    fullName: ["name", "fullname", "full-name", "full_name"],
    address: ["address", "street", "addr"],
    city: ["city", "town"],
    state: ["state", "province", "region"],
    zipCode: ["zip", "zipcode", "zip-code", "postal", "postcode"],
    country: ["country", "nation"],
    dateOfBirth: [
      "dob",
      "birthdate",
      "birth-date",
      "date-of-birth",
      "birthday",
    ],
    ssn: ["ssn", "social", "social-security"],
    creditCard: ["card", "creditcard", "credit-card", "cardnumber"],
    cvv: ["cvv", "cvc", "security-code"],
    expiry: ["expiry", "expiration", "exp-date", "expdate"],
  },

  // Input event types to trigger
  INPUT_EVENTS: ["input", "change", "blur"],
};
