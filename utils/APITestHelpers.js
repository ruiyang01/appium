const KrakenAPIClient = require('./KrakenAPIClient');
const logger = require('./Logger');

class APITestHelpers {
  constructor() {
    this.client = new KrakenAPIClient();
    this.testOrderIds = [];
  }

  static getTestOrderData() {
    return {
      marketOrders: {
        buyBTC: {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'market',
          volume: '0.001'
        },
        sellBTC: {
          pair: 'XBTUSD',
          type: 'sell',
          ordertype: 'market',
          volume: '0.001'
        },
        buyETH: {
          pair: 'ETHUSD',
          type: 'buy',
          ordertype: 'market',
          volume: '0.01'
        }
      },
      limitOrders: {
        buyBTCLimit: {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'limit',
          volume: '0.001',
          // Price will be set dynamically based on current market price
        },
        sellBTCLimit: {
          pair: 'XBTUSD',
          type: 'sell',
          ordertype: 'limit',
          volume: '0.001',
          // Price will be set dynamically based on current market price
        }
      },
      stopOrders: {
        stopLoss: {
          pair: 'XBTUSD',
          type: 'sell',
          ordertype: 'stop-loss',
          volume: '0.001',
          // Price will be set dynamically
        },
        takeProfit: {
          pair: 'XBTUSD',
          type: 'sell',
          ordertype: 'take-profit',
          volume: '0.001',
          // Price will be set dynamically
        }
      },
      invalidOrders: [
        {
          description: 'Missing pair',
          data: { type: 'buy', ordertype: 'market', volume: '0.001' },
          expectedError: 'Missing required field: pair'
        },
        {
          description: 'Missing type',
          data: { pair: 'XBTUSD', ordertype: 'market', volume: '0.001' },
          expectedError: 'Missing required field: type'
        },
        {
          description: 'Missing ordertype',
          data: { pair: 'XBTUSD', type: 'buy', volume: '0.001' },
          expectedError: 'Missing required field: ordertype'
        },
        {
          description: 'Missing volume',
          data: { pair: 'XBTUSD', type: 'buy', ordertype: 'market' },
          expectedError: 'Missing required field: volume'
        },
        {
          description: 'Invalid order type',
          data: { pair: 'XBTUSD', type: 'invalid', ordertype: 'market', volume: '0.001' },
          expectedError: 'Order type must be "buy" or "sell"'
        },
        {
          description: 'Invalid ordertype',
          data: { pair: 'XBTUSD', type: 'buy', ordertype: 'invalid', volume: '0.001' },
          expectedError: 'Invalid ordertype'
        },
        {
          description: 'Invalid volume - zero',
          data: { pair: 'XBTUSD', type: 'buy', ordertype: 'market', volume: '0' },
          expectedError: 'Volume must be a positive number'
        },
        {
          description: 'Invalid volume - negative',
          data: { pair: 'XBTUSD', type: 'buy', ordertype: 'market', volume: '-1' },
          expectedError: 'Volume must be a positive number'
        },
        {
          description: 'Invalid volume - non-numeric',
          data: { pair: 'XBTUSD', type: 'buy', ordertype: 'market', volume: 'invalid' },
          expectedError: 'Volume must be a positive number'
        }
      ]
    };
  }

  static getTestTradingPairs() {
    return [
      'XBTUSD',   // Bitcoin/USD
      'ETHUSD',   // Ethereum/USD
      'ADAUSD',   // Cardano/USD
      'DOTUSD',   // Polkadot/USD
      'LINKUSD',  // Chainlink/USD
      'XRPUSD',   // Ripple/USD
      'LTCUSD',   // Litecoin/USD
      'BCHUSD',   // Bitcoin Cash/USD
      'XLMUSD',   // Stellar/USD
      'TRXUSD'    // Tron/USD
    ];
  }

  async setupTestEnvironment() {
    try {
      logger.info('Setting up API test environment');

      // Verify API credentials
      if (!process.env.KRAKEN_API_KEY || !process.env.KRAKEN_API_SECRET) {
        throw new Error('API credentials not configured');
      }

      // Check system status
      const systemStatus = await this.client.getSystemStatus();
      if (systemStatus.result.status !== 'online') {
        throw new Error(`Kraken system status: ${systemStatus.result.status}`);
      }

      // Get account balance
      const balance = await this.client.getAccountBalance();
      logger.info('Account balance retrieved', { 
        currencies: Object.keys(balance.result).length 
      });

      // Get available trading pairs
      const assetPairs = await this.client.getTradableAssetPairs();
      const availablePairs = Object.keys(assetPairs.result);
      logger.info('Available trading pairs', { count: availablePairs.length });

      return {
        systemStatus: systemStatus.result,
        balance: balance.result,
        availablePairs
      };

    } catch (error) {
      logger.error('Failed to setup test environment', { error: error.message });
      throw error;
    }
  }

  async getCurrentMarketPrice(pair) {
    try {
      const ticker = await this.client.getTicker([pair]);
      const pairData = ticker.result[Object.keys(ticker.result)[0]];
      return parseFloat(pairData.c[0]); // Current price
    } catch (error) {
      logger.error('Failed to get market price', { pair, error: error.message });
      throw error;
    }
  }

  async prepareLimitOrderWithPrice(orderData, priceMultiplier = 0.95) {
    const currentPrice = await this.getCurrentMarketPrice(orderData.pair);
    const limitPrice = (currentPrice * priceMultiplier).toFixed(2);
    
    return {
      ...orderData,
      price: limitPrice
    };
  }

  async prepareStopOrderWithPrice(orderData, priceMultiplier = 0.9) {
    const currentPrice = await this.getCurrentMarketPrice(orderData.pair);
    const stopPrice = (currentPrice * priceMultiplier).toFixed(2);
    
    return {
      ...orderData,
      price: stopPrice
    };
  }

  async checkSufficientBalance(pair, volume, orderType) {
    try {
      const balance = await this.client.getAccountBalance();
      const assetPairs = await this.client.getTradableAssetPairs([pair]);
      const pairInfo = assetPairs.result[pair];
      
      if (orderType === 'buy') {
        // For buy orders, check quote currency balance
        const quoteCurrency = pairInfo.quote;
        const currentPrice = await this.getCurrentMarketPrice(pair);
        const requiredAmount = parseFloat(volume) * currentPrice;
        const availableBalance = parseFloat(balance.result[quoteCurrency] || '0');
        
        return availableBalance >= requiredAmount;
      } else {
        // For sell orders, check base currency balance
        const baseCurrency = pairInfo.base;
        const availableBalance = parseFloat(balance.result[baseCurrency] || '0');
        
        return availableBalance >= parseFloat(volume);
      }
    } catch (error) {
      logger.warn('Could not check balance', { error: error.message });
      return false;
    }
  }

  trackTestOrder(orderId) {
    if (Array.isArray(orderId)) {
      this.testOrderIds.push(...orderId);
    } else {
      this.testOrderIds.push(orderId);
    }
  }

  async cleanupTestOrders() {
    logger.info('Cleaning up test orders', { count: this.testOrderIds.length });
    
    const cleanupResults = {
      success: 0,
      failed: 0,
      errors: []
    };

    for (const orderId of this.testOrderIds) {
      try {
        await this.client.cancelOrder(orderId);
        cleanupResults.success++;
        logger.debug('Cancelled test order', { orderId });
      } catch (error) {
        cleanupResults.failed++;
        cleanupResults.errors.push({ orderId, error: error.message });
        logger.warn('Failed to cancel test order', { orderId, error: error.message });
      }
    }

    this.testOrderIds = [];
    logger.info('Test order cleanup completed', cleanupResults);
    
    return cleanupResults;
  }

  async waitForOrderStatus(orderId, expectedStatus, timeout = 30000, interval = 1000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        const orderInfo = await this.client.getOrderStatus(orderId);
        const order = orderInfo.result[orderId];
        
        if (order && order.status === expectedStatus) {
          return order;
        }
      } catch (error) {
        logger.warn('Error checking order status', { orderId, error: error.message });
      }
      
      await new Promise(resolve => setTimeout(resolve, interval));
    }
    
    throw new Error(`Order ${orderId} did not reach status ${expectedStatus} within ${timeout}ms`);
  }

  generateTestOrderReference() {
    return `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async validateOrderPlacement(orderData, response) {
    const validationResults = {
      valid: true,
      errors: []
    };

    try {
      // Check response structure
      if (!response.result || !response.result.txid) {
        validationResults.valid = false;
        validationResults.errors.push('Missing transaction ID in response');
      }

      // Check if order was actually created
      if (response.result.txid && response.result.txid.length > 0) {
        const orderId = response.result.txid[0];
        const orderInfo = await this.client.getOrderStatus(orderId);
        
        if (!orderInfo.result || !orderInfo.result[orderId]) {
          validationResults.valid = false;
          validationResults.errors.push('Order not found after placement');
        }
      }

      // Validate order description
      if (response.result.descr) {
        const description = response.result.descr.order;
        const expectedType = orderData.type;
        const expectedPair = orderData.pair;
        
        if (!description.includes(expectedType) || !description.includes(expectedPair)) {
          validationResults.valid = false;
          validationResults.errors.push('Order description does not match expected values');
        }
      }

    } catch (error) {
      validationResults.valid = false;
      validationResults.errors.push(`Validation error: ${error.message}`);
    }

    return validationResults;
  }

  static createTestReportSummary(testResults) {
    const summary = {
      totalTests: testResults.length,
      passed: testResults.filter(r => r.status === 'passed').length,
      failed: testResults.filter(r => r.status === 'failed').length,
      skipped: testResults.filter(r => r.status === 'skipped').length,
      duration: testResults.reduce((sum, r) => sum + (r.duration || 0), 0),
      errorsByType: {},
      coverage: {
        marketOrders: false,
        limitOrders: false,
        stopOrders: false,
        validation: false,
        errorHandling: false
      }
    };

    // Categorize errors
    testResults.forEach(result => {
      if (result.status === 'failed' && result.error) {
        const errorType = this.categorizeError(result.error);
        summary.errorsByType[errorType] = (summary.errorsByType[errorType] || 0) + 1;
      }
    });

    // Check test coverage
    testResults.forEach(result => {
      if (result.testName.toLowerCase().includes('market')) {
        summary.coverage.marketOrders = true;
      }
      if (result.testName.toLowerCase().includes('limit')) {
        summary.coverage.limitOrders = true;
      }
      if (result.testName.toLowerCase().includes('stop')) {
        summary.coverage.stopOrders = true;
      }
      if (result.testName.toLowerCase().includes('validation')) {
        summary.coverage.validation = true;
      }
      if (result.testName.toLowerCase().includes('error')) {
        summary.coverage.errorHandling = true;
      }
    });

    return summary;
  }

  static categorizeError(errorMessage) {
    if (errorMessage.includes('Insufficient funds')) return 'InsufficientFunds';
    if (errorMessage.includes('Invalid')) return 'Validation';
    if (errorMessage.includes('timeout')) return 'Network';
    if (errorMessage.includes('API')) return 'Authentication';
    if (errorMessage.includes('Unknown asset pair')) return 'AssetPair';
    return 'Other';
  }
}

module.exports = APITestHelpers;