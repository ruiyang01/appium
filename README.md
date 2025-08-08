# Kraken Mobile App & API Automation

This comprehensive project contains automation tests for Kraken's mobile applications and REST API, including Appium-based mobile tests for iOS and Android platforms, API integration tests, and K6 performance testing for the AddOrder endpoint.

## Project Structure

```
kraken-automation/
├── config/                 # Configuration files for different platforms
├── pages/                  # Page Object Model files for mobile testing
│   ├── android/           # Android-specific pages
│   ├── ios/               # iOS-specific pages
│   └── shared/            # Shared page objects
├── tests/                 # Test files
│   ├── android/           # Android-specific tests
│   ├── ios/               # iOS-specific tests
│   ├── shared/            # Cross-platform mobile tests
│   └── api/               # API integration tests
├── performance/           # K6 performance tests
│   ├── load-test.js       # Load testing scenarios
│   ├── stress-test.js     # Stress testing scenarios
│   ├── spike-test.js      # Spike testing scenarios
│   ├── volume-test.js     # Volume testing scenarios
│   ├── kraken-auth.js     # Authentication helper
│   ├── k6-config.js       # K6 configuration
│   └── run-performance-tests.sh # Performance test runner
├── utils/                 # Utility functions and helpers
│   ├── KrakenAPIClient.js # API client wrapper
│   ├── APITestHelpers.js  # API testing utilities
│   ├── TestUtils.js       # General test utilities
│   ├── DataProvider.js    # Test data management
│   └── Logger.js          # Logging functionality
├── apps/                  # Mobile app binaries (APK/IPA files)
├── reports/               # Test reports and screenshots
├── logs/                  # Application logs
└── run-tests.js          # Main test runner
```

## Prerequisites

### For Mobile Testing
1. **Node.js** (version 14 or higher)
2. **Appium** (installed globally)
3. **Android SDK** (for Android testing)
4. **Xcode** (for iOS testing, macOS only)

### For API Testing
1. **Node.js** (version 14 or higher)
2. **Kraken API credentials** (API Key and Secret)

### For Performance Testing
1. **K6** (performance testing tool)
2. **Kraken API credentials** (for production-like testing)

## Installation & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Install Global Tools
```bash
# Install Appium globally
npm install -g appium

# Install Appium drivers
appium driver install uiautomator2  # For Android
appium driver install xcuitest     # For iOS

# Install K6 (performance testing)
# macOS:
brew install k6
# Or download from: https://k6.io/docs/getting-started/installation/
```

### 3. Configure Environment
```bash
# Copy environment template
cp .env.example .env

# Edit .env file with your credentials and device configurations
# Required for API tests:
KRAKEN_API_KEY=your_kraken_api_key
KRAKEN_API_SECRET=your_kraken_api_secret
```

### 4. Place App Files (for Mobile Testing)
- Android: Place `kraken-android.apk` in `./apps/` folder
- iOS: Place `kraken-ios.app` in `./apps/` folder

## Running Tests

### Mobile Automation Tests

#### Start Appium Server
```bash
appium --log-level info
```

#### Run Mobile Tests
```bash
# Run all mobile tests
npm test

# Run platform-specific tests
npm run test:android
npm run test:ios
npm run test:shared

# Run with specific platform environment
PLATFORM=android npm test
PLATFORM=ios npm test
```

### API Integration Tests

```bash
# Run all API tests
npm run test:api

# Run specific API test files
npx mocha tests/api/add-order.test.js
npx mocha tests/api/api-error-handling.test.js
```

### Performance Tests (K6)

#### Quick Performance Test
```bash
# Run load test only (~16 minutes)
./performance/run-performance-tests.sh load

# Run quick test suite - load + spike (~33 minutes)
./performance/run-performance-tests.sh quick
```

#### Comprehensive Performance Testing
```bash
# Run all performance tests (~130 minutes)
./performance/run-performance-tests.sh all

# Run specific test types
./performance/run-performance-tests.sh stress   # ~22 minutes
./performance/run-performance-tests.sh spike    # ~17 minutes
./performance/run-performance-tests.sh volume   # ~75 minutes
```

#### Individual K6 Tests
```bash
# Load testing
npm run perf:load

# Stress testing
npm run perf:stress

# Spike testing  
npm run perf:spike

# Volume testing
npm run perf:volume
```

## Test Coverage

### 🔨 API Integration Tests
- ✅ **Order Placement**: Market, Limit, Stop-Loss, Take-Profit orders
- ✅ **Authentication**: Valid/invalid credentials, missing API keys
- ✅ **Parameter Validation**: Required fields, data types, business rules
- ✅ **Error Handling**: API errors, network issues, rate limits
- ✅ **Edge Cases**: Special characters, extreme values, malformed data

### ⚡ Performance Tests (K6)
- ✅ **Load Testing**: Normal traffic patterns and sustained load
- ✅ **Stress Testing**: System behavior beyond normal capacity
- ✅ **Spike Testing**: Sudden traffic increases and recovery
- ✅ **Volume Testing**: High transaction volumes over extended periods

### 📱 Mobile Tests (Appium)
- ✅ **Authentication**: Login/logout functionality
- ✅ **Navigation**: Dashboard, trading, portfolio screens
- ✅ **Trading**: Order placement UI interactions
- ✅ **Platform-Specific**: Android/iOS specific behaviors

## Performance Testing Results

K6 performance tests provide detailed metrics including:

- **Response Times**: Average, P95, P99, Maximum
- **Throughput**: Requests per second, concurrent users
- **Error Rates**: Success/failure rates, error categorization
- **System Resilience**: Recovery times, stability under load
- **Resource Utilization**: Memory usage patterns

Results are saved in `reports/performance_<timestamp>/` with:
- JSON data files for detailed analysis
- HTML reports (when configured)
- Console logs for debugging
- Consolidated markdown reports

## API Client Features

The `KrakenAPIClient` provides:
- ✅ Complete HMAC-SHA512 authentication
- ✅ All order types (market, limit, stop-loss, take-profit)
- ✅ Automatic error handling and retries
- ✅ Rate limiting protection
- ✅ Request/response logging
- ✅ Validation mode support

## Configuration

### Mobile Testing Configuration
- `config/android.config.js`: Android device settings
- `config/ios.config.js`: iOS device settings  
- `config/appium.config.js`: Main Appium configuration

### Performance Testing Configuration
- `performance/k6-config.js`: K6 test scenarios and thresholds
- Environment variables for API endpoints and credentials

## Reporting

### Test Reports
- **Mocha/Mochawesome**: HTML reports for API and mobile tests
- **K6 Reports**: JSON, CSV, and custom HTML reports
- **Screenshots**: Captured on mobile test failures
- **Logs**: Detailed execution logs for debugging

### Performance Metrics
- **Response Time Analysis**: P50, P95, P99 percentiles
- **Throughput Measurements**: RPS, concurrent user capacity
- **Error Analysis**: Categorized error types and frequencies
- **System Behavior**: Load patterns, recovery times, stability

## Best Practices

### API Testing
- Use validation mode (`validate: true`) for most tests
- Implement proper test data cleanup
- Handle rate limiting gracefully
- Test various order parameters and edge cases

### Performance Testing
- Start with smoke tests before running full performance suites
- Monitor system resources during tests
- Use appropriate test data volumes
- Respect API rate limits and terms of service

### Mobile Testing
- Use Page Object Model for maintainable tests
- Implement proper wait strategies
- Handle platform-specific differences
- Capture screenshots for debugging

## Troubleshooting

### Common Issues

1. **API Authentication Errors**
   - Verify API key and secret in `.env` file
   - Check API permissions and rate limits

2. **Mobile Test Failures**
   - Ensure Appium server is running
   - Verify device/emulator connectivity
   - Check app installation and configuration

3. **Performance Test Issues**
   - Verify K6 installation and version
   - Check network connectivity and API endpoints
   - Monitor system resources during tests

4. **Environment Setup**
   - Verify Node.js version compatibility
   - Check all required dependencies are installed
   - Ensure proper file permissions for scripts

## Contributing

1. Follow existing code structure and naming conventions
2. Add appropriate tests for new features
3. Update documentation for configuration changes
4. Include both positive and negative test cases
5. Ensure performance tests respect API terms of service

---

**Note**: This project is designed for testing and educational purposes. Ensure proper API credentials and rate limiting when running against production endpoints.