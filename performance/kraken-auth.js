import { crypto } from 'k6/crypto';
import encoding from 'k6/encoding';

export class KrakenAuth {
  constructor(apiKey, apiSecret) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.lastNonce = 0;
  }

  generateNonce() {
    // Ensure monotonically increasing nonce for high-frequency requests
    const timestamp = Date.now() * 1000;
    
    if (timestamp <= this.lastNonce) {
      // If timestamp hasn't advanced, increment from last nonce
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

    // Create the message to sign
    const message = nonce + postData;
    
    // Hash the nonce + POST data with SHA256
    const hash = crypto.sha256(message, 'binary');
    
    // Create the path + hash for HMAC
    const pathHash = endpoint + hash;
    
    // Decode the API secret from base64
    const secretBuffer = encoding.b64decode(this.apiSecret, 'binary');
    
    // Generate HMAC SHA512 signature
    const hmacResult = crypto.hmac('sha512', secretBuffer, pathHash, 'binary');
    
    // Encode signature to base64
    return encoding.b64encode(hmacResult);
  }

  createHeaders(endpoint, postData, nonce) {
    const signature = this.generateSignature(endpoint, postData, nonce);
    
    return {
      'API-Key': this.apiKey,
      'API-Sign': signature,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'K6-Performance-Test/1.0'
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
      body: postData
    };
  }
}

export function getTestCredentials() {
  return {
    apiKey: __ENV.KRAKEN_API_KEY || 'test_api_key',
    apiSecret: __ENV.KRAKEN_API_SECRET || 'test_api_secret'
  };
}