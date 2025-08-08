class DataProvider {
  static getTestCredentials() {
    return {
      valid: {
        username: process.env.KRAKEN_TEST_USERNAME || 'test_user@example.com',
        password: process.env.KRAKEN_TEST_PASSWORD || 'TestPassword123!'
      },
      invalid: [
        { username: 'invalid_user', password: 'invalid_password' },
        { username: 'test@example.com', password: 'wrongpassword' },
        { username: '', password: 'password123' },
        { username: 'test@example.com', password: '' }
      ]
    };
  }

  static getTradingTestData() {
    return {
      cryptoPairs: [
        { pair: 'BTCUSD', base: 'BTC', quote: 'USD' },
        { pair: 'ETHUSD', base: 'ETH', quote: 'USD' },
        { pair: 'ADAUSD', base: 'ADA', quote: 'USD' },
        { pair: 'XRPUSD', base: 'XRP', quote: 'USD' }
      ],
      orderTypes: ['market', 'limit'],
      orderAmounts: [0.001, 0.01, 0.1],
      limitPrices: [45000, 50000, 55000]
    };
  }

  static getTestUserData() {
    return {
      personalInfo: {
        firstName: 'Test',
        lastName: 'User',
        email: 'testuser@example.com',
        phone: '+1234567890',
        dateOfBirth: '1990-01-01'
      },
      address: {
        street: '123 Test Street',
        city: 'Test City',
        state: 'CA',
        zipCode: '12345',
        country: 'US'
      }
    };
  }

  static getTestDevices() {
    return {
      android: [
        {
          deviceName: 'Pixel 6',
          platformVersion: '13.0',
          udid: 'emulator-5554'
        },
        {
          deviceName: 'Samsung Galaxy S21',
          platformVersion: '12.0',
          udid: 'emulator-5556'
        }
      ],
      ios: [
        {
          deviceName: 'iPhone 14',
          platformVersion: '16.0',
          udid: 'simulator-iphone-14'
        },
        {
          deviceName: 'iPhone 13',
          platformVersion: '15.0',
          udid: 'simulator-iphone-13'
        }
      ]
    };
  }

  static getSearchTerms() {
    return {
      cryptocurrencies: ['bitcoin', 'ethereum', 'cardano', 'ripple', 'litecoin'],
      invalidTerms: ['xyz123', 'notacoin', ''],
      specialCharacters: ['@#$%', '!@#', '123456']
    };
  }

  static getTestEnvironments() {
    return {
      staging: {
        baseUrl: 'https://staging.kraken.com',
        apiUrl: 'https://api-staging.kraken.com'
      },
      production: {
        baseUrl: 'https://www.kraken.com',
        apiUrl: 'https://api.kraken.com'
      }
    };
  }

  static getErrorMessages() {
    return {
      login: {
        invalidCredentials: 'Invalid username or password',
        emptyUsername: 'Username is required',
        emptyPassword: 'Password is required',
        accountLocked: 'Account is locked'
      },
      trading: {
        insufficientFunds: 'Insufficient funds',
        invalidAmount: 'Invalid amount',
        marketClosed: 'Market is closed',
        orderFailed: 'Order placement failed'
      },
      network: {
        connectionError: 'Network connection error',
        timeoutError: 'Request timeout',
        serverError: 'Server error'
      }
    };
  }

  static getTestTimeout() {
    return {
      short: 5000,
      medium: 10000,
      long: 30000,
      extraLong: 60000
    };
  }
}

module.exports = DataProvider;