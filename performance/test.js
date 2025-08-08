const apiSecret = 'U29tZVNlY3JldA==';

// Correct way to decode base64 in crypto-js
const base64Decoded = Buffer.from(apiSecret, 'base64')
console.log("base64Decoded", base64Decoded.toString());

