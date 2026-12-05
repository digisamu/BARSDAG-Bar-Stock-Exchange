package org.digitalducks.barsdag.drink;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Moves prices every {@code barsdag.pricing.adjust-interval} based on how well each drink sold. */
@Component
public class MarketScheduler {

    private final DrinkService drinkService;

    public MarketScheduler(DrinkService drinkService) {
        this.drinkService = drinkService;
    }

    @Scheduled(fixedRateString = "${barsdag.pricing.adjust-interval:10m}",
            initialDelayString = "${barsdag.pricing.adjust-interval:10m}")
    public void adjustPrices() {
        drinkService.applyIntervalAdjustment();
    }
}
