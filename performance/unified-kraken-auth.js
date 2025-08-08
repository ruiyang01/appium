// Unified Kraken Authentication - Works in both K6 and Node.js environments

// Environment detection and crypto loading
let crypto, encoding;
let isK6Environment = false;

try {
  // Try K6 modules first
  if (typeof __ENV !== 'undefined') {
    const k6Crypto = await import('k6/crypto');
    const k6Encoding = await import('k6/encoding');
    crypto = k6Crypto.crypto;
    encoding = k6Encoding.default;
    isK6Environment = true;
  }
} catch (e) {
  // Fallback to Node.js/crypto-js
  isK6Environment = false;
}

if (!isK6Environment) {
  // Node.js environment - use crypto-js for consistency
  try {
    const cryptoJS = require('crypto-js');
    crypto = cryptoJS;
    // Create encoding utilities similar to K6
    encoding = {
      b64decode: (data) => crypto.enc.Base64.parse(data),
      b64encode: (data) => crypto.enc.Base64.stringify(data)
    };
  } catch (e) {
    throw new Error('crypto-js is required for Node.js environment');
  }
}

export class UnifiedKrakenAuth {
  constructor(apiKey, apiSecret) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.lastNonce = 0;
    this.isK6 = isK6Environment;
  }

  generateNonce() {
    const timestamp = Date.now() * 1000;
    
    if (timestamp <= this.lastNonce) {
      this.lastNonce = this.lastNonce + 1;
    } else {
      this.lastNonce = timestamp;
    }
    
    return this.lastNonce;
  }

  generateSignature(endpoint, postData, nonce) {
    if (!this.apiSecret) {
      throw new Error('API Secret is required for private endpoints');
    }

    if (this.isK6) {
      return this.generateK6Signature(endpoint, postData, nonce);
    } else {
      return this.generateNodeSignature(endpoint, postData, nonce);
    }
  }

  generateK6Signature(endpoint, postData, nonce) {
    // K6 implementation
    const message = nonce + postData;
    
    // SHA256 hash of nonce + POST data
    const hash = crypto.sha256(message, 'binary');
    
    // Create path + hash for HMAC
    const pathHash = endpoint + hash;
    
    // Decode API secret from base64
    const secretBuffer = encoding.b64decode(this.apiSecret, 'binary');
    
    // Generate HMAC SHA512
    const hmac = crypto.hmac('sha512', secretBuffer, pathHash, 'binary');
    
    // Encode to base64
    return encoding.b64encode(hmac);
  }

  generateNodeSignature(endpoint, postData, nonce) {
    // Node.js/crypto-js implementation
    const message = nonce + postData;
    
    // SHA256 hash of nonce + POST data
    const hash = crypto.SHA256(message);
    
    // Create path + hash for HMAC
    const pathHash = endpoint + hash;
    
    // Decode API secret from base64
    const secretBuffer = crypto.enc.Base64.parse(this.apiSecret);
    
    // Generate HMAC SHA512
    const hmac = crypto.HmacSHA512(pathHash, secretBuffer);
    
    // Return as base64 string
    return hmac.toString(crypto.enc.Base64);
  }

  createHeaders(endpoint, postData, nonce) {
    const signature = this.generateSignature(endpoint, postData, nonce);
    
    return {
      'API-Key': this.apiKey,
      'API-Sign': signature,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': this.isK6 ? 'K6-Performance-Test/1.0' : 'Node-API-Test/1.0'
    };
  }

  prepareRequest(endpoint, params = {}) {
    const nonce = this.generateNonce();
    const postParams = { nonce, ...params };
    
    // Convert params to URL-encoded string
    const postData = Object.keys(postParams)
      .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(postParams[key])}`)
      .join('&');
    
    const headers = this.createHeaders(endpoint, postData, nonce);
    
    return {
      headers,
      body: postData,
      nonce,
      environment: this.isK6 ? 'K6' : 'Node.js'
    };
  }
}

// Helper function for environment-agnostic credential loading
export function getTestCredentials() {
  if (typeof __ENV !== 'undefined') {
    // K6 environment
    return {
      apiKey: __ENV.KRAKEN_API_KEY || 'test_api_key',
      apiSecret: __ENV.KRAKEN_API_SECRET || 'test_api_secret'
    };
  } else if (typeof process !== 'undefined' && process.env) {
    // Node.js environment
    return {
      apiKey: process.env.KRAKEN_API_KEY || 'test_api_key',
      apiSecret: process.env.KRAKEN_API_SECRET || 'test_api_secret'
    };
  } else {
    // Browser or other environment
    return {
      apiKey: 'test_api_key',
      apiSecret: 'test_api_secret'
    };
  }
}

// Test function to verify signature compatibility
export function testSignatureCompatibility() {
  const testData = {
    endpoint: '/0/private/AddOrder',
    nonce: 1703847123456000,
    postData: 'nonce=1703847123456000&pair=XBTUSD&type=buy&ordertype=market&volume=0.001'
  };

  console.log('Testing signature compatibility between environments...');
  console.log(`Environment: ${isK6Environment ? 'K6' : 'Node.js'}`);
  console.log(`Test data: ${JSON.stringify(testData, null, 2)}`);
  
  // This would need actual API credentials to test properly
  console.log('Note: Provide real API credentials to test signature generation');
}

export default UnifiedKrakenAuth;