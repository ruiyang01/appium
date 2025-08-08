class TestUtils {
  static async waitFor(condition, timeout = 10000, interval = 500) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        const result = await condition();
        if (result) {
          return result;
        }
      } catch (error) {
        // Continue waiting
      }
      
      await this.sleep(interval);
    }
    
    throw new Error(`Condition not met within ${timeout}ms`);
  }

  static sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  static generateRandomString(length = 10) {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    
    for (let i = 0; i < length; i++) {
      result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    
    return result;
  }

  static generateRandomEmail() {
    const randomString = this.generateRandomString(8);
    return `test_${randomString}@kraken-test.com`;
  }

  static formatCurrency(amount, currency = 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(amount);
  }

  static parseNumber(text) {
    return parseFloat(text.replace(/[^0-9.-]+/g, ''));
  }

  static getCurrentTimestamp() {
    return new Date().toISOString().replace(/[:.]/g, '-');
  }

  static async takeScreenshot(driver, testName) {
    const timestamp = this.getCurrentTimestamp();
    const filename = `${testName}_${timestamp}.png`;
    const screenshotPath = `./reports/screenshots/${filename}`;
    
    try {
      await driver.saveScreenshot(screenshotPath);
      console.log(`Screenshot saved: ${screenshotPath}`);
      return screenshotPath;
    } catch (error) {
      console.error(`Failed to take screenshot: ${error.message}`);
      return null;
    }
  }

  static async scrollToElement(driver, locator, maxScrolls = 10) {
    let scrollCount = 0;
    
    while (scrollCount < maxScrolls) {
      try {
        const element = await driver.$(locator);
        if (await element.isDisplayed()) {
          return element;
        }
      } catch (error) {
        // Element not found, continue scrolling
      }
      
      await this.scrollDown(driver);
      scrollCount++;
      await this.sleep(500);
    }
    
    throw new Error(`Element with locator "${locator}" not found after ${maxScrolls} scrolls`);
  }

  static async scrollDown(driver) {
    const { width, height } = await driver.getWindowSize();
    
    await driver.performActions([{
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x: width / 2, y: height * 0.8 },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerMove', duration: 1000, x: width / 2, y: height * 0.2 },
        { type: 'pointerUp', button: 0 }
      ]
    }]);
  }

  static async scrollUp(driver) {
    const { width, height } = await driver.getWindowSize();
    
    await driver.performActions([{
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x: width / 2, y: height * 0.2 },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerMove', duration: 1000, x: width / 2, y: height * 0.8 },
        { type: 'pointerUp', button: 0 }
      ]
    }]);
  }

  static async longPress(driver, locator, duration = 1000) {
    const element = await driver.$(locator);
    const location = await element.getLocation();
    const size = await element.getSize();
    
    const centerX = location.x + size.width / 2;
    const centerY = location.y + size.height / 2;
    
    await driver.performActions([{
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x: centerX, y: centerY },
        { type: 'pointerDown', button: 0 },
        { type: 'pause', duration: duration },
        { type: 'pointerUp', button: 0 }
      ]
    }]);
  }

  static async swipeElement(driver, locator, direction = 'left') {
    const element = await driver.$(locator);
    const location = await element.getLocation();
    const size = await element.getSize();
    
    let startX, startY, endX, endY;
    
    switch (direction) {
      case 'left':
        startX = location.x + size.width * 0.8;
        startY = location.y + size.height / 2;
        endX = location.x + size.width * 0.2;
        endY = startY;
        break;
      case 'right':
        startX = location.x + size.width * 0.2;
        startY = location.y + size.height / 2;
        endX = location.x + size.width * 0.8;
        endY = startY;
        break;
      case 'up':
        startX = location.x + size.width / 2;
        startY = location.y + size.height * 0.8;
        endX = startX;
        endY = location.y + size.height * 0.2;
        break;
      case 'down':
        startX = location.x + size.width / 2;
        startY = location.y + size.height * 0.2;
        endX = startX;
        endY = location.y + size.height * 0.8;
        break;
    }
    
    await driver.performActions([{
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x: startX, y: startY },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerMove', duration: 500, x: endX, y: endY },
        { type: 'pointerUp', button: 0 }
      ]
    }]);
  }
}

module.exports = TestUtils;