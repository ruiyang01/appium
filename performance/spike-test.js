import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { KrakenAuth, getTestCredentials } from './kraken-auth.js';

// Custom metrics for spike testing
const spikeRecoveryTime = new Trend('spike_recovery_time');
const preSpikePerfRate = new Rate('pre_spike_performance');
const duringSpikePerfRate = new Rate('during_spike_performance');
const postSpikePerfRate = new Rate('post_spike_performance');
const spikeResponseTime = new Trend('spike_response_time');

// Spike test configuration - sudden traffic spikes
export let options = {
  stages: [
    { duration: '5m', target: 10 },    // Normal baseline load
    { duration: '30s', target: 200 },  // Sudden spike!
    { duration: '2m', target: 200 },   // Sustained spike
    { duration: '30s', target: 10 },   // Quick drop back to normal
    { duration: '5m', target: 10 },    // Recovery period
    { duration: '30s', target: 500 },  // Even bigger spike!
    { duration: '1m', target: 500 },   // Short sustained spike
    { duration: '30s', target: 10 },   // Back to normal
    { duration: '5m', target: 10 },    // Final recovery period
  ],
  thresholds: {
    http_req_duration: ['p(95)<15000'], // Allow slower response during spikes
    spike_recovery_time: ['p(90)<5000'], // Recovery should be fast
    post_spike_performance: ['rate>0.8'], // Good performance after spike
  },
};

const BASE_URL = 'https://api.kraken.com';
const credentials = getTestCredentials();
const auth = new KrakenAuth(credentials.apiKey, credentials.apiSecret);

// Track test phases
let currentPhase = 'baseline';
let spikeStartTime = 0;
let spikeEndTime = 0;
let phaseStartTime = Date.now();

export function setup() {
  console.log('🚀 Starting Spike Test - Kraken AddOrder API');
  return { testStartTime: Date.now() };
}

export default function (data) {
  const currentTime = Date.now();
  const testDuration = currentTime - data.testStartTime;
  
  // Determine current test phase based on time
  const phase = determineTestPhase(testDuration);
  
  if (phase !== currentPhase) {
    console.log(`Phase transition: ${currentPhase} → ${phase} (VUs: ${__VU})`);
    currentPhase = phase;
    phaseStartTime = currentTime;
    
    if (phase === 'spike1' || phase === 'spike2') {
      spikeStartTime = currentTime;
    } else if (phase === 'recovery1' || phase === 'recovery2') {
      spikeEndTime = currentTime;
    }
  }
  
  // Execute different test scenarios based on phase
  switch (phase) {
    case 'baseline':
    case 'recovery1':
    case 'recovery2':
      testNormalBehavior(phase);
      break;
    case 'spike1':
    case 'spike2':
      testSpikeBehavior(phase);
      break;
  }
  
  // Adaptive sleep based on phase
  const sleepTime = getSleepTimeForPhase(phase);
  sleep(sleepTime);
}

function determineTestPhase(duration) {
  const minutes = duration / (1000 * 60);
  
  if (minutes < 5) return 'baseline';
  if (minutes < 5.5) return 'spike1';
  if (minutes < 7.5) return 'spike1';
  if (minutes < 8) return 'recovery1';
  if (minutes < 13) return 'recovery1';
  if (minutes < 13.5) return 'spike2';
  if (minutes < 14.5) return 'spike2';
  if (minutes < 15) return 'recovery2';
  return 'recovery2';
}

function getSleepTimeForPhase(phase) {
  switch (phase) {
    case 'baseline': return Math.random() * 2 + 1; // 1-3 seconds
    case 'spike1':
    case 'spike2': return Math.random() * 0.5 + 0.1; // 0.1-0.6 seconds
    case 'recovery1':
    case 'recovery2': return Math.random() * 1.5 + 0.5; // 0.5-2 seconds
    default: return 1;
  }
}

function testNormalBehavior(phase) {
  const orderData = {
    pair: 'XBTUSD',
    type: 'buy',
    ordertype: 'market',
    volume: '0.001',
    validate: 'true',
    userref: `k6_spike_normal_${phase}_${__VU}_${__ITER}`
  };
  
  const success = executeOrderRequest(orderData, phase);
  
  if (phase === 'baseline') {
    preSpikePerfRate.add(success);
  } else {
    postSpikePerfRate.add(success);
  }
}

function testSpikeBehavior(phase) {
  // During spikes, test various scenarios to simulate real traffic surge
  const scenarios = [
    'market_orders',
    'limit_orders', 
    'multiple_pairs',
    'validation_requests'
  ];
  
  const scenario = scenarios[Math.floor(Math.random() * scenarios.length)];
  let orderData;
  
  switch (scenario) {
    case 'market_orders':
      orderData = {
        pair: 'XBTUSD',
        type: Math.random() > 0.5 ? 'buy' : 'sell',
        ordertype: 'market',
        volume: (Math.random() * 0.01 + 0.001).toFixed(6),
        validate: 'true'
      };
      break;
      
    case 'limit_orders':
      orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'limit',
        volume: '0.001',
        price: (45000 + Math.random() * 5000).toFixed(2),
        validate: 'true'
      };
      break;
      
    case 'multiple_pairs':
      const pairs = ['XBTUSD', 'ETHUSD', 'ADAUSD'];
      orderData = {
        pair: pairs[Math.floor(Math.random() * pairs.length)],
        type: 'buy',
        ordertype: 'market',
        volume: '0.001',
        validate: 'true'
      };
      break;
      
    case 'validation_requests':
      orderData = {
        pair: 'XBTUSD',
        type: 'buy',
        ordertype: 'limit',
        volume: '0.001',
        price: '50000',
        validate: 'true', // Heavy validation requests
        oflags: 'post'
      };
      break;
  }
  
  orderData.userref = `k6_spike_${scenario}_${phase}_${__VU}_${__ITER}`;
  
  const success = executeOrderRequest(orderData, phase);
  duringSpikePerfRate.add(success);
}

function executeOrderRequest(orderData, phase) {
  const endpoint = '/0/private/AddOrder';
  const url = BASE_URL + endpoint;
  
  const requestData = auth.prepareRequest(endpoint, orderData);
  const startTime = Date.now();
  
  const response = http.post(url, requestData.body, {
    headers: requestData.headers,
    tags: { 
      endpoint: 'AddOrder',
      test_phase: phase,
      spike_test: true
    }
  });
  
  const responseTime = Date.now() - startTime;
  spikeResponseTime.add(responseTime, { phase: phase });
  
  // Check if we're measuring recovery time
  if ((phase === 'recovery1' || phase === 'recovery2') && spikeEndTime > 0) {
    const timeSinceSpike = Date.now() - spikeEndTime;
    if (timeSinceSpike < 60000) { // Within 1 minute of spike end
      spikeRecoveryTime.add(responseTime);
    }
  }
  
  // Analyze response with spike-appropriate criteria
  const success = analyzeSpikeResponse(response, phase, responseTime);
  
  return success;
}

function analyzeSpikeResponse(response, phase, responseTime) {
  const isSpike = phase === 'spike1' || phase === 'spike2';
  
  // During spikes, we're more lenient with timeouts and errors
  const timeoutThreshold = isSpike ? 15000 : 5000;
  const allowServerErrors = isSpike;
  
  const checks = check(response, {
    'response received': (r) => r !== null,
    'acceptable response time': () => responseTime < timeoutThreshold,
    'not total failure': (r) => r.status !== 0,
  });
  
  if (response.status === 200) {
    return check(response, {
      'valid JSON': (r) => {
        try {
          JSON.parse(r.body);
          return true;
        } catch (e) {
          return false;
        }
      },
      'has result': (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.hasOwnProperty('result');
        } catch (e) {
          return false;
        }
      }
    });
  } else if (response.status === 429) {
    // Rate limiting during spikes is expected
    if (isSpike) {
      console.log(`Expected rate limiting during ${phase} - VU ${__VU}`);
      return false; // Not a success, but not a system failure
    }
    return false;
  } else if (response.status >= 500) {
    if (allowServerErrors) {
      console.log(`Server stress during ${phase}: ${response.status} - VU ${__VU}`);
      return false; // Expected under extreme load
    }
    return false;
  }
  
  return checks;
}

export function teardown(data) {
  console.log('🏁 Spike Test Completed');
}

export function handleSummary(data) {
  const testDuration = data.state.testRunDurationMs / 1000 / 60; // in minutes
  
  const summary = {
    timestamp: new Date().toISOString(),
    test_type: 'spike_test',
    duration_minutes: testDuration,
    max_virtual_users: data.metrics.vus_max.values.value,
    total_requests: data.metrics.http_reqs.values.count,
    request_rate: data.metrics.http_reqs.values.rate,
    
    performance_by_phase: {
      baseline: {
        success_rate: (data.metrics.pre_spike_performance?.values.rate || 0) * 100
      },
      during_spikes: {
        success_rate: (data.metrics.during_spike_performance?.values.rate || 0) * 100
      },
      post_spike: {
        success_rate: (data.metrics.post_spike_performance?.values.rate || 0) * 100
      }
    },
    
    response_times: {
      average: data.metrics.http_req_duration.values.avg,
      p50: data.metrics.http_req_duration.values.med,
      p95: data.metrics.http_req_duration.values['p(95)'],
      p99: data.metrics.http_req_duration.values['p(99)'],
      max: data.metrics.http_req_duration.values.max
    },
    
    spike_analysis: {
      recovery_time_p90: data.metrics.spike_recovery_time?.values['p(90)'] || 0,
      recovery_time_avg: data.metrics.spike_recovery_time?.values.avg || 0,
      system_resilience: calculateSystemResilience(data),
      spike_handling_score: calculateSpikeHandlingScore(data)
    }
  };

  return {
    'reports/k6-spike-test-summary.json': JSON.stringify(summary, null, 2),
    'stdout': `
⚡ K6 Spike Test Summary - Kraken AddOrder API
═══════════════════════════════════════════════

📊 Test Overview:
  • Duration: ${testDuration.toFixed(2)} minutes
  • Max Virtual Users: ${data.metrics.vus_max.values.value}
  • Total Requests: ${data.metrics.http_reqs.values.count}
  • Peak Request Rate: ${data.metrics.http_reqs.values.rate.toFixed(2)} req/s

🎯 Performance by Phase:
  • Baseline Success Rate: ${((data.metrics.pre_spike_performance?.values.rate || 0) * 100).toFixed(2)}%
  • During Spikes Success Rate: ${((data.metrics.during_spike_performance?.values.rate || 0) * 100).toFixed(2)}%
  • Post-Spike Success Rate: ${((data.metrics.post_spike_performance?.values.rate || 0) * 100).toFixed(2)}%

⚡ Response Time Analysis:
  • Average: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms
  • P95: ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms
  • P99: ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms
  • Max: ${data.metrics.http_req_duration.values.max.toFixed(2)}ms

🔄 Recovery Analysis:
  • Recovery Time (P90): ${(data.metrics.spike_recovery_time?.values['p(90)'] || 0).toFixed(2)}ms
  • Recovery Time (Avg): ${(data.metrics.spike_recovery_time?.values.avg || 0).toFixed(2)}ms
  • System Resilience: ${calculateSystemResilience(data)}
  • Spike Handling Score: ${calculateSpikeHandlingScore(data)}/10

${calculateSpikeHandlingScore(data) >= 7 ? 
  '🎉 Excellent spike handling capability!' : 
  calculateSpikeHandlingScore(data) >= 5 ? 
  '👍 Good spike handling with room for improvement.' :
  '⚠️  Poor spike handling - system struggles with sudden load increases.'}
`
  };
}

function calculateSystemResilience(data) {
  const preSpike = data.metrics.pre_spike_performance?.values.rate || 0;
  const postSpike = data.metrics.post_spike_performance?.values.rate || 0;
  
  if (preSpike === 0) return 'Unknown';
  
  const recoveryRatio = postSpike / preSpike;
  
  if (recoveryRatio >= 0.9) return 'Excellent';
  if (recoveryRatio >= 0.7) return 'Good';
  if (recoveryRatio >= 0.5) return 'Fair';
  return 'Poor';
}

function calculateSpikeHandlingScore(data) {
  let score = 0;
  
  // Base score from success rates
  const duringSpike = data.metrics.during_spike_performance?.values.rate || 0;
  const postSpike = data.metrics.post_spike_performance?.values.rate || 0;
  
  score += Math.min(duringSpike * 5, 5); // Max 5 points for spike performance
  score += Math.min(postSpike * 3, 3);   // Max 3 points for recovery
  
  // Bonus points for good response times during spikes
  const p95ResponseTime = data.metrics.http_req_duration.values['p(95)'];
  if (p95ResponseTime < 5000) score += 2;
  else if (p95ResponseTime < 10000) score += 1;
  
  return Math.min(Math.round(score), 10);
}