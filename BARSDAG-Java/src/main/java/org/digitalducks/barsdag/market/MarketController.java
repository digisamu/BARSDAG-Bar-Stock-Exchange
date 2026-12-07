package org.digitalducks.barsdag.market;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Public: the price board reads the market here every few seconds. */
@RestController
@RequestMapping("/api/market")
public class MarketController {

    private final MarketService market;

    public MarketController(MarketService market) {
        this.market = market;
    }

    /**
     * @param after the {@code lastTickId} of the previous call, to get only newer price changes; 0 for the whole day
     */
    @GetMapping
    public MarketResponse market(@RequestParam(defaultValue = "0") long after) {
        return market.market(Math.max(0, after));
    }
}
