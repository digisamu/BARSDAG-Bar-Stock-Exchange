package org.digitalducks.barsdag.market;

import java.math.BigDecimal;

/** The lowest and highest price a drink had in a period. */
public record PriceRange(Long drinkId, BigDecimal low, BigDecimal high) {
}
