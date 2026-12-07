package org.digitalducks.barsdag.drink;

import org.digitalducks.barsdag.market.PricingEngine;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * A drink as shown on the board.
 *
 * @param changePercent how far the current price is from the base price, e.g. 12.5 or -4.0
 */
public record DrinkResponse(
        Long id,
        String name,
        String description,
        BigDecimal basePrice,
        BigDecimal currentPrice,
        BigDecimal closingPrice,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        BigDecimal changePercent,
        boolean active) {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    public static DrinkResponse from(Drink drink, PricingEngine pricing) {
        BigDecimal change = drink.getCurrentPrice().subtract(drink.getBasePrice())
                .multiply(HUNDRED)
                .divide(drink.getBasePrice(), 1, RoundingMode.HALF_UP);
        return new DrinkResponse(
                drink.getId(),
                drink.getName(),
                drink.getDescription(),
                drink.getBasePrice(),
                drink.getCurrentPrice(),
                drink.getClosingPrice(),
                pricing.floorOf(drink),
                pricing.ceilingOf(drink),
                change,
                drink.isActive());
    }
}
