const fs = require('fs');
const path = require('path');

class Logger {
  constructor() {
    this.logDir = path.resolve(__dirname, '../logs');
    this.ensureLogDirExists();
  }

  ensureLogDirExists() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  getTimestamp() {
    return new Date().toISOString();
  }

  formatMessage(level, message, metadata = {}) {
    const timestamp = this.getTimestamp();
    const metaString = Object.keys(metadata).length > 0 
      ? ` | ${JSON.stringify(metadata)}` 
      : '';
    
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaString}`;
  }

  writeToFile(filename, message) {
    const logFile = path.join(this.logDir, filename);
    fs.appendFileSync(logFile, message + '\n');
  }

  log(level, message, metadata = {}) {
    const formattedMessage = this.formatMessage(level, message, metadata);
    
    console.log(formattedMessage);
    
    this.writeToFile('app.log', formattedMessage);
    
    if (level === 'error') {
      this.writeToFile('error.log', formattedMessage);
    }
  }

  info(message, metadata = {}) {
    this.log('info', message, metadata);
  }

  warn(message, metadata = {}) {
    this.log('warn', message, metadata);
  }

  error(message, metadata = {}) {
    this.log('error', message, metadata);
  }

  debug(message, metadata = {}) {
    this.log('debug', message, metadata);
  }

  test(testName, status, duration = null, error = null) {
    const metadata = {
      testName,
      status,
      ...(duration && { duration: `${duration}ms` }),
      ...(error && { error: error.message })
    };

    this.log('test', `Test ${status}: ${testName}`, metadata);
    this.writeToFile('test.log', this.formatMessage('test', `Test ${status}: ${testName}`, metadata));
  }

  step(stepName, action, result = null) {
    const metadata = {
      step: stepName,
      action,
      ...(result && { result })
    };

    this.log('step', `Step: ${stepName} - ${action}`, metadata);
  }

  driver(action, element = null, result = null) {
    const metadata = {
      action,
      ...(element && { element }),
      ...(result && { result })
    };

    this.log('driver', `Driver action: ${action}`, metadata);
    this.writeToFile('driver.log', this.formatMessage('driver', `Driver action: ${action}`, metadata));
  }

  clearLogs() {
    const logFiles = ['app.log', 'error.log', 'test.log', 'driver.log'];
    
    logFiles.forEach(file => {
      const logFile = path.join(this.logDir, file);
      if (fs.existsSync(logFile)) {
        fs.unlinkSync(logFile);
      }
    });

    this.info('Log files cleared');
  }

  getLogFiles() {
    return fs.readdirSync(this.logDir)
      .filter(file => file.endsWith('.log'))
      .map(file => path.join(this.logDir, file));
  }

  archiveLogs(archiveName = null) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const archiveDir = path.join(this.logDir, `archive_${archiveName || timestamp}`);
    
    if (!fs.existsSync(archiveDir)) {
      fs.mkdirSync(archiveDir, { recursive: true });
    }

    const logFiles = this.getLogFiles();
    logFiles.forEach(logFile => {
      const filename = path.basename(logFile);
      const archiveFile = path.join(archiveDir, filename);
      fs.copyFileSync(logFile, archiveFile);
    });

    this.info(`Logs archived to: ${archiveDir}`);
    this.clearLogs();
  }
}

const logger = new Logger();
module.exports = logger;