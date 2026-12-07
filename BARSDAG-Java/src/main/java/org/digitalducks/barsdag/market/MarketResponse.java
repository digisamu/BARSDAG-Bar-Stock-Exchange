package org.digitalducks.barsdag.market;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Everything the price board shows, in one call. Times are milliseconds since 1970 (UTC), so the browser can place
 * them on a time axis directly.
 *
 * @param sessionStart when today's trading started: the start of the business day, or the last day close if later
 * @param ticks        price changes since {@code sessionStart} with an id above the {@code after} the board sent
 * @param lastTickId   send this back as {@code after} to get only newer ticks
 */
public record MarketResponse(
        String barName,
        String currency,
        LocalDate businessDay,
        long sessionStart,
        long serverTime,
        List<MarketDrink> drinks,
        List<Tick> ticks,
        long lastTickId) {

    /**
     * @param openPrice     the price when the session started
     * @param changePercent current price against {@code openPrice}, e.g. 4.2 or -1.5
     * @param unitsToday    units sold in the current business day
     */
    public record MarketDrink(
            Long id,
            String name,
            String description,
            BigDecimal basePrice,
            BigDecimal currentPrice,
            BigDecimal openPrice,
            BigDecimal dayLow,
            BigDecimal dayHigh,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal changePercent,
            long unitsToday) {
    }

    public record Tick(long id, long drinkId, long at, BigDecimal price) {
    }
}
