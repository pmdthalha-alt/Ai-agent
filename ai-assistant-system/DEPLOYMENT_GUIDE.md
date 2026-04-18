# AI Assistant System - Production Deployment Guide

## 🚀 Quick Start Deployment

### Prerequisites
- Node.js 18+
- Docker & Docker Compose (optional but recommended)
- Linux/Mac/Windows server or cloud VM
- OpenAI API key or Azure OpenAI credentials
- 2GB RAM minimum, 4GB recommended

---

## 📋 Step-by-Step Deployment

### 1. **Clone Repository**
```bash
git clone https://github.com/Mohammed786561/costom-AI-agent.git
cd costom-AI-agent/ai-assistant-system
```

### 2. **Environment Configuration**
```bash
# Copy example env file
cp backend/.env.example backend/.env

# Edit with your credentials
nano backend/.env
```

**Essential Configuration**:
```env
NODE_ENV=production
PORT=3000
PRIMARY_AI_PROVIDER=openai
OPENAI_API_KEY=sk-xxx
OPENAI_MODEL=gpt-4
MAX_MONTHLY_COST_USD=100
```

### 3. **Install Dependencies**
```bash
cd backend
npm install
```

### 4. **Initialize Database**
```bash
node -e "require('./database/jsonStore').initializeStore()"
```

---

## 🐳 Docker Deployment (Recommended)

### Build Docker Image
```bash
docker build -t ai-assistant:latest .
```

### Run with Docker Compose
```bash
# Start services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Environment in Docker
```bash
# Update .env in the container
docker-compose exec ai-assistant-backend sh
nano .env
exit
docker-compose restart ai-assistant-backend
```

---

## ☁️ Cloud Deployment

### **AWS EC2 Deployment**
```bash
# 1. Launch t3.medium instance (Ubuntu 22.04)
# 2. SSH into instance
ssh -i your-key.pem ubuntu@your-instance-ip

# 3. Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 4. Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker ubuntu

# 5. Clone and deploy
git clone <repo-url>
cd costom-AI-agent/ai-assistant-system
docker-compose up -d
```

### **Azure Container Instances**
```bash
# Create resource group
az group create --name ai-assistant --location eastus

# Create container instance
az container create \
  --resource-group ai-assistant \
  --name ai-assistant-api \
  --image ai-assistant:latest \
  --ports 3000 \
  --environment-variables OPENAI_API_KEY=sk-xxx
```

### **Heroku Deployment**
```bash
# Create Heroku app
heroku create your-app-name

# Add buildpack
heroku buildpacks:add heroku/nodejs

# Set environment variables
heroku config:set OPENAI_API_KEY=sk-xxx

# Deploy
git push heroku main
```

---

## 🔒 Security Checklist

- [ ] Change all default passwords
- [ ] Enable HTTPS/SSL certificates
- [ ] Set strong `ENCRYPTION_KEY` in .env
- [ ] Enable rate limiting in config
- [ ] Setup firewall rules
- [ ] Regular backups configured
- [ ] Authentication tokens enabled
- [ ] Sensitive logs filtered
- [ ] CORS configured properly
- [ ] SQL injection protection enabled

---

## 📊 Monitoring & Alerts

### Health Check
```bash
curl http://localhost:3000/health
```

### Monitoring Dashboard
```
http://localhost:3000/advanced-dashboard.html
```

### Admin Panel
```
http://localhost:3000/admin-panel.html
```

### Check System Diagnostics
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:3000/api/system/diagnostics
```

---

## 🔄 Backup & Recovery

### Automatic Backups
- Configured to run every 24 hours
- Stored in `backend/backups/` directory
- Compressed with gzip
- Retention: 30 days

### Manual Backup
```bash
curl -X POST \
  -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:3000/api/system/backup/create
```

### Restore from Backup
```bash
curl -X POST \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"backupName":"backup-2024-01-15"}' \
  http://localhost:3000/api/system/backup/restore
```

---

## 📈 Performance Optimization

### Enable Caching
```env
CACHE_ENABLED=true
CACHE_TTL_SECONDS=3600
```

### Enable Compression
```env
ENABLE_COMPRESSION=true
```

### Tune Worker Processes
```bash
# Use PM2 for clustering
npm install -g pm2
pm2 start server.js -i max
```

---

## 🐛 Troubleshooting

### Port Already in Use
```bash
# Find process on port 3000
lsof -i :3000

# Kill it
kill -9 <PID>

# Or change port in .env
PORT=3001
```

### Memory Issues
```bash
# Increase Node.js memory limit
export NODE_OPTIONS="--max-old-space-size=4096"
node server.js
```

### API Rate Limiting
```bash
# Check current usage
curl -H "Authorization: Bearer TOKEN" \
  http://localhost:3000/api/usage

# Adjust in .env
RATE_LIMIT_REQUESTS=200
RATE_LIMIT_WINDOW_MS=60000
```

### Database Corruption
```bash
# Backup current database
cp -r database database.backup

# Restore from clean backup
./node_modules/.bin/node utils/restore-backup.js
```

---

## 📝 Logging

### Log Levels
```env
LOG_LEVEL=info  # error, warn, info, debug
LOG_DIR=./logs
LOG_MAX_FILES=30
LOG_FILE_SIZE_MB=10
```

### View Logs
```bash
# Console logs
npm start

# File logs
tail -f logs/app.log

# Error logs
tail -f logs/error.log
```

---

## 🔑 API Authentication

### Get Token
```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password"}' \
  http://localhost:3000/api/auth/login
```

### Use Token in Requests
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:3000/api/ai/chat \
  -d '{"message":"Hello!"}'
```

---

## 📊 Monitoring Setup

### With PM2 Plus
```bash
npm install -g pm2-plus
pm2 plus
pm2 start server.js
```

### With New Relic
```bash
npm install newrelic
export NEW_RELIC_LICENSE_KEY=your-key
npm start
```

### Prometheus Metrics
```bash
# Add to .env
ENABLE_PROMETHEUS=true
PROMETHEUS_PORT=9090
```

---

## 🚨 Scaling Strategy

### Horizontal Scaling
1. Deploy multiple instances
2. Use load balancer (nginx, HAProxy)
3. Share database and backups storage
4. Use Redis for session management

### Vertical Scaling
1. Increase server resources (RAM, CPU)
2. Optimize node processes
3. Implement caching layer
4. Use CDN for static assets

---

## 📋 Post-Deployment Checklist

- [ ] Test all API endpoints
- [ ] Verify email notifications
- [ ] Test backup/restore
- [ ] Monitor resource usage
- [ ] Setup alerts
- [ ] Configure auto-scaling
- [ ] Document deployment
- [ ] Create runbooks
- [ ] Test failover procedures
- [ ] Performance baseline

---

## 🔗 Useful Commands

```bash
# Start server
npm start

# Development mode with auto-reload
npm run dev

# Run tests
npm test

# View logs in real-time
npm run logs

# Create backup
npm run backup

# Check health
curl http://localhost:3000/health

# View diagnostics
curl http://localhost:3000/api/system/diagnostics

# List all routes
curl http://localhost:3000/api/routes
```

---

## 📞 Support & Contact

- **Documentation**: See SYSTEM_UPGRADE_COMPLETE.md
- **Issues**: Create GitHub issue
- **Email**: support@example.com
- **Documentation**: https://docs.example.com

---

## 📅 Maintenance Schedule

- **Daily**: Check monitoring dashboard, review error logs
- **Weekly**: Review usage statistics, backup verification
- **Monthly**: Security audit, dependency updates, performance review
- **Quarterly**: Disaster recovery drill, capacity planning

---

**Last Updated**: January 2024
**Version**: 1.0.0
**Status**: Production Ready ✅
