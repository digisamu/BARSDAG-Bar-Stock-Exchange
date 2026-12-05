package org.digitalducks.barsdag.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * @param number   the day's order number as shown at the bar, e.g. "007"
 * @param voided   whether an admin cancelled the order; voided orders do not count as sales
 * @param voidedAt when it was voided, or null
 * @param voidedBy who voided it, or null
 */
public record OrderResponse(
        Long id,
        String number,
        LocalDateTime createdAt,
        String createdBy,
        String note,
        BigDecimal total,
        boolean voided,
        LocalDateTime voidedAt,
        String voidedBy,
        List<Line> items) {

    public record Line(Long drinkId, String drinkName, int quantity, BigDecimal unitPrice, BigDecimal lineTotal) {
    }

    static String format(int number) {
        return "%03d".formatted(number);
    }

    static OrderResponse from(Order order) {
        List<Line> lines = order.getSales().stream()
                .map(sale -> new Line(sale.getDrink().getId(), sale.getDrinkName(), sale.getQuantity(),
                        sale.getUnitPrice(), sale.getLineTotal()))
                .toList();
        return new OrderResponse(order.getId(), format(order.getNumber()), order.getCreatedAt(),
                order.getCreatedBy(), order.getNote(), order.getTotal(),
                order.isVoided(), order.getVoidedAt(), order.getVoidedBy(), lines);
    }
}
