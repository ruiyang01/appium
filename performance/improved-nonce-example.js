// Improved nonce generation for high-frequency API calls

class ImprovedNonceGenerator {
  constructor() {
    this.lastNonce = 0;
    this.counter = 0;
  }

  // Method 1: Monotonic counter with timestamp
  generateMonotonicNonce() {
    const timestamp = Date.now() * 1000; // Convert to microseconds
    
    if (timestamp <= this.lastNonce) {
      // If timestamp hasn't advanced, increment counter
      this.counter++;
      this.lastNonce = this.lastNonce + 1;
    } else {
      // Reset counter for new timestamp
      this.counter = 0;
      this.lastNonce = timestamp;
    }
    
    return this.lastNonce;
  }

  // Method 2: Timestamp + random component (alternative approach)
  generateRandomizedNonce() {
    const timestamp = Date.now() * 1000;
    const random = Math.floor(Math.random() * 1000); // 0-999
    return timestamp + random;
  }

  // Method 3: High-resolution time (Node.js specific)
  generateHighResNonce() {
    // process.hrtime.bigint() provides nanosecond precision
    if (typeof process !== 'undefined' && process.hrtime && process.hrtime.bigint) {
      return Number(process.hrtime.bigint() / BigInt(1000)); // Convert to microseconds
    }
    
    // Fallback to regular timestamp
    return Date.now() * 1000;
  }
}

// Example usage comparison
const generator = new ImprovedNonceGenerator();

console.log('=== Nonce Generation Comparison ===');

// Current approach (potential duplicates)
console.log('Current approach:');
for (let i = 0; i < 5; i++) {
  console.log(`  ${Date.now() * 1000}`);
}

console.log('\nImproved monotonic approach:');
for (let i = 0; i < 5; i++) {
  console.log(`  ${generator.generateMonotonicNonce()}`);
}

// Performance testing scenario
console.log('\n=== High-Frequency Simulation ===');
const nonces = new Set();
let duplicates = 0;

// Simulate rapid requests (current method)
console.log('Testing current method for duplicates...');
for (let i = 0; i < 1000; i++) {
  const nonce = Date.now() * 1000;
  if (nonces.has(nonce)) {
    duplicates++;
  } else {
    nonces.add(nonce);
  }
}

console.log(`Duplicates found: ${duplicates} out of 1000 requests`);

// Why Kraken uses microseconds:
console.log('\n=== Why Microseconds? ===');
console.log('Milliseconds:', Date.now());           // 13 digits
console.log('Microseconds:', Date.now() * 1000);    // 16 digits
console.log('Nanoseconds: ', Date.now() * 1000000); // 19 digits (too large for safe integers)

console.log('\nJavaScript safe integer limit:', Number.MAX_SAFE_INTEGER);
console.log('Current nonce size is safe:', Date.now() * 1000 < Number.MAX_SAFE_INTEGER);

export { ImprovedNonceGenerator };