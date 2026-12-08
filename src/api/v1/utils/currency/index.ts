export class CurrencyFormater {
  static limitDecimals(amount: number, decimalPlaces = 2): number {
    return parseFloat(amount.toFixed(decimalPlaces));
  }

  static nairaToKobo(nairaAmount: number): number {
    const koboAmount: number = nairaAmount * 100; // 100 kobo in 1 naira
    return CurrencyFormater.limitDecimals(koboAmount);
  }

  static koboToNaira(koboAmount: number): number {
    const nairaAmount: number = koboAmount / 100; // 1 naira = 100 kobo
    return CurrencyFormater.limitDecimals(nairaAmount);
  }
}

// Example usage:
// const nairaAmount: number = 123.4567;
// const koboAmount: number = CurrencyFormater.nairaToKobo(nairaAmount);
// console.log(`${nairaAmount} naira is equal to ${koboAmount} kobo`);

// const koboAmount2: number = 987.6543;
// const nairaAmount2: number = CurrencyFormater.koboToNaira(koboAmount2);
// console.log(`${koboAmount2} kobo is equal to ${nairaAmount2} naira`);

// const koboAmount3: number = koboAmount;
// const nairaAmount3: number = CurrencyFormater.koboToNaira(koboAmount3);
// console.log(`${koboAmount3} kobo is equal to ${nairaAmount3} naira`);

// const nairaAmount4: number = nairaAmount3;
// const koboAmount4: number = CurrencyFormater.nairaToKobo(nairaAmount4);
// console.log(`${nairaAmount4} naira is equal to ${koboAmount4} kobo`);
