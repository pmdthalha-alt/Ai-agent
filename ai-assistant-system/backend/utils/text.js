function cleanText(text = "") {
  return String(text).replace(/\s+/g, " ").trim();
}

function detectTone(text = "") {
  const normalized = cleanText(text).toLowerCase();

  if (/(urgent|asap|immediately|right away)/.test(normalized)) {
    return "urgent";
  }

  if (/(thank|appreciate|awesome|great)/.test(normalized)) {
    return "warm";
  }

  if (/\?$/.test(normalized) || /(can you|could you|would you)/.test(normalized)) {
    return "helpful";
  }

  return "balanced";
}

function estimateMessageLength(text = "", memoryContext = []) {
  const wordCount = cleanText(text).split(" ").filter(Boolean).length;

  if (wordCount > 18 || memoryContext.length >= 5) {
    return "long";
  }

  if (wordCount > 7) {
    return "medium";
  }

  return "short";
}

function inferIntent(text = "") {
  const normalized = cleanText(text).toLowerCase();

  if (/(call|meet|schedule|tomorrow|later today|later)/.test(normalized)) {
    return "coordination";
  }

  if (/(thank|thanks|appreciate)/.test(normalized)) {
    return "gratitude";
  }

  if (/(issue|problem|blocked|stuck|error)/.test(normalized)) {
    return "problem";
  }

  if (/\?$/.test(normalized) || /(can you|could you|would you|when|what|why|how)/.test(normalized)) {
    return "question";
  }

  return "update";
}

function analyzeCommunicationSignal(text = "") {
  const cleaned = cleanText(text);
  const words = cleaned ? cleaned.split(" ") : [];
  const lowercase = cleaned.toLowerCase();
  const exclamationCount = (cleaned.match(/!/g) || []).length;
  const emojiPattern = /[\u{1F300}-\u{1FAFF}]/u;

  return {
    warmth: /(thanks|thank you|appreciate|love|glad|happy)/.test(lowercase) ? 0.75 : 0.55,
    directness: /(please|can you|could you)/.test(lowercase) ? 0.6 : 0.75,
    averageWords: words.length || 1,
    usesEmoji: emojiPattern.test(cleaned),
    punctuationEnergy: Math.min(exclamationCount / 3, 1)
  };
}

function buildContextSummary(memoryContext = []) {
  if (!memoryContext.length) {
    return "No prior context yet.";
  }

  const summary = memoryContext
    .slice(-3)
    .map((message) => `${message.role}: ${message.text}`)
    .join(" | ");

  return `Recent context: ${summary}`;
}

function limitLength(text, messageLength) {
  if (messageLength === "short") {
    return text.split(". ").slice(0, 1).join(". ");
  }

  if (messageLength === "medium") {
    return text.split(". ").slice(0, 2).join(". ");
  }

  return text;
}

function buildReplyText({ input, senderName, decision, user }) {
  const profile = user.communicationProfile || {};
  const namePrefix = senderName ? `${senderName}, ` : "";
  const emoji = profile.usesEmoji ? " :)" : "";
  const concise = profile.averageWords < 12;
  let response;

  switch (decision.intent) {
    case "question":
      response = `${namePrefix}yes, I can help with that. Let me check and get back to you shortly.`;
      break;
    case "coordination":
      response = `${namePrefix}that works for me. I can follow up and confirm the timing a bit later today.`;
      break;
    case "gratitude":
      response = `${namePrefix}thanks, I appreciate it. Happy to help.`;
      break;
    case "problem":
      response = `${namePrefix}I see the issue. I'll take a look and come back with the next step soon.`;
      break;
    default:
      response = `${namePrefix}thanks for the update. I've got it and I'll follow up if anything else is needed.`;
      break;
  }

  if (profile.directness >= 0.72 || concise) {
    response = response.replace("I can follow up and confirm the timing a bit later today.", "I'll confirm later today.");
    response = response.replace("Let me check and get back to you shortly.", "I'll get back to you shortly.");
  }

  if (profile.warmth >= 0.68 && !response.toLowerCase().includes("appreciate")) {
    response = `Absolutely, ${response}`;
  }

  if (/tomorrow|later|today|call/.test(input.toLowerCase()) && decision.intent === "coordination") {
    response += " If anything changes, I'll let you know.";
  }

  response = limitLength(response, decision.messageLength);

  return cleanText(`${response}${emoji}`);
}

module.exports = {
  analyzeCommunicationSignal,
  buildContextSummary,
  buildReplyText,
  cleanText,
  detectTone,
  estimateMessageLength,
  inferIntent
};
