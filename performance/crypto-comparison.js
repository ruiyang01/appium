// Crypto Module Comparison: K6 vs Node.js vs Browser

console.log('=== Crypto Modules in Different Environments ===\n');

// 1. K6 Environment
console.log('1. K6 Environment (Performance Testing):');
console.log(`
import { crypto } from 'k6/crypto';
import encoding from 'k6/encoding';

// K6 crypto methods:
crypto.md5(data, outputEncoding)
crypto.sha1(data, outputEncoding) 
crypto.sha256(data, outputEncoding)
crypto.sha384(data, outputEncoding)
crypto.sha512(data, outputEncoding)
crypto.hmac(algorithm, secret, data, outputEncoding)
crypto.randomBytes(length)

// K6 encoding methods:
encoding.b64encode(data, encoding)
encoding.b64decode(data, encoding)
`);

// 2. Node.js Environment  
console.log('2. Node.js Environment (Standard):');
console.log(`
const crypto = require('crypto');

// Node.js crypto methods:
crypto.createHash('sha256').update(data).digest('hex')
crypto.createHmac('sha512', secret).update(data).digest('base64')
crypto.randomBytes(length)
Buffer.from(data, 'base64')
`);

// 3. Browser Environment
console.log('3. Browser Environment (Web Crypto API):');
console.log(`
// Modern browsers have Web Crypto API
const crypto = window.crypto || window.msCrypto;

// Web Crypto methods (async):
await crypto.subtle.digest('SHA-256', data)
await crypto.subtle.importKey(...)
await crypto.subtle.sign('HMAC', key, data)
crypto.getRandomValues(array)
`);

// 4. crypto-js Library (Cross-platform)
console.log('4. crypto-js Library (Works everywhere):');
console.log(`
const crypto = require('crypto-js');  // or import in browser

// crypto-js methods:
crypto.SHA256(data).toString()
crypto.HmacSHA512(data, secret).toString(crypto.enc.Base64)
crypto.enc.Base64.parse(data)
`);

console.log('\n=== Kraken API Signature Requirements ===');
console.log(`
Kraken API requires:
1. SHA256 hash of (nonce + POST data)
2. HMAC-SHA512 of (API path + hash) using base64-decoded secret
3. Base64 encode the final HMAC result

The signature must be identical across all environments!
`);

console.log('\n=== Environment Detection Pattern ===');
console.log(`
// Detect environment and use appropriate crypto
let crypto, encoding;

if (typeof __ENV !== 'undefined') {
    // K6 environment
    ({ crypto } = await import('k6/crypto'));
    ({ default: encoding } = await import('k6/encoding'));
} else if (typeof window !== 'undefined') {
    // Browser environment - use crypto-js
    crypto = window.CryptoJS || require('crypto-js');
} else {
    // Node.js environment
    crypto = require('crypto-js');  // Using crypto-js for consistency
}
`);