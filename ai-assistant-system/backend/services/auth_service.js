const crypto = require("crypto");

const config = require("../config");
const { createUser } = require("../models/user");
const { readCollection, writeCollection } = require("../database/jsonStore");
const { createHttpError } = require("../utils/http");
const logger = require("../utils/logger");

function resolveIdentifier(payload = {}) {
  return payload.identifier || payload.email || payload.phone;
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
  const identifier = resolveIdentifier(payload);

  if (!identifier) {
    throw createHttpError("An identifier, email, or phone number is required.", 400);
  }

  const codes = await readCollection("authCodes");
  const code = generateNumericCode(config.auth.codeLength);
  const expiresAt = new Date(Date.now() + config.auth.codeExpiryMinutes * 60 * 1000).toISOString();

  codes.push({
    id: crypto.randomUUID(),
    identifier,
    code,
    expiresAt,
    consumedAt: null,
    createdAt: new Date().toISOString()
  });

  await writeCollection("authCodes", codes);
  await logger.info("Verification code generated", { identifier });

  return {
    identifier,
    expiresAt,
    delivery: "preview",
    previewCode: code
  };
}

async function verifyCode(payload = {}) {
  const identifier = resolveIdentifier(payload);
  const { code, displayName } = payload;

  if (!identifier || !code) {
    throw createHttpError("Identifier and code are required.", 400);
  }

  const codes = await readCollection("authCodes");
  const record = [...codes]
    .reverse()
    .find(
      (entry) =>
        entry.identifier === identifier &&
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
  let user = users.find((candidate) => candidate.identifier === identifier);

  if (!user) {
    user = createUser({
      identifier,
      displayName
    });
    users.push(user);
  } else {
    user.displayName = displayName || user.displayName;
    user.updatedAt = new Date().toISOString();
  }

  user.authToken = generateToken();
  user.lastVerifiedAt = new Date().toISOString();

  await writeCollection("users", users);
  await logger.info("User authenticated", { userId: user.id, identifier });

  return {
    userId: user.id,
    token: user.authToken,
    user
  };
}

async function getUserById(userId) {
  const users = await readCollection("users");
  return users.find((user) => user.id === userId) || null;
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
  getUserById,
  sendVerificationCode,
  verifyAccess,
  verifyCode
};
