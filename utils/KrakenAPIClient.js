const axios = require('axios');
const crypto = require('crypto-js');
const qs = require('qs');

class KrakenAPIClient {
  constructor(apiKey = null, apiSecret = null, baseURL = 'https://api.kraken.com') {
    this.apiKey = apiKey || process.env.KRAKEN_API_KEY;
    this.apiSecret = apiSecret || process.env.KRAKEN_API_SECRET;
    this.baseURL = baseURL;
    this.version = '0';
    
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Kraken API Test Client'
      }
    });
  }

  generateNonce() {
    return Date.now() * 1000;
  }

  generateSignature(endpoint, postData, nonce) {
    if (!this.apiSecret) {
      throw new Error('API Secret is required for private endpoints');
    }

    const message = qs.stringify(postData);
    const secretBuffer = Buffer.from(this.apiSecret, 'base64');
    const hash = crypto.SHA256(nonce + message);
    const hmac = crypto.HmacSHA512(endpoint + hash, secretBuffer);
    
    return hmac.toString(crypto.enc.Base64);
  }

  async makePublicRequest(endpoint, params = {}) {
    try {
      const url = `/${this.version}/public/${endpoint}`;
      const response = await this.client.get(url, { params });
      
      if (response.data.error && response.data.error.length > 0) {
        throw new Error(`API Error: ${response.data.error.join(', ')}`);
      }
      
      return response.data;
    } catch (error) {
      if (error.response) {
        throw new Error(`HTTP ${error.response.status}: ${error.response.statusText}`);
      }
      throw error;
    }
  }

  async makePrivateRequest(endpoint, params = {}) {
    if (!this.apiKey || !this.apiSecret) {
      throw new Error('API Key and Secret are required for private endpoints');
    }

    try {
      const nonce = this.generateNonce();
      const postData = { nonce, ...params };
      const path = `/${this.version}/private/${endpoint}`;
      const signature = this.generateSignature(path, postData, nonce);

      const headers = {
        'API-Key': this.apiKey,
        'API-Sign': signature
      };

      const response = await this.client.post(path, qs.stringify(postData), { headers });

      if (response.data.error && response.data.error.length > 0) {
        throw new Error(`API Error: ${response.data.error.join(', ')}`);
      }

      return response.data;
    } catch (error) {
      if (error.response) {
        throw new Error(`HTTP ${error.response.status}: ${error.response.statusText}`);
      }
      throw error;
    }
  }

  // Public API methods
  async getServerTime() {
    return await this.makePublicRequest('Time');
  }

  async getSystemStatus() {
    return await this.makePublicRequest('SystemStatus');
  }

  async getAssetInfo(assets = []) {
    const params = assets.length > 0 ? { asset: assets.join(',') } : {};
    return await this.makePublicRequest('Assets', params);
  }

  async getTradableAssetPairs(pairs = []) {
    const params = pairs.length > 0 ? { pair: pairs.join(',') } : {};
    return await this.makePublicRequest('AssetPairs', params);
  }

  async getTicker(pairs = []) {
    const params = pairs.length > 0 ? { pair: pairs.join(',') } : {};
    return await this.makePublicRequest('Ticker', params);
  }

  // Private API methods
  async getAccountBalance() {
    return await this.makePrivateRequest('Balance');
  }

  async getTradeBalance(asset = 'ZUSD') {
    return await this.makePrivateRequest('TradeBalance', { asset });
  }

  async getOpenOrders(trades = false) {
    return await this.makePrivateRequest('OpenOrders', { trades });
  }

  async getClosedOrders(trades = false, start = null, end = null, ofs = null, closetime = 'both') {
    const params = { trades, closetime };
    if (start) params.start = start;
    if (end) params.end = end;
    if (ofs) params.ofs = ofs;
    
    return await this.makePrivateRequest('ClosedOrders', params);
  }

  async addOrder(orderData) {
    const requiredFields = ['pair', 'type', 'ordertype', 'volume'];
    
    for (const field of requiredFields) {
      if (!orderData[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }

    // Validate order type
    if (!['buy', 'sell'].includes(orderData.type)) {
      throw new Error('Order type must be "buy" or "sell"');
    }

    // Validate order type
    if (!['market', 'limit', 'stop-loss', 'take-profit', 'stop-loss-limit', 'take-profit-limit', 'settle-position'].includes(orderData.ordertype)) {
      throw new Error('Invalid ordertype');
    }

    // Validate volume
    if (isNaN(parseFloat(orderData.volume)) || parseFloat(orderData.volume) <= 0) {
      throw new Error('Volume must be a positive number');
    }

    return await this.makePrivateRequest('AddOrder', orderData);
  }

  async cancelOrder(txid) {
    if (!txid) {
      throw new Error('Transaction ID (txid) is required');
    }
    
    return await this.makePrivateRequest('CancelOrder', { txid });
  }

  async cancelAllOrders() {
    return await this.makePrivateRequest('CancelAll');
  }

  async cancelAllOrdersAfter(timeout) {
    if (!timeout || timeout < 0) {
      throw new Error('Timeout must be a positive number');
    }
    
    return await this.makePrivateRequest('CancelAllOrdersAfter', { timeout });
  }

  async getOrderStatus(txid, trades = false) {
    if (!txid) {
      throw new Error('Transaction ID (txid) is required');
    }
    
    return await this.makePrivateRequest('QueryOrders', { txid, trades });
  }

  async getTradesHistory(type = 'all', trades = false, start = null, end = null, ofs = null) {
    const params = { type, trades };
    if (start) params.start = start;
    if (end) params.end = end;
    if (ofs) params.ofs = ofs;
    
    return await this.makePrivateRequest('TradesHistory', params);
  }

  async getTradeInfo(txid, trades = false) {
    if (!txid) {
      throw new Error('Transaction ID (txid) is required');
    }
    
    return await this.makePrivateRequest('QueryTrades', { txid, trades });
  }

  async getOpenPositions(txid = null, docalcs = false) {
    const params = { docalcs };
    if (txid) params.txid = txid;
    
    return await this.makePrivateRequest('OpenPositions', params);
  }

  async getLedgers(asset = 'all', aclass = 'currency', type = 'all', start = null, end = null, ofs = null) {
    const params = { asset, aclass, type };
    if (start) params.start = start;
    if (end) params.end = end;
    if (ofs) params.ofs = ofs;
    
    return await this.makePrivateRequest('Ledgers', params);
  }

  async getTradeVolume(pairs = []) {
    const params = pairs.length > 0 ? { pair: pairs.join(',') } : {};
    return await this.makePrivateRequest('TradeVolume', params);
  }
}

module.exports = KrakenAPIClient;