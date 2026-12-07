package org.digitalducks.barsdag.market;

import org.digitalducks.barsdag.drink.Drink;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Writes down every price change, so the board can draw each drink's day. Every code path that moves a price takes
 * a {@link #snapshot} first and calls {@link #recordChanges} afterwards, inside the same transaction.
 */
@Component
public class PriceHistory {

    private final PriceTickRepository ticks;

    public PriceHistory(PriceTickRepository ticks) {
        this.ticks = ticks;
    }

    public Map<Long, BigDecimal> snapshot(Collection<Drink> drinks) {
        return drinks.stream().collect(Collectors.toMap(Drink::getId, Drink::getCurrentPrice));
    }

    public void recordChanges(Collection<Drink> drinks, Map<Long, BigDecimal> before, LocalDateTime at) {
        List<PriceTick> changed = drinks.stream()
                .filter(drink -> {
                    BigDecimal previous = before.get(drink.getId());
                    return previous == null || previous.compareTo(drink.getCurrentPrice()) != 0;
                })
                .map(drink -> new PriceTick(drink.getId(), drink.getCurrentPrice(), at))
                .toList();
        ticks.saveAll(changed);
    }

    public void record(Drink drink, LocalDateTime at) {
        ticks.save(new PriceTick(drink.getId(), drink.getCurrentPrice(), at));
    }

    /** Old history is only kept for {@code barsdag.pricing.history-days}. */
    public int forgetBefore(LocalDateTime cutoff) {
        return ticks.deleteRecordedBefore(cutoff);
    }
}
