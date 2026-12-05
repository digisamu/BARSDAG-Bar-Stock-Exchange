package org.digitalducks.barsdag.order;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** What one business day brought in. */
public record SalesSummary(
        LocalDate day,
        LocalDateTime from,
        LocalDateTime to,
        long orders,
        long unitsSold,
        BigDecimal revenue,
        List<DrinkSales> drinks) {
}
