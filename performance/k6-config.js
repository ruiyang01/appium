export const config = {
  // Global K6 configuration options
  global: {
    insecureSkipTLSVerify: false,
    noConnectionReuse: false,
    userAgent: 'K6-Performance-Test/1.0',
    timeout: '60s',
    
    // Rate limiting to respect API limits
    rps: 100, // Maximum requests per second globally
    
    // DNS configuration
    dns: {
      ttl: '5m',
      select: 'roundRobin',
      policy: 'preferIPv4'
    }
  },

  // Test scenarios configuration
  scenarios: {
    // Quick smoke test
    smoke_test: {
      executor: 'constant-vus',
      vus: 1,
      duration: '30s',
      tags: { test_type: 'smoke' },
      env: { TEST_TYPE: 'smoke' }
    },

    // Load test scenarios
    load_test_ramp: {
      executor: 'ramping-vus',
      stages: [
        { duration: '2m', target: 10 },
        { duration: '8m', target: 10 },
        { duration: '2m', target: 0 }
      ],
      tags: { test_type: 'load' }
    },

    load_test_constant: {
      executor: 'constant-vus',
      vus: 20,
      duration: '10m',
      tags: { test_type: 'load_constant' }
    },

    // Stress test scenarios
    stress_test: {
      executor: 'ramping-vus',
      stages: [
        { duration: '2m', target: 50 },
        { duration: '5m', target: 100 },
        { duration: '5m', target: 200 },
        { duration: '5m', target: 300 },
        { duration: '5m', target: 0 }
      ],
      tags: { test_type: 'stress' }
    },

    // Spike test scenarios
    spike_test: {
      executor: 'ramping-vus',
      stages: [
        { duration: '5m', target: 10 },   // Normal load
        { duration: '30s', target: 200 }, // Spike!
        { duration: '2m', target: 200 },  // Sustained
        { duration: '30s', target: 10 },  // Back to normal
        { duration: '5m', target: 10 },   // Recovery
        { duration: '30s', target: 500 }, // Bigger spike!
        { duration: '1m', target: 500 },  // Short sustained
        { duration: '30s', target: 10 },  // Recovery
        { duration: '3m', target: 10 }    // Final recovery
      ],
      tags: { test_type: 'spike' }
    },

    // Volume test scenarios
    volume_test: {
      executor: 'ramping-vus',
      stages: [
        { duration: '5m', target: 50 },
        { duration: '30m', target: 50 },
        { duration: '5m', target: 100 },
        { duration: '30m', target: 100 },
        { duration: '10m', target: 0 }
      ],
      tags: { test_type: 'volume' }
    },

    // Soak test (long duration, moderate load)
    soak_test: {
      executor: 'constant-vus',
      vus: 30,
      duration: '2h',
      tags: { test_type: 'soak' }
    },

    // Peak hour simulation
    peak_hour_test: {
      executor: 'ramping-vus',
      stages: [
        { duration: '5m', target: 20 },   // Morning ramp
        { duration: '1h', target: 20 },   // Morning trading
        { duration: '10m', target: 50 },  // Pre-market spike
        { duration: '30m', target: 100 }, // Market open peak
        { duration: '2h', target: 60 },   // Day trading
        { duration: '30m', target: 100 }, // Afternoon peak
        { duration: '1h', target: 40 },   // Evening wind down
        { duration: '10m', target: 0 }    // Market close
      ],
      tags: { test_type: 'peak_hour' }
    }
  },

  // Environment-specific configurations
  environments: {
    development: {
      baseURL: 'https://api-dev.kraken.com',
      rps: 10,
      timeout: '30s'
    },
    staging: {
      baseURL: 'https://api-staging.kraken.com',
      rps: 50,
      timeout: '45s'
    },
    production: {
      baseURL: 'https://api.kraken.com',
      rps: 100,
      timeout: '60s'
    }
  },

  // Threshold configurations for different test types
  thresholds: {
    smoke: {
      http_req_duration: ['p(95)<2000'],
      http_req_failed: ['rate<0.01']
    },
    load: {
      http_req_duration: ['p(95)<5000'],
      http_req_failed: ['rate<0.1'],
      http_reqs: ['rate>5']
    },
    stress: {
      http_req_duration: ['p(99)<10000'],
      http_req_failed: ['rate<0.3']
    },
    spike: {
      http_req_duration: ['p(95)<15000'],
      http_req_failed: ['rate<0.2']
    },
    volume: {
      http_req_duration: ['p(95)<8000'],
      http_req_failed: ['rate<0.15'],
      data_integrity_rate: ['rate>0.99']
    },
    soak: {
      http_req_duration: ['p(95)<6000'],
      http_req_failed: ['rate<0.05'],
      http_reqs: ['rate>3']
    }
  },

  // Reporting configurations
  reporting: {
    // Console output settings
    console: {
      verbose: true,
      showProgress: true,
      summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(95)', 'p(99)']
    },
    
    // File outputs
    outputs: {
      json: 'reports/k6-results.json',
      influxdb: 'http://localhost:8086/k6',
      csv: 'reports/k6-results.csv'
    },
    
    // Custom metrics to track
    customMetrics: [
      'add_order_success_rate',
      'add_order_duration', 
      'order_validation_rate',
      'api_error_rate',
      'data_integrity_rate',
      'spike_recovery_time',
      'system_stability_rate'
    ]
  },

  // Data and test parameters
  testData: {
    // Trading pairs for testing
    tradingPairs: [
      'XBTUSD', 'ETHUSD', 'ADAUSD', 'DOTUSD', 'LINKUSD',
      'XRPUSD', 'LTCUSD', 'BCHUSD', 'XLMUSD', 'TRXUSD'
    ],
    
    // Order volumes for testing
    volumes: ['0.001', '0.005', '0.01', '0.025', '0.05', '0.1'],
    
    // Order types
    orderTypes: ['market', 'limit', 'stop-loss', 'take-profit'],
    
    // Price ranges for limit orders (relative to current price)
    priceMultipliers: {
      buy_limit: [0.95, 0.96, 0.97, 0.98, 0.99],
      sell_limit: [1.01, 1.02, 1.03, 1.04, 1.05],
      stop_loss: [0.85, 0.90, 0.92, 0.95],
      take_profit: [1.05, 1.10, 1.15, 1.20]
    }
  },

  // Error handling configuration
  errorHandling: {
    // Retry configuration
    retries: {
      maxRetries: 3,
      retryDelay: '1s',
      retryOnStatus: [429, 502, 503, 504]
    },
    
    // Circuit breaker settings
    circuitBreaker: {
      failureThreshold: 10,
      resetTimeout: '30s'
    },
    
    // Error categorization
    errorCategories: {
      client_errors: [400, 401, 403, 404],
      server_errors: [500, 502, 503, 504],
      rate_limiting: [429],
      network_errors: ['ECONNREFUSED', 'ENOTFOUND', 'TIMEOUT']
    }
  },

  // Performance expectations by test type
  performanceTargets: {
    smoke: {
      maxResponseTime: 2000,
      minSuccessRate: 0.99,
      maxErrorRate: 0.01
    },
    load: {
      maxResponseTime: 5000,
      minSuccessRate: 0.95,
      maxErrorRate: 0.05,
      minThroughput: 5
    },
    stress: {
      maxResponseTime: 10000,
      minSuccessRate: 0.7,
      maxErrorRate: 0.3
    },
    spike: {
      maxResponseTime: 15000,
      minRecoverySuccessRate: 0.8,
      maxRecoveryTime: 5000
    },
    volume: {
      maxResponseTime: 8000,
      minSuccessRate: 0.95,
      minDataIntegrity: 0.99,
      maxErrorRate: 0.05
    },
    soak: {
      maxResponseTime: 6000,
      minSuccessRate: 0.95,
      maxErrorRate: 0.05,
      maxMemoryGrowth: 0.1 // 10% memory growth tolerance
    }
  }
};

// Helper function to get configuration for specific test type
export function getConfigForTest(testType, environment = 'production') {
  const baseConfig = config.global;
  const envConfig = config.environments[environment] || config.environments.production;
  const scenario = config.scenarios[testType] || config.scenarios.load_test_ramp;
  const thresholds = config.thresholds[testType] || config.thresholds.load;
  const targets = config.performanceTargets[testType] || config.performanceTargets.load;

  return {
    ...baseConfig,
    ...envConfig,
    stages: scenario.stages || scenario.duration ? [{ duration: scenario.duration, target: scenario.vus }] : undefined,
    thresholds,
    performanceTargets: targets,
    tags: scenario.tags || { test_type: testType }
  };
}

// Helper function to select random test data
export function getRandomTestData() {
  const data = config.testData;
  
  return {
    pair: data.tradingPairs[Math.floor(Math.random() * data.tradingPairs.length)],
    volume: data.volumes[Math.floor(Math.random() * data.volumes.length)],
    orderType: data.orderTypes[Math.floor(Math.random() * data.orderTypes.length)],
    getPriceMultiplier: (orderType, side) => {
      const key = `${side}_${orderType}`;
      const multipliers = data.priceMultipliers[key] || [1.0];
      return multipliers[Math.floor(Math.random() * multipliers.length)];
    }
  };
}

export default config;