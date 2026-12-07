package org.digitalducks.barsdag.market;

import org.digitalducks.barsdag.config.BarsdagProperties;
import org.digitalducks.barsdag.drink.Drink;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.Collection;

/**
 * The market rules. Pure calculation on drinks that are already loaded (and locked) by the caller.
 * <ul>
 *   <li>A sale: the sold drink goes up by {@code demandStep} per unit, every other drink on the menu
 *       goes down by {@code competitorStep} per unit.</li>
 *   <li>Every interval: a drink that sold at least {@code hotThreshold} units goes up by {@code driftStep};
 *       a drink that sold fewer than {@code quietThreshold} units moves {@code driftStep} back toward
 *       its base price (from above or below).</li>
 *   <li>A price never leaves {@code [basePrice * floorRatio, basePrice * ceilingRatio]}.</li>
 * </ul>
 */
@Component
public class PricingEngine {

    private static final MathContext MATH = MathContext.DECIMAL64;

    private final BarsdagProperties.Pricing rules;

    @Autowired
    public PricingEngine(BarsdagProperties properties) {
        this(properties.pricing());
    }

    public PricingEngine(BarsdagProperties.Pricing rules) {
        this.rules = rules;
    }

    public static BigDecimal money(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    public BigDecimal floorOf(Drink drink) {
        return money(drink.getBasePrice().multiply(rules.floorRatio()));
    }

    public BigDecimal ceilingOf(Drink drink) {
        return money(drink.getBasePrice().multiply(rules.ceilingRatio()));
    }

    /**
     * Applies a sale of {@code quantity} units of {@code sold}. {@code market} is every drink on the menu,
     * and must contain {@code sold} itself.
     */
    public void applySale(Drink sold, int quantity, Collection<Drink> market) {
        BigDecimal up = BigDecimal.ONE.add(rules.demandStep()).pow(quantity, MATH);
        BigDecimal down = BigDecimal.ONE.subtract(rules.competitorStep()).pow(quantity, MATH);
        for (Drink drink : market) {
            BigDecimal factor = drink == sold ? up : down;
            drink.setCurrentPrice(bounded(drink, drink.getCurrentPrice().multiply(factor, MATH)));
        }
    }

    /**
     * Applies the periodic adjustment for a drink that sold {@code unitsSold} units during the last interval.
     *
     * @return whether the price changed
     */
    public boolean applyInterval(Drink drink, long unitsSold) {
        BigDecimal price = drink.getCurrentPrice();
        BigDecimal base = drink.getBasePrice();
        BigDecimal next = price;

        if (unitsSold >= rules.hotThreshold()) {
            next = price.multiply(BigDecimal.ONE.add(rules.driftStep()), MATH);
        } else if (unitsSold < rules.quietThreshold()) {
            int sinceBase = price.compareTo(base);
            if (sinceBase > 0) {
                next = price.multiply(BigDecimal.ONE.subtract(rules.driftStep()), MATH).max(base);
            } else if (sinceBase < 0) {
                next = price.multiply(BigDecimal.ONE.add(rules.driftStep()), MATH).min(base);
            }
        }

        next = bounded(drink, next);
        if (next.compareTo(price) == 0) {
            return false;
        }
        drink.setCurrentPrice(next);
        return true;
    }

    /** Ends the day: remembers today's last price and starts tomorrow from the base price. */
    public void closeDay(Drink drink) {
        drink.setClosingPrice(drink.getCurrentPrice());
        drink.setCurrentPrice(money(drink.getBasePrice()));
    }

    private BigDecimal bounded(Drink drink, BigDecimal price) {
        return money(price).max(floorOf(drink)).min(ceilingOf(drink));
    }
}
