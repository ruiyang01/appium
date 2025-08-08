const BasePage = require('./BasePage');

class TradingPage extends BasePage {
  constructor(driver, platform) {
    super(driver);
    this.platform = platform;
    this.locators = this.getLocators();
  }

  getLocators() {
    if (this.platform === 'android') {
      return {
        buyButton: 'id=com.kraken.mobile:id/buy_button',
        sellButton: 'id=com.kraken.mobile:id/sell_button',
        amountInput: 'id=com.kraken.mobile:id/amount_input',
        priceInput: 'id=com.kraken.mobile:id/price_input',
        currencyPair: 'id=com.kraken.mobile:id/currency_pair',
        orderTypeDropdown: 'id=com.kraken.mobile:id/order_type_dropdown',
        marketOrderType: 'id=com.kraken.mobile:id/market_order',
        limitOrderType: 'id=com.kraken.mobile:id/limit_order',
        placeOrderButton: 'id=com.kraken.mobile:id/place_order_button',
        orderBook: 'id=com.kraken.mobile:id/order_book',
        priceChart: 'id=com.kraken.mobile:id/price_chart',
        openOrders: 'id=com.kraken.mobile:id/open_orders',
        orderHistory: 'id=com.kraken.mobile:id/order_history'
      };
    } else {
      return {
        buyButton: 'id=buy_button',
        sellButton: 'id=sell_button',
        amountInput: 'id=amount_input',
        priceInput: 'id=price_input',
        currencyPair: 'id=currency_pair',
        orderTypeDropdown: 'id=order_type_dropdown',
        marketOrderType: 'id=market_order',
        limitOrderType: 'id=limit_order',
        placeOrderButton: 'id=place_order_button',
        orderBook: 'id=order_book',
        priceChart: 'id=price_chart',
        openOrders: 'id=open_orders',
        orderHistory: 'id=order_history'
      };
    }
  }

  async clickBuyButton() {
    await this.clickElement(this.locators.buyButton);
  }

  async clickSellButton() {
    await this.clickElement(this.locators.sellButton);
  }

  async enterAmount(amount) {
    await this.enterText(this.locators.amountInput, amount.toString());
  }

  async enterPrice(price) {
    await this.enterText(this.locators.priceInput, price.toString());
  }

  async selectOrderType(orderType) {
    await this.clickElement(this.locators.orderTypeDropdown);
    if (orderType.toLowerCase() === 'market') {
      await this.clickElement(this.locators.marketOrderType);
    } else if (orderType.toLowerCase() === 'limit') {
      await this.clickElement(this.locators.limitOrderType);
    }
  }

  async clickPlaceOrderButton() {
    await this.clickElement(this.locators.placeOrderButton);
  }

  async getCurrencyPair() {
    return await this.getText(this.locators.currencyPair);
  }

  async isTradingPageDisplayed() {
    return await this.isElementDisplayed(this.locators.buyButton) &&
           await this.isElementDisplayed(this.locators.sellButton) &&
           await this.isElementDisplayed(this.locators.amountInput) &&
           await this.isElementDisplayed(this.locators.placeOrderButton);
  }

  async placeBuyOrder(amount, orderType = 'market', price = null) {
    await this.clickBuyButton();
    await this.selectOrderType(orderType);
    await this.enterAmount(amount);
    
    if (orderType.toLowerCase() === 'limit' && price !== null) {
      await this.enterPrice(price);
    }
    
    await this.clickPlaceOrderButton();
  }

  async placeSellOrder(amount, orderType = 'market', price = null) {
    await this.clickSellButton();
    await this.selectOrderType(orderType);
    await this.enterAmount(amount);
    
    if (orderType.toLowerCase() === 'limit' && price !== null) {
      await this.enterPrice(price);
    }
    
    await this.clickPlaceOrderButton();
  }

  async isOrderBookVisible() {
    return await this.isElementDisplayed(this.locators.orderBook);
  }

  async isPriceChartVisible() {
    return await this.isElementDisplayed(this.locators.priceChart);
  }
}

module.exports = TradingPage;