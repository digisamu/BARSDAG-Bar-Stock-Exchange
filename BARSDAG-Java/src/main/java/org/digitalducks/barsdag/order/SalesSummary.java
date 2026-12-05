package org.digitalducks.barsdag.order;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * What one business day brought in. Voided orders are not part of {@code orders}, {@code unitsSold} or
 * {@code revenue}; they are counted separately so the till can be reconciled.
 */
public record SalesSummary(
        LocalDate day,
        LocalDateTime from,
        LocalDateTime to,
        long orders,
        long unitsSold,
        BigDecimal revenue,
        long voidedOrders,
        BigDecimal voidedTotal,
        List<DrinkSales> drinks) {
}
