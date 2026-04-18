/**
 * Auth Controller
 * Handles all authentication-related operations: login, logout, password reset, etc.
 */

const SecurityService = require('../services/security_service');
const DataValidationService = require('../services/data_validation_service');
const logger = require('../utils/logger');

class AuthController {
    constructor() {
        this.securityService = new SecurityService();
        this.validationService = new DataValidationService();
        this.loginAttempts = new Map(); // Track failed login attempts
        this.maxLoginAttempts = 5;
        this.lockoutDuration = 15 * 60 * 1000; // 15 minutes
    }

    /**
     * POST /api/auth/login
     * Authenticate user with email and password
     */
    async login(req, res, db) {
        try {
            const { email, password, rememberMe } = req.body;

            // Validate input
            if (!email || !password) {
                return res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Email and password are required'
                }));
                return;
            }

            // Check if account is locked
            const isLocked = this.isAccountLocked(email);
            if (isLocked) {
                logger.error(`Login attempt on locked account: ${email}`);
                return res.writeHead(429, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Account temporarily locked. Try again in 15 minutes.',
                    retryAfter: this.lockoutDuration / 1000
                }));
                return;
            }

            // Find user in database (placeholder for now)
            // In production: const user = await db.collection('users').findOne({ email });
            let user = this.mockFindUser(email);

            if (!user) {
                this.recordFailedAttempt(email);
                logger.warn(`Login failed for non-existent user: ${email}`);
                return res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Invalid email or password'
                }));
                return;
            }

            // Check if account is active
            if (!user.isActive) {
                logger.warn(`Login attempt on inactive account: ${email}`);
                return res.writeHead(403, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Account is inactive. Contact support.'
                }));
                return;
            }

            // Verify password
            const isPasswordValid = this.securityService.verifyPassword(password, user.passwordHash);

            if (!isPasswordValid) {
                this.recordFailedAttempt(email);
                logger.warn(`Invalid password for user: ${email}`);
                return res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Invalid email or password'
                }));
                return;
            }

            // Clear failed attempts
            this.loginAttempts.delete(email);

            // Check if 2FA is enabled
            if (user.twoFactorEnabled) {
                // Send OTP to phone/email
                logger.info(`2FA required for user: ${email}`);
                // TODO: Implement 2FA flow
                return res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    requiresTwoFactor: true,
                    message: 'Two-factor authentication required',
                    sessionId: this.generateTempSessionId()
                }));
                return;
            }

            // Generate tokens
            const tokens = this.securityService.generateTokens(user);

            // Create session (in DB: db.collection('sessions').insertOne(...))
            const session = {
                userId: user._id,
                token: tokens.token,
                refreshToken: tokens.refreshToken,
                createdAt: new Date(),
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
                rememberMe,
                ipAddress: req.headers['x-forwarded-for'] || 'unknown',
                userAgent: req.headers['user-agent'] || 'unknown'
            };

            // Log login
            logger.info(`User logged in: ${email}`);

            // Return success response
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                message: 'Login successful',
                token: tokens.token,
                refreshToken: tokens.refreshToken,
                user: {
                    id: user._id,
                    email: user.email,
                    name: user.fullName,
                    avatar: user.avatar,
                    role: user.role
                }
            }));

        } catch (error) {
            logger.error(`Login error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * POST /api/auth/logout
     * Logout user and invalidate session
     */
    async logout(req, res, db) {
        try {
            const token = req.headers['authorization']?.replace('Bearer ', '');

            if (!token) {
                return res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'No token provided'
                }));
                return;
            }

            // In production: await db.collection('sessions').deleteOne({ token });
            logger.info('User logged out');

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                message: 'Logged out successfully'
            }));

        } catch (error) {
            logger.error(`Logout error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * POST /api/auth/forgot-password
     * Send password reset email
     */
    async forgotPassword(req, res, db) {
        try {
            const { email } = req.body;

            if (!email) {
                return res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Email is required'
                }));
                return;
            }

            // Check if user exists
            let user = this.mockFindUser(email);

            if (!user) {
                // Don't reveal if email exists (security)
                return res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: true,
                    message: 'If account exists, password reset link has been sent'
                }));
                return;
            }

            // Generate reset token
            const resetToken = this.securityService.generateResetToken();
            const resetTokenHash = this.securityService.hashPassword(resetToken);

            // Save reset token (in DB: update user record)
            // await db.collection('users').updateOne(
            //     { _id: user._id },
            //     { $set: { resetToken: resetTokenHash, resetTokenExpires: Date.now() + 1 * 60 * 60 * 1000 } }
            // );

            // Send email (placeholder)
            logger.info(`Password reset requested for: ${email}`);
            // await EmailService.sendPasswordResetEmail(user, resetToken);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                message: 'Password reset link has been sent to your email'
            }));

        } catch (error) {
            logger.error(`Forgot password error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * POST /api/auth/reset-password
     * Reset password with token
     */
    async resetPassword(req, res, db) {
        try {
            const { token, newPassword } = req.body;

            if (!token || !newPassword) {
                return res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Token and new password are required'
                }));
                return;
            }

            // Validate password strength
            const validation = this.validationService.validatePassword(newPassword);
            if (validation.score < 60) {
                return res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Password is not strong enough',
                    requirements: validation.requirements
                }));
                return;
            }

            // Verify token (in production)
            // const user = await db.collection('users').findOne({
            //     resetTokenExpires: { $gt: Date.now() }
            // });

            // Update password
            // await db.collection('users').updateOne(
            //     { _id: user._id },
            //     { $set: { passwordHash: this.securityService.hashPassword(newPassword) } }
            // );

            logger.info('Password reset successful');

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                message: 'Password has been reset successfully'
            }));

        } catch (error) {
            logger.error(`Reset password error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * POST /api/auth/refresh-token
     * Generate new access token using refresh token
     */
    async refreshToken(req, res, db) {
        try {
            const { refreshToken } = req.body;

            if (!refreshToken) {
                return res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Refresh token is required'
                }));
                return;
            }

            // Verify refresh token
            const decoded = this.securityService.verifyRefreshToken(refreshToken);

            if (!decoded) {
                return res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Invalid refresh token'
                }));
                return;
            }

            // Generate new access token
            const newToken = this.securityService.generateAccessToken(decoded);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                token: newToken
            }));

        } catch (error) {
            logger.error(`Refresh token error: ${error.message}`);
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Invalid refresh token'
            }));
        }
    }

    /**
     * GET /api/auth/me
     * Get current user info
     */
    async getCurrentUser(req, res, db) {
        try {
            const token = req.headers['authorization']?.replace('Bearer ', '');

            if (!token) {
                return res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'No token provided'
                }));
                return;
            }

            // Verify token
            const decoded = this.securityService.verifyToken(token);

            if (!decoded) {
                return res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Invalid token'
                }));
                return;
            }

            // Get user (in production: from DB)
            const user = this.mockFindUserById(decoded.userId);

            if (!user) {
                return res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'User not found'
                }));
                return;
            }

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                user: {
                    id: user._id,
                    email: user.email,
                    name: user.fullName,
                    avatar: user.avatar,
                    role: user.role
                }
            }));

        } catch (error) {
            logger.error(`Get current user error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    // Helper methods
    recordFailedAttempt(email) {
        const attempts = this.loginAttempts.get(email) || { count: 0, firstAttempt: Date.now() };
        attempts.count++;
        attempts.lastAttempt = Date.now();

        if (attempts.count >= this.maxLoginAttempts) {
            attempts.lockedUntil = Date.now() + this.lockoutDuration;
        }

        this.loginAttempts.set(email, attempts);
    }

    isAccountLocked(email) {
        const attempts = this.loginAttempts.get(email);
        if (!attempts || !attempts.lockedUntil) {
            return false;
        }

        if (Date.now() > attempts.lockedUntil) {
            this.loginAttempts.delete(email);
            return false;
        }

        return true;
    }

    generateTempSessionId() {
        return 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    // Mock database methods (replace with real DB queries)
    mockFindUser(email) {
        // Mock user for testing
        if (email === 'user@example.com') {
            return {
                _id: 'user_123',
                email: 'user@example.com',
                fullName: 'Test User',
                passwordHash: this.securityService.hashPassword('password123'),
                avatar: null,
                role: 'user',
                isActive: true,
                twoFactorEnabled: false,
                createdAt: new Date(),
                updatedAt: new Date()
            };
        }
        return null;
    }

    mockFindUserById(userId) {
        if (userId === 'user_123') {
            return {
                _id: 'user_123',
                email: 'user@example.com',
                fullName: 'Test User',
                avatar: null,
                role: 'user'
            };
        }
        return null;
    }
}

module.exports = AuthController;
