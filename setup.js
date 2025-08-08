const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class SetupManager {
  static async setup() {
    console.log('🚀 Setting up Kraken Appium Automation Project...\n');

    try {
      this.createDirectories();
      this.setupEnvironmentFile();
      this.createGitIgnore();
      this.setupAppiumService();
      this.createReadme();
      
      console.log('✅ Setup completed successfully!\n');
      this.printNextSteps();
    } catch (error) {
      console.error('❌ Setup failed:', error.message);
      process.exit(1);
    }
  }

  static createDirectories() {
    console.log('📁 Creating additional directories...');
    
    const additionalDirs = [
      'logs',
      'reports/screenshots',
      'reports/html',
      'reports/json'
    ];

    additionalDirs.forEach(dir => {
      const fullPath = path.resolve(__dirname, dir);
      if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
        console.log(`   Created: ${dir}`);
      }
    });
  }

  static setupEnvironmentFile() {
    console.log('🔧 Setting up environment configuration...');
    
    const envPath = path.resolve(__dirname, '.env');
    const envExamplePath = path.resolve(__dirname, '.env.example');
    
    if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
      fs.copyFileSync(envExamplePath, envPath);
      console.log('   Created .env file from .env.example');
      console.log('   ⚠️  Please update .env with your actual test credentials');
    }
  }

  static createGitIgnore() {
    console.log('📝 Creating .gitignore file...');
    
    const gitignoreContent = `# Dependencies
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Environment variables
.env

# Test reports
reports/
logs/
screenshots/

# App binaries
apps/*.apk
apps/*.ipa
apps/*.app

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# IDE files
.vscode/
.idea/
*.swp
*.swo
*~

# Appium logs
appium.log
*.log

# Temporary files
tmp/
temp/
`;

    fs.writeFileSync(path.resolve(__dirname, '.gitignore'), gitignoreContent);
    console.log('   Created .gitignore file');
  }

  static setupAppiumService() {
    console.log('⚙️  Setting up Appium service configuration...');
    
    try {
      console.log('   Checking Appium installation...');
      execSync('appium --version', { stdio: 'pipe' });
      console.log('   ✅ Appium is installed');
    } catch (error) {
      console.log('   ⚠️  Appium not found. Please install it globally:');
      console.log('      npm install -g appium');
    }

    try {
      console.log('   Checking for Appium drivers...');
      const driversOutput = execSync('appium driver list', { encoding: 'utf8', stdio: 'pipe' });
      
      if (!driversOutput.includes('uiautomator2')) {
        console.log('   Installing UiAutomator2 driver for Android...');
        execSync('appium driver install uiautomator2');
      }
      
      if (!driversOutput.includes('xcuitest')) {
        console.log('   Installing XCUITest driver for iOS...');
        execSync('appium driver install xcuitest');
      }
      
      console.log('   ✅ Appium drivers configured');
    } catch (error) {
      console.log('   ⚠️  Could not configure Appium drivers automatically');
      console.log('   Please install them manually:');
      console.log('      appium driver install uiautomator2');
      console.log('      appium driver install xcuitest');
    }
  }

  static createReadme() {
    console.log('📚 Creating README.md...');
    
    const readmeContent = `# Kraken Mobile App Automation

This project contains Appium-based mobile automation tests for the Kraken cryptocurrency trading app, supporting both iOS and Android platforms.

## Project Structure

\`\`\`
kraken-mobile-automation/
├── config/                 # Configuration files for different platforms
├── pages/                  # Page Object Model files
│   ├── android/           # Android-specific pages
│   ├── ios/               # iOS-specific pages
│   └── shared/            # Shared page objects
├── tests/                 # Test files
│   ├── android/           # Android-specific tests
│   ├── ios/               # iOS-specific tests
│   └── shared/            # Cross-platform tests
├── utils/                 # Utility functions and helpers
├── apps/                  # Mobile app binaries (APK/IPA files)
├── reports/               # Test reports and screenshots
└── logs/                  # Application logs
\`\`\`

## Prerequisites

1. **Node.js** (version 14 or higher)
2. **Appium** (installed globally)
3. **Android SDK** (for Android testing)
4. **Xcode** (for iOS testing, macOS only)

## Setup

1. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

2. Install Appium globally:
   \`\`\`bash
   npm install -g appium
   \`\`\`

3. Install Appium drivers:
   \`\`\`bash
   appium driver install uiautomator2
   appium driver install xcuitest
   \`\`\`

4. Configure environment variables:
   - Copy \`.env.example\` to \`.env\`
   - Update with your test credentials and device configurations

5. Place your Kraken app files:
   - Android: Place \`kraken-android.apk\` in \`./apps/\` folder
   - iOS: Place \`kraken-ios.app\` in \`./apps/\` folder

## Running Tests

### Start Appium Server
\`\`\`bash
appium --log-level info
\`\`\`

### Run All Tests
\`\`\`bash
npm test
\`\`\`

### Run Platform-Specific Tests
\`\`\`bash
# Android tests
npm run test:android

# iOS tests
npm run test:ios

# Shared tests
npm run test:shared
\`\`\`

### Run with Specific Platform
\`\`\`bash
PLATFORM=android npm test
PLATFORM=ios npm test
\`\`\`

## Configuration

### Android Configuration
- Update \`config/android.config.js\` with your device details
- Ensure Android emulator is running or device is connected
- Verify app package name and main activity

### iOS Configuration
- Update \`config/ios.config.js\` with your device details
- Configure your Apple Developer Team ID
- Ensure iOS Simulator is available or device is connected
- Verify app bundle ID

## Test Data

The project uses environment variables for sensitive test data:
- \`KRAKEN_TEST_USERNAME\`: Test account username
- \`KRAKEN_TEST_PASSWORD\`: Test account password

## Reporting

Test reports are generated in the \`reports/\` directory:
- HTML reports: \`reports/*.html\`
- Screenshots: \`reports/screenshots/\`
- JSON reports: \`reports/*.json\`

## Troubleshooting

### Common Issues

1. **Appium server not running**: Start Appium server before running tests
2. **Device not connected**: Verify emulator/simulator is running
3. **App not found**: Check app paths in configuration files
4. **Permission issues**: Ensure proper permissions for app installation

### Logs

Check logs in the \`logs/\` directory for detailed information:
- \`app.log\`: General application logs
- \`test.log\`: Test execution logs
- \`driver.log\`: Appium driver logs
- \`error.log\`: Error logs

## Contributing

1. Follow the existing code structure and naming conventions
2. Add appropriate page objects for new features
3. Include both positive and negative test cases
4. Update documentation for any configuration changes
`;

    fs.writeFileSync(path.resolve(__dirname, 'README.md'), readmeContent);
    console.log('   Created README.md file');
  }

  static printNextSteps() {
    console.log('🎯 Next Steps:\n');
    console.log('1. Update .env file with your test credentials');
    console.log('2. Place Kraken app files in the ./apps/ directory');
    console.log('3. Configure device settings in config files');
    console.log('4. Start Appium server: appium --log-level info');
    console.log('5. Run tests: npm test');
    console.log('\n📖 See README.md for detailed instructions');
  }
}

if (require.main === module) {
  SetupManager.setup();
}

module.exports = SetupManager;