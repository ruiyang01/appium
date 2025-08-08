const { expect } = require('chai');
const KrakenAPIClient = require('../../utils/KrakenAPIClient');
const logger = require('../../utils/Logger');
require('dotenv').config();

describe('Kraken AddOrder API Integration Tests', function() {
  let client;
  let validTradingPairs = [];
  let accountBalance = {};
  let testOrderIds = [];

  before(async function() {
    this.timeout(30000);
    
    client = new KrakenAPIClient();
    
    if (!process.env.KRAKEN_API_KEY || !process.env.KRAKEN_API_SECRET) {
      this.skip('API credentials not configured. Set KRAKEN_API_KEY and KRAKEN_API_SECRET environment variables.');
    }

    try {
      // Get system status to verify API connectivity
      const systemStatus = await client.getSystemStatus();
      logger.info('System status check', { status: systemStatus.result.status });
      
      // Get tradable asset pairs for testing
      const assetPairs = await client.getTradableAssetPairs();
      validTradingPairs = Object.keys(assetPairs.result).slice(0, 5);
      logger.info('Retrieved trading pairs', { count: validTradingPairs.length });

      // Get account balance for validation
      accountBalance = await client.getAccountBalance();
      logger.info('Retrieved account balance', { currencies: Object.keys(accountBalance.result).length });
      
    } catch (error) {
      logger.error('Setup failed', { error: error.message });
      this.skip(`API setup failed: ${error.message}`);
    }
  });

  afterEach(async function() {
    // Cancel any test orders that were created
    for (const orderId of testOrderIds) {
      try {
        await client.cancelOrder(orderId);
        logger.info('Cancelled test order', { orderId });
      } catch (error) {
        logger.warn('Failed to cancel test order', { orderId, error: error.message });
      }
    }
    testOrderIds = [];
  });

  describe('Market Orders', function() {
    it('should place a valid market buy order', async function() {
      this.timeout(30000);
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        const result = await client.addOrder(orderData);
        
        expect(result).to.have.property('result');
        expect(result.result).to.have.property('txid');
        expect(result.result.txid).to.be.an('array');
        expect(result.result.txid.length).to.be.greaterThan(0);

        testOrderIds.push(...result.result.txid);
        
        logger.test('Market buy order placed successfully', 'passed', null, {
          orderIds: result.result.txid,
          orderData
        });
      } catch (error) {
        logger.test('Market buy order placement', 'failed', null, error);
        throw error;
      }
    });

    it('should place a valid market sell order', async function() {
      this.timeout(30000);
      
      // Check if we have enough balance for a sell order
      const btcBalance = parseFloat(accountBalance.result.XXBT || '0');
      if (btcBalance < 0.001) {
        this.skip('Insufficient BTC balance for sell order test');
      }

      const orderData = {
        pair: 'XBTUSD',
        type: 'sell',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        const result = await client.addOrder(orderData);
        
        expect(result).to.have.property('result');
        expect(result.result).to.have.property('txid');
        expect(result.result.txid).to.be.an('array');

        testOrderIds.push(...result.result.txid);
        
        logger.test('Market sell order placed successfully', 'passed');
      } catch (error) {
        logger.test('Market sell order placement', 'failed', null, error);
        throw error;
      }
    });
  });

  describe('Limit Orders', function() {
    it('should place a valid limit buy order', async function() {
      this.timeout(30000);
      
      // Get current price to set limit below market
      const ticker = await client.getTicker(['XBTUSD']);
      const currentPrice = parseFloat(ticker.result.XXBTZUSD.c[0]);
      const limitPrice = (currentPrice * 0.95).toFixed(2); // 5% below current price

      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'limit',
        volume: '0.001',
        price: limitPrice
      };

      try {
        const result = await client.addOrder(orderData);
        
        expect(result).to.have.property('result');
        expect(result.result).to.have.property('txid');
        expect(result.result.txid).to.be.an('array');

        testOrderIds.push(...result.result.txid);
        
        logger.test('Limit buy order placed successfully', 'passed', null, {
          limitPrice,
          currentPrice
        });
      } catch (error) {
        logger.test('Limit buy order placement', 'failed', null, error);
        throw error;
      }
    });

    it('should place a valid limit sell order', async function() {
      this.timeout(30000);
      
      const btcBalance = parseFloat(accountBalance.result.XXBT || '0');
      if (btcBalance < 0.001) {
        this.skip('Insufficient BTC balance for limit sell order test');
      }

      const ticker = await client.getTicker(['XBTUSD']);
      const currentPrice = parseFloat(ticker.result.XXBTZUSD.c[0]);
      const limitPrice = (currentPrice * 1.05).toFixed(2); // 5% above current price

      const orderData = {
        pair: 'XBTUSD',
        type: 'sell',
        ordertype: 'limit',
        volume: '0.001',
        price: limitPrice
      };

      try {
        const result = await client.addOrder(orderData);
        
        expect(result).to.have.property('result');
        expect(result.result).to.have.property('txid');

        testOrderIds.push(...result.result.txid);
        
        logger.test('Limit sell order placed successfully', 'passed');
      } catch (error) {
        logger.test('Limit sell order placement', 'failed', null, error);
        throw error;
      }
    });

    it('should require price parameter for limit orders', async function() {
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'limit',
        volume: '0.001'
        // Missing price parameter
      };

      try {
        await client.addOrder(orderData);
        throw new Error('Should have thrown error for missing price');
      } catch (error) {
        expect(error.message).to.include('price');
        logger.test('Limit order price validation', 'passed');
      }
    });
  });

  describe('Order Validation', function() {
    it('should reject order with missing required fields', async function() {
      const invalidOrders = [
        { type: 'buy', ordertype: 'market', volume: '0.001' }, // Missing pair
        { pair: 'XBTUSD', ordertype: 'market', volume: '0.001' }, // Missing type
        { pair: 'XBTUSD', type: 'buy', volume: '0.001' }, // Missing ordertype
        { pair: 'XBTUSD', type: 'buy', ordertype: 'market' } // Missing volume
      ];

      for (const orderData of invalidOrders) {
        try {
          await client.addOrder(orderData);
          throw new Error(`Should have rejected invalid order: ${JSON.stringify(orderData)}`);
        } catch (error) {
          expect(error.message).to.include('Missing required field');
        }
      }

      logger.test('Required field validation', 'passed');
    });

    it('should reject order with invalid pair', async function() {
      const orderData = {
        pair: 'INVALID_PAIR',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        await client.addOrder(orderData);
        throw new Error('Should have rejected invalid pair');
      } catch (error) {
        expect(error.message).to.include('Unknown asset pair');
        logger.test('Invalid pair validation', 'passed');
      }
    });

    it('should reject order with invalid order type', async function() {
      const orderData = {
        pair: 'XBTUSD',
        type: 'invalid_type',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        await client.addOrder(orderData);
        throw new Error('Should have rejected invalid order type');
      } catch (error) {
        expect(error.message).to.include('Order type must be "buy" or "sell"');
        logger.test('Invalid order type validation', 'passed');
      }
    });

    it('should reject order with invalid volume', async function() {
      const invalidVolumes = ['0', '-1', 'invalid', ''];

      for (const volume of invalidVolumes) {
        const orderData = {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'market',
          volume
        };

        try {
          await client.addOrder(orderData);
          throw new Error(`Should have rejected invalid volume: ${volume}`);
        } catch (error) {
          expect(error.message).to.include('Volume must be a positive number');
        }
      }

      logger.test('Invalid volume validation', 'passed');
    });

    it('should reject order with insufficient funds', async function() {
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '1000' // Very large volume to trigger insufficient funds
      };

      try {
        await client.addOrder(orderData);
        throw new Error('Should have rejected order due to insufficient funds');
      } catch (error) {
        expect(error.message).to.include('Insufficient funds');
        logger.test('Insufficient funds validation', 'passed');
      }
    });
  });

  describe('Order Types and Parameters', function() {
    it('should support stop-loss orders', async function() {
      this.timeout(30000);
      
      const btcBalance = parseFloat(accountBalance.result.XXBT || '0');
      if (btcBalance < 0.001) {
        this.skip('Insufficient BTC balance for stop-loss order test');
      }

      const ticker = await client.getTicker(['XBTUSD']);
      const currentPrice = parseFloat(ticker.result.XXBTZUSD.c[0]);
      const stopPrice = (currentPrice * 0.9).toFixed(2); // 10% below current price

      const orderData = {
        pair: 'XBTUSD',
        type: 'sell',
        ordertype: 'stop-loss',
        volume: '0.001',
        price: stopPrice
      };

      try {
        const result = await client.addOrder(orderData);
        
        expect(result).to.have.property('result');
        expect(result.result).to.have.property('txid');

        testOrderIds.push(...result.result.txid);
        
        logger.test('Stop-loss order placed successfully', 'passed');
      } catch (error) {
        logger.test('Stop-loss order placement', 'failed', null, error);
        throw error;
      }
    });

    it('should support take-profit orders', async function() {
      this.timeout(30000);
      
      const btcBalance = parseFloat(accountBalance.result.XXBT || '0');
      if (btcBalance < 0.001) {
        this.skip('Insufficient BTC balance for take-profit order test');
      }

      const ticker = await client.getTicker(['XBTUSD']);
      const currentPrice = parseFloat(ticker.result.XXBTZUSD.c[0]);
      const takeProfitPrice = (currentPrice * 1.1).toFixed(2); // 10% above current price

      const orderData = {
        pair: 'XBTUSD',
        type: 'sell',
        ordertype: 'take-profit',
        volume: '0.001',
        price: takeProfitPrice
      };

      try {
        const result = await client.addOrder(orderData);
        
        expect(result).to.have.property('result');
        expect(result.result).to.have.property('txid');

        testOrderIds.push(...result.result.txid);
        
        logger.test('Take-profit order placed successfully', 'passed');
      } catch (error) {
        logger.test('Take-profit order placement', 'failed', null, error);
        throw error;
      }
    });

    it('should support order flags and parameters', async function() {
      this.timeout(30000);
      
      const ticker = await client.getTicker(['XBTUSD']);
      const currentPrice = parseFloat(ticker.result.XXBTZUSD.c[0]);
      const limitPrice = (currentPrice * 0.95).toFixed(2);

      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'limit',
        volume: '0.001',
        price: limitPrice,
        oflags: 'post', // Post-only flag
        userref: '12345', // User reference
        validate: false // Actually place the order
      };

      try {
        const result = await client.addOrder(orderData);
        
        expect(result).to.have.property('result');
        expect(result.result).to.have.property('txid');

        testOrderIds.push(...result.result.txid);
        
        logger.test('Order with flags placed successfully', 'passed');
      } catch (error) {
        logger.test('Order with flags placement', 'failed', null, error);
        throw error;
      }
    });
  });

  describe('Order Validation Mode', function() {
    it('should validate order without placing it', async function() {
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true // Only validate, don't place
      };

      try {
        const result = await client.addOrder(orderData);
        
        expect(result).to.have.property('result');
        expect(result.result).to.have.property('descr');
        // In validation mode, no txid should be returned
        expect(result.result).to.not.have.property('txid');
        
        logger.test('Order validation mode', 'passed');
      } catch (error) {
        logger.test('Order validation mode', 'failed', null, error);
        throw error;
      }
    });
  });

  describe('Error Handling', function() {
    it('should handle API errors gracefully', async function() {
      // Test with invalid API credentials
      const invalidClient = new KrakenAPIClient('invalid_key', 'invalid_secret');
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        await invalidClient.addOrder(orderData);
        throw new Error('Should have failed with invalid credentials');
      } catch (error) {
        expect(error.message).to.include('API');
        logger.test('Invalid credentials error handling', 'passed');
      }
    });

    it('should handle network timeouts', async function() {
      this.timeout(5000);
      
      // Create client with very short timeout
      const timeoutClient = new KrakenAPIClient();
      timeoutClient.client.defaults.timeout = 1; // 1ms timeout

      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        await timeoutClient.addOrder(orderData);
        throw new Error('Should have timed out');
      } catch (error) {
        expect(error.message).to.include('timeout');
        logger.test('Network timeout handling', 'passed');
      }
    });
  });

  describe('Response Format Validation', function() {
    it('should return properly formatted successful response', async function() {
      this.timeout(30000);
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        const result = await client.addOrder(orderData);
        
        // Validate response structure
        expect(result).to.be.an('object');
        expect(result).to.have.property('error');
        expect(result).to.have.property('result');
        expect(result.error).to.be.an('array');
        expect(result.error).to.be.empty;
        expect(result.result).to.be.an('object');
        expect(result.result).to.have.property('descr');
        expect(result.result).to.have.property('txid');
        expect(result.result.txid).to.be.an('array');
        expect(result.result.descr).to.have.property('order');

        testOrderIds.push(...result.result.txid);
        
        logger.test('Response format validation', 'passed');
      } catch (error) {
        logger.test('Response format validation', 'failed', null, error);
        throw error;
      }
    });
  });
});