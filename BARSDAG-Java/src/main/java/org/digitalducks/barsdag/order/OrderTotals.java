package org.digitalducks.barsdag.order;

import java.math.BigDecimal;

/** How many orders and how much money, for some selection of orders. */
public record OrderTotals(Long count, BigDecimal total) {

    public OrderTotals {
        count = count == null ? 0 : count;
        total = total == null ? BigDecimal.ZERO : total;
    }
}
