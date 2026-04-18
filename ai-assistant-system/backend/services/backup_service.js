// ============================================
// BACKUP & RECOVERY SERVICE
// Automatic database backup and restoration
// ============================================

const fs = require('fs').promises;
const path = require('path');
const zlib = require('zlib');
const { pipeline } = require('stream/promises');
const { createReadStream, createWriteStream } = require('fs');
const { BackupError } = require('../utils/custom_errors');

class BackupService {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.backupPath = config.database.backupPath;
    this.databasePath = config.database.databasePath;
    this.backupRetention = config.database.backupRetention;
    this.backupInterval = config.database.backupInterval;
  }

  // Initialize backup system
  async initialize() {
    try {
      // Create backup directory if doesn't exist
      await fs.mkdir(this.backupPath, { recursive: true });
      this.logger?.info('Backup service initialized', { backupPath: this.backupPath });

      // Clean old backups
      await this.cleanOldBackups();
    } catch (error) {
      this.logger?.error('Failed to initialize backup service', { error: error.message });
      throw new BackupError(error.message, 'initialization');
    }
  }

  // Create backup of entire database
  async createBackup(tag = '') {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupName = `backup-${timestamp}${tag ? `-${tag}` : ''}.tar.gz`;
      const backupFile = path.join(this.backupPath, backupName);

      this.logger?.info('Creating database backup', { backupFile, dataPath: this.databasePath });

      // Create compressed backup of data directory
      await this.compressDirectory(this.databasePath, backupFile);

      // Get backup size
      const stats = await fs.stat(backupFile);
      const sizeKB = Math.round(stats.size / 1024);

      this.logger?.info('Database backup created successfully', {
        backupFile,
        sizeKB,
        compressed: true,
      });

      return {
        success: true,
        backupFile,
        backupName,
        size: stats.size,
        sizeKB,
        timestamp: new Date(),
        tag,
      };
    } catch (error) {
      this.logger?.error('Backup creation failed', { error: error.message });
      throw new BackupError(error.message, 'creation');
    }
  }

  // Restore from backup
  async restoreBackup(backupName) {
    try {
      const backupFile = path.join(this.backupPath, backupName);

      // Verify backup exists
      try {
        await fs.access(backupFile);
      } catch {
        throw new BackupError(`Backup file not found: ${backupName}`, 'restore');
      }

      this.logger?.info('Restoring from backup', { backupFile });

      // Create temporary directory for extraction
      const tempDir = path.join(this.backupPath, 'temp-restore-' + Date.now());
      await fs.mkdir(tempDir, { recursive: true });

      try {
        // Extract backup
        await this.decompressDirectory(backupFile, tempDir);

        // Backup current data
        const currentBackup = await this.createBackup('pre-restore');

        // Replace data directory
        await fs.rm(this.databasePath, { recursive: true, force: true });
        await fs.rename(tempDir, this.databasePath);

        this.logger?.info('Database restored successfully', {
          from: backupName,
          currentBackup: currentBackup.backupName,
        });

        return {
          success: true,
          restoredFrom: backupName,
          previousBackup: currentBackup.backupName,
          timestamp: new Date(),
        };
      } catch (error) {
        // Clean up temp directory
        await fs.rm(tempDir, { recursive: true, force: true });
        throw error;
      }
    } catch (error) {
      this.logger?.error('Backup restoration failed', { error: error.message });
      throw new BackupError(error.message, 'restore');
    }
  }

  // List all available backups
  async listBackups() {
    try {
      const files = await fs.readdir(this.backupPath);
      const backupFiles = files.filter(f => f.startsWith('backup-') && f.endsWith('.tar.gz'));

      const backups = await Promise.all(
        backupFiles.map(async (file) => {
          const filePath = path.join(this.backupPath, file);
          const stats = await fs.stat(filePath);

          return {
            name: file,
            size: stats.size,
            sizeKB: Math.round(stats.size / 1024),
            created: stats.birthtime || stats.mtime,
            modified: stats.mtime,
            age: this.getAgeInDays(stats.mtime),
          };
        })
      );

      // Sort by creation time (newest first)
      return backups.sort((a, b) => b.modified - a.modified);
    } catch (error) {
      this.logger?.error('Failed to list backups', { error: error.message });
      return [];
    }
  }

  // Delete old backups based on retention policy
  async cleanOldBackups() {
    try {
      const backups = await this.listBackups();
      const now = new Date();
      const cutoffDate = new Date(now - this.backupRetention * 24 * 60 * 60 * 1000);

      const toDelete = backups.filter(backup => backup.modified < cutoffDate);

      if (toDelete.length === 0) {
        return { deleted: 0, recovered: 0 };
      }

      let totalRecovered = 0;

      for (const backup of toDelete) {
        try {
          const backupPath = path.join(this.backupPath, backup.name);
          await fs.unlink(backupPath);
          totalRecovered += backup.size;

          this.logger?.debug('Old backup deleted', {
            backup: backup.name,
            age: backup.age,
          });
        } catch (error) {
          this.logger?.warn('Failed to delete backup', {
            backup: backup.name,
            error: error.message,
          });
        }
      }

      this.logger?.info('Old backups cleaned', {
        deleted: toDelete.length,
        recoveredMB: Math.round(totalRecovered / 1024 / 1024),
      });

      return {
        deleted: toDelete.length,
        recovered: totalRecovered,
      };
    } catch (error) {
      this.logger?.error('Backup cleanup failed', { error: error.message });
    }
  }

  // Get backup statistics
  async getBackupStats() {
    try {
      const backups = await this.listBackups();
      let totalSize = 0;

      backups.forEach(backup => {
        totalSize += backup.size;
      });

      return {
        totalBackups: backups.length,
        totalSize,
        totalSizeMB: Math.round(totalSize / 1024 / 1024),
        oldestBackup: backups[backups.length - 1],
        latestBackup: backups[0],
        averageSize: backups.length > 0 ? Math.round(totalSize / backups.length) : 0,
      };
    } catch (error) {
      this.logger?.error('Failed to get backup stats', { error: error.message });
      return null;
    }
  }

  // Compress directory
  async compressDirectory(sourceDir, targetFile) {
    const gzip = zlib.createGzip();
    const source = createReadStream(sourceDir);
    const destination = createWriteStream(targetFile);

    await pipeline(source, gzip, destination);
  }

  // Decompress directory
  async decompressDirectory(sourceFile, targetDir) {
    const gunzip = zlib.createGunzip();
    const source = createReadStream(sourceFile);
    const destination = createWriteStream(targetDir);

    await pipeline(source, gunzip, destination);
  }

  // Get age in days
  getAgeInDays(date) {
    const now = new Date();
    const diffTime = Math.abs(now - date);
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  // Verify backup integrity
  async verifyBackup(backupName) {
    try {
      const backupPath = path.join(this.backupPath, backupName);

      // Check if file exists
      await fs.access(backupPath);

      // Try to read the file size
      const stats = await fs.stat(backupPath);

      if (stats.size === 0) {
        throw new BackupError('Backup file is empty', 'verification');
      }

      return {
        valid: true,
        name: backupName,
        size: stats.size,
      };
    } catch (error) {
      this.logger?.error('Backup verification failed', { 
        backup: backupName, 
        error: error.message 
      });
      throw new BackupError(error.message, 'verification');
    }
  }
}

module.exports = BackupService;
