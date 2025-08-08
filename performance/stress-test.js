import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { KrakenAuth, getTestCredentials } from './kraken-auth.js';

// Custom metrics for stress testing
const stressTestSuccessRate = new Rate('stress_test_success_rate');
const errorsByType = new Counter('errors_by_type');
const recoveryTime = new Trend('recovery_time');
const systemStabilityRate = new Rate('system_stability_rate');

// Stress test configuration - gradually increase load to breaking point
export let options = {
  stages: [
    { duration: '2m', target: 20 },   // Normal load
    { duration: '5m', target: 50 },   // Above normal load
    { duration: '2m', target: 100 },  // High load
    { duration: '5m', target: 100 },  // Sustained high load
    { duration: '2m', target: 200 },  // Stress load
    { duration: '5m', target: 200 },  // Sustained stress
    { duration: '2m', target: 300 },  // Breaking point
    { duration: '5m', target: 300 },  // Sustained breaking point
    { duration: '5m', target: 0 },    // Recovery period
  ],
  thresholds: {
    http_req_duration: ['p(99)<10000'], // 99% under 10s during stress
    http_req_failed: ['rate<0.3'],      // Allow up to 30% failures under stress
    stress_test_success_rate: ['rate>0.5'], // At least 50% success under stress
  },
};

const BASE_URL = 'https://api.kraken.com';
const credentials = getTestCredentials();
const auth = new KrakenAuth(credentials.apiKey, credentials.apiSecret);

let errorCount = 0;
let successCount = 0;
let consecutiveErrors = 0;
let maxConsecutiveErrors = 0;

export default function () {
  const testStartTime = Date.now();
  
  // Stress test with various order types and parameters
  const stressScenario = Math.floor(Math.random() * 4);
  
  switch (stressScenario) {
    case 0:
      testHighFrequencyOrders();
      break;
    case 1:
      testComplexLimitOrders();
      break;
    case 2:
      testMultiplePairOrders();
      break;
    case 3:
      testInvalidOrderRecovery();
      break;
  }
  
  // Variable sleep to simulate realistic user behavior under stress
  sleep(Math.random() * 0.5 + 0.1); // 0.1-0.6 seconds
}

function testHighFrequencyOrders() {
  const orderData = {
    pair: 'XBTUSD',
    type: 'buy',
    ordertype: 'market',
    volume: '0.001',
    validate: 'true',
    userref: `k6_stress_hf_${__VU}_${__ITER}_${Date.now()}`
  };
  
  executeStressTest(orderData, 'high_frequency');
}

function testComplexLimitOrders() {
  // Test with complex limit orders that require more processing
  const basePrice = 45000 + (Math.random() - 0.5) * 10000; // Varied prices
  
  const orderData = {
    pair: 'XBTUSD',
    type: Math.random() > 0.5 ? 'buy' : 'sell',
    ordertype: 'limit',
    volume: (Math.random() * 0.01 + 0.001).toFixed(6), // Random small volumes
    price: basePrice.toFixed(2),
    validate: 'true',
    oflags: 'post', // Post-only flag for additional complexity
    userref: `k6_stress_limit_${__VU}_${__ITER}_${Date.now()}`
  };
  
  executeStressTest(orderData, 'complex_limit');
}

function testMultiplePairOrders() {
  const pairs = ['XBTUSD', 'ETHUSD', 'ADAUSD', 'DOTUSD'];
  const randomPair = pairs[Math.floor(Math.random() * pairs.length)];
  
  const orderData = {
    pair: randomPair,
    type: 'buy',
    ordertype: 'market',
    volume: '0.001',
    validate: 'true',
    userref: `k6_stress_multi_${randomPair}_${__VU}_${__ITER}`
  };
  
  executeStressTest(orderData, 'multiple_pairs');
}

function testInvalidOrderRecovery() {
  // Deliberately send some invalid orders to test error handling under stress
  const shouldSendInvalid = Math.random() < 0.2; // 20% invalid orders
  
  let orderData;
  
  if (shouldSendInvalid) {
    // Send invalid order
    orderData = {
      pair: 'INVALID_PAIR',
      type: 'buy',
      ordertype: 'market',
      volume: '0.001',
      validate: 'true',
      userref: `k6_stress_invalid_${__VU}_${__ITER}`
    };
  } else {
    // Send valid order
    orderData = {
      pair: 'XBTUSD',
      type: 'buy',
      ordertype: 'market',
      volume: '0.001',
      validate: 'true',
      userref: `k6_stress_valid_${__VU}_${__ITER}`
    };
  }
  
  executeStressTest(orderData, 'recovery_test');
}

function executeStressTest(orderData, testType) {
  const endpoint = '/0/private/AddOrder';
  const url = BASE_URL + endpoint;
  
  const requestData = auth.prepareRequest(endpoint, orderData);
  
  const startTime = Date.now();
  const response = http.post(url, requestData.body, {
    headers: requestData.headers,
    tags: { 
      endpoint: 'AddOrder',
      stress_test_type: testType,
      virtual_users: __VU 
    }
  });
  
  const duration = Date.now() - startTime;
  
  // Detailed response analysis for stress testing
  const success = analyzeStressResponse(response, testType);
  
  // Track system stability
  if (success) {
    successCount++;
    consecutiveErrors = 0;
    systemStabilityRate.add(1);
  } else {
    errorCount++;
    consecutiveErrors++;
    systemStabilityRate.add(0);
    
    if (consecutiveErrors > maxConsecutiveErrors) {
      maxConsecutiveErrors = consecutiveErrors;
    }
    
    // Categorize errors for analysis
    categorizeError(response, testType);
  }
  
  stressTestSuccessRate.add(success);
  
  // Check for system recovery after errors
  if (consecutiveErrors > 5) {
    const recoveryStartTime = Date.now();
    // Implement exponential backoff
    sleep(Math.min(consecutiveErrors * 0.1, 2));
    recoveryTime.add(Date.now() - recoveryStartTime);
  }
}

function analyzeStressResponse(response, testType) {
  // More lenient checks for stress testing
  const basicChecks = check(response, {
    'response received': (r) => r !== null,
    'not gateway timeout': (r) => r.status !== 504,
    'not service unavailable': (r) => r.status !== 503,
  });
  
  if (response.status === 200) {
    return check(response, {
      'valid JSON response': (r) => {
        try {
          JSON.parse(r.body);
          return true;
        } catch (e) {
          return false;
        }
      },
      'has result or error field': (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.hasOwnProperty('result') || body.hasOwnProperty('error');
        } catch (e) {
          return false;
        }
      }
    });
  } else if (response.status === 429) {
    // Rate limiting is expected under stress - not a failure
    console.log(`Rate limited during ${testType} test - VU ${__VU}`);
    return false;
  } else if (response.status >= 500) {
    // Server errors are concerning but expected under extreme stress
    console.log(`Server error during ${testType} test: ${response.status}`);
    return false;
  }
  
  return basicChecks;
}

function categorizeError(response, testType) {
  let errorType = 'unknown';
  
  if (response.status === 429) {
    errorType = 'rate_limit';
  } else if (response.status >= 500) {
    errorType = 'server_error';
  } else if (response.status === 400) {
    errorType = 'client_error';
  } else if (response.status === 401 || response.status === 403) {
    errorType = 'auth_error';
  } else if (!response.status) {
    errorType = 'network_error';
  }
  
  errorsByType.add(1, { error_type: errorType, test_type: testType });
}

export function handleSummary(data) {
  const summary = {
    timestamp: new Date().toISOString(),
    test_type: 'stress_test',
    duration: data.state.testRunDurationMs,
    max_virtual_users: data.metrics.vus_max.values.value,
    total_requests: data.metrics.http_reqs.values.count,
    total_failures: data.metrics.http_req_failed.values.count,
    performance_metrics: {
      avg_response_time: data.metrics.http_req_duration.values.avg,
      p95_response_time: data.metrics.http_req_duration.values['p(95)'],
      p99_response_time: data.metrics.http_req_duration.values['p(99)'],
      max_response_time: data.metrics.http_req_duration.values.max
    },
    stress_metrics: {
      success_rate: (data.metrics.stress_test_success_rate?.values.rate || 0) * 100,
      system_stability_rate: (data.metrics.system_stability_rate?.values.rate || 0) * 100,
      avg_recovery_time: data.metrics.recovery_time?.values.avg || 0,
      error_rate: (data.metrics.http_req_failed.values.rate * 100),
      max_consecutive_errors: maxConsecutiveErrors
    },
    breaking_point_analysis: {
      requests_per_second: data.metrics.http_reqs.values.rate,
      peak_load_handled: data.metrics.vus_max.values.value,
      system_degradation_point: calculateDegradationPoint(data),
      recovery_capability: (data.metrics.system_stability_rate?.values.rate || 0) > 0.5
    }
  };

  return {
    'reports/k6-stress-test-summary.json': JSON.stringify(summary, null, 2),
    'stdout': `
🔥 K6 Stress Test Summary - Kraken AddOrder API
═══════════════════════════════════════════════

📊 Test Overview:
  • Duration: ${(data.state.testRunDurationMs / 1000 / 60).toFixed(2)} minutes
  • Max Virtual Users: ${data.metrics.vus_max.values.value}
  • Total Requests: ${data.metrics.http_reqs.values.count}
  • Request Rate: ${data.metrics.http_reqs.values.rate.toFixed(2)} req/s

🎯 Performance Under Stress:
  • Avg Response Time: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms
  • P95 Response Time: ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms
  • P99 Response Time: ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms
  • Max Response Time: ${data.metrics.http_req_duration.values.max.toFixed(2)}ms

🔧 System Resilience:
  • Overall Success Rate: ${((data.metrics.stress_test_success_rate?.values.rate || 0) * 100).toFixed(2)}%
  • System Stability Rate: ${((data.metrics.system_stability_rate?.values.rate || 0) * 100).toFixed(2)}%
  • Error Rate: ${(data.metrics.http_req_failed.values.rate * 100).toFixed(2)}%
  • Max Consecutive Errors: ${maxConsecutiveErrors}

⚡ Breaking Point Analysis:
  • Peak Load Handled: ${data.metrics.vus_max.values.value} concurrent users
  • System Recovery: ${((data.metrics.system_stability_rate?.values.rate || 0) > 0.5) ? '✅ Good' : '❌ Poor'}
  • Degradation Point: ~${calculateDegradationPoint(data)} users

${(data.metrics.stress_test_success_rate?.values.rate || 0) > 0.5 ? 
  '💪 System demonstrated good resilience under stress!' : 
  '⚠️  System showed significant degradation under stress.'}
`
  };
}

function calculateDegradationPoint(data) {
  // Simple heuristic: assume degradation starts when error rate exceeds 20%
  const errorRate = data.metrics.http_req_failed.values.rate;
  const maxUsers = data.metrics.vus_max.values.value;
  
  if (errorRate > 0.2) {
    return Math.floor(maxUsers * 0.7); // Estimate degradation started at 70% of max load
  }
  
  return maxUsers; // No significant degradation observed
}