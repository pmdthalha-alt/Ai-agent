/**
 * Updated Backend Server Setup
 * Complete registration system with OTP and data validation
 */

const http = require('http');
const APIRouter = require('./api_router');
const registrationController = require('./controllers/registrationController');
const securityService = require('./services/security_service');
const logger = require('./utils/logger');

// Initialize router
const router = new APIRouter();

// ============================================================================
// VALIDATION ENDPOINTS
// ============================================================================

/**
 * Validate email
 * POST /api/validate/email
 */
router.post('/api/validate/email', async (req, res) => {
  try {
    const body = req.body;
    const fieldValue = body.value;

    registrationController.validateField(req, res, 'email', fieldValue);
  } catch (error) {
    logger.error(`Email validation error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({ valid: false, error: 'Validation error' }));
  }
});

/**
 * Validate phone number
 * POST /api/validate/phone
 */
router.post('/api/validate/phone', async (req, res) => {
  try {
    const body = req.body;
    const fieldValue = body.value;

    registrationController.validateField(req, res, 'phone', fieldValue);
  } catch (error) {
    logger.error(`Phone validation error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({ valid: false, error: 'Validation error' }));
  }
});

/**
 * Validate full name
 * POST /api/validate/fullName
 */
router.post('/api/validate/fullName', async (req, res) => {
  try {
    const body = req.body;
    const fieldValue = body.value;

    registrationController.validateField(req, res, 'fullName', fieldValue);
  } catch (error) {
    logger.error(`Full name validation error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({ valid: false, error: 'Validation error' }));
  }
});

/**
 * Validate password
 * POST /api/validate/password
 */
router.post('/api/validate/password', async (req, res) => {
  try {
    const body = req.body;
    const fieldValue = body.value;

    const validationService = require('./services/data_validation_service');
    const validation = validationService.validatePassword(fieldValue);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      valid: validation.valid,
      error: validation.errors[0] || '',
      strength: validation.strength,
      strengthLevel: validation.strengthLevel,
      warnings: validation.warnings
    }));
  } catch (error) {
    logger.error(`Password validation error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({ valid: false, error: 'Validation error' }));
  }
});

/**
 * Validate all registration data
 * POST /api/validate/registration
 */
router.post('/api/validate/registration', async (req, res) => {
  try {
    registrationController.validateRegistration(req, res, req.body);
  } catch (error) {
    logger.error(`Registration validation error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({
      valid: false,
      errors: ['Validation error'],
      warnings: []
    }));
  }
});

// ============================================================================
// REGISTRATION ENDPOINTS
// ============================================================================

/**
 * Start registration and send OTP
 * POST /api/auth/register-start
 * Body: { fullName, email, phone, password, confirmPassword }
 */
router.post('/api/auth/register-start', async (req, res) => {
  try {
    await registrationController.registerStart(req, res, req.body);
  } catch (error) {
    logger.error(`Registration start error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({
      success: false,
      error: 'Registration failed'
    }));
  }
});

/**
 * Verify OTP and complete registration
 * POST /api/auth/verify-otp
 * Body: { phone, code }
 */
router.post('/api/auth/verify-otp', async (req, res) => {
  try {
    await registrationController.verifyOTP(req, res, req.body);
  } catch (error) {
    logger.error(`OTP verification error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({
      success: false,
      valid: false,
      error: 'Verification failed'
    }));
  }
});

/**
 * Resend OTP code
 * POST /api/auth/resend-otp
 * Body: { phone }
 */
router.post('/api/auth/resend-otp', async (req, res) => {
  try {
    await registrationController.resendOTP(req, res, req.body);
  } catch (error) {
    logger.error(`Resend OTP error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({
      success: false,
      error: 'Resend failed'
    }));
  }
});

/**
 * Login endpoint
 * POST /api/auth/login
 * Body: { email, password }
 */
router.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.writeHead(400);
      res.end(JSON.stringify({ success: false, error: 'Email and password required' }));
      return;
    }

    // TODO: Implement login logic
    // 1. Find user by email in database
    // 2. Verify password
    // 3. Generate tokens
    // 4. Return user info and tokens

    logger.info(`Login attempt for: ${email}`);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      message: 'Login functionality coming soon'
    }));

  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({ success: false, error: 'Login failed' }));
  }
});

/**
 * Get current user info
 * GET /api/auth/me
 */
router.get('/api/auth/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.writeHead(401);
      res.end(JSON.stringify({ success: false, error: 'Unauthorized' }));
      return;
    }

    const token = authHeader.substring(7);
    const validation = securityService.validateToken(token);

    if (!validation.valid) {
      res.writeHead(401);
      res.end(JSON.stringify({ success: false, error: 'Invalid token' }));
      return;
    }

    // TODO: Get user from database
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      user: {
        id: validation.userId,
        authenticated: true
      }
    }));

  } catch (error) {
    logger.error(`Auth check error: ${error.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({ success: false, error: 'Error' }));
  }
});

// ============================================================================
// HEALTH CHECK
// ============================================================================

/**
 * Health check endpoint
 * GET /health
 */
router.get('/health', async (req, res) => {
  try {
    const health = router.getHealth();

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      routes: health.totalRoutes,
      requests: health.totalRequests
    }));
  } catch (error) {
    res.writeHead(500);
    res.end(JSON.stringify({ status: 'error', message: error.message }));
  }
});

// ============================================================================
// STATIC FILES
// ============================================================================

/**
 * Serve registration page
 * GET /register
 */
router.get('/register', async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');

    const filePath = path.join(__dirname, '../frontend/registration.html');
    const fileContent = fs.readFileSync(filePath, 'utf-8');

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(fileContent);
  } catch (error) {
    logger.error(`Error serving registration page: ${error.message}`);
    res.writeHead(404);
    res.end('Not found');
  }
});

/**
 * Serve index page
 * GET /
 */
router.get('/', async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');

    const filePath = path.join(__dirname, '../frontend/index.html');
    const fileContent = fs.readFileSync(filePath, 'utf-8');

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(fileContent);
  } catch (error) {
    logger.error(`Error serving index page: ${error.message}`);
    res.writeHead(404);
    res.end('Not found');
  }
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

router.onError((error, req, res) => {
  logger.error(`Request error: ${error.message}`);

  res.writeHead(500, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    success: false,
    error: error.message,
    requestId: req.id
  }));
});

// ============================================================================
// SERVER INITIALIZATION
// ============================================================================

const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // Parse body for POST/PUT/PATCH
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    let body = '';

    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1024 * 1024) { // 1MB limit
        res.writeHead(413);
        res.end('Request too large');
      }
    });

    req.on('end', () => {
      try {
        req.body = body ? JSON.parse(body) : {};
      } catch (error) {
        req.body = {};
      }

      router.handleRequest(req, res);
    });
  } else {
    router.handleRequest(req, res);
  }
});

const PORT = process.env.PORT || 3000;

// Start services
securityService.startCleanup();
registrationController.startCleanup();

// Start server
server.listen(PORT, () => {
  logger.info(`✅ Server running on port ${PORT}`);
  logger.info(`🔐 Registration system initialized`);
  logger.info(`📱 OTP service ready`);
  logger.info(`✓ Data validation enabled`);
  logger.info(`\n📝 Registration flow:`);
  logger.info(`   1. POST /api/auth/register-start (send OTP to phone)`);
  logger.info(`   2. POST /api/auth/verify-otp (verify OTP code)`);
  logger.info(`\n🌐 Access registration page: http://localhost:${PORT}/register`);
});

module.exports = server;
