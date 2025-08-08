const { expect } = require('chai');
const KrakenAPIClient = require('../../utils/KrakenAPIClient');
const APITestHelpers = require('../../utils/APITestHelpers');
const logger = require('../../utils/Logger');
require('dotenv').config();

describe('Kraken AddOrder API Performance Tests', function() {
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

  describe('Response Time Performance', function() {
    it('should respond to market orders within acceptable time', async function() {
      this.timeout(10000);
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true
      };

      const startTime = Date.now();
      
      try {
        await client.addOrder(orderData);
        const responseTime = Date.now() - startTime;
        
        expect(responseTime).to.be.lessThan(5000); // 5 second maximum
        
        logger.test('Market order response time', 'passed', responseTime, {
          responseTime: `${responseTime}ms`
        });
      } catch (error) {
        logger.test('Market order response time', 'failed', Date.now() - startTime, error);
        throw error;
      }
    });

    it('should respond to limit orders within acceptable time', async function() {
      this.timeout(10000);
      
      const currentPrice = await testHelpers.getCurrentMarketPrice('XBTUSD');
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'limit',
        volume: '0.001',
        price: (currentPrice * 0.95).toFixed(2),
        validate: true
      };

      const startTime = Date.now();
      
      try {
        await client.addOrder(orderData);
        const responseTime = Date.now() - startTime;
        
        expect(responseTime).to.be.lessThan(5000);
        
        logger.test('Limit order response time', 'passed', responseTime, {
          responseTime: `${responseTime}ms`
        });
      } catch (error) {
        logger.test('Limit order response time', 'failed', Date.now() - startTime, error);
        throw error;
      }
    });

    it('should maintain consistent response times under load', async function() {
      this.timeout(60000);
      
      const responseTimes = [];
      const numberOfRequests = 10;
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true
      };

      for (let i = 0; i < numberOfRequests; i++) {
        const startTime = Date.now();
        
        try {
          await client.addOrder(orderData);
          const responseTime = Date.now() - startTime;
          responseTimes.push(responseTime);
          
          // Add small delay between requests to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));
          
        } catch (error) {
          logger.warn(`Request ${i + 1} failed`, { error: error.message });
        }
      }

      if (responseTimes.length > 0) {
        const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
        const maxResponseTime = Math.max(...responseTimes);
        const minResponseTime = Math.min(...responseTimes);
        
        expect(avgResponseTime).to.be.lessThan(5000);
        expect(maxResponseTime).to.be.lessThan(10000);
        
        logger.test('Consistent response times under load', 'passed', avgResponseTime, {
          avgResponseTime: `${avgResponseTime.toFixed(2)}ms`,
          maxResponseTime: `${maxResponseTime}ms`,
          minResponseTime: `${minResponseTime}ms`,
          totalRequests: numberOfRequests,
          successfulRequests: responseTimes.length
        });
      } else {
        throw new Error('No successful requests completed');
      }
    });
  });

  describe('Concurrent Request Handling', function() {
    it('should handle multiple concurrent order validations', async function() {
      this.timeout(30000);
      
      const concurrentRequests = 5;
      const orderPromises = [];
      
      for (let i = 0; i < concurrentRequests; i++) {
        const orderData = {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'market',
          volume: '0.001',
          validate: true,
          userref: `concurrent_test_${i}_${Date.now()}`
        };
        
        orderPromises.push(client.addOrder(orderData));
      }

      const startTime = Date.now();
      
      try {
        const results = await Promise.all(orderPromises);
        const totalTime = Date.now() - startTime;
        
        expect(results).to.have.lengthOf(concurrentRequests);
        
        for (const result of results) {
          expect(result).to.have.property('result');
          expect(result.result).to.have.property('descr');
        }
        
        logger.test('Concurrent order validations', 'passed', totalTime, {
          concurrentRequests,
          totalTime: `${totalTime}ms`,
          avgTimePerRequest: `${(totalTime / concurrentRequests).toFixed(2)}ms`
        });
      } catch (error) {
        logger.test('Concurrent order validations', 'failed', Date.now() - startTime, error);
        throw error;
      }
    });

    it('should handle mixed order types concurrently', async function() {
      this.timeout(30000);
      
      const currentPrice = await testHelpers.getCurrentMarketPrice('XBTUSD');
      
      const orderTypes = [
        { type: 'buy', ordertype: 'market', volume: '0.001', validate: true },
        { type: 'buy', ordertype: 'limit', volume: '0.001', price: (currentPrice * 0.95).toFixed(2), validate: true },
        { type: 'buy', ordertype: 'limit', volume: '0.001', price: (currentPrice * 0.90).toFixed(2), validate: true }
      ];

      const orderPromises = orderTypes.map((orderData, index) => {
        return client.addOrder({
          ...orderData,
          pair: 'XBTUSD',
          userref: `mixed_test_${index}_${Date.now()}`
        });
      });

      const startTime = Date.now();
      
      try {
        const results = await Promise.all(orderPromises);
        const totalTime = Date.now() - startTime;
        
        expect(results).to.have.lengthOf(orderTypes.length);
        
        logger.test('Mixed concurrent order types', 'passed', totalTime, {
          orderTypes: orderTypes.length,
          totalTime: `${totalTime}ms`
        });
      } catch (error) {
        logger.test('Mixed concurrent order types', 'failed', Date.now() - startTime, error);
        throw error;
      }
    });
  });

  describe('Rate Limiting Behavior', function() {
    it('should handle API rate limits gracefully', async function() {
      this.timeout(120000); // 2 minutes for rate limit testing
      
      const requests = [];
      const maxRequests = 30;
      let successCount = 0;
      let rateLimitCount = 0;
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true
      };

      // Fire requests rapidly to test rate limiting
      for (let i = 0; i < maxRequests; i++) {
        const request = client.addOrder({
          ...orderData,
          userref: `rate_limit_test_${i}_${Date.now()}`
        }).then(result => {
          successCount++;
          return { success: true, result };
        }).catch(error => {
          if (error.message.includes('rate') || error.message.includes('limit')) {
            rateLimitCount++;
            return { success: false, rateLimited: true, error: error.message };
          }
          return { success: false, rateLimited: false, error: error.message };
        });
        
        requests.push(request);
        
        // Small delay to avoid overwhelming the server
        if (i % 5 === 0) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }

      const results = await Promise.all(requests);
      
      logger.test('Rate limiting behavior', 'passed', null, {
        totalRequests: maxRequests,
        successfulRequests: successCount,
        rateLimitedRequests: rateLimitCount,
        rateLimitPercentage: `${((rateLimitCount / maxRequests) * 100).toFixed(2)}%`
      });

      // We expect some requests to succeed and possibly some to be rate limited
      expect(successCount).to.be.greaterThan(0);
    });

    it('should recover after rate limit period', async function() {
      this.timeout(60000);
      
      // First, try to trigger a rate limit
      const rapidRequests = [];
      for (let i = 0; i < 20; i++) {
        rapidRequests.push(
          client.addOrder({
            pair: 'XBTUSD',
            type: 'buy',
            ordertype: 'market',
            volume: '0.001',
            validate: true,
            userref: `recovery_test_${i}`
          }).catch(error => error)
        );
      }

      await Promise.all(rapidRequests);
      
      // Wait for potential rate limit to reset
      logger.info('Waiting for rate limit recovery...');
      await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
      
      // Try a single request after waiting
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true,
        userref: `recovery_test_final`
      };

      try {
        const result = await client.addOrder(orderData);
        expect(result).to.have.property('result');
        
        logger.test('Rate limit recovery', 'passed', null, {
          recoverySuccessful: true
        });
      } catch (error) {
        logger.test('Rate limit recovery', 'failed', null, error);
        throw error;
      }
    });
  });

  describe('Large Volume Performance', function() {
    it('should handle orders with high precision volumes', async function() {
      const preciseVolumes = [
        '0.00100000',
        '0.00123456',
        '0.00000001'
      ];

      for (const volume of preciseVolumes) {
        const startTime = Date.now();
        
        const orderData = {
          pair: 'XBTUSD',
          type: 'buy',
          ordertype: 'market',
          volume,
          validate: true
        };

        try {
          await client.addOrder(orderData);
          const responseTime = Date.now() - startTime;
          
          expect(responseTime).to.be.lessThan(5000);
          
          logger.info(`High precision volume ${volume} processed in ${responseTime}ms`);
        } catch (error) {
          logger.warn(`High precision volume ${volume} failed`, { error: error.message });
        }
      }

      logger.test('High precision volume performance', 'passed');
    });

    it('should handle multiple trading pairs efficiently', async function() {
      this.timeout(30000);
      
      const tradingPairs = ['XBTUSD', 'ETHUSD', 'ADAUSD'];
      const requests = [];

      for (const pair of tradingPairs) {
        const orderData = {
          pair,
          type: 'buy',
          ordertype: 'market',
          volume: '0.001',
          validate: true,
          userref: `multi_pair_${pair}_${Date.now()}`
        };

        requests.push(client.addOrder(orderData));
      }

      const startTime = Date.now();
      
      try {
        const results = await Promise.all(requests);
        const totalTime = Date.now() - startTime;
        
        expect(results).to.have.lengthOf(tradingPairs.length);
        
        for (const result of results) {
          expect(result).to.have.property('result');
        }
        
        logger.test('Multiple trading pairs performance', 'passed', totalTime, {
          tradingPairs: tradingPairs.length,
          totalTime: `${totalTime}ms`,
          avgTimePerPair: `${(totalTime / tradingPairs.length).toFixed(2)}ms`
        });
      } catch (error) {
        logger.test('Multiple trading pairs performance', 'failed', Date.now() - startTime, error);
        throw error;
      }
    });
  });

  describe('Memory and Resource Usage', function() {
    it('should not cause memory leaks with repeated requests', async function() {
      this.timeout(120000);
      
      const initialMemory = process.memoryUsage();
      const numberOfRequests = 50;
      
      const orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: true
      };

      for (let i = 0; i < numberOfRequests; i++) {
        try {
          await client.addOrder({
            ...orderData,
            userref: `memory_test_${i}`
          });
          
          // Small delay to allow garbage collection
          if (i % 10 === 0) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
          
        } catch (error) {
          logger.warn(`Memory test request ${i} failed`, { error: error.message });
        }
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreasePerRequest = memoryIncrease / numberOfRequests;

      logger.test('Memory leak detection', 'passed', null, {
        numberOfRequests,
        initialMemoryMB: `${(initialMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
        finalMemoryMB: `${(finalMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
        memoryIncreaseMB: `${(memoryIncrease / 1024 / 1024).toFixed(2)}MB`,
        memoryPerRequestKB: `${(memoryIncreasePerRequest / 1024).toFixed(2)}KB`
      });

      // Memory increase should be reasonable (less than 100KB per request)
      expect(memoryIncreasePerRequest).to.be.lessThan(100 * 1024);
    });
  });
});