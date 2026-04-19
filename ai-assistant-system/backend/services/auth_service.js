const crypto = require("crypto");

const config = require("../config");
const { buildFullName, createUser } = require("../models/user");
const { readCollection, writeCollection } = require("../database/jsonStore");
const { createHttpError } = require("../utils/http");
const twilioService = require("./twilio_service");
const systemService = require("./system_service");
const systemStateService = require("./system_state_service");
const automationService = require("./automation_service");
const logger = require("../utils/logger");

function resolveIdentifier(payload = {}) {
  return (
    payload.identifier ||
    payload.email ||
    payload.phone ||
    payload.emailAddress ||
    payload.phoneNumber ||
    payload.username
  );
}

function normalizeUserPayload(payload = {}) {
  const firstName = String(payload.firstName || "").trim();
  const lastName = String(payload.lastName || "").trim();
  const username = String(payload.username || "").trim();
  const emailAddress = String(payload.emailAddress || payload.email || "").trim().toLowerCase();
  const phoneNumber = String(payload.phoneNumber || payload.phone || "").trim();
  const companyName = String(payload.companyName || "").trim();
  const jobTitle = String(payload.jobTitle || "").trim();
  const workspaceName = String(payload.workspaceName || "").trim();
  const addressLine1 = String(payload.addressLine1 || "").trim();
  const addressLine2 = String(payload.addressLine2 || "").trim();
  const city = String(payload.city || "").trim();
  const stateRegion = String(payload.stateRegion || "").trim();
  const postalCode = String(payload.postalCode || "").trim();
  const country = String(payload.country || "").trim();
  const authProvider = String(payload.authProvider || "passwordless").trim().toLowerCase();
  const displayName = String(payload.displayName || "").trim() || buildFullName(firstName, lastName, username || "User");
  const monitoringPreferences = {
    emailMonitoring: payload.emailMonitoring !== false,
    callHandling: payload.callHandling !== false,
    smsHandling: payload.smsHandling !== false,
    voicemailMonitoring: payload.voicemailMonitoring !== false,
    autoReply: payload.autoReply !== false
  };

  return {
    firstName,
    lastName,
    username,
    emailAddress,
    phoneNumber,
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
    displayName,
    monitoringPreferences
  };
}

function applyUserUpdates(user, payload = {}) {
  const normalized = normalizeUserPayload(payload);

  user.firstName = normalized.firstName || user.firstName || "";
  user.lastName = normalized.lastName || user.lastName || "";
  user.emailAddress = normalized.emailAddress || user.emailAddress || "";
  user.phoneNumber = normalized.phoneNumber || user.phoneNumber || "";
  user.username = normalized.username || user.username || "";
  user.companyName = normalized.companyName || user.companyName || "";
  user.jobTitle = normalized.jobTitle || user.jobTitle || "";
  user.workspaceName = normalized.workspaceName || user.workspaceName || "";
  user.addressLine1 = normalized.addressLine1 || user.addressLine1 || "";
  user.addressLine2 = normalized.addressLine2 || user.addressLine2 || "";
  user.city = normalized.city || user.city || "";
  user.stateRegion = normalized.stateRegion || user.stateRegion || "";
  user.postalCode = normalized.postalCode || user.postalCode || "";
  user.country = normalized.country || user.country || "";
  user.authProvider = normalized.authProvider || user.authProvider || "passwordless";
  user.monitoringPreferences = {
    ...(user.monitoringPreferences || {}),
    ...normalized.monitoringPreferences
  };
  user.fullName = buildFullName(user.firstName, user.lastName, normalized.displayName || user.displayName || "User");
  user.displayName = normalized.displayName || user.displayName || user.fullName;

  if (!user.identifier) {
    user.identifier = resolveIdentifier(payload);
  }

  return user;
}

function normalizePhoneNumber(phoneNumber) {
  return twilioService.normalizePhoneNumber(phoneNumber || "");
}

async function activateVerifiedUser(user) {
  user.isPhoneVerified = true;
  user.accountStatus = "active";
  user.activatedAt = new Date().toISOString();
  user.onboardingCompletedAt = user.onboardingCompletedAt || new Date().toISOString();

  await systemService.start();
  await systemStateService.start();
  await automationService.start();

  return {
    systemActivated: true,
    monitoring: user.monitoringPreferences
  };
}

function generateNumericCode(length) {
  const min = 10 ** (length - 1);
  const max = 10 ** length - 1;
  return String(crypto.randomInt(min, max + 1));
}

function generateToken() {
  return crypto.randomBytes(24).toString("hex");
}

async function sendVerificationCode(payload = {}) {
  const normalized = normalizeUserPayload(payload);
  const normalizedPhone = normalizePhoneNumber(normalized.phoneNumber);
  const identifier = resolveIdentifier(payload) || normalizedPhone;

  if (!normalizedPhone) {
    throw createHttpError("A valid phone number is required for SMS verification.", 400);
  }

  if (!twilioService.isConfigured()) {
    throw createHttpError(
      "SMS verification is not configured yet. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER.",
      503
    );
  }

  const codes = await readCollection("authCodes");
  const code = generateNumericCode(config.auth.codeLength);
  const expiresAt = new Date(Date.now() + config.auth.codeExpiryMinutes * 60 * 1000).toISOString();
  const filteredCodes = codes.filter((entry) => !(entry.phoneNumber === normalizedPhone && !entry.consumedAt));

  filteredCodes.push({
    id: crypto.randomUUID(),
    identifier,
    phoneNumber: normalizedPhone,
    code,
    expiresAt,
    consumedAt: null,
    createdAt: new Date().toISOString(),
    delivery: "sms",
    profileSnapshot: {
      ...normalized,
      phoneNumber: normalizedPhone
    }
  });

  await twilioService.sendSms(
    normalizedPhone,
    `${config.appName}: your verification code is ${code}. It expires in ${config.auth.codeExpiryMinutes} minutes.`
  );

  await writeCollection("authCodes", filteredCodes);
  await logger.info("Verification code sent via SMS", { phoneNumber: normalizedPhone });

  return {
    identifier,
    contactHint: normalizedPhone,
    phoneNumber: normalizedPhone,
    expiresAt,
    delivery: "sms",
    message: `Verification code sent to ${normalizedPhone}.`
  };
}

async function verifyCode(payload = {}) {
  const identifier = resolveIdentifier(payload);
  const { code } = payload;
  const normalizedPhone = normalizePhoneNumber(payload.phoneNumber);

  if (!normalizedPhone || !code) {
    throw createHttpError("Phone number and code are required.", 400);
  }

  const codes = await readCollection("authCodes");
  const record = [...codes]
    .reverse()
    .find(
      (entry) =>
        entry.phoneNumber === normalizedPhone &&
        entry.code === String(code) &&
        !entry.consumedAt &&
        new Date(entry.expiresAt).getTime() > Date.now()
    );

  if (!record) {
    throw createHttpError("Invalid or expired verification code.", 401);
  }

  record.consumedAt = new Date().toISOString();
  await writeCollection("authCodes", codes);

  const users = await readCollection("users");
  let user =
    users.find((candidate) => candidate.phoneNumber === normalizedPhone) ||
    users.find((candidate) => candidate.identifier === identifier);
  const mergedPayload = {
    ...(record.profileSnapshot || {}),
    ...payload,
    phoneNumber: normalizedPhone
  };

  if (!user) {
    user = createUser({
      identifier: identifier || normalizedPhone,
      ...normalizeUserPayload(mergedPayload)
    });
    users.push(user);
  } else {
    applyUserUpdates(user, mergedPayload);
    user.updatedAt = new Date().toISOString();
  }

  applyUserUpdates(user, mergedPayload);
  user.authToken = generateToken();
  user.lastVerifiedAt = new Date().toISOString();
  const activation = await activateVerifiedUser(user);

  await writeCollection("users", users);
  await logger.info("User authenticated", { userId: user.id, phoneNumber: normalizedPhone });

  return {
    userId: user.id,
    token: user.authToken,
    activation,
    user
  };
}

async function signInWithProvider(payload = {}) {
  const provider = String(payload.provider || "").trim().toLowerCase();

  if (!["google", "microsoft", "apple"].includes(provider)) {
    throw createHttpError("Supported providers are Google, Microsoft, and Apple.", 400);
  }

  const normalized = normalizeUserPayload({
    ...payload,
    authProvider: provider
  });
  const identifier = normalized.emailAddress || resolveIdentifier(payload);

  if (!identifier) {
    throw createHttpError("Provider sign-in requires an email address.", 400);
  }

  const users = await readCollection("users");
  let user =
    users.find((candidate) => candidate.identifier === identifier) ||
    users.find((candidate) => candidate.emailAddress === normalized.emailAddress);

  if (!user) {
    user = createUser({
      identifier,
      ...normalized
    });
    users.push(user);
  } else {
    applyUserUpdates(user, normalized);
    user.identifier = user.identifier || identifier;
  }

  user.authProvider = provider;
  user.accountStatus = user.accountStatus || "active";
  user.authToken = generateToken();
  user.lastVerifiedAt = new Date().toISOString();
  user.updatedAt = new Date().toISOString();

  await writeCollection("users", users);
  await logger.info("Provider sign-in completed", { userId: user.id, provider });

  return {
    userId: user.id,
    token: user.authToken,
    provider,
    mode: "local-demo",
    message: `Signed in with ${provider} using the local development provider bridge.`,
    user
  };
}

async function getUserById(userId) {
  const users = await readCollection("users");
  return users.find((user) => user.id === userId) || null;
}

async function getVerificationStatus(phoneNumber) {
  const normalizedPhone = normalizePhoneNumber(phoneNumber);

  if (!normalizedPhone) {
    throw createHttpError("A valid phone number is required.", 400);
  }

  const codes = await readCollection("authCodes");
  const record = [...codes].reverse().find((entry) => entry.phoneNumber === normalizedPhone);

  if (!record) {
    return {
      status: "not_requested",
      verified: false,
      delivery: "sms"
    };
  }

  const expired = new Date(record.expiresAt).getTime() <= Date.now();
  return {
    status: record.consumedAt ? "verified" : expired ? "expired" : "pending",
    verified: Boolean(record.consumedAt),
    expiresAt: record.expiresAt,
    delivery: record.delivery || "sms",
    phoneNumber: normalizedPhone
  };
}

async function resendVerificationCode(payload = {}) {
  return sendVerificationCode(payload);
}

function extractToken(request, fallbackPayload = {}) {
  const authorization = request.headers.authorization || "";

  if (authorization.startsWith("Bearer ")) {
    return authorization.slice("Bearer ".length);
  }

  return fallbackPayload.authToken || fallbackPayload.token || null;
}

async function verifyAccess({ userId, token }) {
  if (!userId || !token) {
    throw createHttpError("Authenticated userId and token are required.", 401);
  }

  const user = await getUserById(userId);

  if (!user || user.authToken !== token) {
    throw createHttpError("Invalid authentication context.", 401);
  }

  return user;
}

module.exports = {
  extractToken,
  getVerificationStatus,
  getUserById,
  resendVerificationCode,
  signInWithProvider,
  sendVerificationCode,
  verifyAccess,
  verifyCode
};
