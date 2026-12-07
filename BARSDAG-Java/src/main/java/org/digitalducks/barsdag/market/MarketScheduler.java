package org.digitalducks.barsdag.market;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Runs the {@link IntervalAdjustment} every {@code barsdag.pricing.adjust-interval} (10 minutes by default). */
@Component
public class MarketScheduler {

    private final IntervalAdjustment intervalAdjustment;

    public MarketScheduler(IntervalAdjustment intervalAdjustment) {
        this.intervalAdjustment = intervalAdjustment;
    }

    @Scheduled(fixedRateString = "${barsdag.pricing.adjust-interval:10m}",
            initialDelayString = "${barsdag.pricing.adjust-interval:10m}")
    public void adjustPrices() {
        intervalAdjustment.apply();
    }
}
