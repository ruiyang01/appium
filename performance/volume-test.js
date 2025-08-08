import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { KrakenAuth, getTestCredentials } from './kraken-auth.js';

// Custom metrics for volume testing
const highVolumeSuccessRate = new Rate('high_volume_success_rate');
const orderProcessingTime = new Trend('order_processing_time');
const dataIntegrityRate = new Rate('data_integrity_rate');
const throughputRate = new Counter('throughput_orders_per_second');

// Volume test configuration - sustained high volume over time
export let options = {
  stages: [
    { duration: '5m', target: 50 },    // Ramp up
    { duration: '30m', target: 50 },   // Sustained high volume
    { duration: '5m', target: 100 },   // Increase volume
    { duration: '30m', target: 100 },  // Even higher sustained volume
    { duration: '5m', target: 150 },   // Peak volume
    { duration: '20m', target: 150 },  // Peak sustained
    { duration: '10m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<8000'],     // 95% under 8s for volume test
    high_volume_success_rate: ['rate>0.95'], // 95% success rate
    data_integrity_rate: ['rate>0.99'],    // 99% data integrity
    order_processing_time: ['p(90)<5000'], // 90% processed under 5s
  },
};

const BASE_URL = 'https://api.kraken.com';
const credentials = getTestCredentials();
const auth = new KrakenAuth(credentials.apiKey, credentials.apiSecret);

// Volume test data sets
const tradingPairs = [
  'XBTUSD', 'ETHUSD', 'ADAUSD', 'DOTUSD', 'LINKUSD',
  'XRPUSD', 'LTCUSD', 'BCHUSD', 'XLMUSD', 'TRXUSD'
];

const orderTypes = ['market', 'limit'];
const volumes = ['0.001', '0.005', '0.01', '0.025', '0.05'];

let totalOrdersProcessed = 0;
let orderSequence = 0;
let startTime = Date.now();

export function setup() {
  console.log('📊 Starting Volume Test - Kraken AddOrder API');
  console.log(`Target: High volume sustained testing over ${options.stages.reduce((sum, stage) => sum + parseFloat(stage.duration), 0)} minutes`);
  return { testStartTime: Date.now() };
}

export default function (data) {
  const testRunTime = Date.now() - data.testStartTime;
  const testPhase = determineVolumePhase(testRunTime);
  
  // Execute volume test scenarios
  executeVolumeScenario(testPhase);
  
  // Track throughput
  throughputRate.add(1);
  totalOrdersProcessed++;
  
  // Minimal sleep to maximize volume while avoiding overwhelming the system
  sleep(0.1 + Math.random() * 0.2); // 0.1-0.3 seconds
}

function determineVolumePhase(runtime) {
  const minutes = runtime / (1000 * 60);
  
  if (minutes < 5) return 'ramp_up';
  if (minutes < 35) return 'sustained_medium';
  if (minutes < 40) return 'increase_volume';
  if (minutes < 70) return 'sustained_high';
  if (minutes < 75) return 'peak_volume';
  if (minutes < 95) return 'peak_sustained';
  return 'ramp_down';
}

function executeVolumeScenario(phase) {
  orderSequence++;
  
  // Different scenarios based on phase to test various aspects
  const scenario = selectScenarioForPhase(phase);
  
  switch (scenario) {
    case 'diverse_pairs':
      testDiverseTradingPairs();
      break;
    case 'volume_variations':
      testVolumeVariations();
      break;
    case 'mixed_order_types':
      testMixedOrderTypes();
      break;
    case 'sequential_orders':
      testSequentialOrders();
      break;
    case 'data_integrity':
      testDataIntegrity();
      break;
  }
}

function selectScenarioForPhase(phase) {
  const scenarios = {
    'ramp_up': ['diverse_pairs', 'mixed_order_types'],
    'sustained_medium': ['volume_variations', 'sequential_orders', 'data_integrity'],
    'increase_volume': ['diverse_pairs', 'mixed_order_types'],
    'sustained_high': ['volume_variations', 'data_integrity', 'sequential_orders'],
    'peak_volume': ['mixed_order_types', 'diverse_pairs'],
    'peak_sustained': ['data_integrity', 'sequential_orders', 'volume_variations'],
    'ramp_down': ['data_integrity']
  };
  
  const phaseScenarios = scenarios[phase] || ['diverse_pairs'];
  return phaseScenarios[Math.floor(Math.random() * phaseScenarios.length)];
}

function testDiverseTradingPairs() {
  const pair = tradingPairs[Math.floor(Math.random() * tradingPairs.length)];
  
  const orderData = {
    pair: pair,
    type: 'buy',
    ordertype: 'market',
    volume: '0.001',
    validate: 'true',
    userref: `volume_diverse_${pair}_${orderSequence}`
  };
  
  executeVolumeOrder(orderData, 'diverse_pairs');
}

function testVolumeVariations() {
  const volume = volumes[Math.floor(Math.random() * volumes.length)];
  
  const orderData = {
    pair: 'XBTUSD',
    type: 'buy',
    ordertype: 'market',
    volume: volume,
    validate: 'true',
    userref: `volume_var_${volume}_${orderSequence}`
  };
  
  executeVolumeOrder(orderData, 'volume_variations');
}

function testMixedOrderTypes() {
  const ordertype = orderTypes[Math.floor(Math.random() * orderTypes.length)];
  const orderData = {
    pair: 'XBTUSD',
    type: Math.random() > 0.5 ? 'buy' : 'sell',
    ordertype: ordertype,
    volume: '0.001',
    validate: 'true',
    userref: `volume_mixed_${ordertype}_${orderSequence}`
  };
  
  // Add price for limit orders
  if (ordertype === 'limit') {
    const basePrice = 45000 + (Math.random() - 0.5) * 10000;
    orderData.price = basePrice.toFixed(2);
  }
  
  executeVolumeOrder(orderData, 'mixed_order_types');
}

function testSequentialOrders() {
  // Test with sequential order references to ensure proper processing
  const orderData = {
    pair: 'XBTUSD',
    type: 'buy',
    ordertype: 'market',
    volume: '0.001',
    validate: 'true',
    userref: `volume_seq_${String(orderSequence).padStart(8, '0')}`
  };
  
  executeVolumeOrder(orderData, 'sequential_orders');
}

function testDataIntegrity() {
  // Test with specific data patterns to ensure integrity under high volume
  const orderData = {
    pair: 'XBTUSD',
    type: 'buy',
    ordertype: 'limit',
    volume: '0.001000',
    price: '50000.00',
    validate: 'true',
    oflags: 'post',
    userref: `volume_integrity_${__VU}_${orderSequence}_${Date.now()}`
  };
  
  executeVolumeOrder(orderData, 'data_integrity');
}

function executeVolumeOrder(orderData, scenario) {
  const endpoint = '/0/private/AddOrder';
  const url = BASE_URL + endpoint;
  
  const requestData = auth.prepareRequest(endpoint, orderData);
  const startTime = Date.now();
  
  const response = http.post(url, requestData.body, {
    headers: requestData.headers,
    tags: { 
      endpoint: 'AddOrder',
      volume_scenario: scenario,
      order_sequence: orderSequence
    }
  });
  
  const processingTime = Date.now() - startTime;
  orderProcessingTime.add(processingTime);
  
  // Analyze response for volume testing
  const success = analyzeVolumeResponse(response, orderData, scenario);
  highVolumeSuccessRate.add(success);
  
  // Check data integrity
  const dataIntegrity = verifyDataIntegrity(response, orderData);
  dataIntegrityRate.add(dataIntegrity);
}

function analyzeVolumeResponse(response, orderData, scenario) {
  const basicSuccess = check(response, {
    'status is 200': (r) => r.status === 200,
    'response within acceptable time': (r) => r.timings.duration < 10000,
    'response body exists': (r) => r.body && r.body.length > 0
  });
  
  if (!basicSuccess) return false;
  
  try {
    const body = JSON.parse(response.body);
    
    const detailedChecks = check(body, {
      'has result field': (b) => b.hasOwnProperty('result'),
      'has error field': (b) => b.hasOwnProperty('error'),
      'no API errors': (b) => !b.error || b.error.length === 0,
      'result has expected structure': (b) => {
        if (!b.result) return false;
        return b.result.hasOwnProperty('descr');
      }
    });
    
    return detailedChecks;
    
  } catch (error) {
    console.log(`JSON parse error in ${scenario}: ${error.message}`);
    return false;
  }
}

function verifyDataIntegrity(response, orderData) {
  if (response.status !== 200) return false;
  
  try {
    const body = JSON.parse(response.body);
    
    if (!body.result || !body.result.descr) return false;
    
    const description = body.result.descr.order;
    
    // Verify order description contains our order parameters
    const checks = [
      description.includes(orderData.type),
      description.includes(orderData.pair),
      description.includes(orderData.volume)
    ];
    
    // For limit orders, also check price
    if (orderData.price) {
      checks.push(description.includes(orderData.price));
    }
    
    return checks.every(check => check);
    
  } catch (error) {
    return false;
  }
}

export function teardown(data) {
  const duration = (Date.now() - startTime) / 1000;
  const avgThroughput = totalOrdersProcessed / duration;
  
  console.log('📈 Volume Test Completed');
  console.log(`Total Orders Processed: ${totalOrdersProcessed}`);
  console.log(`Average Throughput: ${avgThroughput.toFixed(2)} orders/second`);
}

export function handleSummary(data) {
  const testDurationSeconds = data.state.testRunDurationMs / 1000;
  const testDurationMinutes = testDurationSeconds / 60;
  
  const summary = {
    timestamp: new Date().toISOString(),
    test_type: 'volume_test',
    duration: {
      seconds: testDurationSeconds,
      minutes: testDurationMinutes.toFixed(2)
    },
    volume_metrics: {
      total_requests: data.metrics.http_reqs.values.count,
      average_rps: data.metrics.http_reqs.values.rate,
      peak_virtual_users: data.metrics.vus_max.values.value,
      total_data_transferred: data.metrics.data_received.values.count + data.metrics.data_sent.values.count
    },
    performance_metrics: {
      success_rate: (data.metrics.high_volume_success_rate?.values.rate || 0) * 100,
      data_integrity_rate: (data.metrics.data_integrity_rate?.values.rate || 0) * 100,
      avg_processing_time: data.metrics.order_processing_time?.values.avg || 0,
      p90_processing_time: data.metrics.order_processing_time?.values['p(90)'] || 0,
      p99_processing_time: data.metrics.order_processing_time?.values['p(99)'] || 0
    },
    response_times: {
      average: data.metrics.http_req_duration.values.avg,
      median: data.metrics.http_req_duration.values.med,
      p95: data.metrics.http_req_duration.values['p(95)'],
      p99: data.metrics.http_req_duration.values['p(99)'],
      max: data.metrics.http_req_duration.values.max
    },
    system_stability: {
      error_rate: data.metrics.http_req_failed.values.rate * 100,
      throughput_consistency: calculateThroughputConsistency(data),
      memory_efficiency: calculateMemoryEfficiency(data),
      overall_score: calculateVolumeTestScore(data)
    }
  };

  return {
    'reports/k6-volume-test-summary.json': JSON.stringify(summary, null, 2),
    'stdout': `
📊 K6 Volume Test Summary - Kraken AddOrder API
═══════════════════════════════════════════════

🔢 Volume Metrics:
  • Test Duration: ${testDurationMinutes.toFixed(2)} minutes
  • Total Requests: ${data.metrics.http_reqs.values.count.toLocaleString()}
  • Average RPS: ${data.metrics.http_reqs.values.rate.toFixed(2)}
  • Peak Virtual Users: ${data.metrics.vus_max.values.value}
  • Data Transferred: ${((data.metrics.data_received.values.count + data.metrics.data_sent.values.count) / 1024 / 1024).toFixed(2)} MB

🎯 Performance Under Volume:
  • Success Rate: ${((data.metrics.high_volume_success_rate?.values.rate || 0) * 100).toFixed(2)}%
  • Data Integrity Rate: ${((data.metrics.data_integrity_rate?.values.rate || 0) * 100).toFixed(2)}%
  • Avg Processing Time: ${(data.metrics.order_processing_time?.values.avg || 0).toFixed(2)}ms
  • P90 Processing Time: ${(data.metrics.order_processing_time?.values['p(90)'] || 0).toFixed(2)}ms
  • P99 Processing Time: ${(data.metrics.order_processing_time?.values['p(99)'] || 0).toFixed(2)}ms

📈 Response Time Analysis:
  • Average: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms
  • Median: ${data.metrics.http_req_duration.values.med.toFixed(2)}ms
  • P95: ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms
  • P99: ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms
  • Maximum: ${data.metrics.http_req_duration.values.max.toFixed(2)}ms

💪 System Stability:
  • Error Rate: ${(data.metrics.http_req_failed.values.rate * 100).toFixed(2)}%
  • Throughput Consistency: ${calculateThroughputConsistency(data)}
  • Volume Handling Score: ${calculateVolumeTestScore(data)}/10

${calculateVolumeTestScore(data) >= 8 ? 
  '🏆 Excellent high-volume performance!' : 
  calculateVolumeTestScore(data) >= 6 ? 
  '👍 Good volume handling capabilities.' :
  '⚠️  Volume handling needs improvement.'}
`
  };
}

function calculateThroughputConsistency(data) {
  // Simple heuristic: if error rate is low and response times are consistent,
  // throughput is considered consistent
  const errorRate = data.metrics.http_req_failed.values.rate;
  const responseTimeVariation = data.metrics.http_req_duration.values['p(99)'] / data.metrics.http_req_duration.values.med;
  
  if (errorRate < 0.05 && responseTimeVariation < 3) return 'High';
  if (errorRate < 0.1 && responseTimeVariation < 5) return 'Medium';
  return 'Low';
}

function calculateMemoryEfficiency(data) {
  // Since K6 doesn't directly provide memory metrics for the target system,
  // we use response times and success rates as proxies
  const avgResponseTime = data.metrics.http_req_duration.values.avg;
  const successRate = data.metrics.high_volume_success_rate?.values.rate || 0;
  
  if (avgResponseTime < 2000 && successRate > 0.95) return 'Excellent';
  if (avgResponseTime < 4000 && successRate > 0.9) return 'Good';
  if (avgResponseTime < 8000 && successRate > 0.8) return 'Fair';
  return 'Poor';
}

function calculateVolumeTestScore(data) {
  let score = 0;
  
  // Success rate (40% of score)
  const successRate = data.metrics.high_volume_success_rate?.values.rate || 0;
  score += successRate * 4;
  
  // Data integrity (30% of score)
  const integrityRate = data.metrics.data_integrity_rate?.values.rate || 0;
  score += integrityRate * 3;
  
  // Performance (20% of score)
  const avgResponseTime = data.metrics.http_req_duration.values.avg;
  if (avgResponseTime < 2000) score += 2;
  else if (avgResponseTime < 4000) score += 1.5;
  else if (avgResponseTime < 6000) score += 1;
  else if (avgResponseTime < 8000) score += 0.5;
  
  // Throughput (10% of score)
  const rps = data.metrics.http_reqs.values.rate;
  if (rps > 50) score += 1;
  else if (rps > 25) score += 0.7;
  else if (rps > 10) score += 0.5;
  else if (rps > 5) score += 0.3;
  
  return Math.min(Math.round(score * 10) / 10, 10);
}