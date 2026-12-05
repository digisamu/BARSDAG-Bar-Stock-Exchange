package org.digitalducks.barsdag.order;

import java.math.BigDecimal;

/** One drink's line in a sales summary. */
public record DrinkSales(Long drinkId, String name, Long unitsSold, BigDecimal revenue) {
}
