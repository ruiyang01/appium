const BasePage = require('./BasePage');

class LoginPage extends BasePage {
  constructor(driver, platform) {
    super(driver);
    this.platform = platform;
    this.locators = this.getLocators();
  }

  getLocators() {
    if (this.platform === 'android') {
      return {
        usernameField: 'id=com.kraken.mobile:id/username_input',
        passwordField: 'id=com.kraken.mobile:id/password_input',
        loginButton: 'id=com.kraken.mobile:id/login_button',
        signUpButton: 'id=com.kraken.mobile:id/signup_button',
        forgotPasswordLink: 'id=com.kraken.mobile:id/forgot_password_link',
        errorMessage: 'id=com.kraken.mobile:id/error_message',
        krakenLogo: 'id=com.kraken.mobile:id/kraken_logo'
      };
    } else {
      return {
        usernameField: 'id=username_input',
        passwordField: 'id=password_input',
        loginButton: 'id=login_button',
        signUpButton: 'id=signup_button',
        forgotPasswordLink: 'id=forgot_password_link',
        errorMessage: 'id=error_message',
        krakenLogo: 'id=kraken_logo'
      };
    }
  }

  async enterUsername(username) {
    await this.enterText(this.locators.usernameField, username);
  }

  async enterPassword(password) {
    await this.enterText(this.locators.passwordField, password);
  }

  async clickLoginButton() {
    await this.clickElement(this.locators.loginButton);
  }

  async clickSignUpButton() {
    await this.clickElement(this.locators.signUpButton);
  }

  async clickForgotPasswordLink() {
    await this.clickElement(this.locators.forgotPasswordLink);
  }

  async getErrorMessage() {
    return await this.getText(this.locators.errorMessage);
  }

  async isLoginPageDisplayed() {
    return await this.isElementDisplayed(this.locators.krakenLogo) &&
           await this.isElementDisplayed(this.locators.usernameField) &&
           await this.isElementDisplayed(this.locators.passwordField) &&
           await this.isElementDisplayed(this.locators.loginButton);
  }

  async performLogin(username, password) {
    await this.enterUsername(username);
    await this.enterPassword(password);
    await this.clickLoginButton();
  }
}

module.exports = LoginPage;