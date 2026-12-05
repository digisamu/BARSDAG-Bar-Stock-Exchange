package org.digitalducks.barsdag.order;

/** How many units of a drink were sold in some period. */
public record DrinkVolume(Long drinkId, Long units) {
}
