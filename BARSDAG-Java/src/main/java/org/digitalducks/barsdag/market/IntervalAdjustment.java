package org.digitalducks.barsdag.market;

import org.digitalducks.barsdag.config.BarsdagProperties;
import org.digitalducks.barsdag.drink.Drink;
import org.digitalducks.barsdag.drink.DrinkRepository;
import org.digitalducks.barsdag.order.DrinkVolume;
import org.digitalducks.barsdag.order.SaleRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * The slow market move, run every {@code barsdag.pricing.adjust-interval} by {@link MarketScheduler}: each drink
 * moves a little according to how many were sold in that time (see {@link PricingEngine#applyInterval}).
 */
@Service
@Transactional
public class IntervalAdjustment {

    private static final Logger log = LoggerFactory.getLogger(IntervalAdjustment.class);

    private final DrinkRepository drinks;
    private final SaleRepository sales;
    private final PricingEngine pricing;
    private final PriceHistory priceHistory;
    private final Clock clock;
    private final Duration interval;

    public IntervalAdjustment(DrinkRepository drinks, SaleRepository sales, PricingEngine pricing,
                              PriceHistory priceHistory, Clock clock, BarsdagProperties properties) {
        this.drinks = drinks;
        this.sales = sales;
        this.pricing = pricing;
        this.priceHistory = priceHistory;
        this.clock = clock;
        this.interval = properties.pricing().adjustInterval();
    }

    public void apply() {
        LocalDateTime now = LocalDateTime.now(clock);
        Map<Long, Long> unitsSold = sales.unitsSoldPerDrinkSince(now.minus(interval)).stream()
                .collect(Collectors.toMap(DrinkVolume::drinkId, DrinkVolume::units));
        List<Drink> market = drinks.lockActive();
        Map<Long, BigDecimal> before = priceHistory.snapshot(market);
        int changed = 0;
        for (Drink drink : market) {
            if (pricing.applyInterval(drink, unitsSold.getOrDefault(drink.getId(), 0L))) {
                changed++;
            }
        }
        priceHistory.recordChanges(market, before, now);
        log.debug("Periodic price adjustment changed {} drink(s)", changed);
    }
}
