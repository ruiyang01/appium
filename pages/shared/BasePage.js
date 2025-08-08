class BasePage {
  constructor(driver) {
    this.driver = driver;
  }

  async waitForElement(locator, timeout = 10000) {
    return await this.driver.waitUntil(
      async () => {
        const element = await this.driver.$(locator);
        return await element.isDisplayed();
      },
      {
        timeout,
        timeoutMsg: `Element with locator "${locator}" not found within ${timeout}ms`
      }
    );
  }

  async clickElement(locator) {
    await this.waitForElement(locator);
    const element = await this.driver.$(locator);
    await element.click();
  }

  async enterText(locator, text) {
    await this.waitForElement(locator);
    const element = await this.driver.$(locator);
    await element.clearValue();
    await element.setValue(text);
  }

  async getText(locator) {
    await this.waitForElement(locator);
    const element = await this.driver.$(locator);
    return await element.getText();
  }

  async isElementDisplayed(locator) {
    try {
      const element = await this.driver.$(locator);
      return await element.isDisplayed();
    } catch (error) {
      return false;
    }
  }

  async swipeUp() {
    const { width, height } = await this.driver.getWindowSize();
    await this.driver.performActions([{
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

  async swipeDown() {
    const { width, height } = await this.driver.getWindowSize();
    await this.driver.performActions([{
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

  async takeScreenshot(name) {
    return await this.driver.saveScreenshot(`./reports/screenshots/${name}_${Date.now()}.png`);
  }
}

module.exports = BasePage;