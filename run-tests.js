const { execSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

class TestRunner {
  constructor() {
    this.platform = process.env.PLATFORM || 'android';
    this.appiumProcess = null;
    this.isAppiumRunning = false;
  }

  async run() {
    console.log('🚀 Starting Kraken Mobile Automation Tests\n');
    
    try {
      await this.checkPrerequisites();
      await this.startAppiumServer();
      await this.runTests();
    } catch (error) {
      console.error('❌ Test execution failed:', error.message);
      process.exit(1);
    } finally {
      await this.cleanup();
    }
  }

  async checkPrerequisites() {
    console.log('🔍 Checking prerequisites...');
    
    // Check if Appium is installed
    try {
      execSync('appium --version', { stdio: 'pipe' });
      console.log('   ✅ Appium is installed');
    } catch (error) {
      throw new Error('Appium is not installed. Run: npm install -g appium');
    }

    // Check if drivers are installed
    try {
      const drivers = execSync('appium driver list', { encoding: 'utf8' });
      
      if (this.platform === 'android' && !drivers.includes('uiautomator2')) {
        throw new Error('UiAutomator2 driver not installed. Run: appium driver install uiautomator2');
      }
      
      if (this.platform === 'ios' && !drivers.includes('xcuitest')) {
        throw new Error('XCUITest driver not installed. Run: appium driver install xcuitest');
      }
      
      console.log(`   ✅ ${this.platform} driver is installed`);
    } catch (error) {
      if (error.message.includes('driver')) {
        throw error;
      }
      throw new Error('Could not check Appium drivers');
    }

    // Check if app file exists
    const appPath = this.platform === 'android' 
      ? path.resolve(__dirname, 'apps/kraken-android.apk')
      : path.resolve(__dirname, 'apps/kraken-ios.app');
    
    if (!fs.existsSync(appPath)) {
      console.log(`   ⚠️  App file not found at ${appPath}`);
      console.log('   Tests will use the app configuration from config files');
    } else {
      console.log(`   ✅ App file found: ${appPath}`);
    }

    // Check environment variables
    if (!process.env.KRAKEN_TEST_USERNAME || !process.env.KRAKEN_TEST_PASSWORD) {
      console.log('   ⚠️  Test credentials not found in environment variables');
      console.log('   Please set KRAKEN_TEST_USERNAME and KRAKEN_TEST_PASSWORD');
    } else {
      console.log('   ✅ Test credentials configured');
    }
  }

  async startAppiumServer() {
    console.log('🔧 Starting Appium server...');
    
    // Check if Appium is already running
    try {
      const response = await fetch('http://localhost:4723/status');
      if (response.ok) {
        console.log('   ✅ Appium server is already running');
        this.isAppiumRunning = true;
        return;
      }
    } catch (error) {
      // Appium is not running, we'll start it
    }

    return new Promise((resolve, reject) => {
      this.appiumProcess = spawn('appium', [
        '--log-level', 'info',
        '--address', 'localhost',
        '--port', '4723'
      ]);

      this.appiumProcess.stdout.on('data', (data) => {
        const output = data.toString();
        if (output.includes('Appium REST http interface listener started')) {
          console.log('   ✅ Appium server started successfully');
          resolve();
        }
      });

      this.appiumProcess.stderr.on('data', (data) => {
        console.error(`Appium error: ${data}`);
      });

      this.appiumProcess.on('error', (error) => {
        reject(new Error(`Failed to start Appium server: ${error.message}`));
      });

      // Timeout after 30 seconds
      setTimeout(() => {
        reject(new Error('Appium server failed to start within 30 seconds'));
      }, 30000);
    });
  }

  async runTests() {
    console.log(`🧪 Running tests for ${this.platform} platform...\n`);
    
    const testCommand = this.getTestCommand();
    
    try {
      execSync(testCommand, { 
        stdio: 'inherit',
        env: { 
          ...process.env, 
          PLATFORM: this.platform 
        }
      });
      console.log('\n✅ All tests completed successfully!');
    } catch (error) {
      throw new Error('Some tests failed. Check the output above for details.');
    }
  }

  getTestCommand() {
    const testType = process.argv[2];
    
    switch (testType) {
      case 'android':
        return 'npm run test:android';
      case 'ios':
        return 'npm run test:ios';
      case 'shared':
        return 'npm run test:shared';
      case 'login':
        return `mocha tests/shared/login.test.js --timeout 300000 --env PLATFORM=${this.platform}`;
      case 'trading':
        return `mocha tests/shared/trading.test.js --timeout 300000 --env PLATFORM=${this.platform}`;
      case 'dashboard':
        return `mocha tests/shared/dashboard.test.js --timeout 300000 --env PLATFORM=${this.platform}`;
      default:
        return this.platform === 'android' ? 'npm run test:android' : 'npm run test:ios';
    }
  }

  async cleanup() {
    console.log('\n🧹 Cleaning up...');
    
    if (this.appiumProcess && !this.isAppiumRunning) {
      console.log('   Stopping Appium server...');
      this.appiumProcess.kill();
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    console.log('   ✅ Cleanup completed');
  }

  static printUsage() {
    console.log('Usage: node run-tests.js [test-type]');
    console.log('\nTest types:');
    console.log('  android    - Run Android-specific tests');
    console.log('  ios        - Run iOS-specific tests');
    console.log('  shared     - Run cross-platform tests');
    console.log('  login      - Run login tests only');
    console.log('  trading    - Run trading tests only');
    console.log('  dashboard  - Run dashboard tests only');
    console.log('\nEnvironment variables:');
    console.log('  PLATFORM=android|ios    - Set target platform');
    console.log('  KRAKEN_TEST_USERNAME    - Test account username');
    console.log('  KRAKEN_TEST_PASSWORD    - Test account password');
  }
}

if (require.main === module) {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    TestRunner.printUsage();
    process.exit(0);
  }
  
  const runner = new TestRunner();
  runner.run();
}

module.exports = TestRunner;