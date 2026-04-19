/**
 * Response Variants Service - Generate multiple response options
 */

const logger = require('../utils/logger');

class ResponseVariantsService {
  constructor() {
    this.generatedVariants = new Map();
    this.variantFeedback = new Map();
    this.preferencePatterns = new Map();
  }

  /**
   * Generate response variants
   */
  async generateVariants(messageContext, optionCount = 3) {
    try {
      const variantId = `variants_${Date.now()}`;
      const variants = [];

      for (let i = 0; i < optionCount; i++) {
        variants.push({
          id: `var_${variantId}_${i}`,
          content: `Response variant ${i + 1} for: ${messageContext.substring(0, 50)}...`,
          tone: this.selectRandomTone(),
          length: this.selectRandomLength(),
          formality: this.selectRandomFormality(),
          generatedAt: new Date(),
        });
      }

      this.generatedVariants.set(variantId, {
        id: variantId,
        messageContext,
        variants,
        createdAt: new Date(),
        selectedVariant: null,
      });

      logger.info(`Response variants generated`, { variantId, variantCount: variants.length });
      return {
        success: true,
        variantId,
        variants,
      };
    } catch (error) {
      logger.error(`Failed to generate variants`, { error: error.message });
      throw error;
    }
  }

  /**
   * Select random tone
   */
  selectRandomTone() {
    const tones = ['formal', 'casual', 'warm', 'professional', 'friendly'];
    return tones[Math.floor(Math.random() * tones.length)];
  }

  /**
   * Select random length
   */
  selectRandomLength() {
    const lengths = ['brief', 'moderate', 'detailed'];
    return lengths[Math.floor(Math.random() * lengths.length)];
  }

  /**
   * Select random formality
   */
  selectRandomFormality() {
    const formality = ['formal', 'neutral', 'informal'];
    return formality[Math.floor(Math.random() * formality.length)];
  }

  /**
   * Select a variant as the best one
   */
  async selectVariant(variantId, selectedIndex) {
    try {
      const record = this.generatedVariants.get(variantId);
      if (!record) {
        throw new Error(`Variant set not found: ${variantId}`);
      }

      const selectedVariant = record.variants[selectedIndex];
      if (!selectedVariant) {
        throw new Error(`Variant not found at index: ${selectedIndex}`);
      }

      record.selectedVariant = selectedIndex;
      record.selectedAt = new Date();

      this.recordVariantPreference(selectedVariant);

      logger.info(`Variant selected`, { variantId, selectedIndex });
      return {
        success: true,
        selectedVariant,
      };
    } catch (error) {
      logger.error(`Failed to select variant`, { error: error.message });
      throw error;
    }
  }

  /**
   * Record preference for learning
   */
  recordVariantPreference(variant) {
    const key = `${variant.tone}_${variant.length}_${variant.formality}`;
    
    if (!this.preferencePatterns.has(key)) {
      this.preferencePatterns.set(key, {
        tone: variant.tone,
        length: variant.length,
        formality: variant.formality,
        preferenceCount: 0,
      });
    }

    const pattern = this.preferencePatterns.get(key);
    pattern.preferenceCount++;
    pattern.lastPreferred = new Date();
  }

  /**
   * Get preferred variant style
   */
  getPreferredStyle() {
    if (this.preferencePatterns.size === 0) {
      return null;
    }

    let preferred = null;
    let maxCount = 0;

    this.preferencePatterns.forEach((pattern, key) => {
      if (pattern.preferenceCount > maxCount) {
        maxCount = pattern.preferenceCount;
        preferred = pattern;
      }
    });

    return preferred;
  }

  /**
   * Generate variants based on learned preferences
   */
  async generatePersonalizedVariants(messageContext, optionCount = 3) {
    try {
      const preferredStyle = this.getPreferredStyle();
      const variants = [];

      for (let i = 0; i < optionCount; i++) {
        let tone, length, formality;

        if (preferredStyle && i === 0) {
          // First variant is user's preferred style
          tone = preferredStyle.tone;
          length = preferredStyle.length;
          formality = preferredStyle.formality;
        } else {
          tone = this.selectRandomTone();
          length = this.selectRandomLength();
          formality = this.selectRandomFormality();
        }

        variants.push({
          id: `var_${Date.now()}_${i}`,
          content: `Response variant ${i + 1}`,
          tone,
          length,
          formality,
        });
      }

      return {
        success: true,
        variants,
        includesPreferredStyle: preferredStyle !== null,
      };
    } catch (error) {
      logger.error(`Failed to generate personalized variants`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get variant statistics
   */
  getStatistics() {
    const totalGenerated = this.generatedVariants.size;
    const totalSelected = Array.from(this.generatedVariants.values())
      .filter(record => record.selectedVariant !== null).length;

    return {
      totalVariantSets: totalGenerated,
      totalSelected,
      selectionRate: totalGenerated > 0 ? ((totalSelected / totalGenerated) * 100).toFixed(2) : 0,
      preferredStyles: Array.from(this.preferencePatterns.values())
        .sort((a, b) => b.preferenceCount - a.preferenceCount)
        .slice(0, 5),
    };
  }

  /**
   * Get all variants for a context
   */
  getVariantsForContext(variantId) {
    const record = this.generatedVariants.get(variantId);
    if (!record) {
      throw new Error(`Variant set not found: ${variantId}`);
    }
    return record;
  }
}

module.exports = new ResponseVariantsService();
