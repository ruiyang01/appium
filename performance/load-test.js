import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { KrakenAuth, getTestCredentials } from './kraken-auth.js';

// Custom metrics
const addOrderSuccessRate = new Rate('add_order_success_rate');
const addOrderDuration = new Trend('add_order_duration');
const orderValidationCounter = new Counter('order_validations');
const apiErrorRate = new Rate('api_error_rate');

// Test configuration
export let options = {
  stages: [
    { duration: '2m', target: 10 },   // Ramp up to 10 users over 2 minutes
    { duration: '5m', target: 10 },   // Stay at 10 users for 5 minutes
    { duration: '2m', target: 20 },   // Ramp up to 20 users over 2 minutes
    { duration: '5m', target: 20 },   // Stay at 20 users for 5 minutes
    { duration: '2m', target: 0 },    // Ramp down to 0 users over 2 minutes
  ],
  thresholds: {
    http_req_duration: ['p(95)<5000'], // 95% of requests must complete below 5s
    http_req_failed: ['rate<0.1'],     // Error rate must be below 10%
    add_order_success_rate: ['rate>0.9'], // Success rate must be above 90%
    add_order_duration: ['p(95)<3000'], // 95% of add_order requests below 3s
  },
};

const BASE_URL = 'https://api.kraken.com';
const credentials = getTestCredentials();
const auth = new KrakenAuth(credentials.apiKey, credentials.apiSecret);

// Test data
const testOrders = [
  {
    pair: 'XBTUSD',
    type: 'buy',
    ordertype: 'market',
    volume: '0.001',
    validate: 'true'
  },
  {
    pair: 'ETHUSD',
    type: 'buy',
    ordertype: 'market',
    volume: '0.01',
    validate: 'true'
  },
  {
    pair: 'XBTUSD',
    type: 'buy',
    ordertype: 'limit',
    volume: '0.001',
    price: '45000',
    validate: 'true'
  }
];

export default function () {
  // Select a random test order
  const orderData = testOrders[Math.floor(Math.random() * testOrders.length)];
  
  // Add user reference for tracking
  orderData.userref = `k6_load_test_${__VU}_${__ITER}_${Date.now()}`;
  
  // Test AddOrder endpoint
  testAddOrder(orderData);
  
  // Sleep between iterations (1-3 seconds)
  sleep(Math.random() * 2 + 1);
}

function testAddOrder(orderData) {
  const endpoint = '/0/private/AddOrder';
  const url = BASE_URL + endpoint;
  
  const requestData = auth.prepareRequest(endpoint, orderData);
  
  const response = http.post(url, requestData.body, {
    headers: requestData.headers,
    tags: { 
      endpoint: 'AddOrder',
      order_type: orderData.ordertype,
      pair: orderData.pair 
    }
  });

  // Record custom metrics
  addOrderDuration.add(response.timings.duration);
  orderValidationCounter.add(1);

  // Check response
  const success = check(response, {
    'status is 200': (r) => r.status === 200,
    'response has result': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.hasOwnProperty('result');
      } catch (e) {
        return false;
      }
    },
    'no API errors': (r) => {
      try {
        const body = JSON.parse(r.body);
        return !body.error || body.error.length === 0;
      } catch (e) {
        return false;
      }
    },
    'response time < 5s': (r) => r.timings.duration < 5000,
  });

  // Record success/failure rates
  addOrderSuccessRate.add(success);
  
  if (!success) {
    apiErrorRate.add(1);
    console.log(`AddOrder request failed: ${response.status} - ${response.body}`);
  } else {
    apiErrorRate.add(0);
  }

  // Additional checks for successful responses
  if (response.status === 200) {
    try {
      const body = JSON.parse(response.body);
      
      check(body, {
        'has order description': (b) => b.result && b.result.descr,
        'validation mode works': (b) => {
          // In validation mode, we shouldn't get txid
          if (orderData.validate === 'true') {
            return !b.result.txid;
          }
          return true;
        }
      });
    } catch (e) {
      console.log(`Failed to parse response body: ${e.message}`);
    }
  }
}

export function handleSummary(data) {
  const summary = {
    timestamp: new Date().toISOString(),
    test_type: 'load_test',
    duration: data.state.testRunDurationMs,
    iterations: data.metrics.iterations.values.count,
    virtual_users: data.metrics.vus_max.values.value,
    http_requests: {
      total: data.metrics.http_reqs.values.count,
      rate: data.metrics.http_reqs.values.rate,
      failed: data.metrics.http_req_failed.values.rate * 100,
      duration: {
        avg: data.metrics.http_req_duration.values.avg,
        p95: data.metrics.http_req_duration.values['p(95)'],
        p99: data.metrics.http_req_duration.values['p(99)']
      }
    },
    add_order_metrics: {
      success_rate: (data.metrics.add_order_success_rate?.values.rate || 0) * 100,
      avg_duration: data.metrics.add_order_duration?.values.avg || 0,
      p95_duration: data.metrics.add_order_duration?.values['p(95)'] || 0,
      total_validations: data.metrics.order_validations?.values.count || 0
    },
    thresholds_passed: Object.keys(data.metrics)
      .filter(key => data.metrics[key].thresholds)
      .every(key => 
        Object.values(data.metrics[key].thresholds).every(threshold => !threshold.abortOnFail || threshold.ok)
      )
  };

  return {
    'reports/k6-load-test-summary.json': JSON.stringify(summary, null, 2),
    'stdout': `
🚀 K6 Load Test Summary - Kraken AddOrder API
═══════════════════════════════════════════════

📊 Test Overview:
  • Duration: ${(data.state.testRunDurationMs / 1000 / 60).toFixed(2)} minutes
  • Total Requests: ${data.metrics.http_reqs.values.count}
  • Virtual Users (max): ${data.metrics.vus_max.values.value}
  • Request Rate: ${data.metrics.http_reqs.values.rate.toFixed(2)} req/s

🎯 Performance Metrics:
  • HTTP Request Duration (avg): ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms
  • HTTP Request Duration (p95): ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms
  • HTTP Request Duration (p99): ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms
  • HTTP Request Failed Rate: ${(data.metrics.http_req_failed.values.rate * 100).toFixed(2)}%

🔧 AddOrder API Metrics:
  • Success Rate: ${((data.metrics.add_order_success_rate?.values.rate || 0) * 100).toFixed(2)}%
  • Avg Duration: ${(data.metrics.add_order_duration?.values.avg || 0).toFixed(2)}ms
  • P95 Duration: ${(data.metrics.add_order_duration?.values['p(95)'] || 0).toFixed(2)}ms
  • Total Order Validations: ${data.metrics.order_validations?.values.count || 0}

✅ Thresholds: ${summary.thresholds_passed ? 'PASSED' : 'FAILED'}

${summary.thresholds_passed ? '🎉 Load test completed successfully!' : '⚠️  Some thresholds were not met.'}
`
  };
}