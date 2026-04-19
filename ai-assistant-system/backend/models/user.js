const crypto = require("crypto");

function defaultCommunicationProfile() {
  return {
    warmth: 0.55,
    directness: 0.65,
    averageWords: 14,
    usesEmoji: false,
    punctuationEnergy: 0.25,
    sampleCount: 0
  };
}

function buildFullName(firstName, lastName, fallback = "User") {
  const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
  return fullName || fallback;
}

function createUser({
  identifier,
  displayName,
  firstName = "",
  lastName = "",
  emailAddress = "",
  phoneNumber = "",
  username = "",
  companyName = "",
  jobTitle = "",
  workspaceName = "",
  addressLine1 = "",
  addressLine2 = "",
  city = "",
  stateRegion = "",
  postalCode = "",
  country = "",
  authProvider = "passwordless",
  monitoringPreferences = {}
}) {
  const resolvedDisplayName = displayName || buildFullName(firstName, lastName, username || "User");

  return {
    id: crypto.randomUUID(),
    identifier,
    displayName: resolvedDisplayName,
    firstName,
    lastName,
    fullName: buildFullName(firstName, lastName, resolvedDisplayName),
    emailAddress,
    phoneNumber,
    username,
    companyName,
    jobTitle,
    workspaceName,
    addressLine1,
    addressLine2,
    city,
    stateRegion,
    postalCode,
    country,
    authProvider,
    isPhoneVerified: false,
    accountStatus: "pending_verification",
    activatedAt: null,
    onboardingCompletedAt: null,
    monitoringPreferences: {
      emailMonitoring: false,
      callHandling: true,
      smsHandling: true,
      voicemailMonitoring: true,
      autoReply: true,
      ...monitoringPreferences
    },
    authToken: null,
    communicationProfile: defaultCommunicationProfile(),
    styleSummary: "Balanced and clear communicator.",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastVerifiedAt: null
  };
}

function mergeAverage(currentValue, currentSamples, nextValue) {
  return (currentValue * currentSamples + nextValue) / (currentSamples + 1);
}

function mergeCommunicationProfile(existing = defaultCommunicationProfile(), signal = {}) {
  const base = {
    ...defaultCommunicationProfile(),
    ...existing
  };

  const currentSamples = base.sampleCount || 0;

  if (!Object.keys(signal).length) {
    return base;
  }

  return {
    warmth: mergeAverage(base.warmth, currentSamples, signal.warmth ?? base.warmth),
    directness: mergeAverage(base.directness, currentSamples, signal.directness ?? base.directness),
    averageWords: Math.round(mergeAverage(base.averageWords, currentSamples, signal.averageWords ?? base.averageWords)),
    usesEmoji: base.usesEmoji || Boolean(signal.usesEmoji),
    punctuationEnergy: mergeAverage(
      base.punctuationEnergy,
      currentSamples,
      signal.punctuationEnergy ?? base.punctuationEnergy
    ),
    sampleCount: currentSamples + 1
  };
}

function summarizeProfileSignal(profile = defaultCommunicationProfile()) {
  const style = [];

  style.push(profile.directness >= 0.7 ? "direct" : "measured");
  style.push(profile.warmth >= 0.65 ? "warm" : "neutral");
  style.push(profile.averageWords >= 18 ? "detailed" : "concise");

  if (profile.usesEmoji) {
    style.push("emoji-friendly");
  }

  return `${style.join(", ")} communication style.`;
}

module.exports = {
  buildFullName,
  createUser,
  defaultCommunicationProfile,
  mergeCommunicationProfile,
  summarizeProfileSignal
};
