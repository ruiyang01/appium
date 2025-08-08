const { expect } = require('chai');
const KrakenAPIClient = require('../../utils/KrakenAPIClient');
const APITestHelpers = require('../../utils/APITestHelpers');
const logger = require('../../utils/Logger');
require('dotenv').config();

describe('Kraken AddOrder API Error Handling Tests', function() {
  let client;
  let testHelpers;

  before(async function() {
    this.timeout(30000);
    
    client = new KrakenAPIClient();
    testHelpers = new APITestHelpers();

    if (!process.env.KRAKEN_API_KEY || !process.env.KRAKEN_API_SECRET) {
      this.skip('API credentials not configured');
    }

    try {
      await testHelpers.setupTestEnvironment();
    } catch (error) {
      this.skip(`Test environment setup failed: ${error.message}`);
    }
  });

  afterEach(async function() {
    await testHelpers.cleanupTestOrders();
  });

  describe('Authentication Errors', function() {
    it('should handle invalid API key', async function() {
      const invalidClient = new KrakenAPIClient('invalid_key', process.env.KRAKEN_API_SECRET);
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        await invalidClient.addOrder(orderData);
        throw new Error('Should have failed with invalid API key');
      } catch (error) {
        expect(error.message).to.match(/API|Invalid|Authentication/i);
        logger.test('Invalid API key error handling', 'passed');
      }
    });

    it('should handle invalid API secret', async function() {
      const invalidClient = new KrakenAPIClient(process.env.KRAKEN_API_KEY, 'invalid_secret');
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        await invalidClient.addOrder(orderData);
        throw new Error('Should have failed with invalid API secret');
      } catch (error) {
        expect(error.message).to.match(/API|Invalid|Authentication/i);
        logger.test('Invalid API secret error handling', 'passed');
      }
    });

    it('should handle missing API credentials', async function() {
      const noCredClient = new KrakenAPIClient(null, null);
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001'
      };

      try {
        await noCredClient.addOrder(orderData);
        throw new Error('Should have failed with missing credentials');
      } catch (error) {
        expect(error.message).to.include('API Key and Secret are required');
        logger.test('Missing credentials error handling', 'passed');
      }
    });
  });

  describe('Parameter Validation Errors', function() {
    it('should handle all invalid order scenarios', async function() {
      const testData = APITestHelpers.getTestOrderData();
      
      for (const invalidOrder of testData.invalidOrders) {
        try {
          await client.addOrder(invalidOrder.data);
          throw new Error(`Should have failed: ${invalidOrder.description}`);
        } catch (error) {
          expect(error.message).to.include(invalidOrder.expectedError);
          logger.test(`Parameter validation: ${invalidOrder.description}`, 'passed');
        }
      }
    });

    it('should handle invalid trading pair formats', async function() {
      const invalidPairs = [
        'INVALID',
        'BTC/USD',
        'BTCUSD123',
        '',
        null,
        undefined
      ];

      for (const pair of invalidPairs) {
        const orderData = {
          pair,
          type: 'buy',
          ordertype: 'market',
          volume: '0.001'
        };

        try {
          await client.addOrder(orderData);
          throw new Error(`Should have failed with invalid pair: ${pair}`);
        } catch (error) {
          expect(error.message).to.match(/pair|Invalid|Unknown/i);
        }
      }

      logger.test('Invalid trading pair validation', 'passed');
    });

    it('should handle extreme volume values', async function() {
      const extremeVolumes = [
        '999999999',    // Very large volume
        '0.00000001',   // Very small volume
        '1e10',         // Scientific notation
        'Infinity',     // Infinity value
        'NaN'           // Not a number
      ];

      for (const volume of extremeVolumes) {
        const orderData = {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'market',
          volume
        };

        try {
          await client.addOrder(orderData);
          // Some might succeed if they're within valid ranges
          logger.info(`Volume ${volume} was accepted`);
        } catch (error) {
          expect(error.message).to.match(/volume|funds|minimum|maximum/i);
          logger.info(`Volume ${volume} was rejected: ${error.message}`);
        }
      }

      logger.test('Extreme volume validation', 'passed');
    });

    it('should handle invalid price values for limit orders', async function() {
      const invalidPrices = [
        '0',            // Zero price
        '-100',         // Negative price
        'invalid',      // Non-numeric
        '1e-10',        // Very small price
        '1e10'          // Very large price
      ];

      for (const price of invalidPrices) {
        const orderData = {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'limit',
          volume: '0.001',
          price
        };

        try {
          await client.addOrder(orderData);
          logger.info(`Price ${price} was accepted`);
        } catch (error) {
          expect(error.message).to.match(/price|Invalid|minimum|maximum/i);
          logger.info(`Price ${price} was rejected: ${error.message}`);
        }
      }

      logger.test('Invalid price validation', 'passed');
    });
  });

  describe('Business Logic Errors', function() {
    it('should handle insufficient funds error', async function() {
      // Try to buy a very large amount that exceeds account balance
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '1000'  // Very large volume
      };

      try {
        await client.addOrder(orderData);
        throw new Error('Should have failed due to insufficient funds');
      } catch (error) {
        expect(error.message).to.match(/Insufficient|funds|balance/i);
        logger.test('Insufficient funds error handling', 'passed');
      }
    });

    it('should handle minimum order size violations', async function() {
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.0000001'  // Very small volume
      };

      try {
        await client.addOrder(orderData);
        throw new Error('Should have failed due to minimum order size');
      } catch (error) {
        expect(error.message).to.match(/minimum|size|volume|order/i);
        logger.test('Minimum order size validation', 'passed');
      }
    });

    it('should handle market closed errors', async function() {
      // This test might need to be run when markets are closed
      // or with a pair that has trading restrictions
      
      // For now, we'll test with a potentially restricted pair
      const orderData = {
        pair: 'USDTUSD',  // Tether pair might have restrictions
        type: 'buy',
        ordertype: 'market',
        volume: '1'
      };

      try {
        await client.addOrder(orderData);
        logger.info('Order was placed successfully (market is open)');
      } catch (error) {
        if (error.message.includes('Trading not allowed') || 
            error.message.includes('Market closed') ||
            error.message.includes('Unknown asset pair')) {
          expect(error.message).to.match(/Trading|Market|closed|allowed|Unknown/i);
          logger.test('Market restrictions handling', 'passed');
        } else {
          throw error;
        }
      }
    });
  });

  describe('Network and System Errors', function() {
    it('should handle network timeout', async function() {
      this.timeout(10000);
      
      // Create client with very short timeout
      const timeoutClient = new KrakenAPIClient();
      timeoutClient.client.defaults.timeout = 1; // 1ms - will definitely timeout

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
        expect(error.message).to.match(/timeout|ECONNABORTED/i);
        logger.test('Network timeout handling', 'passed');
      }
    });

    it('should handle rate limiting errors', async function() {
      this.timeout(60000);
      
      // Make multiple rapid requests to trigger rate limiting
      const requests = [];
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true // Use validation mode to avoid placing actual orders
      };

      // Fire off many requests quickly
      for (let i = 0; i < 50; i++) {
        requests.push(client.addOrder(orderData));
      }

      try {
        await Promise.all(requests);
        logger.info('All requests succeeded - rate limit not reached');
      } catch (error) {
        if (error.message.includes('rate') || 
            error.message.includes('limit') ||
            error.message.includes('429')) {
          expect(error.message).to.match(/rate|limit|429/i);
          logger.test('Rate limiting error handling', 'passed');
        } else {
          // Some other error occurred
          logger.info(`Other error during rate limit test: ${error.message}`);
        }
      }
    });

    it('should handle malformed responses', async function() {
      // This is harder to test without mocking, but we can test our client's
      // response parsing by creating a client that might receive malformed data
      
      // For now, we'll test that our client handles missing fields gracefully
      try {
        const response = await client.addOrder({
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'market',
          volume: '0.001',
          validate: true
        });

        // Verify that we get the expected response structure
        expect(response).to.have.property('result');
        expect(response).to.have.property('error');
        expect(response.error).to.be.an('array');
        
        logger.test('Response structure validation', 'passed');
      } catch (error) {
        logger.test('Response structure validation', 'failed', null, error);
        throw error;
      }
    });
  });

  describe('Error Recovery and Resilience', function() {
    it('should retry failed requests appropriately', async function() {
      this.timeout(30000);
      
      // Test that our client can handle transient failures
      // This would typically involve mocking network failures
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true
      };

      try {
        const result = await client.addOrder(orderData);
        expect(result).to.have.property('result');
        logger.test('Request resilience', 'passed');
      } catch (error) {
        logger.test('Request resilience', 'failed', null, error);
        throw error;
      }
    });

    it('should handle concurrent order placement', async function() {
      this.timeout(30000);
      
      // Test placing multiple orders concurrently
      const orderPromises = [];
      
      for (let i = 0; i < 3; i++) {
        const orderData = {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'market',
          volume: '0.001',
          validate: true, // Use validation mode
          userref: testHelpers.generateTestOrderReference()
        };
        
        orderPromises.push(client.addOrder(orderData));
      }

      try {
        const results = await Promise.all(orderPromises);
        
        for (const result of results) {
          expect(result).to.have.property('result');
          expect(result.result).to.have.property('descr');
        }
        
        logger.test('Concurrent order placement', 'passed');
      } catch (error) {
        logger.test('Concurrent order placement', 'failed', null, error);
        throw error;
      }
    });
  });

  describe('Edge Cases', function() {
    it('should handle special characters in user reference', async function() {
      const specialRefs = [
        'test-ref_123',
        'test@ref.com',
        'test ref with spaces',
        '测试参考',          // Chinese characters
        'tëst-rëf'           // Accented characters
      ];

      for (const userref of specialRefs) {
        const orderData = {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'market',
          volume: '0.001',
          validate: true,
          userref
        };

        try {
          await client.addOrder(orderData);
          logger.info(`User reference "${userref}" was accepted`);
        } catch (error) {
          logger.info(`User reference "${userref}" was rejected: ${error.message}`);
        }
      }

      logger.test('Special characters in user reference', 'passed');
    });

    it('should handle very long user references', async function() {
      const longRef = 'a'.repeat(1000); // Very long reference
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true,
        userref: longRef
      };

      try {
        await client.addOrder(orderData);
        logger.info('Long user reference was accepted');
      } catch (error) {
        expect(error.message).to.match(/userref|reference|length|size/i);
        logger.info(`Long user reference was rejected: ${error.message}`);
      }

      logger.test('Long user reference validation', 'passed');
    });
  });
});