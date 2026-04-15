const { cleanText, detectTone, estimateMessageLength, inferIntent } = require("../utils/text");

function shouldIgnoreMessage(text) {
  const normalized = cleanText(text).toLowerCase();

  if (!normalized) {
    return true;
  }

  const lowSignal = ["k", "ok", "okay", "noted", "thumbs up", "👍", "resolved"];
  return lowSignal.includes(normalized);
}

function decide({ input, user, memoryContext }) {
  const cleanedInput = cleanText(input);
  const tone = detectTone(cleanedInput);
  const messageLength = estimateMessageLength(cleanedInput, memoryContext);
  const intent = inferIntent(cleanedInput);
  const userProfile = user.communicationProfile || {};
  const ignore = shouldIgnoreMessage(cleanedInput);

  return {
    shouldReply: !ignore,
    reason: ignore ? "Low-signal acknowledgement." : "Message merits a response.",
    tone: tone === "balanced" && userProfile.warmth > 0.6 ? "warm" : tone,
    messageLength,
    intent
  };
}

module.exports = {
  decide
};
