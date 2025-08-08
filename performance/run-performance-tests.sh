#!/bin/bash

# Kraken API Performance Testing Script
# This script runs various K6 performance tests for the Kraken AddOrder API

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPORTS_DIR="$SCRIPT_DIR/../reports"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
TEST_RESULTS_DIR="$REPORTS_DIR/performance_$TIMESTAMP"

# Create reports directory
mkdir -p "$TEST_RESULTS_DIR"

# Function to print colored output
print_status() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check if K6 is installed
    if ! command -v k6 &> /dev/null; then
        print_error "K6 is not installed. Please install it from https://k6.io/docs/getting-started/installation/"
        exit 1
    fi
    
    # Check K6 version
    K6_VERSION=$(k6 version | grep -oE 'v[0-9]+\.[0-9]+\.[0-9]+')
    print_status "K6 version: $K6_VERSION"
    
    # Check if environment variables are set
    if [[ -z "$KRAKEN_API_KEY" ]] || [[ -z "$KRAKEN_API_SECRET" ]]; then
        print_warning "KRAKEN_API_KEY or KRAKEN_API_SECRET environment variables are not set."
        print_warning "Tests will run in validation mode only."
    fi
    
    print_success "Prerequisites check completed"
}

# Function to run a specific test
run_test() {
    local test_name="$1"
    local test_script="$2"
    local duration_estimate="$3"
    
    print_status "Starting $test_name..."
    print_status "Estimated duration: $duration_estimate"
    print_status "Results will be saved to: $TEST_RESULTS_DIR"
    
    local start_time=$(date +%s)
    
    # Run K6 test with output to both console and file
    if k6 run \
        --out "json=$TEST_RESULTS_DIR/k6-$test_name-$TIMESTAMP.json" \
        --summary-export "$TEST_RESULTS_DIR/k6-$test_name-summary-$TIMESTAMP.json" \
        "$SCRIPT_DIR/$test_script" 2>&1 | tee "$TEST_RESULTS_DIR/k6-$test_name-console-$TIMESTAMP.log"; then
        
        local end_time=$(date +%s)
        local actual_duration=$((end_time - start_time))
        
        print_success "$test_name completed successfully in ${actual_duration}s"
        return 0
    else
        local end_time=$(date +%s)
        local actual_duration=$((end_time - start_time))
        
        print_error "$test_name failed after ${actual_duration}s"
        return 1
    fi
}

# Function to generate consolidated report
generate_report() {
    print_status "Generating consolidated performance report..."
    
    local report_file="$TEST_RESULTS_DIR/performance-report-$TIMESTAMP.md"
    
    cat > "$report_file" << EOF
# Kraken AddOrder API Performance Test Report

**Test Run:** $(date)
**Test Results Directory:** $TEST_RESULTS_DIR

## Test Summary

EOF
    
    # Add summary for each test that was run
    for test_file in "$TEST_RESULTS_DIR"/k6-*-summary-*.json; do
        if [[ -f "$test_file" ]]; then
            local test_name=$(basename "$test_file" | sed 's/k6-\(.*\)-summary-.*/\1/')
            echo "### $test_name" >> "$report_file"
            echo '```json' >> "$report_file"
            cat "$test_file" >> "$report_file"
            echo '```' >> "$report_file"
            echo "" >> "$report_file"
        fi
    done
    
    cat >> "$report_file" << EOF

## Test Artifacts

- Console logs: \`k6-*-console-*.log\`
- Detailed results: \`k6-*-$TIMESTAMP.json\`
- Test summaries: \`k6-*-summary-*.json\`

## Analysis

Performance test results can be analyzed using:

1. **K6 HTML Report**: Convert JSON to HTML using k6's built-in reporter
2. **Grafana Dashboard**: Import results into InfluxDB and visualize with Grafana
3. **Custom Analysis**: Parse JSON results for specific metrics

## Recommendations

Based on the test results, consider:

1. **Response Time Optimization**: If P95 > 5s, investigate API performance
2. **Error Rate Analysis**: If error rate > 5%, check system capacity
3. **Throughput Scaling**: If RPS is below target, consider horizontal scaling
4. **Resource Monitoring**: Monitor CPU, memory, and network during tests

EOF

    print_success "Consolidated report generated: $report_file"
}

# Function to run smoke test
run_smoke_test() {
    print_status "Running smoke test to verify basic functionality..."
    
    # Create a minimal smoke test
    cat > "$SCRIPT_DIR/smoke-test-temp.js" << 'EOF'
import { KrakenAuth, getTestCredentials } from './kraken-auth.js';
import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
  vus: 1,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<5000'],
    http_req_failed: ['rate<0.1']
  }
};

const credentials = getTestCredentials();
const auth = new KrakenAuth(credentials.apiKey, credentials.apiSecret);

export default function () {
  const orderData = {
    pair: 'XBTUSD',
    type: 'buy',
    ordertype: 'market',
    volume: '0.001',
    validate: 'true'
  };
  
  const endpoint = '/0/private/AddOrder';
  const url = 'https://api.kraken.com' + endpoint;
  const requestData = auth.prepareRequest(endpoint, orderData);
  
  const response = http.post(url, requestData.body, { headers: requestData.headers });
  
  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 5s': (r) => r.timings.duration < 5000
  });
  
  sleep(1);
}
EOF

    if run_test "smoke" "smoke-test-temp.js" "30 seconds"; then
        rm -f "$SCRIPT_DIR/smoke-test-temp.js"
        return 0
    else
        rm -f "$SCRIPT_DIR/smoke-test-temp.js"
        return 1
    fi
}

# Main function
main() {
    local test_type="${1:-all}"
    local skip_smoke="${2:-false}"
    
    echo "
╔══════════════════════════════════════════════════════════════╗
║                 Kraken API Performance Testing              ║
║                      AddOrder Endpoint                      ║
╚══════════════════════════════════════════════════════════════╝
"
    
    print_status "Performance test suite starting..."
    print_status "Test type: $test_type"
    print_status "Results directory: $TEST_RESULTS_DIR"
    
    # Check prerequisites
    check_prerequisites
    
    # Run smoke test unless skipped
    if [[ "$skip_smoke" != "true" ]]; then
        if ! run_smoke_test; then
            print_error "Smoke test failed. Aborting performance tests."
            exit 1
        fi
    fi
    
    local failed_tests=0
    local total_tests=0
    
    # Run tests based on type
    case "$test_type" in
        "smoke")
            # Smoke test already run above
            ;;
        "load")
            print_status "Running load tests..."
            ((total_tests++))
            run_test "load" "load-test.js" "16 minutes" || ((failed_tests++))
            ;;
        "stress")
            print_status "Running stress tests..."
            ((total_tests++))
            run_test "stress" "stress-test.js" "22 minutes" || ((failed_tests++))
            ;;
        "spike")
            print_status "Running spike tests..."
            ((total_tests++))
            run_test "spike" "spike-test.js" "17 minutes" || ((failed_tests++))
            ;;
        "volume")
            print_status "Running volume tests..."
            ((total_tests++))
            run_test "volume" "volume-test.js" "75 minutes" || ((failed_tests++))
            ;;
        "quick")
            print_status "Running quick performance test suite..."
            ((total_tests++))
            run_test "load" "load-test.js" "16 minutes" || ((failed_tests++))
            ((total_tests++))
            run_test "spike" "spike-test.js" "17 minutes" || ((failed_tests++))
            ;;
        "all")
            print_status "Running complete performance test suite..."
            
            ((total_tests++))
            run_test "load" "load-test.js" "16 minutes" || ((failed_tests++))
            
            ((total_tests++))
            run_test "stress" "stress-test.js" "22 minutes" || ((failed_tests++))
            
            ((total_tests++))
            run_test "spike" "spike-test.js" "17 minutes" || ((failed_tests++))
            
            ((total_tests++))
            run_test "volume" "volume-test.js" "75 minutes" || ((failed_tests++))
            ;;
        *)
            print_error "Unknown test type: $test_type"
            echo "Available test types: smoke, load, stress, spike, volume, quick, all"
            exit 1
            ;;
    esac
    
    # Generate consolidated report
    generate_report
    
    # Print summary
    echo "
╔══════════════════════════════════════════════════════════════╗
║                    Performance Test Summary                  ║
╚══════════════════════════════════════════════════════════════╝
"
    
    print_status "Total tests run: $total_tests"
    
    if [[ $failed_tests -eq 0 ]]; then
        print_success "All tests passed! ✅"
        echo ""
        print_status "📊 Results available in: $TEST_RESULTS_DIR"
        print_status "📋 Consolidated report: $TEST_RESULTS_DIR/performance-report-$TIMESTAMP.md"
    else
        print_warning "$failed_tests out of $total_tests tests failed ⚠️"
        echo ""
        print_status "📊 Results available in: $TEST_RESULTS_DIR"
        print_status "📋 Check individual test logs for failure details"
        exit 1
    fi
}

# Help function
show_help() {
    echo "
Kraken API Performance Testing Script

Usage: $0 [test_type] [skip_smoke]

Test Types:
  smoke     - Quick smoke test (30 seconds)
  load      - Load testing (16 minutes)
  stress    - Stress testing (22 minutes)  
  spike     - Spike testing (17 minutes)
  volume    - Volume testing (75 minutes)
  quick     - Load + Spike tests (~33 minutes)
  all       - Complete test suite (~130 minutes)

Options:
  skip_smoke - Skip initial smoke test (true/false, default: false)

Examples:
  $0 load                    # Run load test only
  $0 quick                   # Run quick test suite
  $0 all true                # Run all tests, skip smoke test
  $0                         # Run all tests (default)

Environment Variables:
  KRAKEN_API_KEY             # Your Kraken API key
  KRAKEN_API_SECRET          # Your Kraken API secret

Note: If API credentials are not provided, tests will run in validation mode only.
"
}

# Parse command line arguments
if [[ "${1:-}" == "-h" ]] || [[ "${1:-}" == "--help" ]]; then
    show_help
    exit 0
fi

# Run main function
main "$@"