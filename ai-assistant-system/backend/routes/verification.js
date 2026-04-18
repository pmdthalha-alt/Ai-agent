// ============================================
// VERIFICATION ROUTES
// Handle phone verification and OTP codes
// ============================================

const express = require('express');
const router = express.Router();

module.exports = (verificationService, logger) => {
  // Send verification code
  router.post('/send-code', async (req, res) => {
    try {
      const { phoneNumber } = req.body;

      if (!phoneNumber) {
        return res.status(400).json({
          success: false,
          error: 'Phone number is required',
        });
      }

      const result = await verificationService.sendVerificationCode(phoneNumber);

      logger?.info('Verification code sent', { phone: result.phoneNumber });

      return res.status(200).json(result);
    } catch (error) {
      logger?.error('Send code failed', error);

      return res.status(400).json({
        success: false,
        error: error.message || 'Failed to send code',
      });
    }
  });

  // Verify code
  router.post('/verify-code', async (req, res) => {
    try {
      const { phoneNumber, code } = req.body;

      if (!phoneNumber || !code) {
        return res.status(400).json({
          success: false,
          error: 'Phone number and code are required',
        });
      }

      const result = await verificationService.verifyCode(phoneNumber, code);

      logger?.info('Code verified successfully', { phone: result.phoneNumber });

      return res.status(200).json(result);
    } catch (error) {
      logger?.error('Code verification failed', error);

      return res.status(400).json({
        success: false,
        error: error.message || 'Verification failed',
      });
    }
  });

  // Check status
  router.get('/status/:phoneNumber', (req, res) => {
    try {
      const { phoneNumber } = req.params;

      if (!phoneNumber) {
        return res.status(400).json({
          success: false,
          error: 'Phone number is required',
        });
      }

      const status = verificationService.getStatus(phoneNumber);

      return res.status(200).json({
        success: true,
        ...status,
      });
    } catch (error) {
      logger?.error('Status check failed', error);

      return res.status(400).json({
        success: false,
        error: error.message || 'Failed to check status',
      });
    }
  });

  // Resend code
  router.post('/resend-code', async (req, res) => {
    try {
      const { phoneNumber } = req.body;

      if (!phoneNumber) {
        return res.status(400).json({
          success: false,
          error: 'Phone number is required',
        });
      }

      const result = await verificationService.resendCode(phoneNumber);

      logger?.info('Code resent', { phone: result.phoneNumber });

      return res.status(200).json(result);
    } catch (error) {
      logger?.error('Resend code failed', error);

      return res.status(400).json({
        success: false,
        error: error.message || 'Failed to resend code',
      });
    }
  });

  // Get stats (admin only)
  router.get('/stats', (req, res) => {
    try {
      const stats = verificationService.getStats();

      return res.status(200).json({
        success: true,
        stats,
      });
    } catch (error) {
      logger?.error('Stats failed', error);

      return res.status(400).json({
        success: false,
        error: 'Failed to get stats',
      });
    }
  });

  return router;
};
